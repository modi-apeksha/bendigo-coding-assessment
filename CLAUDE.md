# CLAUDE.md

Guide for AI coding assistants (and people) working in this repo. Read this first; load the
topic guides in `.claude/docs/` only when the task needs them.

## What this is

Commission Quote app: `apps/web` (React) → `apps/bff` (Express, holds the vendor api-key) →
`apps/mock-vendor` (Express, mock of a third-party API). Shared rules in `packages/contract`.
Vendor contract in `contracts/vendor-commission-quote.openapi.yaml`.

## Commands

| Task                    | Command                                        |
| ----------------------- | ---------------------------------------------- |
| Run everything          | `npm run dev`                                  |
| All checks (CI)         | `npm run verify`                               |
| Unit/integration tests  | `npm test` or `npm test -w @cq/bff`            |
| Functional (API + e2e)  | `npm run test:functional` (starts services)    |
| Regenerate vendor types | `npm run generate` (after editing the OpenAPI) |

## Never

- Never call the vendor from `apps/web`, and never put the api-key or any secret in web code.
- Never log request headers or bodies without the redaction list in `app.ts`.
- Never skip validation: the BFF validates with `quoteRequestSchema` even though the form does too.
- Never show raw server error text to users; add a code to `ERROR_CODES` and a message in
  `apps/web/src/features/quote/error-messages.ts`.
- Never edit `packages/contract/src/generated/` by hand.
- Never enable mock scenarios in production config.
- Never weaken a test to make it pass; fix the code or explain why the test was wrong.

## Where things go

| Change                            | Place                                                   |
| --------------------------------- | ------------------------------------------------------- |
| Field rules / limits              | `packages/contract/src/quote.ts`                        |
| Vendor request/response shape     | `contracts/*.openapi.yaml`, then `npm run generate`     |
| Commission maths (mock only)      | `apps/mock-vendor/src/domain/commission.ts`             |
| Timeout / retry / vendor HTTP     | `apps/bff/src/clients/vendor/http-vendor-client.ts`     |
| Vendor error → HTTP status + code | `apps/bff/src/http/errors.ts`                           |
| New UI feature                    | `apps/web/src/features/<feature>/`                      |
| Reusable UI                       | `apps/web/src/shared/components/`                       |
| Colours, spacing, type            | `apps/web/src/styles/tokens.css` (no hard-coded values) |

## Conventions

See `CONTRIBUTING.md`. In short: TypeScript strict, no `any`; tests next to source as
`*.test.ts(x)`; Conventional Commits; `data-testid` for e2e selectors; inject randomness, time
and ids so tests are deterministic.

## Topic guides

- `.claude/docs/mock-scenarios.md`: forcing vendor outcomes for tests and demos
- `.claude/docs/adding-a-field.md`: changing the request end to end
- `.claude/docs/error-handling.md`: how a failure travels from vendor to screen

Command: `/add-field` walks through adding a loan field across all layers.
