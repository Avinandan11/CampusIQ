import { loadConfig } from './config/env.js';
import { createDatabase } from './db/database.js';
import { createApp } from './app.js';

const config = loadConfig();
const dbHandle = createDatabase(config.dbPath);
const app = createApp({ config, dbHandle });

const server = app.listen(config.port, () => {
  console.log(`CampusIQ API running at http://localhost:${config.port} (${config.nodeEnv})`);
});

function shutdown(signal: string): void {
  console.log(`Received ${signal}, shutting down gracefully...`);
  server.close(() => {
    dbHandle.close();
    process.exit(0);
  });
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
