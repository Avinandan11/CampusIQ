import assert from 'node:assert/strict';
import test from 'node:test';
import {
  createDefaultAssignments,
  createDefaultStudyPlannerState,
  createEmptyDailyFocusSummary,
  generateDemoAssistantReply,
  SUGGESTED_ASSISTANT_PROMPTS,
  type CampusContextSnapshot,
} from '@campusiq/shared';

function buildSnapshot(): CampusContextSnapshot {
  const today = '2026-11-30';
  return {
    attendance: {
      totalClasses: 50,
      attendedClasses: 41,
      targetPercentage: 75,
      upcomingClasses: 5,
      tomorrowClasses: 4,
    },
    assignments: createDefaultAssignments(today),
    studyPlanner: createDefaultStudyPlannerState(today),
    focusDaily: {
      ...createEmptyDailyFocusSummary(today),
      completedFocusSessions: 2,
      totalFocusMinutes: 50,
    },
  };
}

test('Demo assistant returns contextual attendance, exam, study plan, assignment, and daily focus responses', () => {
  const snapshot = buildSnapshot();
  const now = new Date('2026-11-30T12:00:00');

  assert.equal(SUGGESTED_ASSISTANT_PROMPTS.length, 5);

  // Attendance reply uses real 82.0% and 4 missable classes
  const attReply = generateDemoAssistantReply('Help me improve my attendance', snapshot, now);
  assert.match(attReply.content, /82\.0%/);
  assert.match(attReply.content, /4 classes/);

  // Exam prep plan uses Study Planner subjects
  const planReply = generateDemoAssistantReply('Create my exam preparation plan', snapshot, now);
  assert.match(planReply.content, /Algorithms & Complexity/);
  assert.match(planReply.content, /3\.5 hrs\/day/);

  // Tomorrow's exam highlights closest exam
  const examReply = generateDemoAssistantReply("How should I prepare for tomorrow's exam?", snapshot, now);
  assert.match(examReply.content, /Algorithms & Complexity/);
  assert.match(examReply.content, /Dynamic Programming/);

  // Assignments reply lists real pending assignment & stats
  const asgReply = generateDemoAssistantReply('Help me manage my assignments', snapshot, now);
  assert.match(asgReply.content, /Pending:\*\* 5/);
  assert.match(asgReply.content, /Distributed Systems Lab 4/);

  // Plan my day / productivity uses Focus Timer + Study Planner + Assignments
  const dayReply = generateDemoAssistantReply('Plan my day productively', snapshot, now);
  assert.match(dayReply.content, /2 completed sessions/);
  assert.match(dayReply.content, /50 min/);
});
