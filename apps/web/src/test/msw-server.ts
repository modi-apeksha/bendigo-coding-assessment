import { setupServer } from 'msw/node';
import { afterAll, afterEach, beforeAll } from 'vitest';

/** Shared mock of the BFF for component tests. Each test registers its own handlers. */
export const server = setupServer();

export const setupMswServer = (): void => {
  beforeAll(() => server.listen({ onUnhandledFrame: 'error' }));
  afterEach(() => server.resetHandlers());
  afterAll(() => server.close());
};

export const QUOTES_URL = 'http://localhost:3000/api/quotes';
