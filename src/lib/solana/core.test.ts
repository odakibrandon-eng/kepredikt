import { describe, expect, it } from 'vitest';
import { mainnetAllowed, payoutUnits, toUnits, usdc } from './core';
describe('USDC money rules', () => {
  it('uses six-decimal integer base units', () => expect(toUnits('12.345678')).toBe(12_345_678n));
  it('rejects more than six decimals', () => expect(() => toUnits('1.0000001')).toThrow());
  it('formats exact units without floating point', () => expect(usdc(1_000_001n)).toBe('1.000001 USDC'));
  it('floors payouts in base units', () => expect(payoutUnits(1_000_001n, 192n)).toBe(1_920_001n));
  it('keeps mainnet disabled until authorized and flagged', () => { expect(mainnetAllowed('mainnet-beta', true, false)).toBe(false); expect(mainnetAllowed('mainnet-beta', false, true)).toBe(false); expect(mainnetAllowed('mainnet-beta', true, true)).toBe(true); });
});
