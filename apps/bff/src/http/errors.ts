import type { Response } from 'express';
import { ERROR_CODES, type ErrorBody, type ErrorCode } from '@cq/contract';
import type { VendorError } from '../clients/vendor/vendor-client.js';

/** Sends the BFF's standard error body. Messages are safe to show; details stay in the logs. */
export const sendError = (
  res: Response,
  status: number,
  code: ErrorCode,
  message: string,
  fieldErrors?: Record<string, string>,
): void => {
  const body: ErrorBody = {
    error: {
      code,
      message,
      correlationId: res.locals.correlationId as string | undefined,
      ...(fieldErrors ? { fieldErrors } : {}),
    },
  };
  res.status(status).json(body);
};

export interface MappedError {
  status: number;
  code: ErrorCode;
  message: string;
  /** Whether this points at a problem on our side that someone should be alerted about. */
  isOurFault: boolean;
}

/** Translates a vendor failure into what the web app should see. */
export const mapVendorError = (error: VendorError): MappedError => {
  switch (error.kind) {
    case 'timeout':
      return {
        status: 504,
        code: ERROR_CODES.QUOTE_SERVICE_TIMEOUT,
        message: 'The quote service took too long to respond.',
        isOurFault: false,
      };
    case 'unauthorized':
      // Our key is wrong or expired. The user can't fix this, so don't hint at auth details.
      return {
        status: 500,
        code: ERROR_CODES.INTERNAL_ERROR,
        message: 'Something went wrong on our side.',
        isOurFault: true,
      };
    case 'rejected':
      return {
        status: 502,
        code: ERROR_CODES.QUOTE_SERVICE_ERROR,
        message: 'The quote service could not process this request.',
        isOurFault: true,
      };
    case 'network':
    case 'unavailable':
    case 'invalid-response':
      return {
        status: 502,
        code: ERROR_CODES.QUOTE_SERVICE_ERROR,
        message: 'The quote service is unavailable.',
        isOurFault: false,
      };
  }
};
