import { test as base, type APIRequestContext, type TestInfo } from '@playwright/test';
import { TEST_API_KEY } from './env';

/** Headers whose values are masked in the report, matching the services' log redaction. */
const SECRET_HEADERS = new Set(['api-key', 'authorization', 'cookie']);

export interface ApiCall {
  method: 'GET' | 'POST' | 'OPTIONS';
  url: string;
  headers?: Record<string, string>;
  /** Sent as JSON unless `rawBody` is given. */
  body?: unknown;
  /** Sent exactly as written, e.g. to test malformed JSON. */
  rawBody?: string;
}

export interface ApiResult {
  status: number;
  headers: Record<string, string>;
  /** Parsed JSON, or the raw text when the body is not JSON. */
  body: unknown;
  text: string;
  durationMs: number;
}

const mask = (headers: Record<string, string>): Record<string, string> =>
  Object.fromEntries(
    Object.entries(headers).map(([name, value]) => [
      name,
      SECRET_HEADERS.has(name.toLowerCase()) ? '•••••• (redacted)' : value,
    ]),
  );

const parse = (text: string): unknown => {
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
};

/**
 * Sends one HTTP request and records it in the report: each call becomes a step named like
 * "POST /api/quotes → 200", with the full request and response attached as JSON.
 */
export class ApiClient {
  constructor(
    private readonly request: APIRequestContext,
    private readonly testInfo: TestInfo,
  ) {}

  async send(call: ApiCall): Promise<ApiResult> {
    const headers = {
      ...(call.body !== undefined && { 'content-type': 'application/json' }),
      ...call.headers,
    };
    const data = call.rawBody ?? (call.body === undefined ? undefined : JSON.stringify(call.body));
    const path = new URL(call.url).pathname;

    const startedAt = Date.now();
    const response = await this.request.fetch(call.url, {
      method: call.method,
      headers,
      ...(data !== undefined && { data }),
      failOnStatusCode: false,
      maxRetries: 0,
    });
    const text = await response.text();
    const result: ApiResult = {
      status: response.status(),
      headers: response.headers(),
      body: parse(text),
      text,
      durationMs: Date.now() - startedAt,
    };

    await base.step(`${call.method} ${path} → ${result.status}`, async () => {
      await this.testInfo.attach(`${call.method} ${path} → ${result.status}`, {
        contentType: 'application/json',
        body: JSON.stringify(
          {
            request: {
              method: call.method,
              url: call.url,
              headers: mask(headers),
              body: call.rawBody ?? call.body ?? null,
            },
            response: {
              status: result.status,
              durationMs: result.durationMs,
              headers: mask(result.headers),
              body: result.body,
            },
          },
          null,
          2,
        ),
      });
    });
    return result;
  }

  post(url: string, body: unknown, headers?: Record<string, string>): Promise<ApiResult> {
    return this.send({ method: 'POST', url, body, ...(headers && { headers }) });
  }
}

/** `api` fixture for functional API tests. `vendorKey` is the test key for direct vendor calls. */
export const test = base.extend<{ api: ApiClient; vendorKey: string }>({
  api: async ({ request }, use, testInfo) => {
    await use(new ApiClient(request, testInfo));
  },
  // eslint-disable-next-line no-empty-pattern
  vendorKey: async ({}, use) => {
    await use(TEST_API_KEY);
  },
});

export { expect } from '@playwright/test';
