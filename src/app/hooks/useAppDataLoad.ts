import { useEffect, useState } from 'react';
import type { Dispatch, SetStateAction } from 'react';
import type { AppState } from '../../types';
import type { MomentumStorage } from '../../storage/MomentumStorage';
import { hasStorageCapability } from '../../storage/ports';
import { fireAndForget } from '../../utils/fireAndForget';
import { migrateCompletionHistoryForTiming } from '../../utils/completionHistoryTimingMigration';
import { toError } from '../../utils/errorMessage';
import { logger } from '../../utils/logger';
import { runWhenIdle } from '../../utils/runWhenIdle';
import {
  clearBookedPlanItemId,
  isBookingHardExpired,
  recordBookingFailure,
} from '../../utils/local-preferences/bookingPreferences';
import { cleanupExpiredDeletedChains } from './appDataLoadHelpers';
import { navigationStore } from '../../stores/navigationStore';
import { closeOverdueDailyPlans } from '../../utils/dailyPlans';
import { loadAppDataSnapshot } from './appDataSnapshot';
import { recoverPersistedActiveSession } from './activeSessionRecovery';

interface UseAppDataLoadParams {
  storage: MomentumStorage;
  isInitialized: boolean;
  setState: Dispatch<SetStateAction<AppState>>;
}

export function useAppDataLoad({
  storage,
  isInitialized,
  setState,
}: UseAppDataLoadParams) {
  const [isLoadingData, setIsLoadingData] = useState(true);
  const canUseAuth = hasStorageCapability(storage, 'auth');

  useEffect(() => {
    const loadData = async () => {
      logger.debug('APP_SHELL', 'Starting data load', {
        storage: storage.kind,
      });
      setIsLoadingData(true);

      try {
        if (canUseAuth) {
          const authResult = await storage.waitForAuthentication(10000);
          if (!authResult.ok) {
            logger.warn(
              'APP_SHELL',
              'Authentication check failed; delaying data load',
              {
                code: authResult.error.code,
                message: authResult.error.message,
              },
            );
            return;
          }

          if (!authResult.value.isAuthenticated) {
            logger.warn('APP_SHELL', 'Not authenticated; skipping data load');
            return;
          }
        }

        // Run maintenance tasks without blocking initial render.
        runWhenIdle(() => {
          fireAndForget(cleanupExpiredDeletedChains(storage), {
            label: 'APP_SHELL auto cleanup',
          });
        });

        const {
          chains,
          dailyPlans,
          scheduledSessions: allScheduledSessions,
          activeSession,
          completionHistory,
          rsipNodes,
          rsipMeta,
          rsipGroups,
          rsipPolicyLibrary,
          rsipRunHistory,
          rsipTaskLinks,
          rsipExecutionRecords,
          taskTimeStats,
        } = await loadAppDataSnapshot(storage);

        const recoveredActiveSession = await recoverPersistedActiveSession({
          session: activeSession,
          chains,
          completionHistory,
          clearPersistedSession: () => storage.saveActiveSession(null),
        });

        const scheduledSessions = allScheduledSessions.filter(
          (session) => !isBookingHardExpired(session.expiresAt),
        );
        const expiredScheduledSessions = allScheduledSessions.filter(
          (session) => isBookingHardExpired(session.expiresAt),
        );
        const expiredChainIds = new Set(
          expiredScheduledSessions.map((session) => session.chainId),
        );
        const updatedChainsAfterExpiry =
          expiredChainIds.size > 0
            ? chains.map((chain) =>
                expiredChainIds.has(chain.id)
                  ? {
                      ...chain,
                      auxiliaryStreak: 0,
                      auxiliaryFailures: chain.auxiliaryFailures + 1,
                    }
                  : chain,
              )
            : chains;

        logger.debug('APP_SHELL', 'Loaded chain data', {
          count: chains.length,
        });
        logger.debug('APP_SHELL', 'Chain data details', {
          chains: chains.map((c) => ({ id: c.id, name: c.name })),
        });

        // Legacy timing defaults are a read projection, not a startup write.
        const { updatedHistory: migratedCompletionHistory } =
          migrateCompletionHistoryForTiming(completionHistory, chains);

        const closedDailyPlans = closeOverdueDailyPlans(dailyPlans);
        if (
          closedDailyPlans.some(
            (plan, index) => plan.closedAt !== dailyPlans[index]?.closedAt,
          )
        ) {
          await storage.saveDailyPlans(closedDailyPlans);
        }

        logger.debug('APP_SHELL', 'Setting app state', {
          chainCount: chains.length,
        });
        setState((prev) => ({
          ...prev,
          chains: updatedChainsAfterExpiry,
          chainsRevision: prev.chainsRevision + 1,
          dailyPlans: closedDailyPlans,
          scheduledSessions,
          activeSession: recoveredActiveSession,
          completionHistory: migratedCompletionHistory,
          rsipNodes,
          rsipMeta,
          rsipGroups,
          rsipPolicyLibrary,
          rsipRunHistory,
          rsipTaskLinks,
          rsipExecutionRecords,
          taskTimeStats,
        }));
        navigationStore
          .getState()
          .navigateToView(recoveredActiveSession ? 'focus' : 'dashboard');

        // Clean up expired sessions and record failure so the settlement banner shows.
        if (expiredScheduledSessions.length > 0) {
          clearBookedPlanItemId();
          for (const session of expiredScheduledSessions) {
            const chain = chains.find((c) => c.id === session.chainId);
            recordBookingFailure({
              chainId: session.chainId,
              chainName: chain?.name ?? session.chainId,
              scheduledAt: session.scheduledAt,
              expiresAt: session.expiresAt,
            });
          }

          const changedChains = updatedChainsAfterExpiry.filter((chain) =>
            expiredChainIds.has(chain.id),
          );
          await Promise.all([
            ...expiredScheduledSessions.map((session) =>
              storage.removeScheduledSession(session.chainId),
            ),
            ...changedChains.map((chain) => storage.upsertChain(chain)),
          ]);
        }
      } catch (error) {
        logger.error(
          'APP_SHELL',
          'Failed to load data',
          undefined,
          toError(error),
        );
      } finally {
        setIsLoadingData(false);
      }
    };

    if (isInitialized) {
      logger.debug(
        'APP_SHELL',
        'Application initialization complete; starting data load',
      );
      fireAndForget(loadData(), { label: 'APP_SHELL loadData' });
    } else {
      setIsLoadingData(false);
    }
  }, [canUseAuth, storage, isInitialized, setState]);

  return { isLoadingData };
}
