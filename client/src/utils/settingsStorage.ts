export const SETTINGS_STORAGE_KEY = 'campusiq_settings_v1';

export interface StudentSettings {
  studentName: string;
  program: string;
  semester: string;
  email: string;
  presentationMode: boolean;
}

export const DEFAULT_STUDENT_SETTINGS: StudentSettings = {
  studentName: 'Alex Morgan',
  program: 'B.S. Computer Science',
  semester: 'Semester 5 · Fall 2026',
  email: 'alex.morgan@campusiq.edu',
  presentationMode: false,
};

export function getInitials(name: string): string {
  const parts = name
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return 'AM';
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
  return `${parts[0]![0]}${parts[parts.length - 1]![0]}`.toUpperCase();
}

export function loadSettingsFromStorage(): StudentSettings {
  try {
    const raw = window.localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<StudentSettings>;
      return {
        studentName:
          typeof parsed.studentName === 'string' && parsed.studentName.trim()
            ? parsed.studentName
            : DEFAULT_STUDENT_SETTINGS.studentName,
        program:
          typeof parsed.program === 'string' && parsed.program.trim()
            ? parsed.program
            : DEFAULT_STUDENT_SETTINGS.program,
        semester:
          typeof parsed.semester === 'string' && parsed.semester.trim()
            ? parsed.semester
            : DEFAULT_STUDENT_SETTINGS.semester,
        email:
          typeof parsed.email === 'string' && parsed.email.trim()
            ? parsed.email
            : DEFAULT_STUDENT_SETTINGS.email,
        presentationMode: Boolean(parsed.presentationMode),
      };
    }
  } catch {
    // Fall back to defaults
  }
  return DEFAULT_STUDENT_SETTINGS;
}

export function saveSettingsToStorage(settings: StudentSettings): void {
  try {
    window.localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage quota errors
  }
}

export const ALL_CAMPUSIQ_STORAGE_KEYS = [
  'campusiq_assignments_v1',
  'campusiq_attendance_v1',
  'campusiq_study_planner_v1',
  'campusiq_focus_timer_v1',
  'campusiq_assistant_history_v1',
  'campusiq_wellness_v1',
  'campusiq_achievements_v1',
  'campusiq_settings_v1',
] as const;

export function clearAllCampusIQStorage(): void {
  try {
    for (const key of ALL_CAMPUSIQ_STORAGE_KEYS) {
      window.localStorage.removeItem(key);
    }
  } catch {
    // Ignore storage errors
  }
}
