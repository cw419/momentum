import { useCallback, useEffect, useRef, useState } from 'react';
import type { MomentumStorage } from '../../../storage/MomentumStorage';
import type { ActiveSession } from '../../../types';
import { localPreferences } from '../../../utils/localPreferences';

interface UseAutoResumeParams {
  session: ActiveSession;
  storage?: MomentumStorage;
  onResume: () => void;
}

export function useAutoResume({
  session,
  onResume,
  storage,
}: UseAutoResumeParams) {
  const [autoResumeAt, setAutoResumeAt] = useState<number | null>(null);
  const [resumeCountdown, setResumeCountdown] = useState(0);
  const [elapsedPauseTime, setElapsedPauseTime] = useState(0);
  const resumeTimeoutRef = useRef<number | null>(null);

  const clearAutoResumeSchedule = useCallback(() => {
    if (storage?.setSessionPaused) return;
    const data = localPreferences.getAutoResume();
    if (data && data.chainId === session.chainId) {
      localPreferences.clearAutoResume();
    }

    if (resumeTimeoutRef.current) {
      window.clearTimeout(resumeTimeoutRef.current);
      resumeTimeoutRef.current = null;
    }

    setAutoResumeAt(null);
    setResumeCountdown(0);
  }, [session.chainId, storage]);

  const setupAutoResumeTimer = useCallback(
    (resumeTime: number) => {
      if (resumeTimeoutRef.current) {
        window.clearTimeout(resumeTimeoutRef.current);
      }

      const delay = Math.max(0, resumeTime - Date.now());
      if (delay === 0) {
        clearAutoResumeSchedule();
        onResume();
        return;
      }

      resumeTimeoutRef.current = window.setTimeout(() => {
        onResume();
        clearAutoResumeSchedule();
      }, delay);
    },
    [clearAutoResumeSchedule, onResume],
  );

  const scheduleAutoResume = useCallback(
    (minutes: number) => {
      if (storage?.setSessionPaused) return;
      const resumeTime = Date.now() + minutes * 60 * 1000;
      setAutoResumeAt(resumeTime);

      localPreferences.setAutoResume({
        chainId: session.chainId,
        startedAt: session.startedAt.toISOString(),
        resumeAt: new Date(resumeTime).toISOString(),
      });

      setupAutoResumeTimer(resumeTime);
    },
    [session.chainId, session.startedAt, setupAutoResumeTimer, storage],
  );

  // 加载已有的自动恢复计划
  useEffect(() => {
    if (!session.isPaused) return;
    if (storage?.setSessionPaused) {
      setAutoResumeAt(session.autoResumeAt?.getTime() ?? null);
      return;
    }

    const data = localPreferences.getAutoResume();
    if (!data) return;

    if (
      data.chainId === session.chainId &&
      data.startedAt === session.startedAt.toISOString()
    ) {
      const ts = new Date(data.resumeAt).getTime();
      if (ts > Date.now()) {
        setAutoResumeAt(ts);
        setupAutoResumeTimer(ts);
      } else {
        clearAutoResumeSchedule();
        onResume();
      }
    }
  }, [
    storage,
    session.autoResumeAt,
    clearAutoResumeSchedule,
    onResume,
    session.chainId,
    session.isPaused,
    session.startedAt,
    setupAutoResumeTimer,
  ]);

  // 倒计时显示
  useEffect(() => {
    if (!session.isPaused) {
      setElapsedPauseTime(0);
      return;
    }

    if (autoResumeAt) {
      setResumeCountdown(
        Math.max(0, Math.ceil((autoResumeAt - Date.now()) / 1000)),
      );

      const interval = window.setInterval(() => {
        const secs = Math.max(0, Math.ceil((autoResumeAt - Date.now()) / 1000));
        setResumeCountdown(secs);
        if (secs <= 0) {
          window.clearInterval(interval);
        }
      }, 1000);

      return () => window.clearInterval(interval);
    }

    const interval = window.setInterval(() => {
      if (!session.pausedAt) return;

      const now = Date.now();
      const pausedAt = new Date(session.pausedAt).getTime();
      setElapsedPauseTime(Math.floor((now - pausedAt) / 1000));
    }, 1000);

    return () => window.clearInterval(interval);
  }, [autoResumeAt, session.isPaused, session.pausedAt]);

  // 清理自动恢复计划
  useEffect(() => {
    if (!session.isPaused) {
      clearAutoResumeSchedule();
    }
  }, [session.isPaused, clearAutoResumeSchedule]);

  return {
    autoResumeAt,
    resumeCountdown,
    elapsedPauseTime,
    scheduleAutoResume,
    clearAutoResumeSchedule,
  };
}
