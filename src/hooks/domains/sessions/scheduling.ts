import type { Dispatch, SetStateAction } from 'react';
import type { AppState, ScheduledSession } from '../../../types';
import type { MomentumStorage } from '../../../storage/MomentumStorage';
import type { SafelySaveChains } from '../useChainsDomain';
import { resolveAppStateReader } from '../appStateAccess';
import { queryOptimizer } from '../../../utils/queryOptimizer';
import { logger } from '../../../utils/logger';
import { toast } from '../../../utils/toast';
import { normalizeUnknownError } from '../../../utils/errors/normalizeError';
import { notifyTaskCompleted } from './sessionNotifications';
import { soundManager } from '../../../utils/soundManager';
import { systemNotificationService } from '../../../services/platform/SystemNotificationService';
import { fireAndForget } from '../../../utils/fireAndForget';
import {
  clearBookedPlanItemId,
  getGlobalBookingStats,
  GLOBAL_BOOKING_SIGNAL,
  recordBookingFailure,
  recordBookingSuccess,
  setBookedPlanItemId,
  setDefaultBookingDuration,
} from '../../../utils/local-preferences/bookingPreferences';

export interface ScheduleChainOptions {
  durationMinutes?: number;
  planItemId?: string;
}

interface CreateSchedulingHandlersParams {
  state?: AppState;
  getState?: () => AppState;
  setState: Dispatch<SetStateAction<AppState>>;
  storage: MomentumStorage;
  safelySaveChains: SafelySaveChains;
  setShowAuxiliaryJudgment: (chainId: string | null) => void;
  tr: (zh: string, en: string) => string;
}

