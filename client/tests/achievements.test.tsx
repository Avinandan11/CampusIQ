import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import App from '../src/App';

beforeEach(() => {
  window.localStorage.clear();
  vi.useFakeTimers();
  vi.setSystemTime(new Date('2026-11-30T14:00:00'));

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
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('CampusIQ Achievements Module', () => {
  it('renders locked and unlocked badges from live app data and supports badge filtering', () => {
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: /^Achievements$/i }));

    expect(screen.getByRole('heading', { name: /Achievements & Milestones/i })).toBeTruthy();
    // Attendance Champion unlocks from default 41/50 (82%) attendance
    expect(screen.getByRole('heading', { name: 'Attendance Champion' })).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'First Focus Session' })).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Assignment Crusher' })).toBeTruthy();
    expect(screen.getByRole('heading', { name: '3-Day Study Streak' })).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Night Owl' })).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Study Master' })).toBeTruthy();

    // Filter Unlocked -> only Attendance Champion
    fireEvent.click(screen.getByRole('tab', { name: /^Unlocked/i }));
    expect(screen.getByRole('heading', { name: 'Attendance Champion' })).toBeTruthy();
    expect(screen.queryByRole('heading', { name: 'First Focus Session' })).toBeNull();

    // Filter Locked -> First Focus Session visible, Attendance Champion hidden
    fireEvent.click(screen.getByRole('tab', { name: /^Locked/i }));
    expect(screen.getByRole('heading', { name: 'First Focus Session' })).toBeTruthy();
    expect(screen.queryByRole('heading', { name: 'Attendance Champion' })).toBeNull();
  });

  it('unlocks First Focus Session and Assignment Crusher from live module actions and persists unlocks', () => {
    render(<App />);

    // 1. Complete a Focus Timer session
    fireEvent.click(screen.getByRole('button', { name: /^Focus Timer$/i }));
    fireEvent.click(screen.getByRole('button', { name: /^Start$/i }));
    act(() => {
      vi.advanceTimersByTime(25 * 60 * 1000);
    });

    // Navigate to Achievements -> celebratory banner and unlocked badge appear
    fireEvent.click(screen.getByRole('button', { name: /^Achievements$/i }));
    expect(
      screen.getByRole('status', { name: /Achievement unlocked celebration/i })
    ).toBeTruthy();
    expect(screen.getByText('2 / 6')).toBeTruthy();

    // 2. Complete 2 more assignments (1 is completed by default -> total 3)
    fireEvent.click(screen.getByRole('button', { name: /^Assignments$/i }));
    fireEvent.click(
      screen.getByRole('button', { name: /Mark "Distributed Systems Lab 4" as completed/i })
    );
    fireEvent.click(
      screen.getByRole('button', { name: /Mark "Linear Algebra Problem Set 6" as completed/i })
    );

    // Go back to Achievements -> 3 / 6 unlocked and remount persists
    fireEvent.click(screen.getByRole('button', { name: /^Achievements$/i }));
    expect(screen.getByText('3 / 6')).toBeTruthy();

    cleanup();
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: /^Achievements$/i }));
    expect(screen.getByText('3 / 6')).toBeTruthy();
  });
});
