import { useEffect, useRef } from 'react';
import type { ActiveSession } from '../../../types';

export const AUTO_COMPLETION_GRACE_MINUTES = 15;
export const DURATIONLESS_AUTO_COMPLETION_MINUTES = 120;
const MAX_TIMEOUT_MS = 2_147_483_647;

export function getAutoCompletionAt(
  session: ActiveSession,
  isDurationless = false,
): Date {
  const effectiveDurationless = isDurationless || session.duration <= 0;
  const activeLimitMinutes = effectiveDurationless
    ? DURATIONLESS_AUTO_COMPLETION_MINUTES
    : session.duration + AUTO_COMPLETION_GRACE_MINUTES;
  const activeLimitMs = activeLimitMinutes * 60 * 1000;
  return new Date(
    session.startedAt.getTime() + session.totalPausedTime + activeLimitMs,
  );
}

interface UseSessionAutoCompletionParams {
  session: ActiveSession | null;
  isDurationless: boolean;
  onAutoComplete: (completedAt: Date, actualDuration: number) => void;
}

export function useSessionAutoCompletion({
  session,
  isDurationless,
  onAutoComplete,
}: UseSessionAutoCompletionParams): void {
  const onAutoCompleteRef = useRef(onAutoComplete);
  onAutoCompleteRef.current = onAutoComplete;

  useEffect(() => {
    if (!session || session.isPaused) return undefined;

    const effectiveDurationless = isDurationless || session.duration <= 0;
    const completedAt = getAutoCompletionAt(session, effectiveDurationless);
    const actualDuration = effectiveDurationless
      ? DURATIONLESS_AUTO_COMPLETION_MINUTES
      : session.duration;
    let timeout: ReturnType<typeof setTimeout> | undefined;

    const schedule = () => {
      const remainingMs = completedAt.getTime() - Date.now();
      if (remainingMs <= 0) {
        onAutoCompleteRef.current(completedAt, actualDuration);
        return;
      }
      timeout = setTimeout(schedule, Math.min(remainingMs, MAX_TIMEOUT_MS));
    };

    schedule();
    return () => {
      if (timeout) clearTimeout(timeout);
    };
  }, [isDurationless, session]);
}
