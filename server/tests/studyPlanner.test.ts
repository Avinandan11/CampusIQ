import assert from 'node:assert/strict';
import test from 'node:test';
import {
  computeSubjectPriorityScore,
  createDefaultStudyPlannerState,
  generateStudySchedule,
  summarizeStudyPlan,
  type ApiErrorResponse,
  type StudyPlannerState,
  type StudySubject,
} from '@campusiq/shared';
import { createApp } from '../src/app.js';
import { loadConfig } from '../src/config/env.js';
import { createDatabase } from '../src/db/database.js';
import { invokeApp } from './helpers/invokeApp.js';

test('Rule-based scheduler prioritizes harder subjects and closer exams', () => {
  const refDate = '2026-11-30';
  const subjects: StudySubject[] = [
    {
      id: 'easy-far',
      name: 'Elective History',
      examDate: '2026-12-20',
      difficulty: 'Easy',
      topics: ['Unit 1', 'Unit 2'],
      color: '#34d399',
    },
    {
      id: 'hard-near',
      name: 'Compilers',
      examDate: '2026-12-03',
      difficulty: 'Hard',
      topics: ['Lexing', 'Parsing', 'Codegen'],
      color: '#22d3ee',
    },
  ];

  const nearScore = computeSubjectPriorityScore(subjects[1]!, refDate);
  const farScore = computeSubjectPriorityScore(subjects[0]!, refDate);
  assert.ok(nearScore.priorityScore > farScore.priorityScore);

  const tasks = generateStudySchedule(
    subjects,
    { dailyHours: 3, preferredTime: 'Morning' },
    refDate
  );

  // 7 days * 3 hours/day = 21 total hours
  const totalHours = tasks.reduce((sum, t) => sum + t.durationHours, 0);
  assert.equal(totalHours, 21);

  // Must include both study and revision sessions
  assert.ok(tasks.some((t) => t.kind === 'study'));
  assert.ok(tasks.some((t) => t.kind === 'revision'));

  // Morning preferred time starts at 08:00
  assert.ok(tasks[0]!.timeSlot.startsWith('08:00'));

  const summary = summarizeStudyPlan(subjects, tasks, refDate);
  assert.equal(summary[0]!.subject.id, 'hard-near');
  assert.ok(summary[0]!.plannedHours >= summary[1]!.plannedHours);
});

test('Study planner SQLite API persists and validates study plan state', async () => {
  const dbHandle = createDatabase(':memory:');
  const config = loadConfig();
  const app = createApp({ config, dbHandle });

  try {
    // Initial GET returns null before any plan is saved
    const initialRes = await invokeApp<{ state: StudyPlannerState | null }>(app, {
      url: '/api/study-planner',
    });
    assert.equal(initialRes.status, 200);
    assert.equal(initialRes.json().state, null);

    // PUT valid study plan state
    const sampleState = createDefaultStudyPlannerState('2026-11-30');
    sampleState.tasks[0]!.completed = true;

    const putRes = await invokeApp<{ state: StudyPlannerState }>(app, {
      method: 'PUT',
      url: '/api/study-planner',
      body: { state: sampleState },
    });
    assert.equal(putRes.status, 200);
    assert.equal(putRes.json().state.subjects.length, 3);

    // Subsequent GET returns persisted state with completed task preserved
    const loadedRes = await invokeApp<{ state: StudyPlannerState | null }>(app, {
      url: '/api/study-planner',
    });
    assert.equal(loadedRes.status, 200);
    assert.equal(loadedRes.json().state?.tasks[0]?.completed, true);

    // PUT invalid payload returns 400 VALIDATION_ERROR
    const badRes = await invokeApp<ApiErrorResponse>(app, {
      method: 'PUT',
      url: '/api/study-planner',
      body: { state: { subjects: [], tasks: [], settings: { dailyHours: 99, preferredTime: 'Morning' } } },
    });
    assert.equal(badRes.status, 400);
    assert.equal(badRes.json().error.code, 'VALIDATION_ERROR');
  } finally {
    dbHandle.close();
  }
});
