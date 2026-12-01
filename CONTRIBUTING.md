# Contributing

## Guides

How-to guides for common changes are in [`docs/guides/`](docs/guides): adding a field, error
handling, and forcing vendor outcomes in tests.

## Workflow

1. Branch from `main`: `feature/<short-name>` or `fix/<short-name>`.
2. Commit with [Conventional Commits](https://www.conventionalcommits.org), for example
   `feat(bff): add vendor circuit breaker`. A `commit-msg` hook checks this; `pre-commit` runs
   Prettier and ESLint on staged files.
3. Run `npm run verify` (and `npm run test:functional` for UI or API changes) before pushing.
4. Open a pull request. CI runs verify, the functional tests and CodeQL.

## Code

- TypeScript `strict`; no `any`; `import type` for types.
- Every function states its return type (ESLint enforces this; tests are exempt).
- Keep functions short and doing one job. Split a function when it needs a comment to explain its
  parts. Wiring code (`createApp`) and JSX can run longer.
- Name things for what they mean (`isRetryable`, `handleSubmit`, `toQuoteResponse`).
- Booleans read as questions: `is*`, `has*`, `can*`. Event handlers: `handle*` / `on*`.
- Types are named for the domain with no `I` prefix (`QuoteRequest`). Vendor shapes start with
  `Vendor` (`VendorQuoteResponse`).
- Constants and enum-like objects are `SCREAMING_SNAKE_CASE` (`ERROR_CODES`, `LOAN_LIMITS`).
- Imports go third-party first, then workspace packages (`@cq/*`), then relative paths.
- File names: React components `PascalCase.tsx`; everything else `kebab-case.ts`.
- No `TODO` comments in merged code; open an issue instead.
- Validation rules live in `packages/contract`, not in components or route handlers.
- Inject randomness, time, ids and HTTP clients so they can be controlled in tests.
- No PII or loan values in `id`, `class` or log messages.

## UI

- Use the design tokens in `apps/web/src/styles/tokens.css`. No hard-coded colours, spacing or
  font sizes in component CSS.
- Every control has a visible label; errors are linked with `aria-describedby`.
- Add `data-testid` to anything an e2e test needs to find.

## Tests

- Unit tests sit next to the code: `thing.ts` → `thing.test.ts`. Functional tests live in
  `tests/api` and `tests/e2e`, with shared helpers in `tests/helper`.
- Cover success, each error path, and edge cases; table-driven tests (`it.each`) for rules.
- Add a unit test only when a functional test can't check the same thing.
- Functional tests assert behaviour: visible text, values and the request payload sent. Screenshots
  and videos are for diagnosing failures, not for assertions.
- When a request is built from what the user entered, assert the payload the browser sends.
- Find elements by `data-testid` or by role and label, never by CSS class.
- Functional tests force vendor outcomes with `x-mock-scenario`; they never rely on random failures.
- Coverage thresholds are enforced per package; don't lower them to get a green build.
