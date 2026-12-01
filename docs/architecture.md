# Architecture

## Request flow

```
Browser                 web (Vite / nginx)        bff                                mock-vendor
───────                 ──────────────────        ───                                ───────────
fill form
validate (zod)  ── invalid → field messages, nothing sent
POST /api/quotes ─────▶ proxy /api ─────────────▶ rate limit, 10KB body limit
                                                  validate (same zod schema)
                                                  add api-key, Idempotency-Key,
                                                  x-correlation-id
                                                  POST /v1/commission-quotes ───────▶ check api-key (constant time)
                                                    timeout 2s                        validate request (OpenAPI)
                                                    retry ×2 on 5xx/429/timeout       random latency / failure
                                                                                      or forced scenario
                                                                                      calculate in cents
                                                  ◀─────────────────────────────────  validate response (OpenAPI)
                                                  validate response (zod)
                                                  map to BFF shape / error code
show quote or error ◀─────────────────────────────
```

## Packages

| Package             | Depends on        | Responsibility                                          |
| ------------------- | ----------------- | ------------------------------------------------------- |
| `packages/contract` | zod               | Validation rules, error codes, generated vendor types   |
| `apps/mock-vendor`  | contract, OpenAPI | Stand-in for the vendor; no knowledge of the BFF or web |
| `apps/bff`          | contract          | Security boundary and integration logic                 |
| `apps/web`          | contract          | UI only; talks to the BFF only                          |

## Seams for change

- **Real vendor**: set `VENDOR_BASE_URL` and the key. Nothing else changes.
- **Circuit breaker / cache**: wrap `VendorClient` (an interface) in a decorator.
- **New feature in the UI**: new folder under `apps/web/src/features/`, reusing `shared/`.
- **Different design system**: replace `tokens.css` and the `shared/components`.

See `docs/adr/` for why each of these choices was made.

## Security

- Key held server-side only; compared in constant time (hashed, `timingSafeEqual`); missing and
  wrong keys get the same 401.
- Key redacted from all logs (`api-key`, `authorization`, `cookie`); checked by a test. Request logs keep only the id, method, URL and status: no headers
  or bodies.
- Input validated at both the BFF and the vendor; unknown fields stripped; 10 KB body limit.
- helmet security headers, CORS limited to the web origin, rate limit per client, no stack traces
  or framework headers in responses.
- Config validated at startup: no key, a short key or a bad URL stops the service with a clear
  message.
- Mock scenarios can't be enabled when `NODE_ENV=production`.
- CI runs CodeQL; Dependabot keeps dependencies current.

## Configuration

`apps/bff/.env.example` and `apps/mock-vendor/.env.example` list every variable with a comment.
The main ones:

| Variable                 | Service     | Default | Purpose                                          |
| ------------------------ | ----------- | ------- | ------------------------------------------------ |
| `VENDOR_API_KEY`         | both        | none    | Shared secret, 16+ chars; required               |
| `VENDOR_BASE_URL`        | bff         | none    | Point at the real vendor later                   |
| `VENDOR_TIMEOUT_MS`      | bff         | 2000    | Per attempt                                      |
| `VENDOR_MAX_RETRIES`     | bff         | 2       | Transient failures only                          |
| `ALLOW_MOCK_SCENARIOS`   | bff         | false   | Forward `x-mock-scenario`; refused in production |
| `FAILURE_RATE`           | mock-vendor | 0.2     | Random failure probability                       |
| `LATENCY_MAX_MS`         | mock-vendor | 800     | Random latency                                   |
| `MOCK_SCENARIOS_ENABLED` | mock-vendor | false   | Honour `x-mock-scenario`                         |

## Project layout

```
apps/web            React app (features/quote, shared components, design tokens)
apps/bff            Backend-for-frontend (routes, vendor client, error mapping, config)
apps/mock-vendor    Mock third-party API (auth, scenarios, commission domain)
packages/contract   Shared zod schemas + types generated from the OpenAPI file
contracts/          Vendor OpenAPI contract (source of truth)
tests/              Functional tests: api/ (HTTP), e2e/ (browser), helper/
docs/               Architecture, testing, ADRs
.claude/            Rules, guides and the /add-field command for AI-assisted changes
scripts/            setup-env.mjs: creates the local .env files before `npm run dev`
```
