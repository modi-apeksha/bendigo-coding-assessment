import type { ErrorCode } from '@cq/contract';

/** Codes the client adds on top of the BFF's codes. */
export type ClientErrorCode = 'NETWORK_ERROR' | 'UNEXPECTED_RESPONSE';

/** A failed quote request, normalised so the UI only deals with one error type. */
export class ApiError extends Error {
  readonly code: ErrorCode | ClientErrorCode;
  readonly status: number | undefined;
  readonly correlationId: string | undefined;
  readonly fieldErrors: Record<string, string> | undefined;

  constructor(
    code: ErrorCode | ClientErrorCode,
    message: string,
    details: {
      status?: number | undefined;
      correlationId?: string | undefined;
      fieldErrors?: Record<string, string> | undefined;
    } = {},
  ) {
    super(message);
    this.name = 'ApiError';
    this.code = code;
    this.status = details.status;
    this.correlationId = details.correlationId;
    this.fieldErrors = details.fieldErrors;
  }
}
