import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import App from '../src/App';
import { formatCurrentDate, getTimeGreeting } from '../src/data/dashboardDemo';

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
        database: { connected: true, migrationsApplied: 1 },
      }),
    })
  );
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('Dashboard greeting helpers', () => {
  it('returns morning, afternoon, and evening greetings based on hour', () => {
    expect(getTimeGreeting(new Date('2026-11-30T08:00:00'))).toBe('Good morning');
    expect(getTimeGreeting(new Date('2026-11-30T14:00:00'))).toBe('Good afternoon');
    expect(getTimeGreeting(new Date('2026-11-30T20:00:00'))).toBe('Good evening');
  });
});

describe('CampusIQ Dashboard Homepage', () => {
  it('renders all 8 dashboard sections and realistic demo content', async () => {
    render(<App />);

    // 1. Welcome section
    expect(screen.getByRole('heading', { name: /Alex Morgan/i })).toBeTruthy();
    expect(screen.getByText("Let's make today count.")).toBeTruthy();
    expect(screen.getByText(formatCurrentDate(new Date()))).toBeTruthy();

    // 2. Four summary cards
    expect(screen.getAllByText('82%').length).toBeGreaterThanOrEqual(2);
    expect(screen.getByText('5')).toBeTruthy();
    expect(screen.getByText('12 hours')).toBeTruthy();
    expect(screen.getByText('4 days')).toBeTruthy();

    // 3. Weekly productivity chart
    expect(screen.getByText('Weekly Productivity')).toBeTruthy();
    expect(screen.getByText(/Monday to Sunday focused study hours/i)).toBeTruthy();

    // 4. Attendance overview
    expect(screen.getByText('Attendance Overview')).toBeTruthy();
    expect(screen.getByText('75%')).toBeTruthy();
    expect(screen.getAllByText('Safe').length).toBeGreaterThanOrEqual(1);

    // 5. Upcoming deadlines (3 sample assignments + priority badges)
    expect(screen.getByText('Distributed Systems Lab 4')).toBeTruthy();
    expect(screen.getByText('Linear Algebra Problem Set 6')).toBeTruthy();
    expect(screen.getByText('HCI Usability Audit Reflection')).toBeTruthy();
    expect(screen.getByText('High')).toBeTruthy();
    expect(screen.getByText('Medium')).toBeTruthy();
    expect(screen.getByText('Low')).toBeTruthy();

    // 6. Upcoming exams (subject, date, days remaining)
    expect(screen.getByText('Algorithms & Complexity')).toBeTruthy();
    expect(screen.getByText('Database Systems')).toBeTruthy();
    expect(screen.getByText('Probability & Statistics')).toBeTruthy();
    expect(screen.getByText('4 days left')).toBeTruthy();
    expect(screen.getByText('9 days left')).toBeTruthy();
    expect(screen.getByText('15 days left')).toBeTruthy();

    // 8. Motivational quote card + cycle button
    expect(screen.getByText(/Success is the sum of small efforts/i)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Next motivational quote/i }));
    expect(screen.getByText(/We are what we repeatedly do/i)).toBeTruthy();

    // Wait for health probe state update to settle cleanly
    await waitFor(() => {
      expect(screen.getAllByText('API & SQLite Online').length).toBeGreaterThanOrEqual(1);
    });
  });

  it('navigates to target sections when Quick Actions are clicked', async () => {
    render(<App />);

    fireEvent.click(screen.getByRole('button', { name: /Start focus session/i }));
    expect(screen.getByRole('heading', { name: /Focus Timer/i })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /^Dashboard$/i }));
    expect(screen.getByText("Let's make today count.")).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Add assignment/i }));
    expect(screen.getByRole('heading', { name: /Assignment Manager/i })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /^Dashboard$/i }));

    fireEvent.click(screen.getByRole('button', { name: /Create study plan/i }));
    expect(screen.getByRole('heading', { name: /Smart Study Planner/i })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /^Dashboard$/i }));

    fireEvent.click(screen.getByRole('button', { name: /Check attendance/i }));
    expect(screen.getByRole('heading', { name: /Attendance Intelligence/i })).toBeTruthy();

    await waitFor(() => {
      expect(screen.getAllByText('API & SQLite Online').length).toBeGreaterThanOrEqual(1);
    });
  });
});
