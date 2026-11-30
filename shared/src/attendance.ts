import { PLATFORM_DEFAULTS } from './types.js';

export type AttendanceStatus = 'safe' | 'warning' | 'critical' | 'empty';

export interface AttendanceInput {
  totalClasses: number;
  attendedClasses: number;
  targetPercentage: number;
  upcomingClasses: number;
  tomorrowClasses?: number;
}

export interface AttendanceValidationResult {
  valid: boolean;
  errors: Partial<Record<keyof AttendanceInput, string>>;
}

export interface TomorrowScenario {
  id: 'attend-all' | 'miss-one' | 'miss-two' | 'miss-all';
  label: string;
  description: string;
  available: boolean;
  unavailableReason?: string;
  attendedTomorrow: number;
  missedTomorrow: number;
  projectedPercentage: number | null;
  deltaPercentage: number | null;
  status: AttendanceStatus;
}

export interface AttendanceIntelligenceResult {
  hasConductedClasses: boolean;
  currentPercentage: number | null;
  targetPercentage: number;
  marginPercentage: number | null;
  status: AttendanceStatus;
  statusLabel: string;
  statusExplanation: string;
  classesRequired: number | null;
  targetImpossible: boolean;
  impossibleReason?: string;
  maxMissable: number | null;
  maxMissableUnlimited: boolean;
  projectedIfAttendAll: number | null;
  projectedIfMissAll: number | null;
  tomorrowScenarios: TomorrowScenario[];
}

const EPSILON = 1e-9;

export function roundPercentage(value: number, decimals = 1): number {
  const factor = 10 ** decimals;
  return Math.round((value + Number.EPSILON) * factor) / factor;
}

