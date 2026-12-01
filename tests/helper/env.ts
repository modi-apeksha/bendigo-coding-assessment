/**
 * Where the functional tests find the three services. Playwright starts them on these ports
 * (see playwright.config.ts), separate from `npm run dev`, so both can run at the same time.
 */
export const PORTS = { vendor: 4110, bff: 4100, web: 5174 } as const;

export const URLS = {
  vendor: `http://localhost:${PORTS.vendor}`,
  bff: `http://localhost:${PORTS.bff}`,
  web: `http://localhost:${PORTS.web}`,
} as const;

/** Test-only shared key for the BFF and mock vendor started by Playwright. Not a real secret. */
export const TEST_API_KEY = 'e2e-only-api-key-not-a-secret-0123456789';
