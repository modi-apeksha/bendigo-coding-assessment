import type { Response } from 'express';
import type { VendorErrorResponse } from '@cq/contract';

/** Sends an error in the vendor's agreed `{ error: { code, message } }` shape. */
export const sendError = (res: Response, status: number, code: string, message: string): void => {
  const body: VendorErrorResponse = { error: { code, message } };
  res.status(status).json(body);
};