export function validateAttendanceInput(input: AttendanceInput): AttendanceValidationResult {
  const errors: Partial<Record<keyof AttendanceInput, string>> = {};

  if (!Number.isFinite(input.totalClasses) || !Number.isInteger(input.totalClasses) || input.totalClasses < 0) {
    errors.totalClasses = 'Total classes must be a whole number (0 or greater).';
  }

  if (
    !Number.isFinite(input.attendedClasses) ||
    !Number.isInteger(input.attendedClasses) ||
    input.attendedClasses < 0
  ) {
    errors.attendedClasses = 'Classes attended must be a whole number (0 or greater).';
  } else if (
    Number.isFinite(input.totalClasses) &&
    Number.isInteger(input.totalClasses) &&
    input.totalClasses >= 0 &&
    input.attendedClasses > input.totalClasses
  ) {
    errors.attendedClasses = 'Classes attended cannot exceed total classes conducted.';
  }

  if (
    !Number.isFinite(input.targetPercentage) ||
    input.targetPercentage < 1 ||
    input.targetPercentage > 100
  ) {
    errors.targetPercentage = 'Target attendance must be between 1% and 100%.';
  }

  if (
    !Number.isFinite(input.upcomingClasses) ||
    !Number.isInteger(input.upcomingClasses) ||
    input.upcomingClasses < 0
  ) {
    errors.upcomingClasses = 'Upcoming classes must be a whole number (0 or greater).';
  }

  if (input.tomorrowClasses !== undefined) {
    if (
      !Number.isFinite(input.tomorrowClasses) ||
      !Number.isInteger(input.tomorrowClasses) ||
      input.tomorrowClasses < 1 ||
      input.tomorrowClasses > 16
    ) {
      errors.tomorrowClasses = 'Tomorrow classes must be a whole number between 1 and 16.';
    }
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

export function classifyAttendanceStatus(
  percentage: number | null,
  targetPercentage: number
): { status: AttendanceStatus; label: string } {
  if (percentage === null) {
    return { status: 'empty', label: 'No Classes Yet' };
  }

  const margin = percentage - targetPercentage;
  if (margin < -EPSILON) {
    return { status: 'critical', label: 'Critical' };
  }
  if (margin < 5 - EPSILON) {
    return { status: 'warning', label: 'Warning' };
  }
  return { status: 'safe', label: 'Safe' };
}

/**
 * Computes minimum integer x >= 0 such that (attended + x) / (total + x) >= target / 100.
 * Returns null if mathematically impossible (e.g., target === 100% after missing a class).
 */
export function calculateClassesRequired(
  attended: number,
  total: number,
  targetPercentage: number
): number | null {
  if (total === 0) {
    return targetPercentage <= 0 ? 0 : 1;
  }

  if (attended * 100 + EPSILON >= targetPercentage * total) {
    return 0;
  }

  if (targetPercentage >= 100 && attended < total) {
    return null;
  }

  let x = Math.ceil((targetPercentage * total - 100 * attended) / (100 - targetPercentage));
  if (x < 0) x = 0;

  while ((attended + x) * 100 + EPSILON < targetPercentage * (total + x)) {
    x += 1;
  }
  while (x > 0 && (attended + x - 1) * 100 + EPSILON >= targetPercentage * (total + x - 1)) {
    x -= 1;
  }

  return x;
}

/**
 * Computes maximum integer x >= 0 such that attended / (total + x) >= target / 100.
 * Returns null if unlimited (target === 0).
 */
export function calculateMaxMissable(
  attended: number,
  total: number,
  targetPercentage: number
): number | null {
  if (targetPercentage <= 0) {
    return null;
  }

  if (total === 0) {
    return 0;
  }

  if (attended * 100 + EPSILON < targetPercentage * total) {
    return 0;
  }

  let x = Math.floor((100 * attended - targetPercentage * total) / targetPercentage);
  if (x < 0) x = 0;

  while (x > 0 && attended * 100 + EPSILON < targetPercentage * (total + x)) {
    x -= 1;
  }
  while (attended * 100 + EPSILON >= targetPercentage * (total + x + 1)) {
    x += 1;
  }

  return x;
}

function buildTomorrowScenario(
  id: TomorrowScenario['id'],
  label: string,
  description: string,
  attended: number,
  total: number,
  tomorrowClasses: number,
  missedTomorrow: number,
  currentPct: number | null,
  targetPct: number
): TomorrowScenario {
  if (missedTomorrow > tomorrowClasses) {
    return {
      id,
      label,
      description,
      available: false,
      unavailableReason: `Requires at least ${missedTomorrow} classes tomorrow`,
      attendedTomorrow: 0,
      missedTomorrow,
      projectedPercentage: null,
      deltaPercentage: null,
      status: 'empty',
    };
  }

  const attendedTomorrow = tomorrowClasses - missedTomorrow;
  const newTotal = total + tomorrowClasses;
  const newAttended = attended + attendedTomorrow;
  const projected = newTotal === 0 ? null : roundPercentage((newAttended / newTotal) * 100, 1);
  const delta =
    projected !== null && currentPct !== null
      ? roundPercentage(projected - currentPct, 1)
      : projected;
  const { status } = classifyAttendanceStatus(projected, targetPct);

  return {
    id,
    label,
    description,
    available: true,
    attendedTomorrow,
    missedTomorrow,
    projectedPercentage: projected,
    deltaPercentage: delta,
    status,
  };
}

export function analyzeAttendance(rawInput: AttendanceInput): AttendanceIntelligenceResult {
  const total = Math.max(0, Math.trunc(rawInput.totalClasses));
  const attended = Math.min(total, Math.max(0, Math.trunc(rawInput.attendedClasses)));
  const target = Math.min(
    100,
    Math.max(1, Number.isFinite(rawInput.targetPercentage) ? rawInput.targetPercentage : PLATFORM_DEFAULTS.MIN_ATTENDANCE_PCT)
  );
  const upcoming = Math.max(0, Math.trunc(rawInput.upcomingClasses));
  const tomorrow = Math.min(16, Math.max(1, Math.trunc(rawInput.tomorrowClasses ?? 4)));

  const hasConductedClasses = total > 0;
  const rawCurrentPct = hasConductedClasses ? (attended / total) * 100 : null;
  const currentPercentage = rawCurrentPct === null ? null : roundPercentage(rawCurrentPct, 1);
  const marginPercentage =
    currentPercentage === null ? null : roundPercentage(currentPercentage - target, 1);

  const { status, label: statusLabel } = classifyAttendanceStatus(rawCurrentPct, target);

  const classesRequired = calculateClassesRequired(attended, total, target);
  const targetImpossible = classesRequired === null;
  const impossibleReason = targetImpossible
    ? 'A 100% target cannot be reached once one or more classes have been missed.'
    : undefined;

  const maxMissable = calculateMaxMissable(attended, total, target);
  const maxMissableUnlimited = maxMissable === null;

  let statusExplanation: string;
  if (!hasConductedClasses) {
    statusExplanation = 'Enter conducted classes to compute your live attendance standing.';
  } else if (status === 'critical') {
    statusExplanation = targetImpossible
      ? 'Below 100% target. Lower target below 100% to compute a recovery path.'
      : `Below ${target}% target. Attend your next ${classesRequired} consecutive ${classesRequired === 1 ? 'class' : 'classes'} to recover.`;
  } else if (status === 'warning') {
    statusExplanation =
      maxMissable === 0
        ? `Close to ${target}% target with zero skip buffer. Attending the next class builds safety.`
        : `Close to ${target}% target. You can only miss ${maxMissable} ${maxMissable === 1 ? 'class' : 'classes'} before falling below.`;
  } else {
    statusExplanation = `Comfortably above ${target}% target (+${marginPercentage?.toFixed(1)}% margin). You can miss up to ${maxMissable} ${maxMissable === 1 ? 'class' : 'classes'}.`;
  }

  const projectedIfAttendAll =
    total + upcoming > 0 ? roundPercentage(((attended + upcoming) / (total + upcoming)) * 100, 1) : null;
  const projectedIfMissAll =
    total + upcoming > 0 ? roundPercentage((attended / (total + upcoming)) * 100, 1) : null;

  const tomorrowScenarios: TomorrowScenario[] = [
    buildTomorrowScenario(
      'attend-all',
      'Attend all classes',
      `Attend all ${tomorrow} scheduled ${tomorrow === 1 ? 'class' : 'classes'}`,
      attended,
      total,
      tomorrow,
      0,
      currentPercentage,
      target
    ),
    buildTomorrowScenario(
      'miss-one',
      'Miss one class',
      `Attend ${Math.max(0, tomorrow - 1)}, miss 1 tomorrow`,
      attended,
      total,
      tomorrow,
      1,
      currentPercentage,
      target
    ),
    buildTomorrowScenario(
      'miss-two',
      'Miss two classes',
      `Attend ${Math.max(0, tomorrow - 2)}, miss 2 tomorrow`,
      attended,
      total,
      tomorrow,
      2,
      currentPercentage,
      target
    ),
    buildTomorrowScenario(
      'miss-all',
      'Miss all classes',
      `Miss all ${tomorrow} scheduled ${tomorrow === 1 ? 'class' : 'classes'}`,
      attended,
      total,
      tomorrow,
      tomorrow,
      currentPercentage,
      target
    ),
  ];

  return {
    hasConductedClasses,
    currentPercentage,
    targetPercentage: target,
    marginPercentage,
    status,
    statusLabel,
    statusExplanation,
    classesRequired,
    targetImpossible,
    impossibleReason,
    maxMissable,
    maxMissableUnlimited,
    projectedIfAttendAll,
    projectedIfMissAll,
    tomorrowScenarios,
  };
}
