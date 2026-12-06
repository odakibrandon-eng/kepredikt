import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { addressSchema, networkSchema, unitsSchema } from './solana/core';

const network = z.object({ network: networkSchema });
export const getUsdcWallet = createServerFn({ method: 'GET' }).middleware([requireSupabaseAuth]).inputValidator((d) => network.parse(d)).handler(async ({ data, context }) => {
  const s = await import('./solana/backend.server');
  await s.rateLimit(context.userId, 'read');
  const c = await s.config(data.network);
  const [{ data: wallet }, { data: balances, error }, { data: ops }] = await Promise.all([
    context.supabase.from('solana_wallets').select('address, verified_at').eq('network', data.network).maybeSingle(),
    context.supabase.rpc('usdc_overview', { _network: data.network }),
    context.supabase.from('solana_operations').select('id, kind, amount_units, fee_units, address, status, signature, created_at, completed_at, error_code').eq('network', data.network).order('created_at', { ascending: false }).limit(50),
  ]);
  if (error) throw new Error('Could not load USDC balances');
  const b = balances as Record<string, string>;
  return { network: data.network, mint: c.mint, treasury: c.treasury_address, features: { deposits: c.deposits_enabled && (data.network === 'devnet' || c.authorization_complete), withdrawals: c.withdrawals_enabled && (data.network === 'devnet' || c.authorization_complete), predictions: c.predictions_enabled && (data.network === 'devnet' || c.authorization_complete) }, limits: { min: String(c.min_units), max: String(c.max_units), fee: String(c.withdrawal_fee_units) }, wallet, balances: { available: b['available'] ?? '0', locked: b['locked'] ?? '0', reserved: b['reserved'] ?? '0' }, operations: (ops ?? []).map((o) => ({ ...o, amount_units: String(o.amount_units), fee_units: String(o.fee_units) })) };
});

export const getExternalUsdc = createServerFn({ method: 'GET' }).middleware([requireSupabaseAuth]).inputValidator((d) => network.parse(d)).handler(async ({ data, context }) => {
  const s = await import('./solana/backend.server');
  const { PublicKey } = await import('@solana/web3.js');
  await s.rateLimit(context.userId, 'read');
  const { data: wallet } = await context.supabase.from('solana_wallets').select('address').eq('network', data.network).maybeSingle();
  if (!wallet) return { units: null, accounts: 0 };
  const connection = await s.rpc(data.network, process.env[data.network === 'devnet' ? 'SOLANA_DEVNET_RPC_URL' : 'SOLANA_MAINNET_RPC_URL']);
  const c = await s.config(data.network);
  const result = await connection.getParsedTokenAccountsByOwner(new PublicKey(wallet.address), { mint: new PublicKey(c.mint) }, 'confirmed');
  let units = 0n;
  for (const a of result.value) {
    const parsed = a.account.data.parsed as { info?: { mint?: string; tokenAmount?: { amount?: string; decimals?: number } } };
    if (a.account.owner.toBase58() === 'TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA' && parsed.info?.mint === c.mint && parsed.info.tokenAmount?.decimals === 6) units += BigInt(parsed.info.tokenAmount.amount ?? '0');
  }
  return { units: units.toString(), accounts: result.value.length };
});

export const createWalletChallenge = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator((d) => network.extend({ address: addressSchema }).parse(d)).handler(async ({ data, context }) => {
  const s = await import('./solana/backend.server');
  const { getRequest } = await import('@tanstack/react-start/server');
  const { challengeMessage } = await import('./solana/challenge');
  const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
  await s.rateLimit(context.userId, 'challenge');
  await s.config(data.network);
  const nonce = crypto.randomUUID(), expires = new Date(Date.now() + 5 * 60_000).toISOString();
  const message = challengeMessage({ domain: new URL(getRequest().url).host, address: data.address, network: data.network, nonce, expiresAt: expires });
  const { data: row, error } = await supabaseAdmin.from('solana_challenges').insert({ user_id: context.userId, network: data.network, address: data.address, message, expires_at: expires }).select('id, message').single();
  if (error) throw new Error('Could not create challenge');
  return row;
});

