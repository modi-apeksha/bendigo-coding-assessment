# 0002. The vendor contract is an OpenAPI file, and everything is checked against it

Status: Accepted

## Context

The vendor's contract is agreed but their API isn't built. We're developing against a mock, and
the main risk is the mock and our client drifting from what the real vendor will do.

## Decision

- `contracts/vendor-commission-quote.openapi.yaml` is the single source of truth.
- The mock validates every request **and** every response against it
  (`express-openapi-validator`), so the mock itself can't return something off-contract.
- TypeScript types for the vendor are generated from it (`openapi-typescript`); CI fails if the
  generated file is out of date.
- The BFF's runtime zod schema for vendor responses has a compile-time equality check against
  the generated type.
- The BFF exposes its own contract to the UI (`packages/contract/src/quote.ts`), mapped in one
  function, so vendor changes don't ripple into the web app.

## Consequences

- Contract changes are made in one file and the compiler/tests point at everything affected.
- When the vendor's sandbox exists, the same file drives contract tests against it (Pact or Specmatic).
- Slight duplication between the OpenAPI file and zod; the compile-time check keeps them honest.
