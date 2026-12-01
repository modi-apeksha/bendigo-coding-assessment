import { z } from 'zod';
import type { components } from './generated/vendor-api.js';

/**
 * Types for the third-party vendor API, generated from contracts/vendor-commission-quote.openapi.yaml.
 * Run `npm run generate` after changing the OpenAPI file.
 */
export type VendorQuoteRequest = components['schemas']['CommissionQuoteRequest'];
export type VendorQuoteResponse = components['schemas']['CommissionQuoteResponse'];
export type VendorErrorResponse = components['schemas']['ErrorResponse'];

/** Header names agreed with the vendor. */
export const VENDOR_HEADERS = {
  apiKey: 'api-key',
  idempotencyKey: 'Idempotency-Key',
  correlationId: 'x-correlation-id',
  /** Non-production only: forces a mock vendor scenario. See .claude/docs/mock-scenarios.md. */
  mockScenario: 'x-mock-scenario',
} as const;

export const MOCK_SCENARIOS = [
  'success',
  'server-error',
  'unavailable',
  'timeout',
  'malformed-response',
] as const;
export type MockScenario = (typeof MOCK_SCENARIOS)[number];

/**
 * Runtime check of the vendor response. A third party is untrusted input: a response that does not
 * match the contract is treated as a vendor error instead of being passed on to the UI.
 */
export const vendorQuoteResponseSchema = z.object({
  quoteId: z.string().min(1),
  commissionRate: z.number().min(0).max(1),
  totalCommission: z.number().min(0),
});

// Compile-time guard: if the OpenAPI file changes and the generated types no longer match this
// schema, `npm run typecheck` fails instead of the mismatch surfacing at runtime.
type Equals<A, B> =
  (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2 ? true : false;
const vendorSchemaMatchesContract: Equals<
  z.infer<typeof vendorQuoteResponseSchema>,
  VendorQuoteResponse
> = true;
void vendorSchemaMatchesContract;
