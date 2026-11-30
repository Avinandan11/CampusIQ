export interface Migration {
  id: string;
  description: string;
  sql: string;
}

/**
 * Ordered database migrations. Future modules append new entries without altering applied ones.
 */
export const MIGRATIONS: Migration[] = [
  {
    id: '001_init_metadata',
    description: 'Initialize platform metadata and audit baseline',
    sql: `
      CREATE TABLE IF NOT EXISTS platform_metadata (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL,
        updated_at TEXT NOT NULL DEFAULT (datetime('now'))
      );

      INSERT OR IGNORE INTO platform_metadata (key, value)
      VALUES ('schema_initialized_at', datetime('now'));
    `,
  },
  {
    id: '002_study_planner_state',
    description: 'Create study planner persistence table',
    sql: `
      CREATE TABLE IF NOT EXISTS study_planner_state (
        id TEXT PRIMARY KEY,
        payload TEXT NOT NULL,
        updated_at TEXT NOT NULL DEFAULT (datetime('now'))
      );
    `,
  },
];
