import type { ActiveSession, Chain } from '../types';

export const MIN_TASK_DURATION_MINUTES = 15;
export const MAX_TASK_DURATION_MINUTES = 50;
export const DEFAULT_TASK_DURATION_MINUTES = 45;

export function isValidTaskDuration(duration: number): boolean {
  return (
    Number.isInteger(duration) &&
    duration >= MIN_TASK_DURATION_MINUTES &&
    duration <= MAX_TASK_DURATION_MINUTES
  );
}

export function clampTaskDuration(duration: number): number {
  if (!Number.isFinite(duration)) return DEFAULT_TASK_DURATION_MINUTES;
  const rounded = Math.round(duration);
  return Math.min(
    MAX_TASK_DURATION_MINUTES,
    Math.max(MIN_TASK_DURATION_MINUTES, rounded),
  );
}

export function isSessionForwardTimer(
  session: Pick<ActiveSession, 'duration' | 'isForwardTimer'>,
  chain?: Pick<Chain, 'isDurationless'>,
): boolean {
  if (session.isForwardTimer !== undefined) {
    return session.isForwardTimer;
  }
  return Boolean(chain?.isDurationless);
}
