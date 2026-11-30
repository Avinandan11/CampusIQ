import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildWeeklyScreenTimeTrend,
  calculateWellnessScore,
  generateWellnessRecommendations,
  validateScreenTimeInput,
  WELLNESS_HABITS,
} from '@campusiq/shared';

test('Screen time input validation rejects negative, >24h, and >59m values', () => {
  assert.equal(validateScreenTimeInput(4, 30).valid, true);
  assert.equal(validateScreenTimeInput(24, 0).valid, true);

  assert.equal(validateScreenTimeInput(25, 0).valid, false);
  assert.equal(validateScreenTimeInput(4, 60).valid, false);
  assert.equal(validateScreenTimeInput(24, 15).valid, false);
  assert.equal(validateScreenTimeInput(-1, 10).valid, false);
});

test('Rule-based wellness score, recommendations, and weekly trend compute deterministically', () => {
  assert.equal(WELLNESS_HABITS.length, 5);

  // Best case: <= 4h screen time (50 pts) + all 5 habits (50 pts) = 100
  const maxScore = calculateWellnessScore(
    3,
    30,
    WELLNESS_HABITS.map((h) => h.id)
  );
  assert.equal(maxScore.totalScore, 100);
  assert.equal(maxScore.screenTimePoints, 50);
  assert.equal(maxScore.habitPoints, 50);
  assert.equal(maxScore.tier, 'balanced');

  // High screen time: 8h (50 - 4*7.5 = 20 pts) + 1 habit (10 pts) = 30
  const lowScore = calculateWellnessScore(8, 0, ['took-breaks']);
  assert.equal(lowScore.screenTimePoints, 20);
  assert.equal(lowScore.habitPoints, 10);
  assert.equal(lowScore.totalScore, 30);
  assert.equal(lowScore.tier, 'reset');

  const tips = generateWellnessRecommendations(8, 0, ['took-breaks']);
  assert.ok(tips.some((t) => t.id === 'screen-high'));
  assert.ok(tips.some((t) => t.id === 'habit-avoided-scrolling'));

  const trend = buildWeeklyScreenTimeTrend(4.5, '2026-11-30');
  assert.equal(trend.length, 7);
  assert.equal(trend[6]?.isToday, true);
  assert.equal(trend[6]?.hours, 4.5);
});
