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
  analyzeAttendance,
  computeConsecutiveStreak,
  createDefaultStudyPlannerState,
  evaluateAchievements,
  formatIsoDateLocal,
  type AchievementMetrics,
  type AchievementStatusItem,
  type AssignmentItem,
  type PersistedAchievementsState,
  type StudyMilestone,
  type StudyPlannerState,
} from '@campusiq/shared';
import { useToast } from '../components/ui';
import { loadAttendanceFromStorage } from '../utils/attendanceStorage';
import { useFocusTimer } from './FocusTimerContext';

export const ACHIEVEMENTS_STORAGE_KEY = 'campusiq_achievements_v1';
const STUDY_PLANNER_STORAGE_KEY = 'campusiq_study_planner_v1';

interface AchievementsContextValue {
  achievements: AchievementStatusItem[];
  metrics: AchievementMetrics;
  totalXp: number;
  currentMilestone: StudyMilestone;
  nextMilestone: StudyMilestone | null;
  nextAchievement: AchievementStatusItem | null;
  unlockedCount: number;
  recentCelebration: AchievementStatusItem | null;
  dismissCelebration: () => void;
  refreshAchievements: () => void;
}

const AchievementsContext = createContext<AchievementsContextValue | null>(null);

function loadPersistedAchievements(): PersistedAchievementsState {
  try {
    const raw = window.localStorage.getItem(ACHIEVEMENTS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PersistedAchievementsState>;
      return {
        unlocked: parsed.unlocked ?? {},
        activityDates: Array.isArray(parsed.activityDates) ? parsed.activityDates : [],
        lifetimeFocusSessions:
          typeof parsed.lifetimeFocusSessions === 'number' ? parsed.lifetimeFocusSessions : 0,
        seenFocusSessionIds: Array.isArray(parsed.seenFocusSessionIds)
          ? parsed.seenFocusSessionIds
          : [],
      };
    }
  } catch {
    // Fall back to fresh empty state
  }
  return {
    unlocked: {},
    activityDates: [],
    lifetimeFocusSessions: 0,
    seenFocusSessionIds: [],
  };
}

function savePersistedAchievements(state: PersistedAchievementsState): void {
  try {
    window.localStorage.setItem(ACHIEVEMENTS_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors
  }
}

function loadPlannerSnapshot(): StudyPlannerState {
  try {
    const raw = window.localStorage.getItem(STUDY_PLANNER_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as StudyPlannerState;
      if (Array.isArray(parsed.subjects) && Array.isArray(parsed.tasks) && parsed.settings) {
        return parsed;
      }
    }
  } catch {
    // Fall back to default planner state
  }
  return createDefaultStudyPlannerState();
}

export function AchievementsProvider({
  assignments,
  activeNav,
  children,
}: {
  assignments: AssignmentItem[];
  activeNav: string;
  children: ReactNode;
}) {
  const { pushToast } = useToast();
  const { daily: focusDaily } = useFocusTimer();

  const [persisted, setPersisted] = useState<PersistedAchievementsState>(loadPersistedAchievements);
  const [recentCelebration, setRecentCelebration] = useState<AchievementStatusItem | null>(null);
  const [pulseTick, setPulseTick] = useState(0);
  const hydratedRef = useRef(false);

  const refreshAchievements = useCallback(() => {
    setPulseTick((t) => t + 1);
  }, []);

  const dismissCelebration = useCallback(() => {
    setRecentCelebration(null);
  }, []);

  // Recompute real metrics from live modules and evaluate unlocks
  const evaluation = useMemo(() => {
    void pulseTick;
    void activeNav;

    const todayIso = formatIsoDateLocal(new Date());
    const planner = loadPlannerSnapshot();
    const attendanceInput = loadAttendanceFromStorage();
    const attendanceResult = analyzeAttendance(attendanceInput);

    const completedAssignments = assignments.filter((a) => a.completed).length;
    const completedStudyTasks = planner.tasks.filter((t) => t.completed).length;

    const focusSessionIds = focusDaily.sessions
      .filter((s) => s.mode === 'focus')
      .map((s) => s.id);
    const newFocusIds = focusSessionIds.filter(
      (id) => !persisted.seenFocusSessionIds.includes(id)
    );
    const totalFocusSessions = persisted.lifetimeFocusSessions + newFocusIds.length;

    const latestFocus = focusDaily.sessions.find((s) => s.mode === 'focus');
    const latestFocusSessionHour = latestFocus
      ? new Date(latestFocus.completedAt).getHours()
      : null;

    const hasActivityToday =
      focusDaily.completedFocusSessions > 0 ||
      completedStudyTasks > 0 ||
      assignments.some(
        (a) => a.completed && a.updatedAt.slice(0, 10) === todayIso
      );

    const activityDates =
      hasActivityToday && !persisted.activityDates.includes(todayIso)
        ? [...persisted.activityDates, todayIso]
        : persisted.activityDates;

    const streakDays = computeConsecutiveStreak(activityDates, todayIso);

    const metrics: AchievementMetrics = {
      totalFocusSessions,
      completedAssignments,
      completedStudyTasks,
      streakDays,
      attendancePct: attendanceResult.currentPercentage,
      totalClasses: attendanceInput.totalClasses,
      preferredStudyTime: planner.settings.preferredTime,
      latestFocusSessionHour,
    };

    const result = evaluateAchievements(metrics, persisted.unlocked, new Date());

    return {
      metrics,
      result,
      nextPersisted: {
        unlocked: result.nextUnlockedMap,
        activityDates,
        lifetimeFocusSessions: totalFocusSessions,
        seenFocusSessionIds: [
          ...persisted.seenFocusSessionIds,
          ...newFocusIds,
        ].slice(-100),
      } satisfies PersistedAchievementsState,
      changed:
        result.newlyUnlocked.length > 0 ||
        newFocusIds.length > 0 ||
        activityDates.length !== persisted.activityDates.length,
    };
  }, [assignments, focusDaily, activeNav, persisted, pulseTick]);

  useEffect(() => {
    if (evaluation.changed) {
      savePersistedAchievements(evaluation.nextPersisted);
      setPersisted(evaluation.nextPersisted);
    }

    if (hydratedRef.current && evaluation.result.newlyUnlocked.length > 0) {
      const firstNew = evaluation.result.newlyUnlocked[0]!;
      setRecentCelebration(firstNew);
      pushToast({
        title: `Achievement Unlocked: ${firstNew.title}`,
        description: `+${firstNew.xp} XP · ${firstNew.description}`,
        variant: 'success',
        durationMs: 5500,
      });
    }

    hydratedRef.current = true;
  }, [evaluation, pushToast]);

  const unlockedCount = evaluation.result.items.filter((i) => i.unlocked).length;

  const value = useMemo<AchievementsContextValue>(
    () => ({
      achievements: evaluation.result.items,
      metrics: evaluation.metrics,
      totalXp: evaluation.result.totalXp,
      currentMilestone: evaluation.result.currentMilestone,
      nextMilestone: evaluation.result.nextMilestone,
      nextAchievement: evaluation.result.nextAchievement,
      unlockedCount,
      recentCelebration,
      dismissCelebration,
      refreshAchievements,
    }),
    [
      evaluation,
      unlockedCount,
      recentCelebration,
      dismissCelebration,
      refreshAchievements,
    ]
  );

  return (
    <AchievementsContext.Provider value={value}>{children}</AchievementsContext.Provider>
  );
}

export function useAchievements(): AchievementsContextValue {
  const ctx = useContext(AchievementsContext);
  if (!ctx) {
    throw new Error('useAchievements must be used within an AchievementsProvider');
  }
  return ctx;
}
