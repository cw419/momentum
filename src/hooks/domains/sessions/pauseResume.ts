import type { Dispatch, SetStateAction } from 'react';
import type { AppState } from '../../../types';
import type { MomentumStorage } from '../../../storage/MomentumStorage';
import { resolveAppStateReader } from '../appStateAccess';
import { toast } from '../../../utils/toast';
import { logger } from '../../../utils/logger';
import { normalizeUnknownError } from '../../../utils/errors/normalizeError';

interface CreatePauseResumeHandlersParams {
  state?: AppState;
  getState?: () => AppState;
  setState: Dispatch<SetStateAction<AppState>>;
  storage: MomentumStorage;
}

export function createPauseResumeHandlers({
  state,
  getState,
  setState,
  storage,
}: CreatePauseResumeHandlersParams) {
  const readState = resolveAppStateReader({ state, getState });
  const changeCloudPause = async (paused: boolean, duration?: number) => {
    const session = readState().activeSession;
    if (!session || !storage.setSessionPaused) return;
    try {
      await storage.setSessionPaused(session, paused, duration);
      const activeSession = await storage.getActiveSession();
      setState((prev) => ({ ...prev, activeSession }));
    } catch (error) {
      logger.error(
        'SESSIONS',
        'Cloud pause update failed',
        undefined,
        normalizeUnknownError(error),
      );
      toast.error(
        '云端状态更新失败，请重试 / Cloud update failed. Please retry.',
      );
      throw error;
    }
  };
  const handlePauseSession = (duration?: number) => {
    if (storage.setSessionPaused) return changeCloudPause(true, duration);
    const activeSession = readState().activeSession;
    if (!activeSession) return;

    const updatedSession = {
      ...activeSession,
      isPaused: true,
      pausedAt: new Date(),
    };

    storage.saveActiveSession(updatedSession).catch((error) => {
      logger.error(
        'SESSIONS',
        'Failed to persist paused session',
        undefined,
        normalizeUnknownError(error),
      );
    });

    setState((prev) => ({
      ...prev,
      activeSession: updatedSession,
    }));
  };

  const handleResumeSession = () => {
    if (storage.setSessionPaused) return changeCloudPause(false);
    const activeSession = readState().activeSession;
    if (!activeSession || !activeSession.pausedAt) return;

    const pauseDuration = Date.now() - activeSession.pausedAt.getTime();
    const updatedSession = {
      ...activeSession,
      isPaused: false,
      pausedAt: undefined,
      totalPausedTime: activeSession.totalPausedTime + pauseDuration,
    };

    storage.saveActiveSession(updatedSession).catch((error) => {
      logger.error(
        'SESSIONS',
        'Failed to persist resumed session',
        undefined,
        normalizeUnknownError(error),
      );
    });

    setState((prev) => ({
      ...prev,
      activeSession: updatedSession,
    }));
  };

  return { handlePauseSession, handleResumeSession };
}
