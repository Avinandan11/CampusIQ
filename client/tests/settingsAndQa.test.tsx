import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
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

describe('CampusIQ Settings, Presentation Mode, Global Search, and Demo Reset QA', () => {
  it('updates student profile settings, reflects on Dashboard, and resets all demo data cleanly', () => {
    render(<App />);

    // Open Settings
    fireEvent.click(screen.getByRole('button', { name: /^Settings$/i }));
    expect(screen.getByRole('heading', { name: /Settings & Demo Controls/i })).toBeTruthy();

    // Update student name & program
    fireEvent.change(screen.getByLabelText(/Student name/i), {
      target: { value: 'Jordan Rivera' },
    });
    fireEvent.change(screen.getByLabelText(/Academic program/i), {
      target: { value: 'B.Tech Data Science' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Save Profile/i }));

    // Verify Dashboard greeting reflects updated profile
    fireEvent.click(screen.getByRole('button', { name: /^Dashboard$/i }));
    expect(screen.getByRole('heading', { name: /Jordan Rivera/i })).toBeTruthy();
    expect(screen.getAllByText('B.Tech Data Science').length).toBeGreaterThanOrEqual(1);

    // Reset all demo data via Settings confirmation modal
    fireEvent.click(screen.getByRole('button', { name: /^Settings$/i }));
    fireEvent.click(screen.getByRole('button', { name: /Reset Demo Data/i }));
    expect(screen.getByText('Reset All Demo Data?')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Confirm Reset/i }));

    fireEvent.click(screen.getByRole('button', { name: /^Dashboard$/i }));
    expect(screen.getByRole('heading', { name: /Alex Morgan/i })).toBeTruthy();
  });

  it('toggles Presentation Mode cleanly and allows switching modules without sidebar clutter', () => {
    render(<App />);

    // Toggle Presentation Mode from TopHeader button
    fireEvent.click(screen.getByRole('button', { name: /Toggle presentation mode/i }));

    // Presentation bar appears and search input is hidden
    expect(screen.getByRole('navigation', { name: /Presentation module switcher/i })).toBeTruthy();
    expect(screen.queryByLabelText(/Search CampusIQ/i)).toBeNull();

    // Navigate using presenter pill
    fireEvent.click(screen.getByRole('button', { name: /^Attendance$/i }));
    expect(screen.getByRole('heading', { name: /Attendance Intelligence/i })).toBeTruthy();

    // Exit Presentation Mode
    fireEvent.click(screen.getByRole('button', { name: /Exit Presentation/i }));
    expect(screen.getByLabelText(/Search CampusIQ/i)).toBeTruthy();
  });

  it('supports live TopHeader command search and live notifications', () => {
    render(<App />);

    // Live notifications show real attendance/assignments instead of placeholder copy
    fireEvent.click(screen.getByRole('button', { name: /^Notifications$/i }));
    expect(screen.getByText(/5 Pending Assignments/i)).toBeTruthy();
    expect(screen.getByText(/Attendance: 82\.0%/i)).toBeTruthy();

    // Live search jumps to Assignment Manager
    const searchInput = screen.getByLabelText(/Search CampusIQ/i);
    fireEvent.focus(searchInput);
    fireEvent.change(searchInput, { target: { value: 'Raft' } });
    fireEvent.click(screen.getByRole('option', { name: /Distributed Systems Lab 4/i }));
    expect(screen.getByRole('heading', { name: /Assignment Manager/i })).toBeTruthy();
  });

  it('handles deleting all Study Planner subjects without crashing', () => {
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: /^Study Planner$/i }));

    let deleteButtons = screen.queryAllByRole('button', { name: /^Delete /i });
    while (deleteButtons.length > 0) {
      fireEvent.click(deleteButtons[0]!);
      deleteButtons = screen.queryAllByRole('button', { name: /^Delete /i });
    }

    expect(
      screen.getByText(/No subjects yet — add a subject to visualize weekly study allocation/i)
    ).toBeTruthy();
  });
});
