import { HttpResponse, delay, http } from 'msw';
import { setupServer } from 'msw/node';
import { pino } from 'pino';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { HttpVendorClient } from './http-vendor-client.js';
import { VendorError } from './vendor-client.js';

const BASE_URL = 'http://vendor.test';
const URL = `${BASE_URL}/v1/commission-quotes`;
const API_KEY = 'test-api-key-0123456789';
const request = { loanAmount: 350_000, loanTermInMonths: 360, riskBand: 'MEDIUM' as const };
const context = { correlationId: 'corr-12345678', idempotencyKey: 'idem-1' };
const quote = {
  quoteId: '3f2b8c1e-4d5a-4b6c-8d7e-9f0a1b2c3d4e',
  commissionRate: 0.0075,
  totalCommission: 2625,
};

const server = setupServer();
beforeAll(() => server.listen({ onUnhandledFrame: 'error' }));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

const buildClient = (overrides: { timeoutMs?: number; maxRetries?: number } = {}) => {
  const sleepFn = vi.fn((_ms: number) => Promise.resolve());
  const client = new HttpVendorClient({
    baseUrl: BASE_URL,
    apiKey: API_KEY,
    timeoutMs: overrides.timeoutMs ?? 1_000,
    maxRetries: overrides.maxRetries ?? 2,
    retryBaseMs: 100,
    logger: pino({ level: 'silent' }),
    sleepFn,
    random: () => 0.5,
  });
  return { client, sleepFn };
};

/** Responds with each handler result in turn and records the requests it saw. */
const respondInSequence = (...responses: Array<() => Response | Promise<Response>>) => {
  const seen: Request[] = [];
  server.use(
    http.post(URL, async ({ request: req }) => {
      seen.push(req.clone());
      const next = responses[Math.min(seen.length - 1, responses.length - 1)];
      return next!();
    }),
  );
  return seen;
};

const failWith = (status: number) => () =>
  HttpResponse.json({ error: { code: 'X', message: 'x' } }, { status });

describe('HttpVendorClient', () => {
  it('sends the api-key, idempotency key and correlation id, and returns the quote', async () => {
    const seen = respondInSequence(() => HttpResponse.json(quote));
    const { client } = buildClient();

    await expect(client.createQuote(request, context)).resolves.toEqual(quote);

    const sent = seen[0]!;
    expect(sent.headers.get('api-key')).toBe(API_KEY);
    expect(sent.headers.get('idempotency-key')).toBe('idem-1');
    expect(sent.headers.get('x-correlation-id')).toBe('corr-12345678');
    expect(sent.headers.get('x-mock-scenario')).toBeNull();
    expect(await sent.json()).toEqual(request);
  });

  it('forwards a mock scenario only when given one', async () => {
    const seen = respondInSequence(() => HttpResponse.json(quote));
    const { client } = buildClient();
    await client.createQuote(request, { ...context, mockScenario: 'success' });
    expect(seen[0]!.headers.get('x-mock-scenario')).toBe('success');
  });

  it.each([500, 502, 503, 504, 429])(
    'retries a %i and succeeds, reusing the same idempotency key',
    async (status) => {
      const seen = respondInSequence(failWith(status), () => HttpResponse.json(quote));
      const { client, sleepFn } = buildClient();

      await expect(client.createQuote(request, context)).resolves.toEqual(quote);
      expect(seen).toHaveLength(2);
      expect(seen.map((r) => r.headers.get('idempotency-key'))).toEqual(['idem-1', 'idem-1']);
      expect(sleepFn).toHaveBeenCalledTimes(1);
    },
  );

  it('backs off exponentially with jitter between retries', async () => {
    respondInSequence(failWith(503));
    const { client, sleepFn } = buildClient({ maxRetries: 2 });

    await expect(client.createQuote(request, context)).rejects.toBeInstanceOf(VendorError);
    // base 100 * 2^n + floor(0.5 * 100)
    expect(sleepFn.mock.calls.map(([ms]) => ms)).toEqual([150, 250]);
  });

  it('gives up after maxRetries and reports the vendor as unavailable', async () => {
    const seen = respondInSequence(failWith(503));
    const { client } = buildClient({ maxRetries: 2 });

    const error = await client.createQuote(request, context).catch((e: unknown) => e);
    expect(error).toMatchObject({ kind: 'unavailable', status: 503 });
    expect(seen).toHaveLength(3);
  });

  it.each([
    [401, 'unauthorized'],
    [403, 'unauthorized'],
    [400, 'rejected'],
    [404, 'rejected'],
  ])('does not retry a %i (%s)', async (status, kind) => {
    const seen = respondInSequence(failWith(status));
    const { client } = buildClient();

    const error = await client.createQuote(request, context).catch((e: unknown) => e);
    expect(error).toMatchObject({ kind, status, retryable: false });
    expect(seen).toHaveLength(1);
  });

  it('times out a slow vendor and retries', async () => {
    const seen = respondInSequence(
      async () => {
        await delay(200);
        return HttpResponse.json(quote);
      },
      () => HttpResponse.json(quote),
    );
    const { client } = buildClient({ timeoutMs: 30 });

    await expect(client.createQuote(request, context)).resolves.toEqual(quote);
    expect(seen).toHaveLength(2);
  });

  it('reports a timeout when every attempt is too slow', async () => {
    respondInSequence(async () => {
      await delay(200);
      return HttpResponse.json(quote);
    });
    const { client } = buildClient({ timeoutMs: 20, maxRetries: 1 });

    await expect(client.createQuote(request, context)).rejects.toMatchObject({ kind: 'timeout' });
  });

  it('reports a network error when the vendor cannot be reached', async () => {
    respondInSequence(() => HttpResponse.error());
    const { client } = buildClient({ maxRetries: 0 });

    await expect(client.createQuote(request, context)).rejects.toMatchObject({ kind: 'network' });
  });

  it('rejects invalid JSON from the vendor without retrying', async () => {
    const seen = respondInSequence(
      () => new HttpResponse('{"quoteId":', { headers: { 'content-type': 'application/json' } }),
    );
    const { client } = buildClient();

    await expect(client.createQuote(request, context)).rejects.toMatchObject({
      kind: 'invalid-response',
    });
    expect(seen).toHaveLength(1);
  });

  it('rejects a response that does not match the contract', async () => {
    respondInSequence(() => HttpResponse.json({ quoteId: 'q', commissionRate: 'high' }));
    const { client } = buildClient();

    await expect(client.createQuote(request, context)).rejects.toMatchObject({
      kind: 'invalid-response',
    });
  });
});
