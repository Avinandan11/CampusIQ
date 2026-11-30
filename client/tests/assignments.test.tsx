import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import App from '../src/App';

beforeEach(() => {
  window.localStorage.clear();
  globalThis.ResizeObserver = class ResizeObserver {
    observe() {}
    unobserve() {}
    disconnect() {}
  };

  vi.stubGlobal(
    'fetch',
    vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        status: 'ok',
        service: 'campusiq-api',
        version: '0.1.0',
        timestamp: new Date().toISOString(),
        uptimeSeconds: 10,
        database: { connected: true, migrationsApplied: 2 },
      }),
    })
  );
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

async function openAssignments() {
  render(<App />);
  fireEvent.click(screen.getByRole('button', { name: /^Assignments$/i }));
  expect(screen.getByRole('heading', { name: /Assignment Manager/i })).toBeTruthy();
}

describe('CampusIQ Assignment Manager & Dashboard Sync', () => {
  it('creates, edits, completes, and deletes assignments with confirmation and LocalStorage persistence', async () => {
    await openAssignments();

    // Create a new assignment
    fireEvent.click(screen.getByRole('button', { name: /New Assignment/i }));
    fireEvent.change(screen.getByLabelText(/^Title$/i), {
      target: { value: 'Compiler Design Project' },
    });
    fireEvent.change(screen.getByLabelText(/^Subject$/i), {
      target: { value: 'CS 450' },
    });
    fireEvent.change(screen.getByLabelText(/Due date/i), {
      target: { value: '2026-11-28' }, // Overdue relative to 2026-11-30 or earliest
    });
    fireEvent.change(screen.getByLabelText(/^Priority$/i), {
      target: { value: 'High' },
    });
    fireEvent.change(screen.getByLabelText(/Description/i), {
      target: { value: 'Implement LL(1) parser table generator' },
    });
    fireEvent.click(screen.getByRole('button', { name: /^Create Assignment$/i }));

    expect(screen.getAllByText('Compiler Design Project').length).toBeGreaterThanOrEqual(1);

    // Edit the assignment
    fireEvent.click(screen.getByRole('button', { name: /Edit Compiler Design Project/i }));
    fireEvent.change(screen.getByLabelText(/^Title$/i), {
      target: { value: 'Compiler Design Phase 2' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Save Changes/i }));
    expect(screen.getAllByText('Compiler Design Phase 2').length).toBeGreaterThanOrEqual(1);

    // Verify Dashboard Upcoming Deadlines reflects the newly created/edited assignment
    fireEvent.click(screen.getByRole('button', { name: /^Dashboard$/i }));
    expect(screen.getByText('Compiler Design Phase 2')).toBeTruthy();

    // Go back to Assignments, mark it completed
    fireEvent.click(screen.getByRole('button', { name: /^Assignments$/i }));
    fireEvent.click(
      screen.getByRole('button', { name: /Mark "Compiler Design Phase 2" as completed/i })
    );

    // Switch to Completed tab and confirm it appears
    fireEvent.click(screen.getByRole('tab', { name: /Completed/i }));
    expect(screen.getByRole('heading', { name: 'Compiler Design Phase 2' })).toBeTruthy();

    // Delete with confirmation modal (test Cancel first, then Confirm Delete)
    fireEvent.click(screen.getByRole('button', { name: /Delete Compiler Design Phase 2/i }));
    expect(screen.getByText('Delete Assignment?')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /^Cancel$/i }));
    expect(screen.getByRole('heading', { name: 'Compiler Design Phase 2' })).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Delete Compiler Design Phase 2/i }));
    fireEvent.click(screen.getByRole('button', { name: /Confirm Delete/i }));
    expect(screen.queryByRole('heading', { name: 'Compiler Design Phase 2' })).toBeNull();

    await waitFor(() => {
      expect(screen.getAllByText('API & SQLite Online').length).toBeGreaterThanOrEqual(1);
    });
  });

  it('filters by view/subject, searches, sorts by deadline, and shows empty state when all deleted', async () => {
    await openAssignments();

    // Search
    fireEvent.change(screen.getByLabelText(/Search assignments/i), {
      target: { value: 'Raft leader' },
    });
    expect(screen.getByRole('heading', { name: 'Distributed Systems Lab 4' })).toBeTruthy();
    expect(screen.queryByRole('heading', { name: 'Linear Algebra Problem Set 6' })).toBeNull();

    // Clear search, filter by subject
    fireEvent.change(screen.getByLabelText(/Search assignments/i), { target: { value: '' } });
    fireEvent.change(screen.getByLabelText(/Filter by subject/i), { target: { value: 'MATH 240' } });
    expect(screen.getByRole('heading', { name: 'Linear Algebra Problem Set 6' })).toBeTruthy();
    expect(screen.queryByRole('heading', { name: 'Distributed Systems Lab 4' })).toBeNull();

    // Reset subject filter and toggle sort order
    fireEvent.change(screen.getByLabelText(/Filter by subject/i), { target: { value: 'all' } });
    fireEvent.click(screen.getByRole('button', { name: /Deadline: Earliest/i }));
    expect(screen.getByRole('button', { name: /Deadline: Latest/i })).toBeTruthy();

    // Delete all assignments to verify Empty State & persistence after remount
    let deleteButtons = screen.queryAllByRole('button', { name: /^Delete /i });
    while (deleteButtons.length > 0) {
      fireEvent.click(deleteButtons[0]!);
      fireEvent.click(screen.getByRole('button', { name: /Confirm Delete/i }));
      deleteButtons = screen.queryAllByRole('button', { name: /^Delete /i });
    }

    expect(screen.getByText('No assignments yet')).toBeTruthy();

    // Remount app and confirm empty list persisted in localStorage
    cleanup();
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: /^Assignments$/i }));
    expect(screen.getByText('No assignments yet')).toBeTruthy();

    await waitFor(() => {
      expect(screen.getAllByText('API & SQLite Online').length).toBeGreaterThanOrEqual(1);
    });
  });
});
