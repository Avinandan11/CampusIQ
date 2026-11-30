import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import {
  createInitialFocusTimerState,
  FOCUS_MODE_CONFIG,
  getNextSuggestedMode,
  reconcileFocusTimerState,
  recordSessionCompletion,
  type DailyFocusSummary,
  type FocusMode,
  type FocusTimerStatus,
  type PersistedFocusTimerState,
} from '@campusiq/shared';
import { useToast } from '../components/ui';

export const FOCUS_TIMER_STORAGE_KEY = 'campusiq_focus_timer_v1';

interface FocusTimerContextValue {
  mode: FocusMode;
  status: FocusTimerStatus;
  remainingSec: number;
  totalSec: number;
  progressPct: number;
  daily: DailyFocusSummary;
  nextSuggestedMode: FocusMode;
  start: () => void;
  pause: () => void;
  resume: () => void;
  reset: () => void;
  switchMode: (nextMode: FocusMode) => void;
  startNextSession: () => void;
}

const FocusTimerContext = createContext<FocusTimerContextValue | null>(null);

function loadPersistedState(): {
  initial: PersistedFocusTimerState;
  completedOnLoad: FocusMode | null;
} {
  try {
    const raw = window.localStorage.getItem(FOCUS_TIMER_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as PersistedFocusTimerState;
      const reconciled = reconcileFocusTimerState(parsed, Date.now());
      return {
        initial: reconciled.state,
        completedOnLoad: reconciled.completedOnLoad,
      };
    }
  } catch {
    // Fall back to fresh state if storage is malformed
  }
  return {
    initial: createInitialFocusTimerState(),
    completedOnLoad: null,
  };
}

