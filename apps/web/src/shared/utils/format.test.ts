import { describe, expect, it } from 'vitest';
import { formatCurrency, formatPercent, parseNumberInput } from './format';

describe('formatCurrency', () => {
  it('formats AUD with cents and thousands separators', () => {
    expect(formatCurrency(2625)).toBe('$2,625.00');
    expect(formatCurrency(12345.678)).toBe('$12,345.68');
  });
});

describe('formatPercent', () => {
  it('formats a decimal rate as a percentage', () => {
    expect(formatPercent(0.0075)).toBe('0.75%');
    expect(formatPercent(0.01)).toBe('1.00%');
  });
});

describe('parseNumberInput', () => {
  it.each([
    ['350000', 350000],
    ['350,000', 350000],
    ['  1000.50 ', 1000.5],
    ['-5', -5],
    ['.5', 0.5],
  ])('parses %j', (raw, expected) => {
    expect(parseNumberInput(raw)).toBe(expected);
  });

  it.each(['', '   ', 'abc', '12abc', '1e5', '1.2.3', 'Infinity', null, undefined])(
    'returns NaN for %j',
    (raw) => {
      expect(parseNumberInput(raw)).toBeNaN();
    },
  );

  it('passes numbers through', () => {
    expect(parseNumberInput(42)).toBe(42);
  });
});
