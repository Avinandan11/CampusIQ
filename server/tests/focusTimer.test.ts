import assert from 'node:assert/strict';
import test from 'node:test';
import {
  createInitialFocusTimerState,
  FOCUS_MODE_CONFIG,
  formatCountdown,
  getNextSuggestedMode,
  reconcileFocusTimerState,
} from '@campusiq/shared';

test('Focus timer mode durations, formatting, and next mode recommendations', () => {
  assert.equal(FOCUS_MODE_CONFIG.focus.durationSeconds, 25 * 60);
  assert.equal(FOCUS_MODE_CONFIG['short-break'].durationSeconds, 5 * 60);
  assert.equal(FOCUS_MODE_CONFIG['long-break'].durationSeconds, 15 * 60);

  assert.equal(formatCountdown(1500), '25:00');
  assert.equal(formatCountdown(65), '01:05');
  assert.equal(formatCountdown(0), '00:00');

  assert.equal(getNextSuggestedMode('focus', 1), 'short-break');
  assert.equal(getNextSuggestedMode('focus', 4), 'long-break');
  assert.equal(getNextSuggestedMode('short-break', 2), 'focus');
  assert.equal(getNextSuggestedMode('long-break', 4), 'focus');
});

test('Reconcile handles running timer across page refresh and session expiry', () => {
  const baseMs = new Date('2026-11-30T12:00:00').getTime();
  const initial = createInitialFocusTimerState('2026-11-30');
  const runningState = {
    ...initial,
    status: 'running' as const,
    endTimeMs: baseMs + 10 * 60 * 1000, // 10m left
  };

  // Refresh 2 minutes later -> 8 minutes remaining
  const midRefresh = reconcileFocusTimerState(runningState, baseMs + 2 * 60 * 1000);
  assert.equal(midRefresh.completedOnLoad, null);
  assert.equal(midRefresh.state.status, 'running');
  assert.equal(midRefresh.state.pausedRemainingSec, 8 * 60);

  // Refresh after expiry -> transitions to completed and increments focus count
  const expiredRefresh = reconcileFocusTimerState(runningState, baseMs + 11 * 60 * 1000);
  assert.equal(expiredRefresh.completedOnLoad, 'focus');
  assert.equal(expiredRefresh.state.status, 'completed');
  assert.equal(expiredRefresh.state.daily.completedFocusSessions, 1);
  assert.equal(expiredRefresh.state.daily.totalFocusMinutes, 25);
});
