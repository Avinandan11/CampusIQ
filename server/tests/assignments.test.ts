import assert from 'node:assert/strict';
import test from 'node:test';
import {
  computeAssignmentStats,
  createDefaultAssignments,
  filterAndSortAssignments,
  getUpcomingPendingAssignments,
  isAssignmentOverdue,
  validateAssignmentDraft,
  type AssignmentItem,
} from '@campusiq/shared';

test('Assignment overdue detection, stats, filtering, and sorting work accurately', () => {
  const today = '2026-11-30';
  const items: AssignmentItem[] = [
    ...createDefaultAssignments(today),
    {
      id: 'asg-overdue',
      title: 'Overdue Compiler Lab',
      subject: 'CS 450',
      dueDate: '2026-11-28',
      priority: 'High',
      description: 'Late submission',
      completed: false,
      createdAt: today,
      updatedAt: today,
    },
  ];

  assert.equal(isAssignmentOverdue(items[items.length - 1]!, today), true);
  assert.equal(isAssignmentOverdue(items[0]!, today), false);

  const stats = computeAssignmentStats(items, today);
  assert.equal(stats.total, 7);
  assert.equal(stats.pending, 6);
  assert.equal(stats.completed, 1);
  assert.equal(stats.overdue, 1);

  const overdueOnly = filterAndSortAssignments(items, {
    view: 'overdue',
    search: '',
    subject: 'all',
    sortOrder: 'asc',
    todayIso: today,
  });
  assert.equal(overdueOnly.length, 1);
  assert.equal(overdueOnly[0]?.id, 'asg-overdue');

  const descSorted = filterAndSortAssignments(items, {
    view: 'pending',
    search: '',
    subject: 'all',
    sortOrder: 'desc',
    todayIso: today,
  });
  assert.ok(descSorted[0]!.dueDate >= descSorted[descSorted.length - 1]!.dueDate);

  const upcoming = getUpcomingPendingAssignments(items, today, 3);
  assert.equal(upcoming.length, 3);
  assert.equal(upcoming[0]?.id, 'asg-overdue');
});

test('Assignment validation catches missing title, subject, or invalid due date', () => {
  const bad = validateAssignmentDraft({
    title: '   ',
    subject: '',
    dueDate: 'not-a-date',
    priority: 'High',
    description: '',
  });
  assert.equal(bad.valid, false);
  assert.ok(bad.errors.title);
  assert.ok(bad.errors.subject);
  assert.ok(bad.errors.dueDate);
});
