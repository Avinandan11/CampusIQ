import { Router } from 'express';
import type { HealthResponse } from '@campusiq/shared';
import type { DatabaseHandle } from '../db/database.js';

export function createHealthRouter(dbHandle: DatabaseHandle): Router {
  const router = Router();

  router.get('/health', (_req, res) => {
    let connected = false;
    let migrationsApplied = 0;

    try {
      const probe = dbHandle.db.prepare('SELECT 1 as ok').get() as { ok: number } | undefined;
      connected = probe?.ok === 1;
      migrationsApplied = dbHandle.getAppliedMigrationCount();
    } catch {
      connected = false;
    }

    const payload: HealthResponse = {
      status: connected ? 'ok' : 'degraded',
      service: 'campusiq-api',
      version: '0.1.0',
      timestamp: new Date().toISOString(),
      uptimeSeconds: Math.floor(process.uptime()),
      database: {
        connected,
        migrationsApplied,
      },
    };

    res.status(connected ? 200 : 503).json(payload);
  });

  return router;
}
