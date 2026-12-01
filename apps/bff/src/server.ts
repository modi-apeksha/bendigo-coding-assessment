import { createApp } from './app.js';
import { loadConfig } from './config.js';

const config = loadConfig();
const app = createApp({ config });

const server = app.listen(config.PORT, () => {
  console.log(
    `BFF listening on http://localhost:${config.PORT} -> vendor ${config.VENDOR_BASE_URL}`,
  );
});

const shutdown = (): void => {
  server.close(() => process.exit(0));
};
process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
