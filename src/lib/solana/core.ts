import { PublicKey, type ParsedTransactionWithMeta } from '@solana/web3.js';
import { z } from 'zod';

export const USDC_DECIMALS = 6;
export const TOKEN_PROGRAM = 'TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA';
export const MINTS = {
  devnet: '4zMMC9srt5Ri5X14GAgXhaHii3GnPAEERYPJgZJDncDU',
  'mainnet-beta': 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v',
} as const;
export const GENESIS = { devnet: 'EtWTRABZaYq6iMfeYKouRu166VU2xqa1', 'mainnet-beta': '5eykt4UsFv8P8NJdTREpY1vzqKqZKvdp' } as const;
export const networkSchema = z.enum(['devnet', 'mainnet-beta']);
export type Network = z.infer<typeof networkSchema>;
export const addressSchema = z.string().min(32).max(44).refine((s) => { try { return PublicKey.isOnCurve(new PublicKey(s).toBytes()); } catch { return false; } }, 'Enter an on-curve Solana wallet address');
export const unitsSchema = z.string().regex(/^[1-9]\d{0,14}$/);
export function toUnits(value: string): bigint {
  if (!/^\d+(\.\d{1,6})?$/.test(value)) throw new Error('Enter an amount with at most 6 decimal places');
  const [whole = '0', fraction = ''] = value.split('.');
  const units = BigInt(whole) * 1_000_000n + BigInt(fraction.padEnd(6, '0'));
  if (units <= 0n || units > 999_999_999_999_999n) throw new Error('Invalid USDC amount');
  return units;
}
export function usdc(units: string | bigint): string {
  const value = BigInt(units), abs = value < 0n ? -value : value;
  const decimal = (abs % 1_000_000n).toString().padStart(6, '0').replace(/0+$/, '');
  return `${value < 0n ? '−' : ''}${(abs / 1_000_000n).toLocaleString('en-US')}${decimal ? `.${decimal}` : '.00'} USDC`;
}
export function explorer(signature: string, network: Network) { return `https://solscan.io/tx/${encodeURIComponent(signature)}${network === 'devnet' ? '?cluster=devnet' : ''}`; }
export function payoutUnits(stake: bigint, oddsHundredths: bigint) { return stake * oddsHundredths / 100n; }
export function assertNetwork(genesis: string, network: Network) { if (genesis !== GENESIS[network]) throw new Error('RPC network mismatch'); }
export function mainnetAllowed(network: Network, authorized: boolean, enabled: boolean) { return network === 'devnet' || (authorized && enabled); }

export type TransferExpectation = { signature: string; mint: string; sourceOwner: string; destinationOwner: string; destinationToken: string; units: bigint };
/** Finality is checked separately by the RPC caller; this validates executed instructions and token deltas. */
export function verifyTransfer(tx: ParsedTransactionWithMeta, expected: TransferExpectation) {
  if (!tx.meta || tx.meta.err || tx.transaction.signatures[0] !== expected.signature) throw new Error('Failed or mismatched transaction');
  const keys = tx.transaction.message.accountKeys;
  if (!keys.some((k) => k.signer && k.pubkey.toBase58() === expected.sourceOwner)) throw new Error('Transfer authority did not sign');
  const instructions = [...tx.transaction.message.instructions, ...(tx.meta.innerInstructions ?? []).flatMap((i) => i.instructions)];
  const transfers = instructions.filter((i) => 'parsed' in i && ['transfer', 'transferChecked'].includes(String(i.parsed?.type)));
  if (transfers.length !== 1) throw new Error('Expected exactly one USDC transfer');
  const instruction = transfers[0];
  if (!instruction || !('parsed' in instruction) || instruction.programId.toBase58() !== TOKEN_PROGRAM || instruction.parsed?.type !== 'transferChecked') throw new Error('Unsupported token program or instruction');
  const info = instruction.parsed.info as Record<string, unknown>;
  const amount = info['tokenAmount'] as { amount?: string; decimals?: number } | undefined;
  if (info['mint'] !== expected.mint || info['authority'] !== expected.sourceOwner || info['destination'] !== expected.destinationToken || amount?.decimals !== 6 || amount.amount !== expected.units.toString()) throw new Error('Wrong mint, authority, destination or amount');
  const destIndex = keys.findIndex((k) => k.pubkey.toBase58() === expected.destinationToken);
  const sourceIndex = keys.findIndex((k) => k.pubkey.toBase58() === info['source']);
  const post = tx.meta.postTokenBalances?.find((b) => b.accountIndex === destIndex);
  const pre = tx.meta.preTokenBalances?.find((b) => b.accountIndex === destIndex);
  const sourcePre = tx.meta.preTokenBalances?.find((b) => b.accountIndex === sourceIndex);
  const sourcePost = tx.meta.postTokenBalances?.find((b) => b.accountIndex === sourceIndex);
  if (!post || post.mint !== expected.mint || post.owner !== expected.destinationOwner || post.programId !== TOKEN_PROGRAM || post.uiTokenAmount.decimals !== 6 || (pre && (pre.mint !== expected.mint || pre.owner !== expected.destinationOwner)) || BigInt(post.uiTokenAmount.amount) - BigInt(pre?.uiTokenAmount.amount ?? '0') !== expected.units) throw new Error('Destination token balance mismatch');
  if (!sourcePre || !sourcePost || sourcePre.mint !== expected.mint || sourcePost.mint !== expected.mint || sourcePre.owner !== expected.sourceOwner || sourcePre.programId !== TOKEN_PROGRAM || BigInt(sourcePre.uiTokenAmount.amount) - BigInt(sourcePost.uiTokenAmount.amount) !== expected.units) throw new Error('Source token balance mismatch');
}
