import { addDaysIso, formatIsoDateLocal, formatShortDayLabel } from './studyPlanner.js';

export type WellnessHabitId =
  | 'took-breaks'
  | 'avoided-scrolling'
  | 'focused-study'
  | 'slept-on-time'
  | 'walk-or-stretch';

export interface WellnessHabitDef {
  id: WellnessHabitId;
  label: string;
  hint: string;
  tipIfMissed: string;
}

export const WELLNESS_HABITS: WellnessHabitDef[] = [
  {
    id: 'took-breaks',
    label: 'Took breaks',
    hint: 'Stepped away briefly between study blocks',
    tipIfMissed: 'Take a 5-minute eye and posture break after each 25–45 minute study block (20-20-20 rule).',
  },
  {
    id: 'avoided-scrolling',
    label: 'Avoided unnecessary scrolling',
    hint: 'Skipped passive social or feed browsing',
    tipIfMissed: 'Move social apps off your home screen during study windows to cut passive scrolling.',
  },
  {
    id: 'focused-study',
    label: 'Studied without distractions',
    hint: 'Kept notifications muted while working',
    tipIfMissed: 'Enable Do Not Disturb and pair your next coursework block with the CampusIQ Focus Timer.',
  },
  {
    id: 'slept-on-time',
    label: 'Slept on time',
    hint: 'Ended screen use ahead of bedtime',
    tipIfMissed: 'Set a 30-minute screen wind-down before bed to support steadier next-day focus.',
  },
  {
    id: 'walk-or-stretch',
    label: 'Took a walk or stretched',
    hint: 'Added light physical movement today',
    tipIfMissed: 'A 10-minute walk or shoulder/neck stretch resets mental fatigue faster than another tab.',
  },
];

export interface WellnessState {
  screenTimeHours: number;
  screenTimeMinutes: number;
  completedHabits: WellnessHabitId[];
  updatedAt: string;
}

export interface ScreenTimeValidation {
  valid: boolean;
  errors: {
    hours?: string;
    minutes?: string;
  };
}

export interface WellnessScoreBreakdown {
  totalScore: number;
  screenTimePoints: number;
  habitPoints: number;
  totalScreenHours: number;
  completedCount: number;
  totalHabits: number;
  tier: 'balanced' | 'moderate' | 'reset';
  tierLabel: string;
}

export interface WellnessRecommendation {
  id: string;
  title: string;
  detail: string;
  priority: 'high' | 'medium' | 'positive';
}

export interface WeeklyScreenTimePoint {
  day: string;
  dateLabel: string;
  hours: number;
  isToday: boolean;
}

