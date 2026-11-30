import assert from 'node:assert/strict';
import test from 'node:test';
import type { ApiErrorResponse, HealthResponse } from '@campusiq/shared';
import { createApp } from '../src/app.js';
import { loadConfig } from '../src/config/env.js';
import { createDatabase } from '../src/db/database.js';
import { invokeApp } from './helpers/invokeApp.js';

test('Database initializes and tracks applied migrations', () => {
  const dbHandle = createDatabase(':memory:');
  try {
    assert.ok(dbHandle.getAppliedMigrationCount() >= 1);
    const meta = dbHandle.db
      .prepare("SELECT value FROM platform_metadata WHERE key = 'schema_initialized_at'")
      .get() as { value: string } | undefined;
    assert.ok(meta?.value, 'Expected schema_initialized_at metadata row');
  } finally {
    dbHandle.close();
  }
});

test('GET /api/health returns ok status and database telemetry', async () => {
  const dbHandle = createDatabase(':memory:');
  const config = loadConfig();
  const app = createApp({ config, dbHandle });

  try {
    const response = await invokeApp<HealthResponse>(app, { url: '/api/health' });
    assert.equal(response.status, 200);

    const body = response.json();
    assert.equal(body.status, 'ok');
    assert.equal(body.service, 'campusiq-api');
    assert.equal(body.database.connected, true);
    assert.ok(body.database.migrationsApplied >= 1);
    assert.ok(typeof body.timestamp === 'string');
  } finally {
    dbHandle.close();
  }
});

test('Unknown API route returns standardized 404 JSON error', async () => {
  const dbHandle = createDatabase(':memory:');
  const config = loadConfig();
  const app = createApp({ config, dbHandle });

  try {
    const response = await invokeApp<ApiErrorResponse>(app, {
      url: '/api/nonexistent-endpoint',
    });
    assert.equal(response.status, 404);

    const body = response.json();
    assert.equal(body.error.code, 'NOT_FOUND');
    assert.match(body.error.message, /Route not found/);
  } finally {
    dbHandle.close();
  }
});
