import {
  ERROR_CODES,
  errorBodySchema,
  quoteResponseSchema,
  type ErrorCode,
  type QuoteRequest,
  type QuoteResponse,
} from '@cq/contract';
import { ApiError } from './api-error';

export const QUOTES_ENDPOINT = '/api/quotes';
const CORRELATION_HEADER = 'x-correlation-id';

const KNOWN_CODES = new Set<string>(Object.values(ERROR_CODES));

const readJson = async (response: Response): Promise<unknown> => {
  try {
    return await response.json();
  } catch {
    return undefined;
  }
};

/**
 * Calls our BFF (never the vendor directly: the vendor api-key must stay on the server).
 * Every failure becomes an ApiError with a code the UI knows how to explain.
 */
export const createQuote = async (request: QuoteRequest): Promise<QuoteResponse> => {
  const url = new URL(QUOTES_ENDPOINT, window.location.origin);

  let response: Response;
  try {
    response = await fetch(url, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(request),
    });
  } catch {
    throw new ApiError('NETWORK_ERROR', 'Could not reach the server');
  }

  const correlationId = response.headers.get(CORRELATION_HEADER) ?? undefined;
  const body = await readJson(response);

  if (!response.ok) {
    const parsed = errorBodySchema.safeParse(body);
    if (parsed.success) {
      const { code, message, fieldErrors } = parsed.data.error;
      throw new ApiError(
        KNOWN_CODES.has(code) ? (code as ErrorCode) : 'UNEXPECTED_RESPONSE',
        message,
        {
          status: response.status,
          correlationId: parsed.data.error.correlationId ?? correlationId,
          fieldErrors,
        },
      );
    }
    throw new ApiError('UNEXPECTED_RESPONSE', `Request failed with ${response.status}`, {
      status: response.status,
      correlationId,
    });
  }

  const quote = quoteResponseSchema.safeParse(body);
  if (!quote.success) {
    throw new ApiError('UNEXPECTED_RESPONSE', 'The quote response was not in the expected format', {
      status: response.status,
      correlationId,
    });
  }
  return quote.data;
};
