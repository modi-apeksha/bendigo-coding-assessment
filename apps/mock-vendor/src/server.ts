import { createApp } from './app.js';
import { loadConfig } from './config.js';

const config = loadConfig();
const app = createApp({ config });

const server = app.listen(config.PORT, () => {
  console.log(
    `Mock vendor listening on http://localhost:${config.PORT} ` +
      `(failure rate ${config.FAILURE_RATE}, scenarios ${config.MOCK_SCENARIOS_ENABLED ? 'on' : 'off'})`,
  );
});

const shutdown = (): void => {
  server.close(() => process.exit(0));
};
process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
