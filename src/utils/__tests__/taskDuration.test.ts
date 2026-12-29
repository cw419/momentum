import { describe, expect, it } from 'vitest';
import {
  clampTaskDuration,
  DEFAULT_TASK_DURATION_MINUTES,
  isSessionForwardTimer,
  isValidTaskDuration,
  MAX_TASK_DURATION_MINUTES,
  MIN_TASK_DURATION_MINUTES,
} from '../taskDuration';

describe('taskDuration', () => {
  it('validates whole-minute durations within 15–50 minutes', () => {
    expect(isValidTaskDuration(MIN_TASK_DURATION_MINUTES)).toBe(true);
    expect(isValidTaskDuration(35)).toBe(true);
    expect(isValidTaskDuration(MAX_TASK_DURATION_MINUTES)).toBe(true);
    expect(isValidTaskDuration(14)).toBe(false);
    expect(isValidTaskDuration(51)).toBe(false);
    expect(isValidTaskDuration(25.5)).toBe(false);
    expect(isValidTaskDuration(Number.NaN)).toBe(false);
  });

  it('clamps out-of-range durations into 15–50 minutes', () => {
    expect(clampTaskDuration(5)).toBe(15);
    expect(clampTaskDuration(90)).toBe(50);
    expect(clampTaskDuration(32.6)).toBe(33);
    expect(clampTaskDuration(Number.NaN)).toBe(DEFAULT_TASK_DURATION_MINUTES);
  });

  it('resolves session forward-timer mode from session override before chain default', () => {
    expect(
      isSessionForwardTimer(
        { duration: 0, isForwardTimer: true },
        { isDurationless: false },
      ),
    ).toBe(true);
    expect(
      isSessionForwardTimer(
        { duration: 30, isForwardTimer: false },
        { isDurationless: true },
      ),
    ).toBe(false);
    expect(
      isSessionForwardTimer({ duration: 45 }, { isDurationless: true }),
    ).toBe(true);
  });
});
