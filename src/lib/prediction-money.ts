import { kes } from './format';
import { usdc } from './solana/core';

type Money = { currency: string; stake: number; potential_payout: number; stake_units: string | null; payout_units: string | null; network: string | null };
export function predictionAmount(p: Money, kind: 'stake' | 'payout'): string {
  if (p.currency === 'USDC') {
    const units = kind === 'stake' ? p.stake_units : p.payout_units;
    return units === null ? 'USDC amount unavailable' : `${usdc(units)}${p.network === 'devnet' ? ' (Devnet)' : ''}`;
  }
  return kes(kind === 'stake' ? p.stake : p.potential_payout);
}

export function predictionTotal(rows: Money[], kind: 'stake' | 'payout' | 'profit'): string {
  let kesTotal = 0;
  const totals = new Map<string, bigint>();
  for (const p of rows) {
    if (p.currency === 'USDC') {
      const stake = BigInt(p.stake_units ?? '0'), payout = BigInt(p.payout_units ?? '0');
      const network = p.network ?? 'unknown';
      totals.set(network, (totals.get(network) ?? 0n) + (kind === 'stake' ? stake : kind === 'payout' ? payout : payout - stake));
    } else {
      kesTotal += kind === 'stake' ? p.stake : kind === 'payout' ? p.potential_payout : p.potential_payout - p.stake;
    }
  }
  return [kes(kesTotal), ...Array.from(totals, ([network, units]) => `${usdc(units)}${network === 'devnet' ? ' (Devnet)' : network === 'unknown' ? ' (Unknown network)' : ''}`)].join(' · ');
}