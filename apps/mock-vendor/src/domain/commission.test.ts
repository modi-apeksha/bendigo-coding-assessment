import { describe, expect, it } from 'vitest';
import { calculateCommission } from './commission.js';

const id = (): string => 'quote-1';

describe('calculateCommission', () => {
  it.each([
    ['LOW', 0.005, 1_750],
    ['MEDIUM', 0.0075, 2_625],
    ['HIGH', 0.01, 3_500],
  ] as const)('applies the %s band rate', (riskBand, rate, total) => {
    const quote = calculateCommission({ loanAmount: 350_000, loanTermInMonths: 360, riskBand }, id);
    expect(quote).toEqual({ quoteId: 'quote-1', commissionRate: rate, totalCommission: total });
  });

  it('rounds to the nearest cent, half up', () => {
    // 1,000.10 x 0.75% = 7.50075 -> 7.50 ; 1,000.70 x 0.75% = 7.50525 -> 7.51
    expect(
      calculateCommission({ loanAmount: 1_000.1, loanTermInMonths: 12, riskBand: 'MEDIUM' }, id)
        .totalCommission,
    ).toBe(7.5);
    expect(
      calculateCommission({ loanAmount: 1_000.7, loanTermInMonths: 12, riskBand: 'MEDIUM' }, id)
        .totalCommission,
    ).toBe(7.51);
  });

  it('avoids floating-point drift on cent amounts', () => {
    // 0.1 + 0.2 style issues: 1,234,567.89 x 1% must be exactly 12,345.68
    expect(
      calculateCommission({ loanAmount: 1_234_567.89, loanTermInMonths: 12, riskBand: 'HIGH' }, id)
        .totalCommission,
    ).toBe(12_345.68);
  });

  it('handles the largest allowed loan without losing precision', () => {
    expect(
      calculateCommission({ loanAmount: 10_000_000, loanTermInMonths: 360, riskBand: 'HIGH' }, id)
        .totalCommission,
    ).toBe(100_000);
  });
});
