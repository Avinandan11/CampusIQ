import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { ToastProvider } from '../src/components/ui';
import { StudyPlannerPage } from '../src/pages/StudyPlannerPage';

beforeEach(() => {
  window.localStorage.clear();
  globalThis.ResizeObserver = class ResizeObserver {
    observe() {}
    unobserve() {}
    disconnect() {}
  };

  vi.stubGlobal(
    'fetch',
    vi.fn().mockRejectedValue(new Error('Offline test fallback to localStorage'))
  );
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function renderPlanner() {
  return render(
    <ToastProvider>
      <StudyPlannerPage />
    </ToastProvider>
  );
}

describe('CampusIQ Smart Study Planner Page', () => {
  it('renders calendar, priority cards, countdown, and rule-based schedule', () => {
    renderPlanner();

    expect(screen.getByRole('heading', { name: /Smart Study Planner/i })).toBeTruthy();
    expect(screen.getByText('Weekly Study Calendar')).toBeTruthy();
    expect(screen.getByText('Daily Task List')).toBeTruthy();
    expect(screen.getByText('Subject Priority Cards')).toBeTruthy();
    expect(screen.getByText('Time Allocation & Exam Countdown')).toBeTruthy();

    // Default prioritized subjects
    expect(screen.getByText(/#1 Algorithms & Complexity/i)).toBeTruthy();
    expect(screen.getAllByText('Revision').length).toBeGreaterThanOrEqual(1);
  });

  it('adds a subject with topics, adds a topic, deletes a subject, and persists across remount', () => {
    const view = renderPlanner();

    fireEvent.change(screen.getByLabelText(/Subject name/i), {
      target: { value: 'Operating Systems' },
    });
    fireEvent.change(screen.getAllByLabelText(/^Difficulty$/i)[0]!, {
      target: { value: 'Hard' },
    });
    fireEvent.change(screen.getByLabelText(/Syllabus topics/i), {
      target: { value: 'Deadlocks, Virtual Memory' },
    });

    fireEvent.click(screen.getByRole('button', { name: /Add Subject & Plan/i }));
    expect(screen.getAllByText(/Operating Systems/i).length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText('Deadlocks')).toBeTruthy();

    // Add an extra topic inline
    const topicInput = screen.getByLabelText(/New topic for Operating Systems/i);
    fireEvent.change(topicInput, { target: { value: 'File Systems' } });
    fireEvent.keyDown(topicInput, { key: 'Enter' });
    expect(screen.getByText('File Systems')).toBeTruthy();

    // Mark first task complete
    const checkButtons = screen.getAllByRole('button', { name: /Mark ".*" as complete/i });
    fireEvent.click(checkButtons[0]!);
    expect(screen.getByText(/1\/\d+ tasks/i)).toBeTruthy();

    // Unmount and remount to confirm persistence
    view.unmount();
    renderPlanner();
    expect(screen.getByText('File Systems')).toBeTruthy();

    // Delete Operating Systems
    fireEvent.click(screen.getByRole('button', { name: /Delete Operating Systems/i }));
    expect(screen.queryByLabelText(/New topic for Operating Systems/i)).toBeNull();
  });

  it('regenerates plan when availability changes and creates custom daily tasks', () => {
    renderPlanner();

    fireEvent.change(screen.getByLabelText(/Available study hours \/ day/i), {
      target: { value: '5' },
    });
    expect(screen.getByText('5 hrs')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Regenerate Plan/i }));
    expect(screen.getByText('Study Plan Generated')).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/Custom daily task title/i), {
      target: { value: 'Review Past Midterm Paper' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Add Task/i }));
    expect(screen.getAllByText('Review Past Midterm Paper').length).toBeGreaterThanOrEqual(1);
  });
});
