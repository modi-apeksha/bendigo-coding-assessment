import { pino } from 'pino';
import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';
import type { VendorQuoteRequest } from '@cq/contract';
import { createApp, REDACTED_PATHS } from './app.js';
import {
  VendorError,
  type VendorCallContext,
  type VendorClient,
} from './clients/vendor/vendor-client.js';
import { loadConfig, type BffConfig } from './config.js';

const API_KEY = 'super-secret-vendor-key-123';
const quote = {
  quoteId: '3f2b8c1e-4d5a-4b6c-8d7e-9f0a1b2c3d4e',
  commissionRate: 0.0075,
  totalCommission: 2625,
};
const validBody = { loanAmount: 350_000, loanTermInMonths: 360, riskBand: 'MEDIUM' };

const baseEnv = {
  VENDOR_BASE_URL: 'http://vendor.test',
  VENDOR_API_KEY: API_KEY,
  LOG_LEVEL: 'silent',
};

const buildApp = (
  createQuote: VendorClient['createQuote'] = () => Promise.resolve(quote),
  env: Record<string, string> = {},
) => {
  const vendorClient = { createQuote: vi.fn(createQuote) };
  const config: BffConfig = loadConfig({ ...baseEnv, ...env });
  const app = createApp({ config, vendorClient, logger: pino({ level: 'silent' }) });
  return { app, vendorClient };
};

const postQuote = (app: ReturnType<typeof buildApp>['app'], body: unknown = validBody) =>
  request(app)
    .post('/api/quotes')
    .send(body as object);

describe('POST /api/quotes', () => {
  it('returns the quote from the vendor', async () => {
    const { app, vendorClient } = buildApp();
    const res = await postQuote(app);

    expect(res.status).toBe(200);
    expect(res.body).toEqual(quote);
    const [sentRequest, sentContext] = vendorClient.createQuote.mock.calls[0]! as [
      VendorQuoteRequest,
      VendorCallContext,
    ];
    expect(sentRequest).toEqual(validBody);
    expect(sentContext.idempotencyKey).toMatch(/^[0-9a-f-]{36}$/);
  });

  it('returns field errors for invalid input and does not call the vendor', async () => {
    const { app, vendorClient } = buildApp();
    const res = await postQuote(app, { loanAmount: -1, loanTermInMonths: 1.5, riskBand: 'low' });

    expect(res.status).toBe(400);
    expect(res.body.error).toMatchObject({
      code: 'VALIDATION_ERROR',
      fieldErrors: {
        loanAmount: 'Loan amount must be at least $1,000',
        loanTermInMonths: 'Loan term must be a whole number of months',
        riskBand: 'Choose a risk band',
      },
    });
    expect(vendorClient.createQuote).not.toHaveBeenCalled();
  });

  it('rejects a non-JSON body as a validation error', async () => {
    const { app } = buildApp();
    const res = await request(app).post('/api/quotes').type('form').send('loanAmount=1000');
    expect(res.status).toBe(400);
  });

  // timeout, unavailable and invalid-response are covered end to end in tests/api/bff; these
  // vendor failures can't be forced from outside, so they're checked here with a fake client.
  it.each([
    ['network', 502, 'QUOTE_SERVICE_ERROR'],
    ['rejected', 502, 'QUOTE_SERVICE_ERROR'],
    ['unauthorized', 500, 'INTERNAL_ERROR'],
  ] as const)('maps a vendor %s to %i %s', async (kind, status, code) => {
    const { app } = buildApp(() => Promise.reject(new VendorError(kind, 'boom')));
    const res = await postQuote(app);

    expect(res.status).toBe(status);
    expect(res.body.error.code).toBe(code);
    expect(res.body.error.message).not.toContain('boom');
    expect(res.body.error.correlationId).toBe(res.headers['x-correlation-id']);
  });

  it('hides unexpected errors behind a generic message', async () => {
    const { app } = buildApp(() => Promise.reject(new Error('db password is hunter2')));
    const res = await postQuote(app);
    expect(res.status).toBe(500);
    expect(res.body.error.code).toBe('INTERNAL_ERROR');
    expect(res.text).not.toContain('hunter2');
  });
});

describe('correlation id', () => {
  it('reuses a well-formed incoming id and passes it to the vendor', async () => {
    const { app, vendorClient } = buildApp();
    const res = await postQuote(app).set('x-correlation-id', 'abc-12345678');
    expect(res.headers['x-correlation-id']).toBe('abc-12345678');
    expect(vendorClient.createQuote.mock.calls[0]![1].correlationId).toBe('abc-12345678');
  });

  it('replaces a malformed incoming id', async () => {
    const { app } = buildApp();
    const res = await postQuote(app).set('x-correlation-id', '<script>');
    expect(res.headers['x-correlation-id']).not.toBe('<script>');
  });
});

describe('mock scenario pass-through', () => {
  it('drops the header when not allowed', async () => {
    const { app, vendorClient } = buildApp(undefined, { ALLOW_MOCK_SCENARIOS: 'false' });
    await postQuote(app).set('x-mock-scenario', 'timeout');
    expect(vendorClient.createQuote.mock.calls[0]![1].mockScenario).toBeUndefined();
  });

  it('drops unknown scenario names', async () => {
    const { app, vendorClient } = buildApp(undefined, { ALLOW_MOCK_SCENARIOS: 'true' });
    await postQuote(app).set('x-mock-scenario', 'drop-tables');
    expect(vendorClient.createQuote.mock.calls[0]![1].mockScenario).toBeUndefined();
  });
});

describe('platform behaviour', () => {
  it('rate limits per client', async () => {
    const { app } = buildApp(undefined, { RATE_LIMIT_PER_MINUTE: '2' });
    await postQuote(app);
    await postQuote(app);
    const res = await postQuote(app);
    expect(res.status).toBe(429);
    expect(res.body.error.code).toBe('RATE_LIMITED');
  });
});

describe('configuration', () => {
  it('refuses to start without the vendor api key', () => {
    expect(() => loadConfig({ VENDOR_BASE_URL: 'http://vendor.test' })).toThrow(
      /VENDOR_API_KEY is required/,
    );
  });

  it('refuses mock scenarios in production', () => {
    expect(() =>
      loadConfig({ ...baseEnv, NODE_ENV: 'production', ALLOW_MOCK_SCENARIOS: 'true' }),
    ).toThrow(/must not be enabled in production/);
  });

  it('refuses an invalid vendor URL', () => {
    expect(() => loadConfig({ ...baseEnv, VENDOR_BASE_URL: 'not a url' })).toThrow(
      /VENDOR_BASE_URL must be a valid URL/,
    );
  });
});

describe('logging', () => {
  it('never writes credentials, headers or loan values to the logs', async () => {
    const lines: string[] = [];
    const logger = pino({ redact: REDACTED_PATHS }, { write: (line: string) => lines.push(line) });
    const config = loadConfig({ ...baseEnv, LOG_LEVEL: 'info' });
    const vendorClient = { createQuote: vi.fn(() => Promise.resolve(quote)) };
    const app = createApp({ config, vendorClient, logger });

    await postQuote(app).set('cookie', 'session=secret-session').set('authorization', 'Bearer t');

    const output = lines.join('');
    expect(output).toContain('request completed');
    expect(output).not.toContain('secret-session');
    expect(output).not.toContain('Bearer');
    expect(output).not.toContain('"headers"');
    expect(output).not.toContain('350000');
  });
});