function savePersistedState(state: PersistedFocusTimerState): void {
  try {
    window.localStorage.setItem(FOCUS_TIMER_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors
  }
}

export function FocusTimerProvider({ children }: { children: ReactNode }) {
  const { pushToast } = useToast();

  const initialLoadRef = useRef<{
    initial: PersistedFocusTimerState;
    completedOnLoad: FocusMode | null;
  } | null>(null);

  if (!initialLoadRef.current) {
    initialLoadRef.current = loadPersistedState();
  }

  const [timerState, setTimerState] = useState<PersistedFocusTimerState>(
    () => initialLoadRef.current!.initial
  );
  const [remainingSec, setRemainingSec] = useState<number>(() => {
    const init = initialLoadRef.current!.initial;
    if (init.status === 'running' && init.endTimeMs !== null) {
      return Math.max(0, Math.ceil((init.endTimeMs - Date.now()) / 1000));
    }
    return init.pausedRemainingSec;
  });

  const intervalRef = useRef<number | null>(null);
  const notifiedRefreshRef = useRef(false);

  // Persist every authoritative state change
  useEffect(() => {
    savePersistedState(timerState);
  }, [timerState]);

  // If timer completed while browser was closed/refreshed, notify once on mount
  useEffect(() => {
    if (notifiedRefreshRef.current) return;
    const finishedMode = initialLoadRef.current?.completedOnLoad;
    if (finishedMode) {
      notifiedRefreshRef.current = true;
      const meta = FOCUS_MODE_CONFIG[finishedMode];
      pushToast({
        title: `${meta.label} Complete`,
        description:
          finishedMode === 'focus'
            ? 'Your focus session finished. Ready to start a break!'
            : 'Break finished. Ready for your next focus session!',
        variant: 'success',
        durationMs: 6000,
      });
    }
  }, [pushToast]);

  const clearActiveInterval = useCallback(() => {
    if (intervalRef.current !== null) {
      window.clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
  }, []);

  // Single authoritative interval tied to wall-clock endTimeMs (prevents speed-up or duplicate intervals)
  useEffect(() => {
    clearActiveInterval();

    if (timerState.status !== 'running' || timerState.endTimeMs === null) {
      return;
    }

    const endMs = timerState.endTimeMs;
    const activeMode = timerState.mode;

    const tick = () => {
      const nextRemaining = Math.max(0, Math.ceil((endMs - Date.now()) / 1000));

      if (nextRemaining <= 0) {
        clearActiveInterval();
        setRemainingSec(0);
        setTimerState((prev) => {
          // Guard against duplicate completion if already transitioned
          if (prev.status !== 'running') return prev;
          return {
            mode: prev.mode,
            status: 'completed',
            endTimeMs: null,
            pausedRemainingSec: 0,
            daily: recordSessionCompletion(prev.daily, prev.mode, new Date()),
          };
        });

        const meta = FOCUS_MODE_CONFIG[activeMode];
        pushToast({
          title: `${meta.label} Complete!`,
          description:
            activeMode === 'focus'
              ? 'Great work. Your focus count increased—start a break whenever ready.'
              : 'Break complete. Start your next focus session when ready.',
          variant: 'success',
          durationMs: 6500,
        });
        return;
      }

      setRemainingSec((prev) => (prev === nextRemaining ? prev : nextRemaining));
    };

    tick();
    intervalRef.current = window.setInterval(tick, 250);

    return () => {
      clearActiveInterval();
    };
  }, [timerState.status, timerState.endTimeMs, timerState.mode, clearActiveInterval, pushToast]);

  const start = useCallback(() => {
    setTimerState((prev) => {
      const duration = FOCUS_MODE_CONFIG[prev.mode].durationSeconds;
      const endTimeMs = Date.now() + duration * 1000;
      setRemainingSec(duration);
      return {
        ...prev,
        status: 'running',
        endTimeMs,
        pausedRemainingSec: duration,
      };
    });
  }, []);

  const pause = useCallback(() => {
    clearActiveInterval();
    setTimerState((prev) => {
      if (prev.status !== 'running' || prev.endTimeMs === null) return prev;
      const remaining = Math.max(1, Math.ceil((prev.endTimeMs - Date.now()) / 1000));
      setRemainingSec(remaining);
      return {
        ...prev,
        status: 'paused',
        endTimeMs: null,
        pausedRemainingSec: remaining,
      };
    });
  }, [clearActiveInterval]);

  const resume = useCallback(() => {
    setTimerState((prev) => {
      if (prev.status !== 'paused') return prev;
      const remaining = Math.max(1, prev.pausedRemainingSec);
      setRemainingSec(remaining);
      return {
        ...prev,
        status: 'running',
        endTimeMs: Date.now() + remaining * 1000,
      };
    });
  }, []);

  const reset = useCallback(() => {
    clearActiveInterval();
    setTimerState((prev) => {
      const duration = FOCUS_MODE_CONFIG[prev.mode].durationSeconds;
      setRemainingSec(duration);
      return {
        ...prev,
        status: 'idle',
        endTimeMs: null,
        pausedRemainingSec: duration,
      };
    });
  }, [clearActiveInterval]);

  const switchMode = useCallback(
    (nextMode: FocusMode) => {
      clearActiveInterval();
      const duration = FOCUS_MODE_CONFIG[nextMode].durationSeconds;
      setRemainingSec(duration);
      setTimerState((prev) => ({
        ...prev,
        mode: nextMode,
        status: 'idle',
        endTimeMs: null,
        pausedRemainingSec: duration,
      }));
    },
    [clearActiveInterval]
  );

  const startNextSession = useCallback(() => {
    clearActiveInterval();
    setTimerState((prev) => {
      const nextMode = getNextSuggestedMode(prev.mode, prev.daily.completedFocusSessions);
      const duration = FOCUS_MODE_CONFIG[nextMode].durationSeconds;
      setRemainingSec(duration);
      return {
        ...prev,
        mode: nextMode,
        status: 'running',
        endTimeMs: Date.now() + duration * 1000,
        pausedRemainingSec: duration,
      };
    });
  }, [clearActiveInterval]);

  const totalSec = FOCUS_MODE_CONFIG[timerState.mode].durationSeconds;
  const elapsedSec = Math.max(0, totalSec - remainingSec);
  const progressPct = totalSec > 0 ? Math.min(100, (elapsedSec / totalSec) * 100) : 0;
  const nextSuggestedMode = getNextSuggestedMode(
    timerState.mode,
    timerState.daily.completedFocusSessions
  );

  const value = useMemo<FocusTimerContextValue>(
    () => ({
      mode: timerState.mode,
      status: timerState.status,
      remainingSec,
      totalSec,
      progressPct,
      daily: timerState.daily,
      nextSuggestedMode,
      start,
      pause,
      resume,
      reset,
      switchMode,
      startNextSession,
    }),
    [
      timerState.mode,
      timerState.status,
      timerState.daily,
      remainingSec,
      totalSec,
      progressPct,
      nextSuggestedMode,
      start,
      pause,
      resume,
      reset,
      switchMode,
      startNextSession,
    ]
  );

  return (
    <FocusTimerContext.Provider value={value}>{children}</FocusTimerContext.Provider>
  );
}

export function useFocusTimer(): FocusTimerContextValue {
  const ctx = useContext(FocusTimerContext);
  if (!ctx) {
    throw new Error('useFocusTimer must be used within a FocusTimerProvider');
  }
  return ctx;
}
