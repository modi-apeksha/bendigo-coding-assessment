# 0003. Timeout and retry policy for vendor calls

Status: Accepted

## Context

The vendor fails at random and may be slow. Staff are waiting on screen, so we want to hide brief
blips without leaving them waiting a long time, and without creating duplicate quotes.

## Decision

- **Timeout**: 2s per attempt (`VENDOR_TIMEOUT_MS`), covering both headers and body.
- **Retry**: up to 2 retries (`VENDOR_MAX_RETRIES`), only for timeouts, network errors, 429 and
  5xx. Never for other 4xx (our request is wrong; retrying won't help) or malformed responses.
- **Backoff**: `200ms × 2^attempt` plus up to 200ms random jitter, so many clients don't retry in
  lockstep.
- **Idempotency**: one `Idempotency-Key` per user request, reused on every retry, so a retried POST
  can't create a second quote at a real vendor.
- **No retry in the browser**: the UI shows the error and a Try again button; the user decides.

Worst case: 3 × 2s + ~0.9s backoff ≈ 6.9s before the user sees a timeout message.

## Consequences

- With the mock's 20% random failure rate, about 0.8% of requests fail all three attempts.
- Values are config, so they can be tuned once real vendor latency is known.
- Next step: a circuit breaker, so a vendor outage fails fast instead of every user waiting ~7s.
