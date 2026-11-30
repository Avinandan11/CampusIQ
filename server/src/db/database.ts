import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { MIGRATIONS } from './schema.js';

export interface DatabaseHandle {
  db: DatabaseSync;
  getAppliedMigrationCount: () => number;
  close: () => void;
}

/**
 * Opens a SQLite connection (file-backed or :memory:) and applies pending migrations.
 */
export function createDatabase(dbPath: string): DatabaseHandle {
  if (dbPath !== ':memory:') {
    const dir = path.dirname(dbPath);
    fs.mkdirSync(dir, { recursive: true });
  }

  const db = new DatabaseSync(dbPath);
  db.exec('PRAGMA foreign_keys = ON;');

  if (dbPath !== ':memory:') {
    db.exec('PRAGMA journal_mode = WAL;');
  }

  db.exec(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      id TEXT PRIMARY KEY,
      description TEXT NOT NULL,
      applied_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);

  const hasMigrationStmt = db.prepare('SELECT 1 FROM schema_migrations WHERE id = ?');
  const recordMigrationStmt = db.prepare(
    'INSERT INTO schema_migrations (id, description) VALUES (?, ?)'
  );

  for (const migration of MIGRATIONS) {
    const existing = hasMigrationStmt.get(migration.id);
    if (existing) continue;

    db.exec('BEGIN;');
    try {
      db.exec(migration.sql);
      recordMigrationStmt.run(migration.id, migration.description);
      db.exec('COMMIT;');
    } catch (error) {
      db.exec('ROLLBACK;');
      throw error;
    }
  }

  const countStmt = db.prepare('SELECT COUNT(*) as count FROM schema_migrations');

  return {
    db,
    getAppliedMigrationCount: () => {
      const row = countStmt.get() as { count: number } | undefined;
      return row?.count ?? 0;
    },
    close: () => db.close(),
  };
}
