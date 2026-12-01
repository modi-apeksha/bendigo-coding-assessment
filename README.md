# Commission Quote App

Commission Quote App lets lending staff generate commission quotes for loan applications. It
sends the loan details to an external third-party Commission Quote API (mocked for now), which
calculates the commission and returns a quote.

```
┌──────────────┐  POST /api/quotes  ┌─────────────────┐  POST /v1/commission-quotes  ┌──────────────────┐
│  web         │ ─────────────────▶ │  bff            │ ───────────────────────────▶ │  mock-vendor     │
│  React 19    │                    │  Express 5      │   api-key: ••••••            │  Express 5       │
│  no secrets  │ ◀───────────────── │  holds the key  │ ◀─────────────────────────── │  OpenAPI-checked │
└──────────────┘   quote / error    └─────────────────┘                              └──────────────────┘
        shared rules and types: packages/contract  ·  vendor contract: contracts/*.openapi.yaml
```

- **web**: a React form for the loan details, with loading, result and error states. It talks
  only to its own backend, never to the vendor.
- **bff** (backend-for-frontend): a secure layer that serves this app's UI only. It validates the
  input, adds the vendor `api-key` on the server, calls the vendor with a timeout and retries, and
  turns vendor failures into messages a user can act on.
- **mock-vendor**: a mock of the vendor's Commission Quote API. It checks the `api-key` and
  validates every request and response against the OpenAPI contract. Random latency and failures
  are added for testing.

## Request flow

```mermaid
sequenceDiagram
    actor Staff as Staff member
    participant Web as web (React)
    participant BFF as bff (Express)
    participant Vendor as mock-vendor

    Staff->>Web: Enter loan details, select Generate Quote
    Web->>Web: Validate with the shared zod schema
    alt Invalid input
        Web-->>Staff: Show a message on each field (nothing is sent)
    end
    Web->>BFF: POST /api/quotes (same origin, via the /api proxy)
    BFF->>BFF: Rate limit, 10 KB body limit, validate again with the same schema
    BFF->>Vendor: POST /v1/commission-quotes<br/>with api-key, Idempotency-Key, x-correlation-id
    Note over BFF,Vendor: 2 s timeout per attempt, up to 2 retries on 5xx, 429 or timeout
    Vendor->>Vendor: Check api-key (constant time), validate request against OpenAPI
    Vendor->>Vendor: Random latency and failure, or a forced test scenario
    Vendor->>Vendor: Calculate the commission in cents
    Vendor-->>BFF: Quote (response validated against OpenAPI)
    BFF->>BFF: Validate the response, map it to the BFF shape or an error code
    BFF-->>Web: Quote, or an error code with a reference id
    Web-->>Staff: Show the quote, or a plain message with Try again
```

More detail, including security and configuration, in [`docs/architecture.md`](docs/architecture.md).

## Demo

### ▶️ [Watch the 1.5-minute demo](docs/demo.mp4)

## Quick start

You need Node.js 22 or later (see `.nvmrc`) and npm 10 or later.

**1. Install dependencies**

```bash
npm install
```

**2. Start the app**

```bash
npm run dev
```

Open http://localhost:5173. The three services start together:

| Service     | URL                   |
| ----------- | --------------------- |
| web         | http://localhost:5173 |
| bff         | http://localhost:4000 |
| mock-vendor | http://localhost:4010 |

The first `npm run dev` creates a `.env` file for the BFF and the mock vendor, with a shared
api-key generated on your machine. These files are git-ignored and never overwritten.

The mock vendor fails about 20% of requests on purpose. The BFF retries them, so most quotes
still succeed, but now and then you'll see the error message with a **Try again** button.

## Tests

### Unit tests

```bash
npm test                # all unit tests (Vitest)
npm run test:coverage   # same, with coverage limits enforced
```

### Functional tests (API and UI)

```bash
npm run test:functional # API and UI tests together
npm run test:api        # API tests only: real HTTP calls to the BFF and the mock vendor
npm run test:e2e        # UI tests only, in Chromium
npm run test:report     # open the report: each API request and response, and failure screenshots
```

These start their own copy of all three services, so there's nothing to run first, and
`npm run dev` can stay open. The first run downloads Chromium for Playwright automatically.

### All checks

```bash
npm run verify          # format, lint, typecheck, unit tests with coverage, build
```

There are 57 functional tests covering everything the brief asks for: the quote journey, invalid
input, api-key rules, vendor errors and timeouts, and recovery, plus keyboard and accessibility
checks. The 111 unit tests cover logic a black-box test can't reach, like retry timing, rounding and
config errors. More detail in [`docs/testing.md`](docs/testing.md).

