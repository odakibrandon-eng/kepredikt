import { Connection, PublicKey, Transaction } from '@solana/web3.js';
import { createAssociatedTokenAccountIdempotentInstruction, createTransferCheckedInstruction, getAssociatedTokenAddressSync, TOKEN_PROGRAM_ID } from '@solana/spl-token';
import { Buffer } from 'buffer';
import bs58 from 'bs58';
import { supabaseAdmin as db } from '@/integrations/supabase/client.server';
import { MINTS, assertNetwork, mainnetAllowed, verifyTransfer, type Network } from './core';
import type { Database } from '@/integrations/supabase/types';
export type Operation = Database['public']['Tables']['solana_operations']['Row'];
export async function config(network: Network) {
  const { data, error } = await db.from('solana_config').select('*').eq('network', network).single();
  if (error || !data || data.mint !== MINTS[network]) throw new Error('USDC configuration unavailable');
  return data;
}
export async function rpc(network: Network, url?: string) {
  const connection = new Connection(url ?? (network === 'devnet' ? 'https://api.devnet.solana.com' : 'https://api.mainnet-beta.solana.com'), { commitment: 'finalized', confirmTransactionInitialTimeout: 30_000, fetch: (input, init) => fetch(input, { ...init, signal: AbortSignal.timeout(20_000) }) });
  assertNetwork(await connection.getGenesisHash(), network);
  return connection;
}
export async function rateLimit(userId: string, action: string) {
  const { error } = await db.rpc('solana_rate_limit', { _uid: userId, _action: action });
  if (error) throw new Error(error.message);
}
export function requireFinancial(network: Network, authorized: boolean, enabled: boolean, mainnetFlag: boolean) {
  if (!enabled || !mainnetAllowed(network, authorized, mainnetFlag)) throw new Error('Financial operations are disabled on this network');
}
export async function owned(id: string, userId: string) {
  const { data, error } = await db.from('solana_operations').select('*').eq('id', id).eq('user_id', userId).single();
  if (error || !data) throw new Error('Transaction not found');
  return data;
}
export async function buildTransfer(connection: Connection, network: Network, source: string, destination: string, units: bigint) {
  const owner = new PublicKey(source), recipient = new PublicKey(destination), mint = new PublicKey(MINTS[network]);
  const sourceAta = getAssociatedTokenAddressSync(mint, owner), destAta = getAssociatedTokenAddressSync(mint, recipient);
  const block = await connection.getLatestBlockhash('finalized');
  const tx = new Transaction({ feePayer: owner, ...block }).add(
    createAssociatedTokenAccountIdempotentInstruction(owner, destAta, recipient, mint),
    createTransferCheckedInstruction(sourceAta, mint, destAta, owner, units, 6, [], TOKEN_PROGRAM_ID),
  );
  const fee = await connection.getFeeForMessage(tx.compileMessage(), 'confirmed');
  return { tx, lastValidHeight: block.lastValidBlockHeight, networkFeeLamports: fee.value };
}
export async function recordAndSubmit(op: Operation, raw: string, connection: Connection) {
  const tx = Transaction.from(Buffer.from(raw, 'base64'));
  if (!tx.signature || !tx.verifySignatures()) throw new Error('Invalid transaction signatures');
  const signature = bs58.encode(tx.signature);
  const sim = await connection.simulateTransaction(tx);
  if (sim.value.err) throw new Error('Transaction simulation failed. No platform credit was issued.');
  if (!op.blockhash || !op.last_valid_height || tx.recentBlockhash !== op.blockhash) throw new Error('Transaction blockhash mismatch');
  const { error } = await db.rpc('solana_store_transaction', { _id: op.id, _signature: signature, _raw: raw, _blockhash: op.blockhash, _height: op.last_valid_height });
  if (error) throw new Error(error.message);
  // Durable signature is recorded BEFORE submission. Any timeout remains confirming.
  try { await connection.sendRawTransaction(tx.serialize(), { skipPreflight: false, maxRetries: 3 }); } catch { /* Independent monitor decides success/failure, never the HTTP timeout. */ }
  return signature;
}
export async function reconcile(op: Operation, connection: Connection) {
  if (!op.signature || ['completed', 'failed', 'rejected'].includes(op.status)) return op.status;
  const network = op.network as Network;
  const c = await config(network);
  if (network === 'mainnet-beta' && !c.authorization_complete) return op.status;
  const response = await connection.getSignatureStatuses([op.signature], { searchTransactionHistory: true });
  const status = response.value[0];
  if (status?.confirmationStatus !== 'finalized') {
    // Absence/timeouts are ambiguous. Keep funds reserved; rebroadcast only the same signed bytes.
    if (!status && op.signed_transaction && op.last_valid_height && await connection.getBlockHeight('finalized') <= op.last_valid_height) {
      try { await connection.sendRawTransaction(Buffer.from(op.signed_transaction, 'base64'), { maxRetries: 2 }); } catch { /* Retry on next monitor pass. */ }
    }
    return 'confirming';
  }
  if (status.err) {
    const { error } = await db.rpc('solana_finalize', { _id: op.id, _signature: op.signature, _success: false, _error: 'finalized_execution_failed' });
    if (error) throw error;
    return 'failed';
  }
  const tx = await connection.getParsedTransaction(op.signature, { commitment: 'finalized', maxSupportedTransactionVersion: 0 });
  if (!tx) return 'confirming';
  verifyTransfer(tx, { signature: op.signature, mint: MINTS[network], sourceOwner: op.source_address, destinationOwner: op.address, destinationToken: getAssociatedTokenAddressSync(new PublicKey(MINTS[network]), new PublicKey(op.address)).toBase58(), units: BigInt(op.amount_units) - BigInt(op.fee_units) });
  const { error } = await db.rpc('solana_finalize', { _id: op.id, _signature: op.signature, _success: true });
  if (error) throw error;
  return 'completed';
}
export async function validateSignedTransfer(op: Operation, raw: string, unsigned: string) {
  const signed = Transaction.from(Buffer.from(raw, 'base64'));
  const original = Transaction.from(Buffer.from(unsigned, 'base64'));
  if (!signed.serializeMessage().equals(original.serializeMessage()) || !signed.verifySignatures()) throw new Error('Signer altered or did not authorize the requested transfer');
  if (signed.feePayer?.toBase58() !== op.source_address) throw new Error('Invalid fee payer');
}
