import { getWallets } from '@wallet-standard/app';
import type { Wallet, WalletAccount } from '@wallet-standard/base';
export type WalletChoice = { name: string; icon: string; wallet: Wallet };
export function solanaWallets(): WalletChoice[] {
  return getWallets().get().filter((w) => w.chains.some((c) => c.startsWith('solana:')) && 'standard:connect' in w.features && 'solana:signMessage' in w.features && 'solana:signTransaction' in w.features).map((wallet) => ({ name: wallet.name, icon: wallet.icon, wallet }));
}
export function onWalletsChanged(cb: () => void) { const w = getWallets(); const a = w.on('register', cb), b = w.on('unregister', cb); return () => { a(); b(); }; }
export async function connect(wallet: Wallet) {
  const f = wallet.features['standard:connect'] as { connect: () => Promise<{ accounts: readonly WalletAccount[] }> };
  return (await f.connect()).accounts.find((a) => a.chains.some((c) => c.startsWith('solana:'))) ?? null;
}
export async function disconnect(wallet: Wallet) { const f = wallet.features['standard:disconnect'] as { disconnect?: () => Promise<void> } | undefined; await f?.disconnect?.(); }
export function onAccountChange(wallet: Wallet, cb: (accounts: readonly WalletAccount[]) => void) {
  const f = wallet.features['standard:events'] as { on?: (e: 'change', l: (p: { accounts?: readonly WalletAccount[] }) => void) => () => void } | undefined;
  return f?.on?.('change', (p) => { if (p.accounts) cb(p.accounts); }) ?? (() => undefined);
}
export async function signMessage(wallet: Wallet, account: WalletAccount, message: string) {
  const f = wallet.features['solana:signMessage'] as { signMessage: (...i: { account: WalletAccount; message: Uint8Array }[]) => Promise<{ signature: Uint8Array }[]> };
  const r = await f.signMessage({ account, message: new TextEncoder().encode(message) });
  if (!r[0]) throw new Error('No signature returned');
  return r[0].signature;
}
export async function signTransaction(wallet: Wallet, account: WalletAccount, transaction: Uint8Array, chain: string) {
  const f = wallet.features['solana:signTransaction'] as { signTransaction: (...i: { account: WalletAccount; transaction: Uint8Array; chain: string }[]) => Promise<{ signedTransaction: Uint8Array }[]> };
  const r = await f.signTransaction({ account, transaction, chain });
  if (!r[0]) throw new Error('No signed transaction returned');
  return r[0].signedTransaction;
}