export function validateScreenTimeInput(
  hours: number,
  minutes: number
): ScreenTimeValidation {
  const errors: ScreenTimeValidation['errors'] = {};

  if (!Number.isFinite(hours) || !Number.isInteger(hours) || hours < 0 || hours > 24) {
    errors.hours = 'Hours must be a whole number between 0 and 24.';
  }

  if (!Number.isFinite(minutes) || !Number.isInteger(minutes) || minutes < 0 || minutes > 59) {
    errors.minutes = 'Minutes must be a whole number between 0 and 59.';
  } else if (hours === 24 && minutes > 0) {
    errors.minutes = 'Total daily screen time cannot exceed 24 hours.';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

/**
 * Transparent rule-based self-reflection score (0-100):
 * - Up to 50 points from daily screen time (50 pts at <= 4h; -7.5 pts per extra hour)
 * - Up to 50 points from completing the 5 daily habits (10 pts each)
 * Note: Not a clinical or scientific health assessment.
 */
export function calculateWellnessScore(
  hours: number,
  minutes: number,
  completedHabits: WellnessHabitId[]
): WellnessScoreBreakdown {
  const safeHours = Math.min(24, Math.max(0, Math.trunc(hours || 0)));
  const safeMinutes = safeHours === 24 ? 0 : Math.min(59, Math.max(0, Math.trunc(minutes || 0)));
  const totalScreenHours = Math.round((safeHours + safeMinutes / 60) * 100) / 100;

  const rawScreenPoints =
    totalScreenHours <= 4
      ? 50
      : Math.max(0, 50 - (totalScreenHours - 4) * 7.5);
  const screenTimePoints = Math.round(rawScreenPoints);

  const uniqueCompleted = new Set(
    completedHabits.filter((id) => WELLNESS_HABITS.some((h) => h.id === id))
  );
  const completedCount = uniqueCompleted.size;
  const totalHabits = WELLNESS_HABITS.length;
  const habitPoints = completedCount * 10;

  const totalScore = Math.min(100, Math.max(0, screenTimePoints + habitPoints));

  const tier: WellnessScoreBreakdown['tier'] =
    totalScore >= 80 ? 'balanced' : totalScore >= 55 ? 'moderate' : 'reset';
  const tierLabel =
    tier === 'balanced' ? 'Balanced' : tier === 'moderate' ? 'Moderate' : 'Needs Reset';

  return {
    totalScore,
    screenTimePoints,
    habitPoints,
    totalScreenHours,
    completedCount,
    totalHabits,
    tier,
    tierLabel,
  };
}

export function generateWellnessRecommendations(
  hours: number,
  minutes: number,
  completedHabits: WellnessHabitId[]
): WellnessRecommendation[] {
  const totalHours = hours + minutes / 60;
  const completedSet = new Set(completedHabits);
  const tips: WellnessRecommendation[] = [];

  if (totalHours > 7) {
    tips.push({
      id: 'screen-high',
      title: 'High daily screen time logged',
      detail: `You entered ${hours}h ${minutes}m today. Consider batching non-essential phone checks into two short windows and switching notes to paper review for 30 minutes.`,
      priority: 'high',
    });
  } else if (totalHours > 5) {
    tips.push({
      id: 'screen-moderate',
      title: 'Keep screen time below 6 hours',
      detail: `At ${hours}h ${minutes}m, adding short screen-free transitions between classes will protect evening focus.`,
      priority: 'medium',
    });
  } else {
    tips.push({
      id: 'screen-good',
      title: 'Mindful screen duration today',
      detail: `${hours}h ${minutes}m stays comfortably within a balanced daily study cadence.`,
      priority: 'positive',
    });
  }

  for (const habit of WELLNESS_HABITS) {
    if (!completedSet.has(habit.id) && tips.length < 4) {
      tips.push({
        id: `habit-${habit.id}`,
        title: `Habit boost: ${habit.label}`,
        detail: habit.tipIfMissed,
        priority: habit.id === 'slept-on-time' || habit.id === 'took-breaks' ? 'high' : 'medium',
      });
    }
  }

  if (completedSet.size === WELLNESS_HABITS.length) {
    tips.push({
      id: 'habits-complete',
      title: 'All 5 daily habits completed',
      detail: 'Strong consistency today—keep protecting your rest and break rhythm tomorrow.',
      priority: 'positive',
    });
  }

  return tips;
}

const SAMPLE_PRIOR_HOURS = [5.4, 6.2, 4.8, 6.8, 5.1, 4.5];

export function buildWeeklyScreenTimeTrend(
  todayHours: number,
  todayIso: string = formatIsoDateLocal(new Date())
): WeeklyScreenTimePoint[] {
  const points: WeeklyScreenTimePoint[] = [];

  for (let offset = -6; offset <= 0; offset++) {
    const dateIso = addDaysIso(todayIso, offset);
    const shortLabel = formatShortDayLabel(dateIso);
    const weekday = shortLabel.split(',')[0] ?? shortLabel;
    const isToday = offset === 0;
    const hours = isToday
      ? Math.round(todayHours * 10) / 10
      : SAMPLE_PRIOR_HOURS[offset + 6] ?? 5.5;

    points.push({
      day: isToday ? 'Today' : weekday,
      dateLabel: isToday ? `Today (${shortLabel})` : shortLabel,
      hours,
      isToday,
    });
  }

  return points;
}

export function createDefaultWellnessState(): WellnessState {
  return {
    screenTimeHours: 4,
    screenTimeMinutes: 30,
    completedHabits: ['took-breaks', 'focused-study', 'walk-or-stretch'],
    updatedAt: new Date().toISOString(),
  };
}
