import { randomUUID } from 'node:crypto';
import { Router } from 'express';
import {
  ERROR_CODES,
  MOCK_SCENARIOS,
  VENDOR_HEADERS,
  quoteRequestSchema,
  type MockScenario,
  type QuoteResponse,
  type VendorQuoteResponse,
} from '@cq/contract';
import type { ZodError } from 'zod';
import type { VendorClient } from '../clients/vendor/vendor-client.js';
import { sendError } from '../http/errors.js';

export interface QuotesRouterOptions {
  vendorClient: VendorClient;
  allowMockScenarios: boolean;
}

/** First message per field, keyed by field name, for inline form errors. */
const toFieldErrors = (error: ZodError): Record<string, string> => {
  const fieldErrors: Record<string, string> = {};
  for (const issue of error.issues) {
    const field = issue.path.join('.') || 'body';
    fieldErrors[field] ??= issue.message;
  }
  return fieldErrors;
};

const readMockScenario = (value: string | undefined): MockScenario | undefined =>
  (MOCK_SCENARIOS as readonly string[]).includes(value ?? '') ? (value as MockScenario) : undefined;

/**
 * Anti-corruption layer: the UI gets the BFF's own response shape, so a vendor field rename is
 * absorbed here and not in the web app.
 */
const toQuoteResponse = (vendorQuote: VendorQuoteResponse): QuoteResponse => ({
  quoteId: vendorQuote.quoteId,
  commissionRate: vendorQuote.commissionRate,
  totalCommission: vendorQuote.totalCommission,
});

export const quotesRouter = ({ vendorClient, allowMockScenarios }: QuotesRouterOptions): Router => {
  const router = Router();

  router.post('/', async (req, res) => {
    const parsed = quoteRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      sendError(
        res,
        400,
        ERROR_CODES.VALIDATION_ERROR,
        'Some loan details are invalid.',
        toFieldErrors(parsed.error),
      );
      return;
    }

    const startedAt = performance.now();
    const vendorQuote = await vendorClient.createQuote(parsed.data, {
      correlationId: res.locals.correlationId as string,
      idempotencyKey: randomUUID(),
      mockScenario: allowMockScenarios
        ? readMockScenario(req.get(VENDOR_HEADERS.mockScenario))
        : undefined,
    });

    // Log the outcome, not the loan amount: keep financial details out of logs by default.
    req.log.info(
      {
        quoteId: vendorQuote.quoteId,
        riskBand: parsed.data.riskBand,
        durationMs: Math.round(performance.now() - startedAt),
      },
      'Quote generated',
    );
    res.status(200).json(toQuoteResponse(vendorQuote));
  });

  return router;
};
