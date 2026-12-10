import { validateStake } from './odds';
import { toUnits, usdc } from './solana/core';

export type PredictionCurrency = 'KES' | 'USDC';
export type CurrencyChoice = PredictionCurrency | 'auto';
export type UsdcFunds = { available: string; min: string; max: string; enabled: boolean };

export function validateUsdcStake(text: string, funds: UsdcFunds): string | null {
  if (!funds.enabled) return 'USDC predictions are not enabled on Solana Devnet yet.';
  let units: bigint;
  try { units = toUnits(text); } catch (error) { return error instanceof Error ? error.message : 'Invalid USDC stake'; }
  if (units < BigInt(funds.min)) return `Minimum stake is ${usdc(funds.min)}`;
  if (units > BigInt(funds.max)) return `Maximum stake is ${usdc(funds.max)}`;
  if (units > BigInt(funds.available)) return 'Not enough available platform USDC. Deposit USDC to continue.';
  return null;
}

// Auto never converts, combines balances, or spends external/locked USDC.
export function selectPredictionCurrency(choice: CurrencyChoice, kesText: string, kesBalance: number, usdcText: string, funds: UsdcFunds | null): PredictionCurrency {
  if (choice !== 'auto') return choice;
  if (!validateStake(Number(kesText), kesBalance)) return 'KES';
  if (funds && !validateUsdcStake(usdcText, funds)) return 'USDC';
  return 'KES';
}