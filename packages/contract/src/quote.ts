import { z } from 'zod';

/**
 * The BFF's own API contract: what the web app sends to `POST /api/quotes` and gets back.
 *
 * It mirrors the vendor contract today, but is deliberately a separate definition so a change in
 * the vendor's payload is absorbed in the BFF and does not ripple into the UI.
 *
 * The same schema validates the form in the browser and the request in the BFF, so the rules can
 * never disagree.
 */

export const RISK_BANDS = ['LOW', 'MEDIUM', 'HIGH'] as const;
export type RiskBand = (typeof RISK_BANDS)[number];

/** Business limits. Assumed for this exercise; in a real app these come from the product owner. */
export const LOAN_LIMITS = {
  minAmount: 1_000,
  maxAmount: 10_000_000,
  minTermMonths: 1,
  maxTermMonths: 360,
} as const;

const hasAtMostTwoDecimals = (value: number): boolean =>
  Math.abs(value * 100 - Math.round(value * 100)) < 1e-6;

export const quoteRequestSchema = z
  .object({
    loanAmount: z
      .number({ error: 'Enter the loan amount as a number' })
      .min(LOAN_LIMITS.minAmount, {
        error: `Loan amount must be at least $${LOAN_LIMITS.minAmount.toLocaleString('en-AU')}`,
      })
      .max(LOAN_LIMITS.maxAmount, {
        error: `Loan amount must be no more than $${LOAN_LIMITS.maxAmount.toLocaleString('en-AU')}`,
      })
      .refine(hasAtMostTwoDecimals, { error: 'Loan amount can have at most 2 decimal places' }),
    loanTermInMonths: z
      .number({ error: 'Enter the loan term in months' })
      .int({ error: 'Loan term must be a whole number of months' })
      .min(LOAN_LIMITS.minTermMonths, {
        error: `Loan term must be at least ${LOAN_LIMITS.minTermMonths} month`,
      })
      .max(LOAN_LIMITS.maxTermMonths, {
        error: `Loan term must be no more than ${LOAN_LIMITS.maxTermMonths} months`,
      }),
    riskBand: z.enum(RISK_BANDS, { error: 'Choose a risk band' }),
  })
  // Unknown fields are dropped rather than forwarded to the vendor.
  .strip();

export type QuoteRequest = z.infer<typeof quoteRequestSchema>;

export const quoteResponseSchema = z.object({
  quoteId: z.string().min(1),
  commissionRate: z.number().min(0).max(1),
  totalCommission: z.number().min(0),
});

export type QuoteResponse = z.infer<typeof quoteResponseSchema>;
