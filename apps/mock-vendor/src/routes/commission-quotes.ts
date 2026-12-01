import { Router } from 'express';
import type { VendorQuoteRequest } from '@cq/contract';
import { calculateCommission } from '../domain/commission.js';

/**
 * POST /v1/commission-quotes
 *
 * By the time a request reaches here it has passed the api-key check, the OpenAPI request
 * validation and the network simulation, so the body matches the contract.
 */
export const commissionQuotesRouter = (generateId: () => string): Router => {
  const router = Router();

  router.post('/', (req, res) => {
    const quote = calculateCommission(req.body as VendorQuoteRequest, generateId);
    req.log.info(
      { quoteId: quote.quoteId, commissionRate: quote.commissionRate },
      'Quote calculated',
    );
    res.status(200).json(quote);
  });

  return router;
};
