import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { ToastProvider } from '../src/components/ui';
import { AttendancePage } from '../src/pages/AttendancePage';

beforeEach(() => {
  window.localStorage.clear();
  globalThis.ResizeObserver = class ResizeObserver {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
});

afterEach(() => {
  cleanup();
});

function renderAttendance() {
  return render(
    <ToastProvider>
      <AttendancePage />
    </ToastProvider>
  );
}

describe('CampusIQ Attendance Intelligence Page', () => {
  it('renders live calculations, gauge, and Tomorrow Simulator for default values (41/50, 75%)', () => {
    renderAttendance();

    expect(screen.getByRole('heading', { name: /Attendance Intelligence/i })).toBeTruthy();
    expect(screen.getAllByText('82.0%').length).toBeGreaterThanOrEqual(2);
    expect(screen.getAllByText('Safe').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText('Tomorrow Simulator')).toBeTruthy();

    // Tomorrow Simulator scenario titles & computed percentages (4 classes tomorrow -> /54)
    expect(screen.getByText('Attend all classes')).toBeTruthy();
    expect(screen.getByText('Miss one class')).toBeTruthy();
    expect(screen.getByText('Miss two classes')).toBeTruthy();
    expect(screen.getByText('Miss all classes')).toBeTruthy();
    expect(screen.getAllByText('83.3%').length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText('75.9%').length).toBeGreaterThanOrEqual(1);
  });

  it('updates calculations dynamically across Critical, Zero classes, and Invalid input states', () => {
    renderAttendance();

    const totalInput = screen.getByLabelText(/Total classes conducted/i);
    const attendedInput = screen.getByLabelText(/Classes attended/i);
    const targetInput = screen.getByLabelText(/Target attendance/i);

    // Critical case: 33 / 50 -> 66.0%, requires 18 classes
    fireEvent.change(attendedInput, { target: { value: '33' } });
    expect(screen.getAllByText('66.0%').length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText('Critical').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText('18')).toBeTruthy();

    // Invalid case: attended > total
    fireEvent.change(attendedInput, { target: { value: '55' } });
    expect(screen.getByText(/Classes attended cannot exceed total classes conducted/i)).toBeTruthy();

    // Zero classes case: 0 / 0
    fireEvent.change(totalInput, { target: { value: '0' } });
    fireEvent.change(attendedInput, { target: { value: '0' } });
    expect(screen.getAllByText('No Classes Yet').length).toBeGreaterThanOrEqual(1);

    // Impossible 100% target after missing a class
    fireEvent.change(totalInput, { target: { value: '10' } });
    fireEvent.change(attendedInput, { target: { value: '9' } });
    fireEvent.change(targetInput, { target: { value: '100' } });
    expect(screen.getByText('Impossible')).toBeTruthy();
  });

  it('adjusts Tomorrow Simulator scenarios when classes tomorrow changes to 1', () => {
    renderAttendance();

    const decBtn = screen.getByRole('button', { name: /Decrease classes tomorrow/i });
    fireEvent.click(decBtn); // 4 -> 3
    fireEvent.click(decBtn); // 3 -> 2
    fireEvent.click(decBtn); // 2 -> 1

    expect(screen.getByTestId('tomorrow-count').textContent).toBe('1');
    expect(screen.getByText(/Requires at least 2 classes tomorrow/i)).toBeTruthy();
  });
});
