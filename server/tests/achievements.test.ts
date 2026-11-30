import assert from 'node:assert/strict';
import test from 'node:test';
import {
  computeConsecutiveStreak,
  evaluateAchievements,
  type AchievementMetrics,
} from '@campusiq/shared';

test('Consecutive streak counts unbroken active days ending today or yesterday', () => {
  assert.equal(computeConsecutiveStreak([], '2026-11-30'), 0);
  assert.equal(
    computeConsecutiveStreak(['2026-11-28', '2026-11-29', '2026-11-30'], '2026-11-30'),
    3
  );
  // Broken gap resets streak
  assert.equal(
    computeConsecutiveStreak(['2026-11-26', '2026-11-29', '2026-11-30'], '2026-11-30'),
    2
  );
  // Active yesterday but not yet today still counts yesterday's streak
  assert.equal(
    computeConsecutiveStreak(['2026-11-28', '2026-11-29'], '2026-11-30'),
    2
  );
});

test('Achievements unlock dynamically from tracked metrics and remain persisted once unlocked', () => {
  const baseMetrics: AchievementMetrics = {
    totalFocusSessions: 0,
    completedAssignments: 1,
    completedStudyTasks: 2,
    streakDays: 1,
    attendancePct: 78,
    totalClasses: 20,
    preferredStudyTime: 'Evening',
    latestFocusSessionHour: 16,
  };

  const step1 = evaluateAchievements(baseMetrics, {}, new Date('2026-11-30T16:00:00'));
  assert.equal(step1.items.filter((i) => i.unlocked).length, 0);
  assert.equal(step1.totalXp, 0);
  assert.equal(step1.currentMilestone.label, 'Freshman Starter');

  // Unlock First Focus Session, Assignment Crusher, Night Owl, Study Master, 3-Day Streak, Attendance Champion
  const fullMetrics: AchievementMetrics = {
    totalFocusSessions: 1,
    completedAssignments: 3,
    completedStudyTasks: 5,
    streakDays: 3,
    attendancePct: 82,
    totalClasses: 50,
    preferredStudyTime: 'Night',
    latestFocusSessionHour: 21,
  };

  const step2 = evaluateAchievements(
    fullMetrics,
    step1.nextUnlockedMap,
    new Date('2026-11-30T21:00:00')
  );
  assert.equal(step2.newlyUnlocked.length, 6);
  assert.equal(step2.items.filter((i) => i.unlocked).length, 6);
  assert.equal(step2.currentMilestone.label, 'CampusIQ Master');
  assert.equal(step2.nextAchievement, null);

  // Even if metrics dip later, previously unlocked achievements persist
  const step3 = evaluateAchievements(baseMetrics, step2.nextUnlockedMap, new Date('2026-12-01T10:00:00'));
  assert.equal(step3.newlyUnlocked.length, 0);
  assert.equal(step3.items.filter((i) => i.unlocked).length, 6);
});
