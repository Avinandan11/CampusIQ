import { Router } from 'express';
import type { StudyPlannerState } from '@campusiq/shared';
import type { DatabaseHandle } from '../db/database.js';
import { AppError } from '../middleware/errorHandler.js';

const PLANNER_ROW_ID = 'default';

function isValidPlannerPayload(value: unknown): value is StudyPlannerState {
  if (!value || typeof value !== 'object') return false;
  const candidate = value as Partial<StudyPlannerState>;

  if (!Array.isArray(candidate.subjects) || !Array.isArray(candidate.tasks)) {
    return false;
  }

  if (!candidate.settings || typeof candidate.settings !== 'object') {
    return false;
  }

  const { dailyHours, preferredTime } = candidate.settings;
  if (
    typeof dailyHours !== 'number' ||
    !Number.isFinite(dailyHours) ||
    dailyHours < 0.5 ||
    dailyHours > 12
  ) {
    return false;
  }

  if (!['Morning', 'Afternoon', 'Evening', 'Night'].includes(preferredTime)) {
    return false;
  }

  return true;
}

export function createStudyPlannerRouter(dbHandle: DatabaseHandle): Router {
  const router = Router();

  const selectStmt = dbHandle.db.prepare(
    'SELECT payload, updated_at FROM study_planner_state WHERE id = ?'
  );
  const upsertStmt = dbHandle.db.prepare(`
    INSERT INTO study_planner_state (id, payload, updated_at)
    VALUES (?, ?, datetime('now'))
    ON CONFLICT(id) DO UPDATE SET
      payload = excluded.payload,
      updated_at = datetime('now')
  `);

  router.get('/study-planner', (_req, res) => {
    const row = selectStmt.get(PLANNER_ROW_ID) as
      | { payload: string; updated_at: string }
      | undefined;

    if (!row) {
      res.json({ state: null });
      return;
    }

    const parsed = JSON.parse(row.payload) as StudyPlannerState;
    res.json({ state: parsed, updatedAt: row.updated_at });
  });

  router.put('/study-planner', (req, res, next) => {
    const body = req.body as { state?: unknown } | undefined;
    const candidate = body?.state;

    if (!isValidPlannerPayload(candidate)) {
      next(
        new AppError(
          400,
          'VALIDATION_ERROR',
          'Invalid study planner state payload. Expected subjects, tasks, and valid settings.'
        )
      );
      return;
    }

    upsertStmt.run(PLANNER_ROW_ID, JSON.stringify(candidate));
    res.json({ state: candidate });
  });

  return router;
}