## Design decisions

1. **The API key never reaches the browser.** A backend-for-frontend holds it and calls the vendor.
   ([ADR 0001](docs/adr/0001-bff-holds-api-key.md))
2. **The OpenAPI file is the source of truth.** The mock checks every request and response against
   it, and the TypeScript types are generated from it. ([ADR 0002](docs/adr/0002-openapi-first-contract.md))
3. **Retry only what is worth retrying.** Timeouts and 5xx are retried with backoff, with an
   idempotency key so a retry can't create a duplicate quote. ([ADR 0003](docs/adr/0003-timeout-and-retry-policy.md))
4. **One set of validation rules** shared by the form and the BFF, so they can't disagree.
5. **Errors are mapped, not passed through.** Users see a plain message and a reference id; logs
   get the detail. ([ADR 0004](docs/adr/0004-error-handling.md))

Security measures, configuration and the request flow: [`docs/architecture.md`](docs/architecture.md).

## Assumptions

- **Commission rates** (the vendor would own these): LOW 0.50%, MEDIUM 0.75%, HIGH 1.00% of the
  loan amount, rounded half-up to the cent.
- **Limits** (would come from the product owner): amount $1,000 to $10,000,000 with at most 2
  decimal places; term 1 to 360 whole months (30 years).
- Staff sign-in is out of scope for this exercise.

## How I used AI

I used Claude Code with the Opus 5.5 model, on medium effort, as a pair programmer. I made the
decisions and checked the results; Claude did most of the typing.

**Design.** I wrote my own design for the app first, then asked Claude to check it against the
brief and suggest other designs, so I could compare the trade-offs before choosing. The decisions
are written up in [`docs/adr/`](docs/adr).

**Standards.** I gave Claude the coding and testing standards I wanted it to follow. They're in
[`CLAUDE.md`](CLAUDE.md) and [`CONTRIBUTING.md`](CONTRIBUTING.md), so any later AI session follows
the same rules: strict TypeScript, tests next to the code, no secrets in the web app, no raw errors
shown to users, and no secrets in logs.

**Unit and component tests.** I explained how I wanted them written: repeatable (time, randomness
and ids are injected), focused on logic, and only where a functional test can't check the same
thing. When I felt there were too many, I had the duplicates removed.

**UI and API tests.** I explained how I wanted these to work: Playwright against the real running
services, with every API request and response visible in the report, and screenshots and videos
kept only when a UI test fails.

**CI.** I set up a basic GitHub Actions pipeline that runs the checks, unit tests, functional
tests and CodeQL on every pull request and push to `main`.

### Keeping it safe

- I reviewed each change and ran the app and the tests myself before accepting it. That caught
  things the generated code got wrong, like blank test videos and a form that lost the first click.
- Claude only saw test keys I generated locally, never real secrets or customer data. `.env` files
  are git-ignored, and `CLAUDE.md` keeps the api-key out of the web code and the logs.
- `CLAUDE.md` points AI sessions to the same guides people use, in
  [`docs/guides/`](docs/guides), and the `/add-field` command walks through a common change, so the
  next AI session works within the same rules.

## With more time

- **Staff sign-in:** OIDC handled by the BFF, with the session in an `HttpOnly` cookie, and roles for
  who can quote.
- **Secrets:** the api-key from a secrets manager with rotation, not environment variables.
- **Resilience and audit:** a circuit breaker around the vendor client, and a record of who requested
  each quote.
- **Observability:** OpenTelemetry traces from web to vendor (the correlation id is already passed
  through), with alerts on vendor errors and latency.
- **Real vendor:** contract tests against the vendor's sandbox using the same OpenAPI file.
- **Delivery:** Terraform, container deploys and canary releases.
- **AI with a person in the loop:** for example, a plain-English explanation of a quote, or a flag
  on unusual quotes for staff to review, with PII redaction, prompt-injection guards and evals before
  release.

## Extras

Not needed for the challenge; added to show how the app would be packaged and checked in a team.

### Run with Docker

Needs Docker running.

```bash
echo "VENDOR_API_KEY=$(openssl rand -hex 32)" > .env
docker compose up --build        # http://localhost:8080
```

### CI pipeline

GitHub Actions in [`.github/`](.github) runs on every pull request and push to `main`:

- **CI:** `npm run verify`, a check that the generated vendor types match the OpenAPI file, then
  the functional tests. The test report and failure screenshots are uploaded when a job fails.
- **CodeQL:** security analysis of the code, also weekly.
- **Dependabot:** pull requests to keep dependencies up to date.
