import { randomUUID } from 'node:crypto';
import { setTimeout as sleep } from 'node:timers/promises';
import express, { type ErrorRequestHandler, type Express } from 'express';
import * as OpenApiValidator from 'express-openapi-validator';
import { pino, type Logger } from 'pino';
import { pinoHttp } from 'pino-http';
import { VENDOR_HEADERS } from '@cq/contract';
import type { MockVendorConfig } from './config.js';
import { sendError } from './http/send-error.js';
import { requireApiKey } from './middleware/require-api-key.js';
import { commissionQuotesRouter } from './routes/commission-quotes.js';
import { simulateConditions } from './scenarios/simulate-conditions.js';

export interface AppDependencies {
  config: MockVendorConfig;
  logger?: Logger;
  random?: () => number;
  sleep?: (ms: number) => Promise<void>;
  generateId?: () => string;
}

/** Never write credentials to logs. */
export const REDACTED_PATHS = [
  `req.headers["${VENDOR_HEADERS.apiKey}"]`,
  'req.headers.authorization',
  'req.headers.cookie',
];

/**
 * Log only what's needed to trace a request: no headers or bodies. The api-key and cookies are
 * also redacted (REDACTED_PATHS) in case headers are ever logged.
 */
const LOG_SERIALIZERS = {
  req: (req: { id: unknown; method: string; url: string }) => ({
    id: req.id,
    method: req.method,
    url: req.url,
  }),
  res: (res: { statusCode: number }) => ({ statusCode: res.statusCode }),
};

interface HttpError {
  status?: number;
  message?: string;
}

const errorHandler: ErrorRequestHandler = (err: HttpError, req, res, _next) => {
  const status = err.status ?? 500;
  if (status >= 400 && status < 500) {
    // Includes malformed JSON (express.json) and OpenAPI request validation failures.
    sendError(res, status === 415 ? 415 : 400, 'INVALID_REQUEST', err.message ?? 'Invalid request');
    return;
  }
  req.log.error({ err }, 'Unhandled error');
  sendError(res, 500, 'VENDOR_ERROR', 'Unexpected vendor error');
};

/**
 * Builds the mock vendor app. Dependencies are injected so tests can control randomness,
 * time and ids.
 */
export const createApp = ({
  config,
  logger = pino({ level: config.LOG_LEVEL, redact: REDACTED_PATHS }),
  random = Math.random,
  sleep: sleepFn = (ms) => sleep(ms),
  generateId = randomUUID,
}: AppDependencies): Express => {
  const app = express();
  app.disable('x-powered-by');

  app.use(
    pinoHttp({
      logger,
      serializers: LOG_SERIALIZERS,
      genReqId: (req) => req.headers[VENDOR_HEADERS.correlationId]?.toString() ?? randomUUID(),
    }),
  );

  app.get('/health', (_req, res) => {
    res.json({ status: 'ok' });
  });

  app.use(express.json({ limit: '10kb' }));

  // 1. Authenticate before doing any work on the request.
  app.use('/v1', requireApiKey(config.VENDOR_API_KEY));

  // 2. Enforce the agreed contract on every request and response.
  app.use(
    OpenApiValidator.middleware({
      apiSpec: config.OPENAPI_SPEC_PATH,
      validateRequests: true,
      validateResponses: true,
      validateSecurity: false, // handled by requireApiKey above
      ignoreUndocumented: true,
    }),
  );

  // 3. Mimic real network conditions, then 4. calculate the quote.
  app.use(
    '/v1/commission-quotes',
    simulateConditions({
      failureRate: config.FAILURE_RATE,
      latencyMaxMs: config.LATENCY_MAX_MS,
      timeoutDelayMs: config.TIMEOUT_DELAY_MS,
      scenariosEnabled: config.MOCK_SCENARIOS_ENABLED,
      random,
      sleep: sleepFn,
    }),
    commissionQuotesRouter(generateId),
  );

  app.use((_req, res) => {
    sendError(res, 404, 'NOT_FOUND', 'Route not found');
  });
  app.use(errorHandler);

  return app;
};
