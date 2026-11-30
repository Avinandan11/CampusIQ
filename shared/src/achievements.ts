import { addDaysIso, formatIsoDateLocal, type PreferredStudyTime } from './studyPlanner.js';

export type AchievementId =
  | 'first-focus'
  | 'assignment-crusher'
  | 'streak-3'
  | 'night-owl'
  | 'study-master'
  | 'attendance-champion';

export interface AchievementDefinition {
  id: AchievementId;
  title: string;
  description: string;
  conditionLabel: string;
  category: 'Focus' | 'Assignments' | 'Consistency' | 'Study' | 'Attendance';
  xp: number;
  targetValue: number;
  unitLabel: string;
}

export const ACHIEVEMENT_DEFINITIONS: AchievementDefinition[] = [
  {
    id: 'first-focus',
    title: 'First Focus Session',
    description: 'Completed your first deep-work Pomodoro session in the Focus Timer.',
    conditionLabel: 'Complete 1 Focus session',
    category: 'Focus',
    xp: 100,
    targetValue: 1,
    unitLabel: 'session',
  },
  {
    id: 'assignment-crusher',
    title: 'Assignment Crusher',
    description: 'Powered through coursework by completing at least 3 assignments.',
    conditionLabel: 'Complete 3 assignments',
    category: 'Assignments',
    xp: 150,
    targetValue: 3,
    unitLabel: 'assignments',
  },
  {
    id: 'streak-3',
    title: '3-Day Study Streak',
    description: 'Maintained active study or focus momentum across 3 consecutive days.',
    conditionLabel: 'Reach a 3-day study streak',
    category: 'Consistency',
    xp: 150,
    targetValue: 3,
    unitLabel: 'days',
  },
  {
    id: 'night-owl',
    title: 'Night Owl',
    description: 'Planned evening/night focus via Night preference or finished a focus block at/after 20:00.',
    conditionLabel: 'Set Study Planner to Night or finish Focus ≥ 20:00',
    category: 'Study',
    xp: 120,
    targetValue: 1,
    unitLabel: 'trigger',
  },
  {
    id: 'study-master',
    title: 'Study Master',
    description: 'Completed 5 scheduled topic study or revision tasks in Smart Study Planner.',
    conditionLabel: 'Complete 5 Study Planner tasks',
    category: 'Study',
    xp: 200,
    targetValue: 5,
    unitLabel: 'tasks',
  },
  {
    id: 'attendance-champion',
    title: 'Attendance Champion',
    description: 'Sustained 80% or higher attendance across at least 10 conducted classes.',
    conditionLabel: 'Reach ≥ 80% attendance (min 10 classes)',
    category: 'Attendance',
    xp: 150,
    targetValue: 80,
    unitLabel: '%',
  },
];

export interface AchievementMetrics {
  totalFocusSessions: number;
  completedAssignments: number;
  completedStudyTasks: number;
  streakDays: number;
  attendancePct: number | null;
  totalClasses: number;
  preferredStudyTime: PreferredStudyTime;
  latestFocusSessionHour: number | null;
}

export type UnlockedAchievementMap = Partial<Record<AchievementId, string>>;

export interface PersistedAchievementsState {
  unlocked: UnlockedAchievementMap;
  activityDates: string[];
  lifetimeFocusSessions: number;
  seenFocusSessionIds: string[];
}

export interface AchievementStatusItem extends AchievementDefinition {
  unlocked: boolean;
  unlockedAt: string | null;
  currentValue: number;
  progressPct: number;
  remainingText: string;
}

export interface StudyMilestone {
  label: string;
  minXp: number;
}

export const STUDY_MILESTONES: StudyMilestone[] = [
  { label: 'Freshman Starter', minXp: 0 },
  { label: 'Focused Scholar', minXp: 150 },
  { label: 'Campus Strategist', minXp: 400 },
  { label: 'CampusIQ Master', minXp: 700 },
];

export function computeConsecutiveStreak(
  activityDates: string[],
  todayIso: string = formatIsoDateLocal(new Date())
): number {
  const dateSet = new Set(activityDates);
  if (dateSet.size === 0) return 0;

  let cursor = dateSet.has(todayIso) ? todayIso : addDaysIso(todayIso, -1);
  if (!dateSet.has(cursor)) return 0;

  let streak = 0;
  while (dateSet.has(cursor)) {
    streak += 1;
    cursor = addDaysIso(cursor, -1);
  }
  return streak;
}

