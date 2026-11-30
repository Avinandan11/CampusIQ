import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import App from '../src/App';

beforeEach(() => {
  window.localStorage.clear();
  vi.useFakeTimers();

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

function openAssistant() {
  render(<App />);
  fireEvent.click(screen.getByRole('button', { name: /AI Assistant/i }));
  expect(screen.getByRole('heading', { name: /AI Student Assistant/i })).toBeTruthy();
}

describe('CampusIQ AI Student Assistant', () => {
  it('renders CampusIQ Demo AI label, suggested prompts, typing indicator, and contextual attendance reply', () => {
    openAssistant();

    expect(screen.getAllByText('CampusIQ Demo AI').length).toBeGreaterThanOrEqual(2);
    expect(screen.getByText(/No external LLM or AI API is called/i)).toBeTruthy();

    // Click suggested prompt
    fireEvent.click(screen.getByRole('button', { name: 'Help me improve my attendance' }));

    // Typing indicator appears immediately
    expect(screen.getByRole('status', { name: /CampusIQ Demo AI is typing/i })).toBeTruthy();

    act(() => {
      vi.advanceTimersByTime(400);
    });

    // Contextual attendance data appears in reply
    expect(screen.getByText(/82\.0% \(41\/50 classes\)/i)).toBeTruthy();
    expect(screen.getByText(/4 classes/i)).toBeTruthy();
  });

  it('sends custom chat input, persists chat history, and clears chat cleanly', () => {
    openAssistant();

    const input = screen.getByLabelText(/Message CampusIQ Demo AI/i);
    fireEvent.change(input, { target: { value: 'How are my assignments looking?' } });
    fireEvent.click(screen.getByRole('button', { name: /^Send$/i }));

    act(() => {
      vi.advanceTimersByTime(400);
    });

    expect(screen.getByText('How are my assignments looking?')).toBeTruthy();
    expect(screen.getAllByText(/Distributed Systems Lab 4/i).length).toBeGreaterThanOrEqual(1);

    // Remount app and verify history persisted
    cleanup();
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: /AI Assistant/i }));
    expect(screen.getByText('How are my assignments looking?')).toBeTruthy();

    // Clear chat
    fireEvent.click(screen.getByRole('button', { name: /Clear Chat/i }));
    expect(screen.queryByText('How are my assignments looking?')).toBeNull();
  });
});
