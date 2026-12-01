# Testing

Two kinds of tests:

- **Functional** (`tests/`, Playwright): real HTTP and a real browser against the running
  services. Playwright starts its own mock vendor, BFF and web app on separate ports, so there is
  nothing to start first, and `npm run dev` can keep running.
- **Unit** (next to the source as `*.test.ts(x)`, Vitest): fast checks of the logic a black-box
  test can't reach, such as retry timing, rounding, injected randomness and config errors.

They're deterministic: randomness, time and ids are injected, and functional tests force each
vendor outcome with the `x-mock-scenario` header instead of waiting for a random failure
(see [`.claude/docs/mock-scenarios.md`](../.claude/docs/mock-scenarios.md)).

## Commands

```bash
npm run test:functional  # API + end-to-end tests (starts the services itself)
npm run test:api         # functional API tests only
npm run test:e2e         # end-to-end browser tests only
npm run test:report      # open the HTML report
npm test                 # unit tests, all packages
npm run test:coverage    # unit tests with coverage thresholds
npm run test:unit:report # HTML unit-test and coverage reports for the BFF and mock vendor
```

`test:functional` and `test:e2e` install Playwright's Chromium first if it's missing (a no-op after the first run).

## Layout

```
tests/
├── api/                          # functional API tests: HTTP only, no browser
│   ├── bff/quotes.api.spec.ts        POST /api/quotes, what the web app calls
│   └── mock-vendor/commission-quotes.api.spec.ts
│                                     POST /v1/commission-quotes, called directly with the api-key
├── e2e/                          # end to end: real browser through the whole stack
│   ├── quote-journey.spec.ts         happy path, each risk band, new quote, keyboard only
│   ├── quote-validation.spec.ts      empty, invalid, over-limit, fix-and-submit, smallest loan
│   └── quote-errors.spec.ts          vendor error + Try again, unavailable, timeout, malformed, offline
└── helper/                       # shared helpers
    ├── api-client.ts                 sends a request and attaches request + response to the report
    ├── test-data.ts                  loan cases and expected commission
    ├── env.ts                        ports and test api-key
    ├── a11y.ts                       axe accessibility check
    └── pages/quote-page.ts           page object for the quote screen
```

## What each layer proves

| Layer                | Where                               | What it proves                                                                                                                       |
| -------------------- | ----------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| **Functional: API**  | `tests/api/`                        | Pricing per risk band and at the limits, every validation error, vendor failures mapped to 502/504, api-key rules, contract, headers |
| **Functional: e2e**  | `tests/e2e/`                        | Journeys, validation, every error state and recovery, keyboard only, accessibility (axe, WCAG 2.1 AA)                                |
| Unit: contract rules | `packages/contract/src/*.test.ts`   | Each rejected value and its message; vendor response schema                                                                          |
| Unit: BFF            | `apps/bff/src/**/*.test.ts`         | What is sent to the vendor; retry, backoff, timeout, idempotency key; errors that can't be forced end to end; rate limit; config     |
| Unit: mock vendor    | `apps/mock-vendor/src/**/*.test.ts` | Commission maths in cents, forced scenarios, random failures, middleware order, 404/bad JSON, config                                 |
| Unit: web            | `apps/web/src/**/*.test.{ts,tsx}`   | One check per screen state, server-side field errors, API client error parsing, formatting                                           |

A unit test is only kept when a functional test can't prove the same thing. The mock vendor's
forced scenarios, malformed JSON and 404s are unit tests (with `sleep` injected, so the timeout
scenario doesn't really wait); its public contract and api-key rules are functional API tests.

## Reports and artifacts

- **Requests and responses:** in the HTML report (`npm run test:report`), every API call is a step
  named like `POST /api/quotes → 400`, with the full request (method, URL, headers, body) and
  response (status, time, headers, body) attached. The `api-key` header is shown as redacted.
- **Failing e2e tests** keep a full-page screenshot, a video and a trace. Passing tests and API
  tests keep nothing. `PW_VIDEO=on npm run test:e2e` records every e2e test.
- **CI** uploads the report and `test-results/` when the job fails.
