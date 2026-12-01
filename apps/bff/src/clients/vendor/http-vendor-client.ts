import { setTimeout as sleep } from 'node:timers/promises';
import type { Logger } from 'pino';
import {
  VENDOR_HEADERS,
  vendorQuoteResponseSchema,
  type VendorQuoteRequest,
  type VendorQuoteResponse,
} from '@cq/contract';
import { VendorError, type VendorCallContext, type VendorClient } from './vendor-client.js';

export interface HttpVendorClientOptions {
  baseUrl: string;
  apiKey: string;
  /** Per attempt. */
  timeoutMs: number;
  /** Extra attempts after the first, for retryable failures only. */
  maxRetries: number;
  /** Backoff before retry n is retryBaseMs * 2^n plus up to retryBaseMs of jitter. */
  retryBaseMs: number;
  logger: Logger;
  fetchFn?: typeof fetch;
  sleepFn?: (ms: number) => Promise<void>;
  random?: () => number;
}

const QUOTES_PATH = '/v1/commission-quotes';

const isTimeout = (error: unknown): boolean =>
  error instanceof Error && (error.name === 'TimeoutError' || error.name === 'AbortError');

const kindForStatus = (status: number): VendorError['kind'] => {
  if (status === 401 || status === 403) return 'unauthorized';
  if (status === 429 || status >= 500) return 'unavailable';
  return 'rejected';
};

/**
 * Calls the vendor over HTTP with:
 * - the api-key added server-side (it never reaches the browser),
 * - a timeout per attempt,
 * - bounded retries with exponential backoff and jitter, only for transient failures,
 * - an Idempotency-Key reused across retries so a retry can't create a duplicate quote,
 * - runtime validation of the response, because a third party is untrusted input.
 */
export class HttpVendorClient implements VendorClient {
  private readonly url: string;
  private readonly fetchFn: typeof fetch;
  private readonly sleepFn: (ms: number) => Promise<void>;
  private readonly random: () => number;

  constructor(private readonly options: HttpVendorClientOptions) {
    this.url = new URL(QUOTES_PATH, options.baseUrl).toString();
    this.fetchFn = options.fetchFn ?? fetch;
    this.sleepFn = options.sleepFn ?? ((ms) => sleep(ms));
    this.random = options.random ?? Math.random;
  }

  async createQuote(
    request: VendorQuoteRequest,
    context: VendorCallContext,
  ): Promise<VendorQuoteResponse> {
    const { maxRetries, logger } = this.options;

    for (let attempt = 0; ; attempt++) {
      try {
        return await this.attempt(request, context);
      } catch (error) {
        const vendorError =
          error instanceof VendorError
            ? error
            : new VendorError('network', 'Unexpected error calling vendor', { cause: error });

        if (!vendorError.retryable || attempt >= maxRetries) {
          throw vendorError;
        }

        const delayMs = this.backoffDelay(attempt);
        logger.warn(
          { attempt: attempt + 1, kind: vendorError.kind, status: vendorError.status, delayMs },
          'Vendor call failed, retrying',
        );
        await this.sleepFn(delayMs);
      }
    }
  }

  private backoffDelay(attempt: number): number {
    const base = this.options.retryBaseMs;
    return base * 2 ** attempt + Math.floor(this.random() * base);
  }

  private async attempt(
    request: VendorQuoteRequest,
    context: VendorCallContext,
  ): Promise<VendorQuoteResponse> {
    const headers: Record<string, string> = {
      'content-type': 'application/json',
      accept: 'application/json',
      [VENDOR_HEADERS.apiKey]: this.options.apiKey,
      [VENDOR_HEADERS.idempotencyKey]: context.idempotencyKey,
      [VENDOR_HEADERS.correlationId]: context.correlationId,
    };
    if (context.mockScenario) {
      headers[VENDOR_HEADERS.mockScenario] = context.mockScenario;
    }

    // One signal covers both waiting for headers and reading the body.
    const signal = AbortSignal.timeout(this.options.timeoutMs);

    let response: Response;
    try {
      response = await this.fetchFn(this.url, {
        method: 'POST',
        headers,
        body: JSON.stringify(request),
        signal,
      });
    } catch (error) {
      throw isTimeout(error)
        ? new VendorError('timeout', `Vendor did not respond within ${this.options.timeoutMs}ms`, {
            cause: error,
          })
        : new VendorError('network', 'Could not reach vendor', { cause: error });
    }

    if (!response.ok) {
      // Drain the body so the connection can be reused; its content is not trusted or needed.
      await response.body?.cancel().catch(() => undefined);
      throw new VendorError(kindForStatus(response.status), `Vendor responded ${response.status}`, {
        status: response.status,
      });
    }

    let body: unknown;
    try {
      body = await response.json();
    } catch (error) {
      if (isTimeout(error)) {
        throw new VendorError('timeout', 'Vendor response body timed out', { cause: error });
      }
      throw new VendorError('invalid-response', 'Vendor returned invalid JSON', { cause: error });
    }

    const parsed = vendorQuoteResponseSchema.safeParse(body);
    if (!parsed.success) {
      throw new VendorError('invalid-response', 'Vendor response does not match the contract', {
        cause: parsed.error,
      });
    }
    return parsed.data;
  }
}
