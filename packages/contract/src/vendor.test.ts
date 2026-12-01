import { describe, expect, it } from 'vitest';
import { vendorQuoteResponseSchema } from './vendor.js';

const quote = {
  quoteId: '3f2b8c1e-4d5a-4b6c-8d7e-9f0a1b2c3d4e',
  commissionRate: 0.0075,
  totalCommission: 2625,
};

describe('vendorQuoteResponseSchema', () => {
  it('accepts a response that matches the contract', () => {
    expect(vendorQuoteResponseSchema.parse(quote)).toEqual(quote);
  });

  it.each([
    ['missing quoteId', { ...quote, quoteId: undefined }],
    ['empty quoteId', { ...quote, quoteId: '' }],
    ['rate as a string', { ...quote, commissionRate: '0.75%' }],
    ['rate over 100%', { ...quote, commissionRate: 1.5 }],
    ['negative commission', { ...quote, totalCommission: -1 }],
  ])('rejects a %s', (_name, body) => {
    expect(vendorQuoteResponseSchema.safeParse(body).success).toBe(false);
  });
});
