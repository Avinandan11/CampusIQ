import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import App from '../src/App';

beforeEach(() => {
  window.localStorage.clear();
  vi.useFakeTimers();
  vi.setSystemTime(new Date('2026-11-30T12:00:00'));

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

function openFocusTimer() {
  render(<App />);
  fireEvent.click(screen.getByRole('button', { name: /^Focus Timer$/i }));
  expect(screen.getByRole('heading', { name: /Focus Timer/i })).toBeTruthy();
}

describe('CampusIQ Focus Timer', () => {
  it('supports mode switching, start, pause, resume, and reset without speeding up across navigation', () => {
    openFocusTimer();

    // Default Focus mode 25:00
    expect(screen.getByTestId('focus-countdown').textContent).toBe('25:00');

    // Switch modes
    fireEvent.click(screen.getByRole('tab', { name: /Short Break/i }));
    expect(screen.getByTestId('focus-countdown').textContent).toBe('05:00');

    fireEvent.click(screen.getByRole('tab', { name: /Long Break/i }));
    expect(screen.getByTestId('focus-countdown').textContent).toBe('15:00');

    fireEvent.click(screen.getByRole('tab', { name: /Focus · 25m/i }));
    expect(screen.getByTestId('focus-countdown').textContent).toBe('25:00');

    // Start countdown
    fireEvent.click(screen.getByRole('button', { name: /^Start$/i }));
    act(() => {
      vi.advanceTimersByTime(5000);
    });
    expect(screen.getByTestId('focus-countdown').textContent).toBe('24:55');

    // Navigate to Dashboard and back repeatedly — timer must NOT speed up or duplicate intervals
    fireEvent.click(screen.getByRole('button', { name: /^Dashboard$/i }));
    act(() => {
      vi.advanceTimersByTime(5000);
    });
    fireEvent.click(screen.getByRole('button', { name: /^Focus Timer$/i }));
    expect(screen.getByTestId('focus-countdown').textContent).toBe('24:50');

    // Pause
    fireEvent.click(screen.getByRole('button', { name: /^Pause$/i }));
    act(() => {
      vi.advanceTimersByTime(5000);
    });
    expect(screen.getByTestId('focus-countdown').textContent).toBe('24:50');

    // Resume
    fireEvent.click(screen.getByRole('button', { name: /^Resume$/i }));
    act(() => {
      vi.advanceTimersByTime(3000);
    });
    expect(screen.getByTestId('focus-countdown').textContent).toBe('24:47');

    // Reset
    fireEvent.click(screen.getByRole('button', { name: /^Reset$/i }));
    expect(screen.getByTestId('focus-countdown').textContent).toBe('25:00');
  });

  it('completes focus session, shows notification, increments stats, starts next session, and survives refresh', () => {
    openFocusTimer();

    fireEvent.click(screen.getByRole('button', { name: /^Start$/i }));

    // Advance full 25 minutes
    act(() => {
      vi.advanceTimersByTime(25 * 60 * 1000);
    });

    expect(screen.getByTestId('focus-countdown').textContent).toBe('00:00');
    // Toast completion notification & inline banner
    expect(screen.getByText('Focus Session Complete!')).toBeTruthy();
    expect(screen.getAllByText('25 min').length).toBeGreaterThanOrEqual(2);

    // Start next suggested session (Short Break)
    fireEvent.click(screen.getByRole('button', { name: /Start Short Break/i }));
    act(() => {
      vi.advanceTimersByTime(2000);
    });
    expect(screen.getByTestId('focus-countdown').textContent).toBe('04:58');

    // Simulate page refresh by unmounting and remounting App
    cleanup();
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: /^Focus Timer$/i }));

    // Persisted running Short Break & persisted 1 completed focus session
    expect(screen.getByTestId('focus-countdown').textContent).toBe('04:58');
    expect(screen.getAllByText('25 min').length).toBeGreaterThanOrEqual(1);
  });
});