export const verifyWalletChallenge = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator((d) => z.object({ id: z.string().uuid(), signature: z.string().max(200) }).parse(d)).handler(async ({ data, context }) => {
  const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
  const { ed25519 } = await import('@noble/curves/ed25519.js');
  const { PublicKey } = await import('@solana/web3.js');
  const bs58 = (await import('bs58')).default;
  const { data: c } = await supabaseAdmin.from('solana_challenges').select('*').eq('id', data.id).eq('user_id', context.userId).maybeSingle();
  if (!c || c.consumed_at || new Date(c.expires_at).getTime() <= Date.now()) throw new Error('Verification expired. Try again.');
  let signature: Uint8Array;
  try { signature = bs58.decode(data.signature); } catch { throw new Error('Invalid signature'); }
  if (!ed25519.verify(signature, new TextEncoder().encode(c.message), new PublicKey(c.address).toBytes())) throw new Error('Wallet signature did not match');
  const { error } = await supabaseAdmin.rpc('solana_verify_wallet', { _challenge: data.id, _uid: context.userId });
  if (error) throw new Error(error.message.includes('duplicate') ? 'This wallet is linked to another account' : error.message);
  return { verified: true };
});

const request = network.extend({ amount: unitsSchema, key: z.string().uuid() });
export const prepareDeposit = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator((d) => request.parse(d)).handler(async ({ data, context }) => {
  const s = await import('./solana/backend.server');
  const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
  await s.rateLimit(context.userId, 'money');
  const c = await s.config(data.network);
  s.requireFinancial(data.network, c.authorization_complete, c.deposits_enabled, process.env['SOLANA_MAINNET_FINANCIAL_ENABLED'] === 'true');
  const { data: op, error } = await supabaseAdmin.rpc('solana_request', { _uid: context.userId, _network: data.network, _kind: 'deposit', _amount: Number(data.amount), _address: c.treasury_address ?? '', _key: data.key });
  if (error || !op) throw new Error(error?.message ?? 'Deposit unavailable');
  const connection = await s.rpc(data.network, process.env[data.network === 'devnet' ? 'SOLANA_DEVNET_RPC_URL' : 'SOLANA_MAINNET_RPC_URL']);
  const built = await s.buildTransfer(connection, data.network, op.source_address, op.address, BigInt(data.amount));
  const { error: e } = await supabaseAdmin.from('solana_operations').update({ blockhash: built.tx.recentBlockhash ?? null, last_valid_height: built.lastValidHeight }).eq('id', op.id).eq('status', 'pending');
  if (e) throw new Error('Could not prepare deposit');
  return { id: op.id, transaction: built.tx.serialize({ requireAllSignatures: false, verifySignatures: false }).toString('base64'), networkFeeLamports: built.networkFeeLamports };
});

export const submitDeposit = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator((d) => z.object({ id: z.string().uuid(), signed: z.string().max(4000), unsigned: z.string().max(4000) }).parse(d)).handler(async ({ data, context }) => {
  const s = await import('./solana/backend.server');
  await s.rateLimit(context.userId, 'money');
  const op = await s.owned(data.id, context.userId);
  if (op.kind !== 'deposit' || op.status !== 'pending') throw new Error('Deposit already submitted');
  await s.validateSignedTransfer(op, data.signed, data.unsigned);
  const connection = await s.rpc(op.network as 'devnet' | 'mainnet-beta', process.env[op.network === 'devnet' ? 'SOLANA_DEVNET_RPC_URL' : 'SOLANA_MAINNET_RPC_URL']);
  const signature = await s.recordAndSubmit(op, data.signed, connection);
  return { signature, status: await s.reconcile({ ...op, signature, signed_transaction: data.signed, status: 'confirming' }, connection) };
});

export const refreshOperation = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator((d) => z.object({ id: z.string().uuid() }).parse(d)).handler(async ({ data, context }) => {
  const s = await import('./solana/backend.server');
  await s.rateLimit(context.userId, 'read');
  const op = await s.owned(data.id, context.userId);
  const connection = await s.rpc(op.network as 'devnet' | 'mainnet-beta', process.env[op.network === 'devnet' ? 'SOLANA_DEVNET_RPC_URL' : 'SOLANA_MAINNET_RPC_URL']);
  return { status: await s.reconcile(op, connection) };
});

