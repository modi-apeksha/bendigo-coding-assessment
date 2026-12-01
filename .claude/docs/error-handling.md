# How a failure travels from vendor to screen

```
mock-vendor            HttpVendorClient            errorHandler / mapVendorError      web
───────────            ────────────────            ──────────────────────────────     ───
500 / 503 / 429   →    VendorError 'unavailable'   →  502 QUOTE_SERVICE_ERROR      →  "We couldn't generate a quote" + Try again
(no answer)       →    VendorError 'timeout'       →  504 QUOTE_SERVICE_TIMEOUT    →  "The quote is taking too long" + Try again
conn. refused     →    VendorError 'network'       →  502 QUOTE_SERVICE_ERROR      →  same as above
bad JSON / shape  →    VendorError 'invalid-response' → 502 QUOTE_SERVICE_ERROR   →  same as above
401 / 403         →    VendorError 'unauthorized'  →  500 INTERNAL_ERROR (error log) → "Something went wrong on our side"
other 4xx         →    VendorError 'rejected'      →  502 QUOTE_SERVICE_ERROR (error log)
BFF validation    →    (vendor not called)         →  400 VALIDATION_ERROR + fieldErrors → messages on the fields
```

- Retried (up to `VENDOR_MAX_RETRIES`, same idempotency key): `timeout`, `network`, `unavailable`.
- Every error body is `{ error: { code, message, correlationId, fieldErrors? } }`.
- The UI never shows `message` from the server. It maps `code` → text in
  `apps/web/src/features/quote/error-messages.ts` and shows `correlationId` as a reference.
- Logs: `warn` for vendor-side problems, `error` for ours (`isOurFault` in `mapVendorError`).

Adding an error: add the code to `ERROR_CODES` (`packages/contract/src/errors.ts`), map it in
`apps/bff/src/http/errors.ts`, add its message to `error-messages.ts` (TypeScript requires it),
and test both the mapping and the message.
