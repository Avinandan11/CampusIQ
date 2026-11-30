import assert from 'node:assert/strict';
import test from 'node:test';
import {
  analyzeAttendance,
  calculateClassesRequired,
  calculateMaxMissable,
  validateAttendanceInput,
} from '@campusiq/shared';

test('Safe scenario: 41/50 attended (82%) with 75% target and 5 upcoming', () => {
  const result = analyzeAttendance({
    totalClasses: 50,
    attendedClasses: 41,
    targetPercentage: 75,
    upcomingClasses: 5,
    tomorrowClasses: 4,
  });

  assert.equal(result.currentPercentage, 82);
  assert.equal(result.status, 'safe');
  assert.equal(result.classesRequired, 0);
  // 41 / (50 + 4) = 75.9% >= 75%, 41 / 55 = 74.5% < 75%
  assert.equal(result.maxMissable, 4);
  // (41 + 5) / (50 + 5) = 83.636 -> 83.6%
  assert.equal(result.projectedIfAttendAll, 83.6);
  // 41 / 55 = 74.545 -> 74.5%
  assert.equal(result.projectedIfMissAll, 74.5);

  // Tomorrow Simulator (4 classes tomorrow -> total 54)
  assert.equal(result.tomorrowScenarios.length, 4);
  assert.equal(result.tomorrowScenarios[0]?.projectedPercentage, 83.3); // 45/54
  assert.equal(result.tomorrowScenarios[1]?.projectedPercentage, 81.5); // 44/54
  assert.equal(result.tomorrowScenarios[2]?.projectedPercentage, 79.6); // 43/54
  assert.equal(result.tomorrowScenarios[3]?.projectedPercentage, 75.9); // 41/54
});

test('Critical scenario: 33/50 attended (66%) with 75% target', () => {
  const result = analyzeAttendance({
    totalClasses: 50,
    attendedClasses: 33,
    targetPercentage: 75,
    upcomingClasses: 6,
    tomorrowClasses: 3,
  });

  assert.equal(result.currentPercentage, 66);
  assert.equal(result.status, 'critical');
  assert.equal(result.maxMissable, 0);
  // (33 + x)/(50 + x) >= 0.75 -> 33 + x >= 37.5 + 0.75x -> 0.25x >= 4.5 -> x = 18
  assert.equal(result.classesRequired, 18);
  // Check exact boundary: (33+18)/(50+18) = 51/68 = 75%, (33+17)/(50+17) = 50/67 = 74.6%
  assert.equal((33 + 18) / (50 + 18) >= 0.75, true);
  assert.equal((33 + 17) / (50 + 17) >= 0.75, false);
});

test('Warning scenario: 31/40 attended (77.5%) close to 75% target', () => {
  const result = analyzeAttendance({
    totalClasses: 40,
    attendedClasses: 31,
    targetPercentage: 75,
    upcomingClasses: 4,
    tomorrowClasses: 1,
  });

  assert.equal(result.currentPercentage, 77.5);
  assert.equal(result.status, 'warning');
  assert.equal(result.classesRequired, 0);
  assert.equal(result.maxMissable, 1); // 31/41 = 75.6% >= 75%, 31/42 = 73.8% < 75%

  // With only 1 class tomorrow, "miss two classes" must be marked unavailable
  const missTwo = result.tomorrowScenarios.find((s) => s.id === 'miss-two');
  assert.equal(missTwo?.available, false);
});

test('Zero classes conducted and impossible 100% target edge cases', () => {
  const zeroResult = analyzeAttendance({
    totalClasses: 0,
    attendedClasses: 0,
    targetPercentage: 75,
    upcomingClasses: 3,
  });
  assert.equal(zeroResult.hasConductedClasses, false);
  assert.equal(zeroResult.currentPercentage, null);
  assert.equal(zeroResult.status, 'empty');
  assert.equal(zeroResult.classesRequired, 1);
  assert.equal(zeroResult.maxMissable, 0);
  assert.equal(zeroResult.projectedIfAttendAll, 100);
  assert.equal(zeroResult.projectedIfMissAll, 0);

  // Impossible 100% target when at least 1 class was missed
  assert.equal(calculateClassesRequired(9, 10, 100), null);
  const impossibleResult = analyzeAttendance({
    totalClasses: 10,
    attendedClasses: 9,
    targetPercentage: 100,
    upcomingClasses: 2,
  });
  assert.equal(impossibleResult.targetImpossible, true);
  assert.equal(impossibleResult.classesRequired, null);

  // Exact boundary: 3/4 = 75% -> 0 required, 0 missable
  assert.equal(calculateClassesRequired(3, 4, 75), 0);
  assert.equal(calculateMaxMissable(3, 4, 75), 0);
});

test('Validation rejects negative numbers, attended > total, decimals, and out-of-range targets', () => {
  const bad1 = validateAttendanceInput({
    totalClasses: 10,
    attendedClasses: 12,
    targetPercentage: 75,
    upcomingClasses: 2,
  });
  assert.equal(bad1.valid, false);
  assert.ok(bad1.errors.attendedClasses);

  const bad2 = validateAttendanceInput({
    totalClasses: -5,
    attendedClasses: 0,
    targetPercentage: 120,
    upcomingClasses: 1.5,
  });
  assert.equal(bad2.valid, false);
  assert.ok(bad2.errors.totalClasses);
  assert.ok(bad2.errors.targetPercentage);
  assert.ok(bad2.errors.upcomingClasses);
});
