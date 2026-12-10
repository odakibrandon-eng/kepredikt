import { describe, expect, it } from 'vitest';
import { predictionAmount, predictionTotal } from './prediction-money';

const token = { currency: 'USDC', stake: 99, potential_payout: 999, stake_units: '1000001', payout_units: '2000002', network: 'devnet' };
describe('Prediction money display', () => {
  it('uses authoritative USDC units instead of legacy amounts', () => expect(predictionAmount(token, 'stake')).toBe('1.000001 USDC (Devnet)'));
  it('uses exact payout units', () => expect(predictionAmount(token, 'payout')).toBe('2.000002 USDC (Devnet)'));
  it('keeps KES and USDC totals separate', () => {
    const total = predictionTotal([token, { ...token, currency: 'KES', stake: 100, potential_payout: 200 }], 'stake');
    expect(total).toContain('100');
    expect(total).toContain('1.000001 USDC');
    expect(total).not.toContain('199');
  });
  it('does not mix Devnet and Mainnet totals', () => expect(predictionTotal([token, { ...token, network: 'mainnet-beta' }], 'stake').match(/1\.000001 USDC/g)).toHaveLength(2));
});