import { HttpResponse, http } from 'msw';
import { describe, expect, it } from 'vitest';
import { QUOTES_URL, server, setupMswServer } from '../../../test/msw-server';
import { createQuote } from './quote-api';

setupMswServer();

const request = { loanAmount: 350_000, loanTermInMonths: 360, riskBand: 'MEDIUM' as const };
const quote = { quoteId: 'q-1', commissionRate: 0.0075, totalCommission: 2625 };

describe('createQuote', () => {
  it('posts the loan details to the BFF and returns the quote', async () => {
    let sentBody: unknown;
    server.use(
      http.post(QUOTES_URL, async ({ request: req }) => {
        sentBody = await req.json();
        return HttpResponse.json(quote);
      }),
    );

    await expect(createQuote(request)).resolves.toEqual(quote);
    expect(sentBody).toEqual(request);
  });

  it('turns a BFF error body into an ApiError with code and reference', async () => {
    server.use(
      http.post(QUOTES_URL, () =>
        HttpResponse.json(
          { error: { code: 'QUOTE_SERVICE_TIMEOUT', message: 'slow', correlationId: 'ref-1' } },
          { status: 504 },
        ),
      ),
    );

    await expect(createQuote(request)).rejects.toMatchObject({
      code: 'QUOTE_SERVICE_TIMEOUT',
      status: 504,
      correlationId: 'ref-1',
    });
  });

  it('keeps field errors for validation failures', async () => {
    server.use(
      http.post(QUOTES_URL, () =>
        HttpResponse.json(
          {
            error: {
              code: 'VALIDATION_ERROR',
              message: 'bad',
              fieldErrors: { loanAmount: 'Too small' },
            },
          },
          { status: 400 },
        ),
      ),
    );

    await expect(createQuote(request)).rejects.toMatchObject({
      code: 'VALIDATION_ERROR',
      fieldErrors: { loanAmount: 'Too small' },
    });
  });

  it('treats an unknown error code as unexpected', async () => {
    server.use(
      http.post(QUOTES_URL, () =>
        HttpResponse.json({ error: { code: 'TEAPOT', message: 'x' } }, { status: 418 }),
      ),
    );
    await expect(createQuote(request)).rejects.toMatchObject({ code: 'UNEXPECTED_RESPONSE' });
  });

  it('handles a non-JSON error page (e.g. from a proxy) using the correlation header', async () => {
    server.use(
      http.post(
        QUOTES_URL,
        () =>
          new HttpResponse('<html>Bad Gateway</html>', {
            status: 502,
            headers: { 'x-correlation-id': 'ref-2' },
          }),
      ),
    );
    await expect(createQuote(request)).rejects.toMatchObject({
      code: 'UNEXPECTED_RESPONSE',
      status: 502,
      correlationId: 'ref-2',
    });
  });

  it('reports a network error when the BFF is unreachable', async () => {
    server.use(http.post(QUOTES_URL, () => HttpResponse.error()));
    await expect(createQuote(request)).rejects.toMatchObject({ code: 'NETWORK_ERROR' });
  });

  it('rejects a success response that is not a quote', async () => {
    server.use(http.post(QUOTES_URL, () => HttpResponse.json({ hello: 'world' })));
    await expect(createQuote(request)).rejects.toMatchObject({ code: 'UNEXPECTED_RESPONSE' });
  });
});
