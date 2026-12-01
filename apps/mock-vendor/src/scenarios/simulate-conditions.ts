import type { RequestHandler, Response } from 'express';
import { MOCK_SCENARIOS, VENDOR_HEADERS, type MockScenario } from '@cq/contract';
import { sendError } from '../http/send-error.js';

export interface SimulationOptions {
  /** Probability (0-1) that a request randomly fails. */
  failureRate: number;
  /** Random extra latency per request, 0..latencyMaxMs. */
  latencyMaxMs: number;
  /** How long the `timeout` scenario stalls before answering. */
  timeoutDelayMs: number;
  /** Whether the x-mock-scenario header is honoured. */
  scenariosEnabled: boolean;
  /** Injected so tests are deterministic. Defaults to Math.random. */
  random: () => number;
  /** Injected so tests don't actually wait. */
  sleep: (ms: number) => Promise<void>;
}

const isMockScenario = (value: string): value is MockScenario =>
  (MOCK_SCENARIOS as readonly string[]).includes(value);

const sendRandomFailure = (res: Response, random: () => number): void => {
  if (random() < 0.5) {
    sendError(res, 500, 'VENDOR_ERROR', 'Simulated vendor internal error');
  } else {
    sendError(res, 503, 'VENDOR_UNAVAILABLE', 'Simulated vendor outage, try again later');
  }
};

/**
 * Mimics real-world network conditions in front of the quote handler.
 *
 * 1. If scenarios are enabled and `x-mock-scenario` is set, force that outcome (deterministic,
 *    used by functional tests and demos).
 * 2. Otherwise add random latency, then fail randomly at `failureRate` with a 500 or 503.
 */
export const simulateConditions = (options: SimulationOptions): RequestHandler => {
  return async (req, res, next) => {
    const requested = options.scenariosEnabled ? req.get(VENDOR_HEADERS.mockScenario) : undefined;

    if (requested !== undefined) {
      if (!isMockScenario(requested)) {
        sendError(
          res,
          400,
          'INVALID_SCENARIO',
          `Unknown mock scenario. Use one of: ${MOCK_SCENARIOS.join(', ')}`,
        );
        return;
      }
      req.log.info({ scenario: requested }, 'Forcing mock scenario');

      switch (requested) {
        case 'success':
          next();
          return;
        case 'server-error':
          sendError(res, 500, 'VENDOR_ERROR', 'Simulated vendor internal error');
          return;
        case 'unavailable':
          sendError(res, 503, 'VENDOR_UNAVAILABLE', 'Simulated vendor outage, try again later');
          return;
        case 'timeout':
          await options.sleep(options.timeoutDelayMs);
          next();
          return;
        case 'malformed-response':
          // Raw string on purpose: truncated JSON that a real flaky upstream might send.
          res.status(200).type('application/json').send('{"quoteId":"abc","commissionRate":');
          return;
      }
    }

    const latency = Math.floor(options.random() * options.latencyMaxMs);
    if (latency > 0) {
      await options.sleep(latency);
    }

    if (options.random() < options.failureRate) {
      req.log.info('Simulating random vendor failure');
      sendRandomFailure(res, options.random);
      return;
    }

    next();
  };
};
