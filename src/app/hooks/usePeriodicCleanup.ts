import { useEffect, useMemo, useRef } from 'react';
import type { Dispatch, SetStateAction } from 'react';
import type { AppState } from '../../types';
import type { MomentumStorage } from '../../storage/MomentumStorage';
import { resolveAppStateReader } from '../../hooks/domains/appStateAccess';
import { logger } from '../../utils/logger';
import { fireAndForget } from '../../utils/fireAndForget';
import { toError } from '../../utils/errorHandling';
import { systemNotificationService } from '../../services/platform/SystemNotificationService';
import { isGroupExpired, resetGroupProgress } from '../../utils/timeLimit';
import { soundManager } from '../../utils/soundManager';
import { toast } from '../../utils/toast';
import {
  clearBookedPlanItemId,
  getGlobalBookingStats,
  isBookingHardExpired,
  recordBookingFailure,
} from '../../utils/local-preferences/bookingPreferences';

interface UsePeriodicCleanupParams {
  state?: AppState;
  getState?: () => AppState;
  setState: Dispatch<SetStateAction<AppState>>;
  storage: MomentumStorage;
  isInitialized: boolean;
}

/**
 * Handles periodic cleanup tasks:
 * - Expired task group reset
 * - Expired scheduled session cleanup with notifications
 */
export function usePeriodicCleanup({
  state,
  getState,
  setState,
  storage,
  isInitialized,
}: UsePeriodicCleanupParams): void {
  const readState = useMemo(
    () => resolveAppStateReader({ state, getState }),
    [getState, state],
  );
  const stateRef = useRef<AppState>(readState());
  useEffect(() => {
    stateRef.current = readState();
  }, [readState]);

  useEffect(() => {
    if (!isInitialized) return;

    const checkExpiredGroups = () => {
      const current = stateRef.current;
      let hasChanges = false;
      const resetChains: AppState['chains'] = [];

      const updatedChains = current.chains.map((chain) => {
        if (chain.type === 'group' && isGroupExpired(chain)) {
          hasChanges = true;
          const resetChain = resetGroupProgress(chain);
          resetChains.push(resetChain);
          return resetChain;
        }
        return chain;
      });

      if (!hasChanges) return;

      Promise.all(resetChains.map((chain) => storage.upsertChain(chain))).catch(
        (error) => {
          logger.error(
            'PERIODIC_CLEANUP',
            'Failed to persist group expiry cleanup',
            undefined,
            toError(error),
          );
        },
      );

      setState((prev) => ({
        ...prev,
        chains: updatedChains,
        chainsRevision: prev.chainsRevision + 1,
      }));
    };

    const interval = setInterval(checkExpiredGroups, 60000);
    return () => clearInterval(interval);
  }, [storage, isInitialized, setState]);

  useEffect(() => {
    if (!isInitialized) return;

    const interval = setInterval(() => {
      const current = stateRef.current;

      const expiredSessions = current.scheduledSessions.filter((session) =>
        isBookingHardExpired(session.expiresAt),
      );
      if (expiredSessions.length === 0) return;

      const activeScheduledSessions = current.scheduledSessions.filter(
        (session) => !isBookingHardExpired(session.expiresAt),
      );

      const expiredChainIds = new Set(expiredSessions.map((s) => s.chainId));
      const updatedChains = current.chains.map((chain) =>
        expiredChainIds.has(chain.id)
          ? {
              ...chain,
              auxiliaryStreak: 0,
              auxiliaryFailures: chain.auxiliaryFailures + 1,
            }
          : chain,
      );
      const changedChains = updatedChains.filter((chain) =>
        expiredChainIds.has(chain.id),
      );

      clearBookedPlanItemId();
      if (getGlobalBookingStats().soundEnabled) {
        soundManager.playBookingFailed();
      }
      toast.error('预约已超时失败：未在 30 秒缓冲内开始任务，预约连击已清零');

      for (const session of expiredSessions) {
        const chain = current.chains.find((c) => c.id === session.chainId);
        recordBookingFailure({
          chainId: session.chainId,
          chainName: chain?.name ?? session.chainId,
          scheduledAt: session.scheduledAt,
          expiresAt: session.expiresAt,
        });
        if (chain) {
          fireAndForget(
            systemNotificationService.notifyScheduleFailed(chain.name),
            { label: 'expired-schedule-notification' },
          );
        }
      }

      Promise.all([
        ...expiredSessions.map((session) =>
          storage.removeScheduledSession(session.chainId),
        ),
        ...changedChains.map((chain) => storage.upsertChain(chain)),
      ]).catch((error) => {
        logger.error(
          'PERIODIC_CLEANUP',
          'Failed to persist scheduled session cleanup',
          undefined,
          toError(error),
        );
      });

      setState((prev) => ({
        ...prev,
        scheduledSessions: activeScheduledSessions,
        chains: changedChains.length > 0 ? updatedChains : prev.chains,
        chainsRevision:
          changedChains.length > 0
            ? prev.chainsRevision + 1
            : prev.chainsRevision,
      }));
    }, 10000);

    return () => clearInterval(interval);
  }, [storage, isInitialized, setState]);
}
