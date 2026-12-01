import { describe, expect, it } from 'vitest';
import { ERROR_CODES, errorBodySchema } from './errors.js';

describe('errorBodySchema', () => {
  it('accepts the standard error body with field errors', () => {
    const body = {
      error: {
        code: ERROR_CODES.VALIDATION_ERROR,
        message: 'Some loan details are invalid.',
        correlationId: 'abc-12345678',
        fieldErrors: { loanAmount: 'Enter the loan amount as a number' },
      },
    };
    expect(errorBodySchema.parse(body)).toEqual(body);
  });

  it('rejects a body without a code', () => {
    expect(errorBodySchema.safeParse({ error: { message: 'x' } }).success).toBe(false);
  });
});