export const requestWithdrawal = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator((d) => request.extend({ address: addressSchema }).parse(d)).handler(async ({ data, context }) => {
  const s = await import('./solana/backend.server');
  const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
  await s.rateLimit(context.userId, 'money');
  const c = await s.config(data.network);
  s.requireFinancial(data.network, c.authorization_complete, c.withdrawals_enabled, process.env['SOLANA_MAINNET_FINANCIAL_ENABLED'] === 'true');
  const { data: op, error } = await supabaseAdmin.rpc('solana_request', { _uid: context.userId, _network: data.network, _kind: 'withdrawal', _amount: Number(data.amount), _address: data.address, _key: data.key });
  if (error || !op) throw new Error(error?.message ?? 'Withdrawal unavailable');
  return { id: op.id, status: op.status };
});

export const predictWithUsdc = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator((d) => network.extend({ market: z.string().uuid(), side: z.boolean(), amount: unitsSchema, key: z.string().uuid() }).parse(d)).handler(async ({ data, context }) => {
  const s = await import('./solana/backend.server');
  const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
  await s.rateLimit(context.userId, 'money');
  const c = await s.config(data.network);
  s.requireFinancial(data.network, c.authorization_complete, c.predictions_enabled, process.env['SOLANA_MAINNET_FINANCIAL_ENABLED'] === 'true');
  const { data: id, error } = await supabaseAdmin.rpc('usdc_place_prediction', { _uid: context.userId, _market: data.market, _side: data.side, _units: Number(data.amount), _network: data.network, _key: data.key });
  if (error) throw new Error(error.message);
  return { id };
});

export const approveAndSendWithdrawal = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator((d) => z.object({ id: z.string().uuid() }).parse(d)).handler(async ({ data, context }) => {
  const s = await import('./solana/backend.server');
  const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
  const { error: approval } = await context.supabase.rpc('solana_approve_withdrawal', { _id: data.id });
  if (approval) throw new Error(approval.message);
  const { data: op } = await supabaseAdmin.from('solana_operations').select('*').eq('id', data.id).single();
  if (!op) throw new Error('Withdrawal missing');
  const signer = process.env['SOLANA_SIGNER_URL'], token = process.env['SOLANA_SIGNER_TOKEN'];
  if (!signer || !token) return { status: 'pending', message: 'Approved. The secure signer is not configured yet.' };
  const n = op.network as 'devnet' | 'mainnet-beta';
  const c = await s.config(n);
  s.requireFinancial(n, c.authorization_complete, c.withdrawals_enabled, process.env['SOLANA_MAINNET_FINANCIAL_ENABLED'] === 'true');
  const connection = await s.rpc(n, process.env[n === 'devnet' ? 'SOLANA_DEVNET_RPC_URL' : 'SOLANA_MAINNET_RPC_URL']);
  const net = BigInt(op.amount_units) - BigInt(op.fee_units);
  const built = await s.buildTransfer(connection, n, op.source_address, op.address, net);
  const unsigned = built.tx.serialize({ requireAllSignatures: false, verifySignatures: false }).toString('base64');
  await supabaseAdmin.from('solana_operations').update({ blockhash: built.tx.recentBlockhash ?? null, last_valid_height: built.lastValidHeight }).eq('id', op.id).eq('status', 'pending');
  const response = await fetch(signer, { method: 'POST', headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json', 'idempotency-key': op.id }, body: JSON.stringify({ operationId: op.id, network: n, transaction: unsigned }), signal: AbortSignal.timeout(20_000) });
  if (!response.ok) throw new Error('Secure signer rejected the request');
  const signed = z.object({ transaction: z.string().max(4000) }).parse(await response.json()).transaction;
  const current = { ...op, blockhash: built.tx.recentBlockhash ?? null, last_valid_height: built.lastValidHeight };
  await s.validateSignedTransfer(current, signed, unsigned);
  const signature = await s.recordAndSubmit(current, signed, connection);
  return { status: 'confirming', signature };
});
