import { createHash, timingSafeEqual } from 'node:crypto';
import type { RequestHandler } from 'express';
import { VENDOR_HEADERS } from '@cq/contract';
import { sendError } from '../http/send-error.js';

const sha256 = (value: string): Buffer => createHash('sha256').update(value).digest();

/**
 * Rejects any request without a valid `api-key` header before the body is processed.
 *
 * Both values are hashed to the same length and compared with timingSafeEqual, so the response
 * time does not reveal how much of a guessed key was correct. Missing and wrong keys get the same
 * response, so a caller can't tell which one happened.
 */
export const requireApiKey = (expectedKey: string): RequestHandler => {
  const expectedDigest = sha256(expectedKey);

  return (req, res, next) => {
    const provided = req.get(VENDOR_HEADERS.apiKey);
    const isValid =
      typeof provided === 'string' &&
      provided.length > 0 &&
      timingSafeEqual(sha256(provided), expectedDigest);

    if (!isValid) {
      req.log.warn(
        { hasApiKey: Boolean(provided) },
        'Rejected request with missing or invalid api-key',
      );
      sendError(res, 401, 'UNAUTHORIZED', 'A valid api-key header is required');
      return;
    }
    next();
  };
};