export function createSchedulingHandlers({
  state,
  getState,
  setState,
  storage,
  safelySaveChains,
  setShowAuxiliaryJudgment: _setShowAuxiliaryJudgment,
  tr,
}: CreateSchedulingHandlersParams) {
  const readState = resolveAppStateReader({ state, getState });

  const handleScheduleChain = (
    chainId: string,
    options?: ScheduleChainOptions,
  ) => {
    const currentState = readState();
    const chain = currentState.chains.find((c) => c.id === chainId);
    if (!chain) return;

    const preferredDuration =
      options?.durationMinutes ??
      getGlobalBookingStats().defaultDurationMinutes;
    const durationMinutes =
      Number.isFinite(preferredDuration) && preferredDuration > 0
        ? Math.round(preferredDuration)
        : 15;

    if (options?.durationMinutes) {
      setDefaultBookingDuration(durationMinutes);
    }

    soundManager.unlock();
    if (getGlobalBookingStats().soundEnabled) {
      soundManager.playBookingStarted();
    }

    const scheduledSession: ScheduledSession = {
      chainId,
      scheduledAt: new Date(),
      expiresAt: new Date(Date.now() + durationMinutes * 60 * 1000),
      auxiliarySignal: GLOBAL_BOOKING_SIGNAL,
    };

    const updateStateAndSave = async () => {
      try {
        setBookedPlanItemId(chainId, options?.planItemId);
        await storage.saveScheduledSessions([scheduledSession]);

        setState((prev) => ({
          ...prev,
          scheduledSessions: [scheduledSession],
        }));
      } catch (error) {
        logger.error(
          'SESSIONS',
          'Failed to schedule chain',
          { chainId },
          normalizeUnknownError(error),
        );
        toast.error(
          tr('预约失败，请重试', 'Failed to schedule. Please try again.'),
        );
      }
    };

    void updateStateAndSave();
  };

  const handleCancelScheduledSession = (chainId: string) => {
    const currentState = readState();
    const updatedScheduledSessions = currentState.scheduledSessions.filter(
      (session) => session.chainId !== chainId,
    );

    clearBookedPlanItemId();
    storage.removeScheduledSession(chainId).catch((error) => {
      logger.error(
        'SESSIONS',
        'Failed to remove scheduled session on cancel',
        { chainId },
        normalizeUnknownError(error),
      );
    });

    setState((prev) => ({
      ...prev,
      scheduledSessions: updatedScheduledSessions,
    }));
    toast.info(tr('已取消本次预约', 'Booking cancelled'));
  };

  const handleExpireScheduledSession = (chainId: string) => {
    const currentState = readState();
    const existing = currentState.scheduledSessions.find(
      (session) => session.chainId === chainId,
    );
    if (!existing) return;

    const chain = currentState.chains.find((c) => c.id === chainId);
    const updatedScheduledSessions = currentState.scheduledSessions.filter(
      (session) => session.chainId !== chainId,
    );
    const updatedChains = chain
      ? currentState.chains.map((c) =>
          c.id === chainId
            ? {
                ...c,
                auxiliaryStreak: 0,
                auxiliaryFailures: c.auxiliaryFailures + 1,
              }
            : c,
        )
      : currentState.chains;

    clearBookedPlanItemId();
    recordBookingFailure({
      chainId,
      chainName: chain?.name ?? chainId,
      scheduledAt: existing.scheduledAt,
      expiresAt: existing.expiresAt,
    });
    if (getGlobalBookingStats().soundEnabled) {
      soundManager.playBookingFailed();
    }

    if (chain) {
      fireAndForget(
        systemNotificationService.notifyScheduleFailed(chain.name),
        {
          label: 'expired-booking-notification',
        },
      );
      safelySaveChains(updatedChains, currentState.chains).catch((error) => {
        queryOptimizer.onDataChange('chains');
        logger.error(
          'SESSIONS',
          '预约超时更新链条失败次数时保存失败',
          { chainId },
          normalizeUnknownError(error),
        );
      });
    }

    storage.removeScheduledSession(chainId).catch((error) => {
      logger.error(
        'SESSIONS',
        'Failed to remove expired scheduled session',
        { chainId },
        normalizeUnknownError(error),
      );
    });

    setState((prev) => ({
      ...prev,
      scheduledSessions: updatedScheduledSessions,
      chains: updatedChains,
      chainsRevision: chain ? prev.chainsRevision + 1 : prev.chainsRevision,
    }));

    toast.error(
      tr(
        '预约已超时失败：未在 30 秒缓冲内开始任务，预约连击已清零',
        'Booking failed: task was not started within the 30s grace window. Booking streak reset.',
      ),
    );
  };

  const handleCompleteBooking = (chainId: string) => {
    const currentState = readState();
    const chain = currentState.chains.find((c) => c.id === chainId);
    if (!chain) return;

    const existingScheduled = currentState.scheduledSessions.find(
      (session) => session.chainId === chainId,
    );
    const updatedScheduledSessions = currentState.scheduledSessions.filter(
      (session) => session.chainId !== chainId,
    );
    const updatedChains = currentState.chains.map((c) =>
      c.id === chainId ? { ...c, auxiliaryStreak: c.auxiliaryStreak + 1 } : c,
    );

    clearBookedPlanItemId();
    const nextStats = recordBookingSuccess({
      chainId,
      chainName: chain.name,
      scheduledAt: existingScheduled?.scheduledAt,
    });

    storage.removeScheduledSession(chainId).catch((error) => {
      logger.error(
        'SESSIONS',
        'Failed to persist scheduled sessions after completing booking',
        { chainId },
        normalizeUnknownError(error),
      );
    });
    safelySaveChains(updatedChains, readState().chains).catch((error) => {
      queryOptimizer.onDataChange('chains');
      logger.error(
        'SESSIONS',
        '完成预约时保存链条数据失败',
        undefined,
        normalizeUnknownError(error),
      );
    });

    setState((prev) => ({
      ...prev,
      scheduledSessions: updatedScheduledSessions,
      chains: updatedChains,
      chainsRevision: prev.chainsRevision + 1,
    }));

    notifyTaskCompleted(
      chain.name,
      nextStats.currentStreak,
      tr('预约已完成', 'Schedule completed'),
    );
  };

  return {
    handleScheduleChain,
    handleCancelScheduledSession,
    handleExpireScheduledSession,
    handleCompleteBooking,
  };
}
