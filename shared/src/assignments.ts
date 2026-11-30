import { addDaysIso, diffDaysIso, formatIsoDateLocal } from './studyPlanner.js';

export type AssignmentPriority = 'Low' | 'Medium' | 'High';
export type AssignmentViewFilter = 'all' | 'pending' | 'completed' | 'overdue';
export type AssignmentSortOrder = 'asc' | 'desc';

export interface AssignmentItem {
  id: string;
  title: string;
  subject: string;
  dueDate: string; // YYYY-MM-DD
  priority: AssignmentPriority;
  description: string;
  completed: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface AssignmentDraft {
  title: string;
  subject: string;
  dueDate: string;
  priority: AssignmentPriority;
  description: string;
}

export interface AssignmentValidationResult {
  valid: boolean;
  errors: Partial<Record<keyof AssignmentDraft, string>>;
}

export interface AssignmentQueryOptions {
  view: AssignmentViewFilter;
  search: string;
  subject: string;
  sortOrder: AssignmentSortOrder;
  todayIso?: string;
}

export interface AssignmentStats {
  total: number;
  pending: number;
  completed: number;
  overdue: number;
  completionPct: number;
}

export function isAssignmentOverdue(
  assignment: AssignmentItem,
  todayIso: string = formatIsoDateLocal(new Date())
): boolean {
  return !assignment.completed && diffDaysIso(todayIso, assignment.dueDate) < 0;
}

export function validateAssignmentDraft(draft: AssignmentDraft): AssignmentValidationResult {
  const errors: Partial<Record<keyof AssignmentDraft, string>> = {};

  if (!draft.title.trim()) {
    errors.title = 'Assignment title is required.';
  } else if (draft.title.trim().length > 120) {
    errors.title = 'Title must be 120 characters or fewer.';
  }

  if (!draft.subject.trim()) {
    errors.subject = 'Subject is required.';
  } else if (draft.subject.trim().length > 60) {
    errors.subject = 'Subject must be 60 characters or fewer.';
  }

  if (!/^\d{4}-\d{2}-\d{2}$/.test(draft.dueDate)) {
    errors.dueDate = 'Please select a valid due date.';
  }

  if (!['Low', 'Medium', 'High'].includes(draft.priority)) {
    errors.priority = 'Select a valid priority.';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

export function computeAssignmentStats(
  items: AssignmentItem[],
  todayIso: string = formatIsoDateLocal(new Date())
): AssignmentStats {
  const total = items.length;
  const completed = items.filter((item) => item.completed).length;
  const pending = items.filter((item) => !item.completed).length;
  const overdue = items.filter((item) => isAssignmentOverdue(item, todayIso)).length;
  const completionPct = total > 0 ? Math.round((completed / total) * 100) : 0;

  return { total, pending, completed, overdue, completionPct };
}

export function filterAndSortAssignments(
  items: AssignmentItem[],
  options: AssignmentQueryOptions
): AssignmentItem[] {
  const todayIso = options.todayIso ?? formatIsoDateLocal(new Date());
  const q = options.search.trim().toLowerCase();

  const filtered = items.filter((item) => {
    if (options.view === 'pending' && item.completed) return false;
    if (options.view === 'completed' && !item.completed) return false;
    if (options.view === 'overdue' && !isAssignmentOverdue(item, todayIso)) return false;

    if (options.subject && options.subject !== 'all' && item.subject !== options.subject) {
      return false;
    }

    if (q) {
      const haystack = `${item.title} ${item.subject} ${item.description}`.toLowerCase();
      if (!haystack.includes(q)) return false;
    }

    return true;
  });

  const priorityRank: Record<AssignmentPriority, number> = {
    High: 3,
    Medium: 2,
    Low: 1,
  };

  return [...filtered].sort((a, b) => {
    const cmp = a.dueDate.localeCompare(b.dueDate);
    if (cmp !== 0) {
      return options.sortOrder === 'asc' ? cmp : -cmp;
    }
    return priorityRank[b.priority] - priorityRank[a.priority];
  });
}

export function getUpcomingPendingAssignments(
  items: AssignmentItem[],
  todayIso: string = formatIsoDateLocal(new Date()),
  limit = 3
): AssignmentItem[] {
  return [...items]
    .filter((item) => !item.completed)
    .sort((a, b) => {
      const aOverdue = isAssignmentOverdue(a, todayIso);
      const bOverdue = isAssignmentOverdue(b, todayIso);
      if (aOverdue !== bOverdue) return aOverdue ? -1 : 1;
      return a.dueDate.localeCompare(b.dueDate);
    })
    .slice(0, limit);
}

export function formatDueDateLabel(
  dueDate: string,
  todayIso: string = formatIsoDateLocal(new Date())
): string {
  const diff = diffDaysIso(todayIso, dueDate);
  const [y, m, d] = dueDate.split('-').map(Number);
  const formatted = new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
  }).format(new Date(y!, (m ?? 1) - 1, d ?? 1));

  if (diff === 0) return `Today · ${formatted}`;
  if (diff === 1) return `Tomorrow · ${formatted}`;
  if (diff < 0) return `${Math.abs(diff)}d overdue · ${formatted}`;
  return formatted;
}

export function createDefaultAssignments(
  todayIso: string = formatIsoDateLocal(new Date())
): AssignmentItem[] {
  const now = new Date().toISOString();
  return [
    {
      id: 'asg-1',
      title: 'Distributed Systems Lab 4',
      subject: 'CS 410',
      dueDate: addDaysIso(todayIso, 1),
      priority: 'High',
      description: 'Implement Raft leader election tests and log replication benchmarks.',
      completed: false,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'asg-2',
      title: 'Linear Algebra Problem Set 6',
      subject: 'MATH 240',
      dueDate: addDaysIso(todayIso, 3),
      priority: 'Medium',
      description: 'Eigenvalue decomposition and singular value proofs (Q1–Q6).',
      completed: false,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'asg-3',
      title: 'HCI Usability Audit Reflection',
      subject: 'CS 352',
      dueDate: addDaysIso(todayIso, 6),
      priority: 'Low',
      description: 'Heuristic evaluation summary for campus mobile schedule prototype.',
      completed: false,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'asg-4',
      title: 'Query Optimizer Cost Analysis',
      subject: 'CS 340',
      dueDate: addDaysIso(todayIso, 8),
      priority: 'Medium',
      description: 'Compare hash-join vs merge-join execution plans on 100k rows.',
      completed: false,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'asg-5',
      title: 'Hypothesis Testing Worksheet',
      subject: 'STAT 215',
      dueDate: addDaysIso(todayIso, 10),
      priority: 'Low',
      description: 'Compute p-values and confidence intervals for sample datasets.',
      completed: false,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'asg-6',
      title: 'Graph Traversal Lab 3',
      subject: 'CS 320',
      dueDate: addDaysIso(todayIso, -2),
      priority: 'High',
      description: 'Submitted Dijkstra & Bellman-Ford benchmark report.',
      completed: true,
      createdAt: now,
      updatedAt: now,
    },
  ];
}
