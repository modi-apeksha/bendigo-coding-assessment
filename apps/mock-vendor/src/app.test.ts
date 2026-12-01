import { pino } from 'pino';
import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';
import { createApp, REDACTED_PATHS } from './app.js';
import { loadConfig } from './config.js';

const API_KEY = 'test-api-key-0123456789';
const QUOTE_ID = '3f2b8c1e-4d5a-4b6c-8d7e-9f0a1b2c3d4e';
const validBody = { loanAmount: 350_000, loanTermInMonths: 360, riskBand: 'MEDIUM' };

interface Options {
  failureRate?: number;
  scenariosEnabled?: boolean;
  random?: () => number;
}

const buildApp = ({
  failureRate = 0,
  scenariosEnabled = true,
  random = () => 0.99,
}: Options = {}) => {
  const sleep = vi.fn((_ms: number) => Promise.resolve());
  const config = loadConfig({
    VENDOR_API_KEY: API_KEY,
    FAILURE_RATE: String(failureRate),
    LATENCY_MAX_MS: '0',
    TIMEOUT_DELAY_MS: '10000',
    MOCK_SCENARIOS_ENABLED: String(scenariosEnabled),
  });
  const app = createApp({
    config,
    logger: pino({ level: 'silent' }),
    random,
    sleep,
    generateId: () => QUOTE_ID,
  });
  return { app, sleep };
};

const postQuote = (app: ReturnType<typeof buildApp>['app'], body: unknown = validBody) =>
  request(app)
    .post('/v1/commission-quotes')
    .set('api-key', API_KEY)
    .send(body as object);

describe('mock vendor: contract', () => {
  // Request and response contract checks over HTTP are in tests/api/mock-vendor.

  it('validates its own responses too, so the mock cannot drift from the contract', async () => {
    const config = loadConfig({ VENDOR_API_KEY: API_KEY, FAILURE_RATE: '0', LATENCY_MAX_MS: '0' });
    const app = createApp({
      config,
      logger: pino({ level: 'silent' }),
      generateId: () => 'not-a-uuid',
    });
    const res = await postQuote(app);
    expect(res.status).toBe(500);
  });
});

describe('mock vendor: random failures', () => {
  it('fails with 500 when the random draw is under the failure rate', async () => {
    // draws: latency, failure check (0.1 < 0.2 -> fail), status pick (0.1 < 0.5 -> 500)
    const { app } = buildApp({ failureRate: 0.2, random: () => 0.1 });
    const res = await postQuote(app);
    expect(res.status).toBe(500);
    expect(res.body.error.code).toBe('VENDOR_ERROR');
  });

  it('fails with 503 on the other branch', async () => {
    const draws = [0, 0.1, 0.9];
    const { app } = buildApp({ failureRate: 0.2, random: () => draws.shift() ?? 0.99 });
    const res = await postQuote(app);
    expect(res.status).toBe(503);
    expect(res.body.error.code).toBe('VENDOR_UNAVAILABLE');
  });

  it('succeeds when the random draw is over the failure rate', async () => {
    const { app } = buildApp({ failureRate: 0.2, random: () => 0.5 });
    expect((await postQuote(app)).status).toBe(200);
  });
});

describe('mock vendor: api-key', () => {
  // Missing and wrong keys are covered over HTTP in tests/api/mock-vendor. These check the order of
  // the middleware: the key is checked before the body or a forced scenario is looked at.
  it('checks the api-key before validating the body', async () => {
    const { app } = buildApp();
    const res = await request(app).post('/v1/commission-quotes').send({ junk: true });
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHORIZED');
  });

  it('requires the api-key even for a forced scenario', async () => {
    const { app } = buildApp();
    const res = await request(app)
      .post('/v1/commission-quotes')
      .set('x-mock-scenario', 'success')
      .send(validBody);
    expect(res.status).toBe(401);
  });

  it('leaves the health check open', async () => {
    const { app } = buildApp();
    const res = await request(app).get('/health');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'ok' });
  });
});

