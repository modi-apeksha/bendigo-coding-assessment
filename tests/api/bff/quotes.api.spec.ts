import { expect, test } from '../../helper/api-client';
import { TEST_API_KEY, URLS } from '../../helper/env';
import { INVALID_LOANS, PRICED_LOANS, QUOTE_ID_PATTERN, VALID_LOAN } from '../../helper/test-data';

/**
 * Functional tests for the BFF API the web app uses: POST /api/quotes. Real HTTP against the
 * running BFF and mock vendor. Each call's request and response are attached to the report.
 */
const QUOTES = `${URLS.bff}/api/quotes`;
const scenario = (name: string) => ({ 'x-mock-scenario': name });

test.describe('BFF POST /api/quotes: successful quotes', () => {
  for (const loan of PRICED_LOANS) {
    test(`returns a quote for the ${loan.name}`, async ({ api }) => {
      const res = await api.post(QUOTES, loan.request, scenario('success'));

      expect(res.status).toBe(200);
      expect(res.body).toEqual({
        quoteId: expect.stringMatching(QUOTE_ID_PATTERN),
        commissionRate: loan.commissionRate,
        totalCommission: loan.totalCommission,
      });
      expect(res.headers['x-correlation-id']).toBeTruthy();
    });
  }

  test('gives each request its own quote id', async ({ api }) => {
    const first = await api.post(QUOTES, VALID_LOAN, scenario('success'));
    const second = await api.post(QUOTES, VALID_LOAN, scenario('success'));

    expect(first.body).not.toEqual(second.body);
  });

  test('drops unknown fields instead of forwarding them to the vendor', async ({ api }) => {
    // The vendor rejects unknown fields with a 400, so a 200 proves the BFF stripped them.
    const res = await api.post(
      QUOTES,
      { ...VALID_LOAN, apiKey: 'injected', notes: 'extra' },
      scenario('success'),
    );

    expect(res.status).toBe(200);
  });

  test('echoes a caller-supplied correlation id', async ({ api }) => {
    const res = await api.post(QUOTES, VALID_LOAN, {
      ...scenario('success'),
      'x-correlation-id': 'functional-test-0001',
    });

    expect(res.headers['x-correlation-id']).toBe('functional-test-0001');
  });

  test('never exposes the vendor api-key', async ({ api }) => {
    const res = await api.post(QUOTES, VALID_LOAN, scenario('success'));

    expect(res.text).not.toContain(TEST_API_KEY);
    expect(JSON.stringify(res.headers)).not.toContain(TEST_API_KEY);
    expect(res.headers['api-key']).toBeUndefined();
  });
});

test.describe('BFF POST /api/quotes: invalid input (400 VALIDATION_ERROR)', () => {
  for (const loan of INVALID_LOANS) {
    test(`rejects ${loan.name}`, async ({ api }) => {
      const res = await api.post(QUOTES, loan.request);

      expect(res.status).toBe(400);
      expect(res.body).toEqual({
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Some loan details are invalid.',
          correlationId: res.headers['x-correlation-id'],
          fieldErrors: loan.fieldErrors,
        },
      });
    });
  }

  test('rejects malformed JSON', async ({ api }) => {
    const res = await api.send({
      method: 'POST',
      url: QUOTES,
      headers: { 'content-type': 'application/json' },
      rawBody: '{"loanAmount": 350000,',
    });

    expect(res.status).toBe(400);
    expect(res.body).toMatchObject({
      error: { code: 'VALIDATION_ERROR', message: 'Request body must be valid JSON.' },
    });
  });

  test('rejects a body over 10 KB', async ({ api }) => {
    const res = await api.post(QUOTES, { ...VALID_LOAN, padding: 'x'.repeat(11 * 1024) });

    expect(res.status).toBe(413);
  });
});

test.describe('BFF POST /api/quotes: vendor failures are mapped, not passed through', () => {
  const cases = [
    {
      scenario: 'server-error',
      status: 502,
      code: 'QUOTE_SERVICE_ERROR',
      message: 'The quote service is unavailable.',
    },
    {
      scenario: 'unavailable',
      status: 502,
      code: 'QUOTE_SERVICE_ERROR',
      message: 'The quote service is unavailable.',
    },
    {
      scenario: 'malformed-response',
      status: 502,
      code: 'QUOTE_SERVICE_ERROR',
      message: 'The quote service is unavailable.',
    },
    {
      scenario: 'timeout',
      status: 504,
      code: 'QUOTE_SERVICE_TIMEOUT',
      message: 'The quote service took too long to respond.',
    },
  ] as const;

  for (const c of cases) {
    test(`vendor ${c.scenario} → ${c.status} ${c.code}`, async ({ api }) => {
      const res = await api.post(QUOTES, VALID_LOAN, scenario(c.scenario));

      expect(res.status).toBe(c.status);
      expect(res.body).toEqual({
        error: {
          code: c.code,
          message: c.message,
          correlationId: res.headers['x-correlation-id'],
        },
      });
      // Vendor internals (its codes and messages) never reach the browser.
      expect(res.text).not.toMatch(/VENDOR_|Simulated/);
    });
  }
});

test.describe('BFF: routing and HTTP hardening', () => {
  test('GET /api/quotes is not a route', async ({ api }) => {
    const res = await api.send({ method: 'GET', url: QUOTES });

    expect(res.status).toBe(404);
    expect(res.body).toMatchObject({ error: { code: 'NOT_FOUND' } });
  });

  test('sets security headers and hides the framework', async ({ api }) => {
    const res = await api.post(QUOTES, VALID_LOAN, scenario('success'));

    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['content-security-policy']).toContain("default-src 'self'");
    expect(res.headers['x-powered-by']).toBeUndefined();
  });

  test('allows CORS only from the web app origin', async ({ api }) => {
    const preflight = (origin: string) =>
      api.send({
        method: 'OPTIONS',
        url: QUOTES,
        headers: { origin, 'access-control-request-method': 'POST' },
      });

    expect((await preflight(URLS.web)).headers['access-control-allow-origin']).toBe(URLS.web);
    expect(
      (await preflight('https://evil.example')).headers['access-control-allow-origin'],
    ).not.toBe('https://evil.example');
  });
});
