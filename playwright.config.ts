import { defineConfig, devices } from '@playwright/test';
import { PORTS, TEST_API_KEY, URLS } from './tests/helper/env';

/**
 * Functional tests. Playwright starts its own mock vendor, BFF and web app on separate ports
 * (so `npm run dev` can keep running), with random failures switched off. Each failure state is
 * forced with the x-mock-scenario header instead, so every run is deterministic.
 *
 * Two projects:
 * - api: real HTTP calls to the BFF and mock vendor, no browser (tests/api)
 * - e2e: a real browser through the whole stack (tests/e2e)
 */

/**
 * Videos and screenshots are kept only for failing e2e tests (API tests have no browser, so
 * nothing is recorded for them). PW_VIDEO=on records every e2e test, e.g. to watch a run.
 */
const VIDEO_MODES = ['on', 'off', 'retain-on-failure', 'on-first-retry'] as const;
type VideoMode = (typeof VIDEO_MODES)[number];
const isVideoMode = (value: string | undefined): value is VideoMode =>
  VIDEO_MODES.some((mode) => mode === value);
const videoMode: VideoMode = isVideoMode(process.env.PW_VIDEO)
  ? process.env.PW_VIDEO
  : 'retain-on-failure';

export default defineConfig({
  testDir: './tests',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI
    ? [['github'], ['html', { open: 'never' }]]
    : [['list'], ['html', { open: 'never' }]],
  projects: [
    {
      name: 'api',
      testDir: './tests/api',
      testMatch: '**/*.api.spec.ts',
    },
    {
      name: 'e2e',
      testDir: './tests/e2e',
      testMatch: '**/*.spec.ts',
      use: {
        ...devices['Desktop Chrome'],
        baseURL: URLS.web,
        trace: 'retain-on-failure',
        screenshot: { mode: 'only-on-failure', fullPage: true },
        video: { mode: videoMode, size: { width: 1280, height: 720 } },
      },
    },
  ],
  webServer: [
    {
      command: 'npm run dev -w @cq/mock-vendor',
      url: `${URLS.vendor}/health`,
      env: {
        PORT: String(PORTS.vendor),
        VENDOR_API_KEY: TEST_API_KEY,
        FAILURE_RATE: '0',
        LATENCY_MAX_MS: '0',
        TIMEOUT_DELAY_MS: '3000',
        MOCK_SCENARIOS_ENABLED: 'true',
        LOG_LEVEL: 'warn',
      },
      reuseExistingServer: false,
    },
    {
      command: 'npm run dev -w @cq/bff',
      url: `${URLS.bff}/health`,
      env: {
        PORT: String(PORTS.bff),
        NODE_ENV: 'test',
        VENDOR_BASE_URL: URLS.vendor,
        VENDOR_API_KEY: TEST_API_KEY,
        VENDOR_TIMEOUT_MS: '500',
        VENDOR_MAX_RETRIES: '1',
        VENDOR_RETRY_BASE_MS: '50',
        CORS_ORIGIN: URLS.web,
        RATE_LIMIT_PER_MINUTE: '1000',
        ALLOW_MOCK_SCENARIOS: 'true',
        LOG_LEVEL: 'warn',
      },
      reuseExistingServer: false,
    },
    {
      // --bypass-lock: Vite otherwise refuses to start while `npm run dev` is running. The test
      // server uses its own port, so the two don't clash.
      command: `npm run dev -w @cq/web -- --port ${PORTS.web} --strictPort --bypass-lock`,
      url: URLS.web,
      env: { BFF_URL: URLS.bff },
      reuseExistingServer: false,
    },
  ],
});
