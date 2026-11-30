import express from 'express';
import cors from 'cors';
import type { ServerConfig } from './config/env.js';
import type { DatabaseHandle } from './db/database.js';
import { createHealthRouter } from './routes/health.js';
import { createStudyPlannerRouter } from './routes/studyPlanner.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';

export interface AppDependencies {
  config: ServerConfig;
  dbHandle: DatabaseHandle;
}

/**
 * Builds the Express application with modular middleware and API routers.
 */
export function createApp({ config, dbHandle }: AppDependencies): express.Express {
  const app = express();

  app.use(
    cors({
      origin: config.clientOrigin,
      credentials: true,
    })
  );
  app.use(express.json({ limit: '1mb' }));

  app.use('/api', createHealthRouter(dbHandle));
  app.use('/api', createStudyPlannerRouter(dbHandle));

  app.use('/api', notFoundHandler);
  app.use(errorHandler);

  return app;
}
