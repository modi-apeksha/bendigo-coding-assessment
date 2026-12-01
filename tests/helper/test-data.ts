/**
 * Shared loan cases for the functional tests. Expected values come from the agreed commission
 * rates (LOW 0.50%, MEDIUM 0.75%, HIGH 1.00%) and limits in packages/contract/src/quote.ts.
 */

export const VALID_LOAN = { loanAmount: 350_000, loanTermInMonths: 360, riskBand: 'MEDIUM' };

export const QUOTE_ID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/** One accepted request per risk band, plus the smallest and largest allowed loans. */
export const PRICED_LOANS = [
  {
    name: 'LOW risk band',
    request: { loanAmount: 350_000, loanTermInMonths: 360, riskBand: 'LOW' },
    commissionRate: 0.005,
    totalCommission: 1750,
  },
  {
    name: 'MEDIUM risk band',
    request: { loanAmount: 350_000, loanTermInMonths: 360, riskBand: 'MEDIUM' },
    commissionRate: 0.0075,
    totalCommission: 2625,
  },
  {
    name: 'HIGH risk band',
    request: { loanAmount: 350_000, loanTermInMonths: 360, riskBand: 'HIGH' },
    commissionRate: 0.01,
    totalCommission: 3500,
  },
  {
    name: 'smallest allowed loan ($1,000 over 1 month)',
    request: { loanAmount: 1000, loanTermInMonths: 1, riskBand: 'LOW' },
    commissionRate: 0.005,
    totalCommission: 5,
  },
  {
    name: 'largest allowed loan ($10,000,000 over 360 months)',
    request: { loanAmount: 10_000_000, loanTermInMonths: 360, riskBand: 'MEDIUM' },
    commissionRate: 0.0075,
    totalCommission: 75_000,
  },
  {
    name: 'amount with cents, rounded half up to the cent',
    request: { loanAmount: 1234.56, loanTermInMonths: 12, riskBand: 'MEDIUM' },
    commissionRate: 0.0075,
    totalCommission: 9.26,
  },
] as const;

/** Requests the BFF must reject, with the field message the user will see for each. */
export const INVALID_LOANS = [
  {
    name: 'empty body',
    request: {},
    fieldErrors: {
      loanAmount: 'Enter the loan amount as a number',
      loanTermInMonths: 'Enter the loan term in months',
      riskBand: 'Choose a risk band',
    },
  },
  {
    name: 'negative amount, part-month term, unknown risk band',
    request: { loanAmount: -100, loanTermInMonths: 12.5, riskBand: 'EXTREME' },
    fieldErrors: {
      loanAmount: 'Loan amount must be at least $1,000',
      loanTermInMonths: 'Loan term must be a whole number of months',
      riskBand: 'Choose a risk band',
    },
  },
  {
    name: 'just over both limits',
    request: { loanAmount: 10_000_000.01, loanTermInMonths: 361, riskBand: 'LOW' },
    fieldErrors: {
      loanAmount: 'Loan amount must be no more than $10,000,000',
      loanTermInMonths: 'Loan term must be no more than 360 months',
    },
  },
  {
    name: 'amount with three decimal places',
    request: { loanAmount: 1000.005, loanTermInMonths: 12, riskBand: 'LOW' },
    fieldErrors: { loanAmount: 'Loan amount can have at most 2 decimal places' },
  },
  {
    name: 'amount sent as text',
    request: { loanAmount: '350,000', loanTermInMonths: 360, riskBand: 'HIGH' },
    fieldErrors: { loanAmount: 'Enter the loan amount as a number' },
  },
] as const;
