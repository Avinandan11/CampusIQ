import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const serverRoot = path.resolve(__dirname, '../..');

export interface ServerConfig {
  port: number;
  nodeEnv: string;
  dbPath: string;
  clientOrigin: string;
  jwtSecret: string;
}

/**
 * Loads runtime server configuration from environment variables with safe local defaults.
 */
export function loadConfig(): ServerConfig {
  const rawPort = process.env.PORT ?? '4000';
  const port = Number.parseInt(rawPort, 10);

  return {
    port: Number.isNaN(port) ? 4000 : port,
    nodeEnv: process.env.NODE_ENV ?? 'development',
    dbPath: process.env.DB_PATH
      ? path.resolve(serverRoot, process.env.DB_PATH)
      : path.join(serverRoot, 'data', 'campusiq.db'),
    clientOrigin: process.env.CLIENT_ORIGIN ?? 'http://localhost:5173',
    jwtSecret: process.env.JWT_SECRET ?? 'campusiq-dev-secret-change-in-production',
  };
}
