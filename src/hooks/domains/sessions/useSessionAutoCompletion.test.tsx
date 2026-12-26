import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ActiveSession } from '../../../types';
import {
  getAutoCompletionAt,
  useSessionAutoCompletion,
} from './useSessionAutoCompletion';

const NOW = new Date('2026-09-02T14:00:00.000Z');

function createSession(overrides: Partial<ActiveSession> = {}): ActiveSession {
  return {
    chainId: 'chain-1',
    startedAt: NOW,
    duration: 25,
    isPaused: false,
    totalPausedTime: 0,
    ...overrides,
  };
}

describe('useSessionAutoCompletion', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(NOW);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('auto-completes fixed-duration sessions at planned duration plus 15m grace period', async () => {
    const onAutoComplete = vi.fn();
    const session = createSession();
    renderHook(() =>
      useSessionAutoCompletion({
        session,
        isDurationless: false,
        onAutoComplete,
      }),
    );

    await act(async () => {
      await vi.advanceTimersByTimeAsync((25 + 15) * 60 * 1000 - 1);
    });
    expect(onAutoComplete).not.toHaveBeenCalled();

    await act(async () => {
      await vi.advanceTimersByTimeAsync(1);
    });
    expect(onAutoComplete).toHaveBeenCalledWith(
      new Date('2026-09-02T14:40:00.000Z'),
      25,
    );
  });

  it('auto-completes durationless sessions at 2 hours (120m)', async () => {
    const onAutoComplete = vi.fn();
    const session = createSession({ duration: 0, isForwardTimer: true });
    renderHook(() =>
      useSessionAutoCompletion({
        session,
        isDurationless: true,
        onAutoComplete,
      }),
    );

    await act(async () => {
      await vi.advanceTimersByTimeAsync(120 * 60 * 1000 - 1);
    });
    expect(onAutoComplete).not.toHaveBeenCalled();

    await act(async () => {
      await vi.advanceTimersByTimeAsync(1);
    });
    expect(onAutoComplete).toHaveBeenCalledWith(
      new Date('2026-09-02T16:00:00.000Z'),
      120,
    );
  });

  it('completes an overdue restored session at its capped timestamp', () => {
    vi.setSystemTime(new Date('2026-09-02T18:00:00.000Z'));
    const onAutoComplete = vi.fn();
    const session = createSession({ totalPausedTime: 5 * 60 * 1000 });

    renderHook(() =>
      useSessionAutoCompletion({
        session,
        isDurationless: false,
        onAutoComplete,
      }),
    );

    expect(getAutoCompletionAt(session)).toEqual(
      new Date('2026-09-02T14:45:00.000Z'),
    );
    expect(onAutoComplete).toHaveBeenCalledWith(
      new Date('2026-09-02T14:45:00.000Z'),
      25,
    );
  });

  it('does not schedule paused sessions', async () => {
    const onAutoComplete = vi.fn();
    renderHook(() =>
      useSessionAutoCompletion({
        session: createSession({ isPaused: true }),
        isDurationless: false,
        onAutoComplete,
      }),
    );

    await act(async () => {
      await vi.advanceTimersByTimeAsync(4 * 60 * 60 * 1000);
    });

    expect(onAutoComplete).not.toHaveBeenCalled();
  });
});
