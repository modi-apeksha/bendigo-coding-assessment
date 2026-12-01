import { expect, test } from '../../helper/api-client';
import { URLS } from '../../helper/env';
import { PRICED_LOANS, QUOTE_ID_PATTERN, VALID_LOAN } from '../../helper/test-data';

/**
 * Functional tests for the mock vendor API, called directly the way the BFF calls it:
 * POST /v1/commission-quotes with an api-key. Proves the agreed contract and the api-key rules.
 * Forced scenarios, malformed JSON and 404s are unit tests in apps/mock-vendor/src/app.test.ts.
 */
const QUOTES = `${URLS.vendor}/v1/commission-quotes`;
const IDEMPOTENCY_KEY = '7d0f3c2a-5b1e-4c8d-9a6f-2e4b8c1d0f3a';

test.describe('Vendor POST /v1/commission-quotes: api-key security', () => {
  test('rejects a request with no api-key', async ({ api }) => {
    const res = await api.post(QUOTES, VALID_LOAN);

    expect(res.status).toBe(401);
    expect(res.body).toEqual({
      error: { code: 'UNAUTHORIZED', message: 'A valid api-key header is required' },
    });
  });

  test('rejects a wrong api-key with the same response as a missing one', async ({ api }) => {
    const missing = await api.post(QUOTES, VALID_LOAN);
    const wrong = await api.post(QUOTES, VALID_LOAN, { 'api-key': 'not-the-right-key' });

    expect(wrong.status).toBe(401);
    expect(wrong.body).toEqual(missing.body);
  });
});

test.describe('Vendor POST /v1/commission-quotes: agreed contract', () => {
  for (const loan of PRICED_LOANS) {
    test(`prices the ${loan.name}`, async ({ api, vendorKey }) => {
      const res = await api.post(QUOTES, loan.request, {
        'api-key': vendorKey,
        'Idempotency-Key': IDEMPOTENCY_KEY,
      });

      expect(res.status).toBe(200);
      expect(res.body).toEqual({
        quoteId: expect.stringMatching(QUOTE_ID_PATTERN),
        commissionRate: loan.commissionRate,
        totalCommission: loan.totalCommission,
      });
    });
  }

  const invalidBodies = [
    { name: 'a missing field', body: { loanAmount: 1000, riskBand: 'LOW' } },
    { name: 'an unknown risk band', body: { ...VALID_LOAN, riskBand: 'EXTREME' } },
    { name: 'a part-month term', body: { ...VALID_LOAN, loanTermInMonths: 1.5 } },
    { name: 'a negative amount', body: { ...VALID_LOAN, loanAmount: -1 } },
    { name: 'a field not in the contract', body: { ...VALID_LOAN, extra: 'x' } },
  ];
  for (const c of invalidBodies) {
    test(`rejects a body with ${c.name}`, async ({ api, vendorKey }) => {
      const res = await api.post(QUOTES, c.body, { 'api-key': vendorKey });

      expect(res.status).toBe(400);
      expect(res.body).toMatchObject({ error: { code: 'INVALID_REQUEST' } });
    });
  }
});
