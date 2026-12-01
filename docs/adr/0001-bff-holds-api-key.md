# 0001. A backend-for-frontend holds the vendor API key

Status: Accepted

## Context

The vendor requires an `api-key` header on every request. The web app runs in the user's browser,
and anything shipped to the browser (bundle, memory, network calls) can be read with dev tools.

## Decision

The browser only calls our backend-for-frontend (BFF) at `/api/quotes`. The BFF holds the key
(from environment config today, a secrets manager later), adds it server-side, and calls the vendor.
In development Vite proxies `/api` to the BFF; in Docker nginx does, so the browser stays
same-origin.

## Consequences

- The key can't leak through the browser. A test asserts it never appears in BFF responses, and
  logs redact it.
- The BFF is the natural home for timeout, retry, validation, logging, error mapping and, later,
  staff authentication.
- One more service to run and deploy. Worth it: it's the only safe option with a secret key.
