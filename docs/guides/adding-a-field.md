# Adding a field to the quote request

Example: a new optional `brokerCode` sent with the quote.

Work outside-in from the contract, so the compiler points at every place that needs a change.

1. **Vendor contract** (only if the vendor needs it): add the property to
   `CommissionQuoteRequest` in `contracts/vendor-commission-quote.openapi.yaml`, then
   `npm run generate`. The mock will now accept it and reject anything that breaks the rules.
2. **BFF/UI contract**: add the rule to `quoteRequestSchema` in `packages/contract/src/quote.ts`
   with a user-facing error message. Add accept/reject cases to `quote.test.ts`.
3. **BFF**: usually nothing, since the parsed request is passed to the vendor client. If the vendor
   name or format differs, map it in `apps/bff/src/routes/quotes.ts`. Add a case to `app.test.ts`.
4. **Mock vendor**: if the field changes the calculation, update
   `apps/mock-vendor/src/domain/commission.ts` and `commission.test.ts`.
5. **Web**: add a `<Field>` to `QuoteForm.tsx` with `register('brokerCode')`, a `data-testid`,
   and a hint if the format isn't obvious. Show it in `QuoteResult.tsx` if relevant. Add a test in
   `QuotePage.test.tsx`.
6. **E2E**: extend `QuotePage.fill()` and assert the field appears in the request payload in
   `tests/e2e/quote-journey.spec.ts`, and add accepted/rejected cases to `tests/helper/test-data.ts`.
7. Run `npm run verify` and `npm run test:functional`.

Checklist: no secrets in the web app, validation in the schema not in the component, error
messages written for staff, tests at each layer you touched.
