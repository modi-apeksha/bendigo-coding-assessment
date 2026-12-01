import type { MockScenario, VendorQuoteRequest, VendorQuoteResponse } from '@cq/contract';

export interface VendorCallContext {
  correlationId: string;
  /** Same key on every retry of one user request, so the vendor can de-duplicate. */
  idempotencyKey: string;
  /** Non-production only. */
  mockScenario?: MockScenario;
}

/**
 * The port the rest of the BFF depends on. Swapping the mock for the real vendor, or wrapping
 * this with a cache or circuit breaker, means a new implementation, not changes to routes.
 */
export interface VendorClient {
  createQuote(
    request: VendorQuoteRequest,
    context: VendorCallContext,
  ): Promise<VendorQuoteResponse>;
}

export type VendorErrorKind =
  /** No response within the timeout. */
  | 'timeout'
  /** Connection refused / reset / DNS failure. */
  | 'network'
  /** 429 or 5xx: the vendor is struggling, worth retrying. */
  | 'unavailable'
  /** 401/403: our api-key is wrong. A configuration problem on our side. */
  | 'unauthorized'
  /** Other 4xx: we sent something the vendor rejected. A bug or contract mismatch. */
  | 'rejected'
  /** 2xx with a body that is not valid JSON or does not match the contract. */
  | 'invalid-response';

const RETRYABLE: ReadonlySet<VendorErrorKind> = new Set(['timeout', 'network', 'unavailable']);

export class VendorError extends Error {
  readonly kind: VendorErrorKind;
  readonly status: number | undefined;

  constructor(
    kind: VendorErrorKind,
    message: string,
    options: { status?: number; cause?: unknown } = {},
  ) {
    super(message, { cause: options.cause });
    this.name = 'VendorError';
    this.kind = kind;
    this.status = options.status;
  }

  get retryable(): boolean {
    return RETRYABLE.has(this.kind);
  }
}
