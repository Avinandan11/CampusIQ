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

function openWellness() {
  render(<App />);
  fireEvent.click(screen.getByRole('button', { name: /Digital Wellness/i }));
  expect(screen.getByRole('heading', { level: 1, name: /^Digital Wellness$/i })).toBeTruthy();
}

describe('CampusIQ Digital Wellness Module', () => {
  it('renders screen time tracker, score explanation, non-clinical notice, habits, and weekly chart', () => {
    openWellness();

    expect(screen.getByText('Daily Screen-Time Tracker')).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Digital Wellness Score' })).toBeTruthy();
    expect(screen.getByText('Daily Habit Checklist')).toBeTruthy();
    expect(screen.getByText('Personalized Recommendations')).toBeTruthy();
    expect(screen.getByText('Weekly Screen-Time Overview')).toBeTruthy();
    expect(screen.getByText(/not a clinical, medical, or scientific health assessment/i)).toBeTruthy();

    // Default: 4h 30m (46 pts) + 3 habits (30 pts) = 76
    expect(screen.getByTestId('wellness-score').textContent).toBe('76');
  });

  it('validates screen time inputs, updates score/recommendations on habit toggle, and persists locally', () => {
    openWellness();

    const hoursInput = screen.getByLabelText(/Hours/i);
    const minutesInput = screen.getByLabelText(/Minutes/i);

    // Invalid minutes > 59
    fireEvent.change(minutesInput, { target: { value: '75' } });
    expect(screen.getByText(/Minutes must be a whole number between 0 and 59/i)).toBeTruthy();

    // Valid high screen time: 8h 0m -> 20 pts + 30 pts = 50
    fireEvent.change(hoursInput, { target: { value: '8' } });
    fireEvent.change(minutesInput, { target: { value: '0' } });
    expect(screen.getByTestId('wellness-score').textContent).toBe('50');
    expect(screen.getByText('High daily screen time logged')).toBeTruthy();

    // Check remaining two habits (+20 pts -> 70)
    fireEvent.click(screen.getByRole('checkbox', { name: /Avoided unnecessary scrolling/i }));
    fireEvent.click(screen.getByRole('checkbox', { name: /Slept on time/i }));
    expect(screen.getByTestId('wellness-score').textContent).toBe('70');
    expect(screen.getByText('All 5 daily habits completed')).toBeTruthy();

    // Remount and confirm persistence in localStorage
    cleanup();
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: /Digital Wellness/i }));
    expect(screen.getByTestId('wellness-score').textContent).toBe('70');
    expect(screen.getByText('8h 0m')).toBeTruthy();
  });
});
