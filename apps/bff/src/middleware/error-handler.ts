import type { ErrorRequestHandler } from 'express';
import { ERROR_CODES } from '@cq/contract';
import { VendorError } from '../clients/vendor/vendor-client.js';
import { mapVendorError, sendError } from '../http/errors.js';

interface HttpError {
  status?: number;
  type?: string;
}

/**
 * Last stop for errors. Users get a safe message and a correlation id; the logs get the detail.
 * Stack traces are never sent to the client.
 */
export const errorHandler: ErrorRequestHandler = (err: unknown, req, res, _next) => {
  if (err instanceof VendorError) {
    const mapped = mapVendorError(err);
    const log = mapped.isOurFault ? req.log.error.bind(req.log) : req.log.warn.bind(req.log);
    log({ kind: err.kind, vendorStatus: err.status, err }, 'Quote request failed at vendor');
    sendError(res, mapped.status, mapped.code, mapped.message);
    return;
  }

  const httpError = err as HttpError;
  if (httpError.type === 'entity.parse.failed') {
    sendError(res, 400, ERROR_CODES.VALIDATION_ERROR, 'Request body must be valid JSON.');
    return;
  }
  if (httpError.type === 'entity.too.large') {
    sendError(res, 413, ERROR_CODES.VALIDATION_ERROR, 'Request body is too large.');
    return;
  }

  req.log.error({ err }, 'Unhandled error');
  sendError(res, 500, ERROR_CODES.INTERNAL_ERROR, 'Something went wrong on our side.');
};