function getCurrentValueForAchievement(
  id: AchievementId,
  metrics: AchievementMetrics
): { current: number; met: boolean; remainingText: string } {
  switch (id) {
    case 'first-focus': {
      const current = Math.min(1, Math.max(0, metrics.totalFocusSessions));
      const met = metrics.totalFocusSessions >= 1;
      return {
        current,
        met,
        remainingText: met ? 'Completed' : '1 focus session remaining',
      };
    }
    case 'assignment-crusher': {
      const current = Math.min(3, Math.max(0, metrics.completedAssignments));
      const met = metrics.completedAssignments >= 3;
      const rem = Math.max(0, 3 - metrics.completedAssignments);
      return {
        current,
        met,
        remainingText: met ? 'Completed' : `${rem} more ${rem === 1 ? 'assignment' : 'assignments'}`,
      };
    }
    case 'streak-3': {
      const current = Math.min(3, Math.max(0, metrics.streakDays));
      const met = metrics.streakDays >= 3;
      const rem = Math.max(0, 3 - metrics.streakDays);
      return {
        current,
        met,
        remainingText: met ? 'Completed' : `${rem} more consecutive ${rem === 1 ? 'day' : 'days'}`,
      };
    }
    case 'night-owl': {
      const isNightPreference = metrics.preferredStudyTime === 'Night';
      const isLateFocus =
        metrics.latestFocusSessionHour !== null && metrics.latestFocusSessionHour >= 20;
      const met = isNightPreference || isLateFocus;
      return {
        current: met ? 1 : 0,
        met,
        remainingText: met ? 'Completed' : 'Switch planner to Night or finish a late focus block',
      };
    }
    case 'study-master': {
      const current = Math.min(5, Math.max(0, metrics.completedStudyTasks));
      const met = metrics.completedStudyTasks >= 5;
      const rem = Math.max(0, 5 - metrics.completedStudyTasks);
      return {
        current,
        met,
        remainingText: met ? 'Completed' : `${rem} more study ${rem === 1 ? 'task' : 'tasks'}`,
      };
    }
    case 'attendance-champion': {
      const pct = metrics.attendancePct ?? 0;
      const current = Math.min(80, Math.round(pct));
      const met = metrics.totalClasses >= 10 && pct >= 80;
      return {
        current,
        met,
        remainingText: met
          ? 'Completed'
          : metrics.totalClasses < 10
            ? `Log ${10 - metrics.totalClasses} more classes and reach 80%`
            : `Raise attendance by ${(80 - pct).toFixed(1)}%`,
      };
    }
  }
}

export function evaluateAchievements(
  metrics: AchievementMetrics,
  previousUnlocked: UnlockedAchievementMap,
  now: Date = new Date()
): {
  items: AchievementStatusItem[];
  newlyUnlocked: AchievementStatusItem[];
  nextUnlockedMap: UnlockedAchievementMap;
  totalXp: number;
  currentMilestone: StudyMilestone;
  nextMilestone: StudyMilestone | null;
  nextAchievement: AchievementStatusItem | null;
} {
  const nextUnlockedMap: UnlockedAchievementMap = { ...previousUnlocked };
  const newlyUnlocked: AchievementStatusItem[] = [];
  const items: AchievementStatusItem[] = [];

  for (const def of ACHIEVEMENT_DEFINITIONS) {
    const existingUnlockedAt = previousUnlocked[def.id] ?? null;
    const { current, met, remainingText } = getCurrentValueForAchievement(def.id, metrics);

    let unlocked = Boolean(existingUnlockedAt);
    let unlockedAt = existingUnlockedAt;

    if (!unlocked && met) {
      unlocked = true;
      unlockedAt = now.toISOString();
      nextUnlockedMap[def.id] = unlockedAt;
    }

    const displayCurrent = unlocked ? def.targetValue : current;
    const progressPct = unlocked
      ? 100
      : Math.min(100, Math.round((displayCurrent / def.targetValue) * 100));

    const item: AchievementStatusItem = {
      ...def,
      unlocked,
      unlockedAt,
      currentValue: displayCurrent,
      progressPct,
      remainingText: unlocked ? 'Unlocked' : remainingText,
    };

    items.push(item);
    if (!existingUnlockedAt && unlocked) {
      newlyUnlocked.push(item);
    }
  }

  const totalXp = items
    .filter((i) => i.unlocked)
    .reduce((sum, i) => sum + i.xp, 0);

  let currentMilestone = STUDY_MILESTONES[0]!;
  let nextMilestone: StudyMilestone | null = null;
  for (let i = 0; i < STUDY_MILESTONES.length; i++) {
    const m = STUDY_MILESTONES[i]!;
    if (totalXp >= m.minXp) {
      currentMilestone = m;
      nextMilestone = STUDY_MILESTONES[i + 1] ?? null;
    }
  }

  const lockedItems = items.filter((i) => !i.unlocked);
  const nextAchievement =
    lockedItems.length > 0
      ? [...lockedItems].sort((a, b) => b.progressPct - a.progressPct)[0]!
      : null;

  return {
    items,
    newlyUnlocked,
    nextUnlockedMap,
    totalXp,
    currentMilestone,
    nextMilestone,
    nextAchievement,
  };
}