describe('mock vendor: forced scenarios (x-mock-scenario)', () => {
  // The BFF API tests and e2e tests use these scenarios through the whole stack; this checks each
  // one directly, with no real waiting.
  it.each([
    { scenario: 'server-error', status: 500, code: 'VENDOR_ERROR' },
    { scenario: 'unavailable', status: 503, code: 'VENDOR_UNAVAILABLE' },
  ])('$scenario -> $status $code', async ({ scenario, status, code }) => {
    const { app } = buildApp();
    const res = await postQuote(app).set('x-mock-scenario', scenario);
    expect(res.status).toBe(status);
    expect(res.body.error.code).toBe(code);
  });

  it('malformed-response -> 200 with a body that is not valid JSON', async () => {
    const { app } = buildApp();
    const res = await postQuote(app)
      .set('x-mock-scenario', 'malformed-response')
      .buffer(true)
      .parse((response, callback) => {
        let text = '';
        response.on('data', (chunk: Buffer) => (text += chunk.toString()));
        response.on('end', () => callback(null, text));
      });
    expect(res.status).toBe(200);
    expect(() => JSON.parse(res.body as string) as unknown).toThrow();
  });

  it('timeout -> waits the configured delay, then answers', async () => {
    const { app, sleep } = buildApp();
    const res = await postQuote(app).set('x-mock-scenario', 'timeout');
    expect(sleep).toHaveBeenCalledWith(10_000);
    expect(res.status).toBe(200);
  });

  it('rejects an unknown scenario name', async () => {
    const { app } = buildApp();
    const res = await postQuote(app).set('x-mock-scenario', 'explode');
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('INVALID_SCENARIO');
  });

  it('a forced success skips the random failure', async () => {
    const { app } = buildApp({ failureRate: 1 });
    const res = await postQuote(app).set('x-mock-scenario', 'success');
    expect(res.status).toBe(200);
  });

  it('ignores the header when scenarios are disabled', async () => {
    const { app } = buildApp({ scenariosEnabled: false });
    const res = await postQuote(app).set('x-mock-scenario', 'server-error');
    expect(res.status).toBe(200);
  });
});

describe('mock vendor: malformed requests', () => {
  it('rejects malformed JSON with INVALID_REQUEST', async () => {
    const { app } = buildApp();
    const res = await request(app)
      .post('/v1/commission-quotes')
      .set('api-key', API_KEY)
      .set('content-type', 'application/json')
      .send('{"loanAmount":');
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('INVALID_REQUEST');
  });

  it('returns 404 for an unknown route', async () => {
    const { app } = buildApp();
    const res = await request(app).get('/v1/unknown').set('api-key', API_KEY);
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('NOT_FOUND');
  });
});

describe('mock vendor: logging', () => {
  it('never writes the api-key, headers or body to the logs', async () => {
    const lines: string[] = [];
    const logger = pino({ redact: REDACTED_PATHS }, { write: (line: string) => lines.push(line) });
    const config = loadConfig({ VENDOR_API_KEY: API_KEY, FAILURE_RATE: '0', LATENCY_MAX_MS: '0' });
    const app = createApp({ config, logger, generateId: () => QUOTE_ID });

    await postQuote(app);

    const output = lines.join('');
    expect(output).toContain('request completed');
    expect(output).not.toContain(API_KEY);
    expect(output).not.toContain('"headers"');
    expect(output).not.toContain('350000');
  });
});

describe('mock vendor: configuration', () => {
  it('refuses to start without an api key', () => {
    expect(() => loadConfig({})).toThrow(/VENDOR_API_KEY is required/);
  });

  it('refuses a short api key', () => {
    expect(() => loadConfig({ VENDOR_API_KEY: 'short' })).toThrow(/at least 16 characters/);
  });
});
