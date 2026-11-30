import {
  createDefaultAssignments,
  type AssignmentItem,
} from '@campusiq/shared';

export const ASSIGNMENTS_STORAGE_KEY = 'campusiq_assignments_v1';

export function loadAssignmentsFromStorage(): AssignmentItem[] {
  try {
    const raw = window.localStorage.getItem(ASSIGNMENTS_STORAGE_KEY);
    if (raw === null) {
      const defaults = createDefaultAssignments();
      saveAssignmentsToStorage(defaults);
      return defaults;
    }
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return parsed as AssignmentItem[];
    }
  } catch {
    // Fall back to fresh defaults if storage is corrupt
  }
  const defaults = createDefaultAssignments();
  saveAssignmentsToStorage(defaults);
  return defaults;
}

export function saveAssignmentsToStorage(items: AssignmentItem[]): void {
  try {
    window.localStorage.setItem(ASSIGNMENTS_STORAGE_KEY, JSON.stringify(items));
  } catch {
    // Ignore storage quota errors
  }
}
