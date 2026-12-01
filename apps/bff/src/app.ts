import { randomUUID } from 'node:crypto';
import cors from 'cors';
import express, { type Express } from 'express';
import { rateLimit } from 'express-rate-limit';
import helmet from 'helmet';
import { pino, type Logger } from 'pino';
import { pinoHttp } from 'pino-http';
import { ERROR_CODES, VENDOR_HEADERS } from '@cq/contract';
import { HttpVendorClient } from './clients/vendor/http-vendor-client.js';
import type { VendorClient } from './clients/vendor/vendor-client.js';
import type { BffConfig } from './config.js';
import { sendError } from './http/errors.js';
import { errorHandler } from './middleware/error-handler.js';
import { quotesRouter } from './routes/quotes.js';

export interface AppDependencies {
  config: BffConfig;
  logger?: Logger;
  /** Injected in tests; defaults to the real HTTP client. */
  vendorClient?: VendorClient;
}

/** Never write credentials to logs, even at debug level. */
export const REDACTED_PATHS = [
  `req.headers["${VENDOR_HEADERS.apiKey}"]`,
  'req.headers.authorization',
  'req.headers.cookie',
  'res.headers["set-cookie"]',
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

const CORRELATION_ID_PATTERN = /^[A-Za-z0-9-]{8,64}$/;

export const createApp = ({ config, logger, vendorClient }: AppDependencies): Express => {
  const log = logger ?? pino({ level: config.LOG_LEVEL, redact: REDACTED_PATHS });
  const client =
    vendorClient ??
    new HttpVendorClient({
      baseUrl: config.VENDOR_BASE_URL,
      apiKey: config.VENDOR_API_KEY,
      timeoutMs: config.VENDOR_TIMEOUT_MS,
      maxRetries: config.VENDOR_MAX_RETRIES,
      retryBaseMs: config.VENDOR_RETRY_BASE_MS,
      logger: log.child({ component: 'vendor-client' }),
    });

  const app = express();
  app.disable('x-powered-by');

  app.use(
    pinoHttp({
      logger: log,
      serializers: LOG_SERIALIZERS,
      // Reuse a well-formed incoming correlation id, otherwise create one. Echo it back so
      // a staff member can quote it to support.
      genReqId: (req, res) => {
        const incoming = req.headers[VENDOR_HEADERS.correlationId]?.toString();
        const id = incoming && CORRELATION_ID_PATTERN.test(incoming) ? incoming : randomUUID();
        res.setHeader(VENDOR_HEADERS.correlationId, id);
        return id;
      },
    }),
  );
  app.use((req, res, next) => {
    res.locals.correlationId = req.id;
    next();
  });

  app.use(helmet());
  app.use(
    cors({
      origin: config.CORS_ORIGIN,
      methods: ['POST'],
      allowedHeaders: ['content-type', VENDOR_HEADERS.correlationId, VENDOR_HEADERS.mockScenario],
      exposedHeaders: [VENDOR_HEADERS.correlationId],
    }),
  );

  app.get('/health', (_req, res) => {
    res.json({ status: 'ok' });
  });

  app.use(
    '/api',
    rateLimit({
      windowMs: 60_000,
      limit: config.RATE_LIMIT_PER_MINUTE,
      standardHeaders: 'draft-8',
      legacyHeaders: false,
      handler: (_req, res) =>
        sendError(res, 429, ERROR_CODES.RATE_LIMITED, 'Too many requests. Please wait a moment.'),
    }),
    express.json({ limit: '10kb' }),
  );

  app.use(
    '/api/quotes',
    quotesRouter({ vendorClient: client, allowMockScenarios: config.ALLOW_MOCK_SCENARIOS }),
  );

  app.use((_req, res) => {
    sendError(res, 404, ERROR_CODES.NOT_FOUND, 'Route not found.');
  });
  app.use(errorHandler);

  return app;
};
