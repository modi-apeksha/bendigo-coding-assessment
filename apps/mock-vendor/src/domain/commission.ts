import type { RiskBand, VendorQuoteRequest, VendorQuoteResponse } from '@cq/contract';

/**
 * Commission rate per risk band, in basis points (1 bp = 0.01%).
 * These are assumed values: the real vendor owns the actual rules.
 */
export const COMMISSION_RATE_BPS: Readonly<Record<RiskBand, number>> = {
  LOW: 50, // 0.50%
  MEDIUM: 75, // 0.75%
  HIGH: 100, // 1.00%
};

const BPS_PER_UNIT = 10_000;
const CENTS_PER_DOLLAR = 100;

/**
 * Calculates the commission for a loan.
 *
 * Money is worked in integer cents so results don't pick up floating-point drift
 * (e.g. 0.1 + 0.2). Values are positive, so Math.round rounds half up.
 */
export const calculateCommission = (
  request: VendorQuoteRequest,
  generateId: () => string,
): VendorQuoteResponse => {
  const rateBps = COMMISSION_RATE_BPS[request.riskBand];
  const loanCents = Math.round(request.loanAmount * CENTS_PER_DOLLAR);
  const commissionCents = Math.round((loanCents * rateBps) / BPS_PER_UNIT);

  return {
    quoteId: generateId(),
    commissionRate: rateBps / BPS_PER_UNIT,
    totalCommission: commissionCents / CENTS_PER_DOLLAR,
  };
};
