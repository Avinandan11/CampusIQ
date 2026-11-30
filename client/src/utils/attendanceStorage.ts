import type { AttendanceInput } from '@campusiq/shared';

export const ATTENDANCE_STORAGE_KEY = 'campusiq_attendance_v1';

export const DEFAULT_ATTENDANCE_INPUT: AttendanceInput = {
  totalClasses: 50,
  attendedClasses: 41,
  targetPercentage: 75,
  upcomingClasses: 5,
  tomorrowClasses: 4,
};

export function loadAttendanceFromStorage(): AttendanceInput {
  try {
    const raw = window.localStorage.getItem(ATTENDANCE_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<AttendanceInput>;
      if (
        typeof parsed.totalClasses === 'number' &&
        typeof parsed.attendedClasses === 'number' &&
        typeof parsed.targetPercentage === 'number' &&
        typeof parsed.upcomingClasses === 'number'
      ) {
        return {
          totalClasses: parsed.totalClasses,
          attendedClasses: parsed.attendedClasses,
          targetPercentage: parsed.targetPercentage,
          upcomingClasses: parsed.upcomingClasses,
          tomorrowClasses: parsed.tomorrowClasses ?? 4,
        };
      }
    }
  } catch {
    // Fall back to defaults
  }
  return DEFAULT_ATTENDANCE_INPUT;
}

export function saveAttendanceToStorage(input: AttendanceInput): void {
  try {
    window.localStorage.setItem(ATTENDANCE_STORAGE_KEY, JSON.stringify(input));
  } catch {
    // Ignore storage quota errors
  }
}
