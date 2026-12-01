---
description: Add a field to the quote request across contract, BFF, mock vendor, web and tests
argument-hint: '<fieldName> <type and rules, e.g. "brokerCode: optional string, 6 uppercase letters">'
---

Add this field to the quote request: $ARGUMENTS

Follow `docs/guides/adding-a-field.md` step by step. Before editing:

1. Restate the field's name, type, rules, whether it's required, and whether the vendor needs it.
   Ask if anything is ambiguous rather than guessing business rules.
2. List the files you'll change.

Then make the change one layer at a time, running the tests for that package after each layer
(`npm test -w @cq/contract`, `-w @cq/mock-vendor`, `-w @cq/bff`, `-w @cq/web`).

Rules:

- Validation lives in `quoteRequestSchema`, never only in the component.
- Error messages are written for staff, in plain English.
- Add tests for accepted and rejected values at each layer you touch, and extend the functional tests in `tests/` (payload, test data)
  assertion.
- Don't edit `packages/contract/src/generated/` by hand; run `npm run generate`.

Finish with `npm run verify` and `npm run test:functional`, then summarise what changed and anything you
weren't sure about.
