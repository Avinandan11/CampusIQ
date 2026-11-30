import { formatIsoDateLocal } from './studyPlanner.js';

export type FocusMode = 'focus' | 'short-break' | 'long-break';
export type FocusTimerStatus = 'idle' | 'running' | 'paused' | 'completed';

export interface FocusModeMeta {
  id: FocusMode;
  label: string;
  shortLabel: string;
  durationSeconds: number;
  description: string;
}

export const FOCUS_MODE_CONFIG: Record<FocusMode, FocusModeMeta> = {
  focus: {
    id: 'focus',
    label: 'Focus Session',
    shortLabel: 'Focus',
    durationSeconds: 25 * 60,
    description: 'Deep uninterrupted study or coursework block',
  },
  'short-break': {
    id: 'short-break',
    label: 'Short Break',
    shortLabel: 'Short Break',
    durationSeconds: 5 * 60,
    description: 'Brief mental reset away from screens',
  },
  'long-break': {
    id: 'long-break',
    label: 'Long Break',
    shortLabel: 'Long Break',
    durationSeconds: 15 * 60,
    description: 'Extended recovery after a 4-session cycle',
  },
};

export interface FocusSessionEntry {
  id: string;
  mode: FocusMode;
  durationMinutes: number;
  completedAt: string;
}

export interface DailyFocusSummary {
  date: string; // YYYY-MM-DD
  completedFocusSessions: number;
  completedShortBreaks: number;
  completedLongBreaks: number;
  totalFocusMinutes: number;
  dailyGoalSessions: number;
  sessions: FocusSessionEntry[];
}

export interface PersistedFocusTimerState {
  mode: FocusMode;
  status: FocusTimerStatus;
  endTimeMs: number | null;
  pausedRemainingSec: number;
  daily: DailyFocusSummary;
}

export function formatCountdown(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function getNextSuggestedMode(
  finishedMode: FocusMode,
  completedFocusSessions: number
): FocusMode {
  if (finishedMode === 'focus') {
    if (completedFocusSessions > 0 && completedFocusSessions % 4 === 0) {
      return 'long-break';
    }
    return 'short-break';
  }
  return 'focus';
}

export function createEmptyDailyFocusSummary(
  todayIso: string = formatIsoDateLocal(new Date())
): DailyFocusSummary {
  return {
    date: todayIso,
    completedFocusSessions: 0,
    completedShortBreaks: 0,
    completedLongBreaks: 0,
    totalFocusMinutes: 0,
    dailyGoalSessions: 4,
    sessions: [],
  };
}

export function createInitialFocusTimerState(
  todayIso: string = formatIsoDateLocal(new Date())
): PersistedFocusTimerState {
  return {
    mode: 'focus',
    status: 'idle',
    endTimeMs: null,
    pausedRemainingSec: FOCUS_MODE_CONFIG.focus.durationSeconds,
    daily: createEmptyDailyFocusSummary(todayIso),
  };
}

export function recordSessionCompletion(
  daily: DailyFocusSummary,
  mode: FocusMode,
  now: Date = new Date()
): DailyFocusSummary {
  const todayIso = formatIsoDateLocal(now);
  const base = daily.date === todayIso ? daily : createEmptyDailyFocusSummary(todayIso);
  const durationMinutes = Math.round(FOCUS_MODE_CONFIG[mode].durationSeconds / 60);

  const entry: FocusSessionEntry = {
    id: `fs-${now.getTime()}-${Math.random().toString(36).slice(2, 6)}`,
    mode,
    durationMinutes,
    completedAt: now.toISOString(),
  };

  return {
    ...base,
    completedFocusSessions:
      base.completedFocusSessions + (mode === 'focus' ? 1 : 0),
    completedShortBreaks:
      base.completedShortBreaks + (mode === 'short-break' ? 1 : 0),
    completedLongBreaks:
      base.completedLongBreaks + (mode === 'long-break' ? 1 : 0),
    totalFocusMinutes:
      base.totalFocusMinutes + (mode === 'focus' ? durationMinutes : 0),
    sessions: [entry, ...base.sessions].slice(0, 12),
  };
}

export function reconcileFocusTimerState(
  saved: PersistedFocusTimerState,
  nowMs: number = Date.now()
): { state: PersistedFocusTimerState; completedOnLoad: FocusMode | null } {
  const nowDate = new Date(nowMs);
  const todayIso = formatIsoDateLocal(nowDate);
  const normalizedDaily =
    saved.daily?.date === todayIso
      ? saved.daily
      : createEmptyDailyFocusSummary(todayIso);

  const mode = FOCUS_MODE_CONFIG[saved.mode] ? saved.mode : 'focus';

  if (saved.status === 'running' && typeof saved.endTimeMs === 'number') {
    const remainingSec = Math.ceil((saved.endTimeMs - nowMs) / 1000);
    if (remainingSec > 0) {
      return {
        state: {
          mode,
          status: 'running',
          endTimeMs: saved.endTimeMs,
          pausedRemainingSec: remainingSec,
          daily: normalizedDaily,
        },
        completedOnLoad: null,
      };
    }

    // Timer expired while refreshed/closed
    const updatedDaily = recordSessionCompletion(normalizedDaily, mode, nowDate);
    return {
      state: {
        mode,
        status: 'completed',
        endTimeMs: null,
        pausedRemainingSec: 0,
        daily: updatedDaily,
      },
      completedOnLoad: mode,
    };
  }

  return {
    state: {
      mode,
      status: saved.status === 'completed' ? 'completed' : saved.status === 'paused' ? 'paused' : 'idle',
      endTimeMs: null,
      pausedRemainingSec:
        typeof saved.pausedRemainingSec === 'number' && saved.pausedRemainingSec >= 0
          ? saved.pausedRemainingSec
          : FOCUS_MODE_CONFIG[mode].durationSeconds,
      daily: normalizedDaily,
    },
    completedOnLoad: null,
  };
}
