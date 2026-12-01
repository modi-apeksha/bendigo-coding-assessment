# 0004. Errors are mapped to codes; users never see raw server text

Status: Accepted

## Context

Failures can come from user input, the BFF, the network, or the vendor. Staff need to know what
to do next; support needs to find the request in the logs; attackers shouldn't learn internals.

## Decision

- Every BFF error has the same shape: `{ error: { code, message, correlationId, fieldErrors? } }`.
- Vendor failures become a small set of codes (`QUOTE_SERVICE_ERROR`, `QUOTE_SERVICE_TIMEOUT`,
  `INTERNAL_ERROR`). A vendor 401 means our key is wrong, which the user can't fix, so it is
  reported as `INTERNAL_ERROR` and logged at error level.
- Validation errors carry per-field messages, shown next to each field.
- The web app maps each code to its own wording (`error-messages.ts`) and shows the correlation
  id as a reference. It never displays the server's `message`.
- A correlation id is accepted from the caller if well-formed, otherwise generated, returned in
  `x-correlation-id`, and passed to the vendor.

## Consequences

- Consistent, testable behaviour for every failure; TypeScript forces a message for every code.
- Stack traces and internals stay in logs.
