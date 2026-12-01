import { describe, expect, it } from 'vitest';
import { quoteRequestSchema } from './quote.js';

const valid = { loanAmount: 350_000, loanTermInMonths: 360, riskBand: 'MEDIUM' };

const firstMessage = (input: unknown): string | undefined => {
  const result = quoteRequestSchema.safeParse(input);
  return result.success ? undefined : result.error.issues[0]?.message;
};

describe('quoteRequestSchema', () => {
  it('accepts a valid request', () => {
    expect(quoteRequestSchema.parse(valid)).toEqual(valid);
  });

  it.each([
    ['missing amount', { loanAmount: undefined }, 'Enter the loan amount as a number'],
    [
      'NaN amount (empty form field)',
      { loanAmount: Number.NaN },
      'Enter the loan amount as a number',
    ],
    ['string amount', { loanAmount: '1000' }, 'Enter the loan amount as a number'],
    ['Infinity', { loanAmount: Number.POSITIVE_INFINITY }, 'Enter the loan amount as a number'],
    ['negative amount', { loanAmount: -5_000 }, 'Loan amount must be at least $1,000'],
    ['zero amount', { loanAmount: 0 }, 'Loan amount must be at least $1,000'],
    [
      'amount over the limit',
      { loanAmount: 10_000_000.01 },
      'Loan amount must be no more than $10,000,000',
    ],
    [
      '3 decimal places',
      { loanAmount: 1_000.123 },
      'Loan amount can have at most 2 decimal places',
    ],
    ['decimal term', { loanTermInMonths: 12.5 }, 'Loan term must be a whole number of months'],
    ['zero term', { loanTermInMonths: 0 }, 'Loan term must be at least 1 month'],
    ['term over the limit', { loanTermInMonths: 361 }, 'Loan term must be no more than 360 months'],
    ['lowercase band', { riskBand: 'low' }, 'Choose a risk band'],
    ['unknown band', { riskBand: 'EXTREME' }, 'Choose a risk band'],
    ['empty band', { riskBand: '' }, 'Choose a risk band'],
  ])('rejects %s', (_name, override, message) => {
    expect(firstMessage({ ...valid, ...override })).toBe(message);
  });
});
