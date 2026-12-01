# Mock scenarios

The mock vendor fails at random (`FAILURE_RATE`) like a real service. For tests and demos you
can force an outcome instead with the `x-mock-scenario` header.

| Value                | Mock vendor does                       | BFF returns to the UI                     |
| -------------------- | -------------------------------------- | ----------------------------------------- |
| `success`            | Normal quote, skips random failure     | 200 quote                                 |
| `server-error`       | 500 `VENDOR_ERROR`                     | 502 `QUOTE_SERVICE_ERROR` (after retries) |
| `unavailable`        | 503 `VENDOR_UNAVAILABLE`               | 502 `QUOTE_SERVICE_ERROR` (after retries) |
| `timeout`            | Waits `TIMEOUT_DELAY_MS`, then answers | 504 `QUOTE_SERVICE_TIMEOUT`               |
| `malformed-response` | 200 with truncated JSON                | 502 `QUOTE_SERVICE_ERROR` (no retry)      |

Unknown values get a 400 `INVALID_SCENARIO` from the mock; the BFF drops unknown values.

## Switches

- Mock vendor: `MOCK_SCENARIOS_ENABLED=true` (otherwise the header is ignored).
- BFF: `ALLOW_MOCK_SCENARIOS=true` to forward the header. Config validation refuses this when
  `NODE_ENV=production`.
- The api-key is still required for every scenario.

## Using it

```bash
curl -X POST localhost:4000/api/quotes -H 'content-type: application/json' \
  -H 'x-mock-scenario: timeout' \
  -d '{"loanAmount":350000,"loanTermInMonths":360,"riskBand":"MEDIUM"}'
```

Playwright: `quotePage.forceScenario('server-error')` adds the header to `/api/quotes` requests;
`quotePage.clearScenario()` removes it (see `tests/helper/pages/quote-page.ts`).

Adding a scenario: add it to `MOCK_SCENARIOS` in `packages/contract/src/vendor.ts`, handle it in
the `switch` in `apps/mock-vendor/src/scenarios/simulate-conditions.ts` (TypeScript will flag the
missing case), and add a test in `apps/mock-vendor/src/app.test.ts`.
