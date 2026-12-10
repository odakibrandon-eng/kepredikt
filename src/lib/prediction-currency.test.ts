import { describe, expect, it } from 'vitest';
import { selectPredictionCurrency, validateUsdcStake, type UsdcFunds } from './prediction-currency';

const funds: UsdcFunds = { available: '5000000', min: '1000000', max: '100000000', enabled: true };
describe('Prediction currency selection', () => {
  it('honors an explicit KES choice even with only USDC funds', () => expect(selectPredictionCurrency('KES', '100', 0, '1', funds)).toBe('KES'));
  it('honors an explicit USDC choice even with KES funds', () => expect(selectPredictionCurrency('USDC', '100', 500, '1', funds)).toBe('USDC'));
  it('automatically uses KES when its stake is covered', () => expect(selectPredictionCurrency('auto', '100', 100, '1', funds)).toBe('KES'));
  it('automatically uses USDC when KES cannot cover its stake', () => expect(selectPredictionCurrency('auto', '100', 50, '1', funds)).toBe('USDC'));
  it('never automatically selects disabled USDC', () => expect(selectPredictionCurrency('auto', '100', 0, '1', { ...funds, enabled: false })).toBe('KES'));
  it('does not combine insufficient balances', () => expect(selectPredictionCurrency('auto', '100', 50, '6', funds)).toBe('KES'));
  it('waits for verified platform balances rather than inventing USDC', () => expect(selectPredictionCurrency('auto', '100', 0, '1', null)).toBe('KES'));
  it('rejects USDC exceeding available funds', () => expect(validateUsdcStake('5.000001', funds)).toContain('Not enough'));
  it('enforces configured USDC minimum', () => expect(validateUsdcStake('0.999999', funds)).toContain('Minimum'));
  it('enforces configured USDC maximum', () => expect(validateUsdcStake('101', { ...funds, available: '200000000' })).toContain('Maximum'));
  it('rejects more than six USDC decimals', () => expect(validateUsdcStake('1.0000001', funds)).toContain('6 decimal'));
});