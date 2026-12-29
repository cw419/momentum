import type { Dispatch, SetStateAction } from 'react';
import type {
  ActiveSession,
  AppState,
  StartSessionOptions,
  TaskLifecycleEvent,
} from '../../../types';
import type { MomentumStorage } from '../../../storage/MomentumStorage';
import { hasStorageCapability } from '../../../storage/ports';
import type { SafelySaveChains } from '../useChainsDomain';
import { resolveAppStateReader } from '../appStateAccess';
import { logger } from '../../../utils/logger';
import { queryOptimizer } from '../../../utils/queryOptimizer';
import { toast } from '../../../utils/toast';
import { normalizeUnknownError } from '../../../utils/errors/normalizeError';
import type { TaskLifecycleEventPublisher } from '../../../services/task-lifecycle/TaskLifecycleEventBus';
import { notifyTaskCompleted } from './sessionNotifications';
import { createGroupStartFlow } from './groupStartFlow';
import { setPlanItemStarted } from '../../../utils/dailyPlans';
import {
  clearBookedPlanItemId,
  recordBookingSuccess,
} from '../../../utils/local-preferences/bookingPreferences';
import {
  consumePendingStartFocusNote,
  getSessionFocusKey,
  setSessionFocusNote,
} from '../../../utils/local-preferences/sessionFocusNote';
import {
  clampTaskDuration,
  DEFAULT_TASK_DURATION_MINUTES,
} from '../../../utils/taskDuration';

type Chain = AppState['chains'][number];
type ScheduledSession = AppState['scheduledSessions'][number];

interface CreateStartChainHandlerParams {
  state?: AppState;
  getState?: () => AppState;
  setState: Dispatch<SetStateAction<AppState>>;
  storage: MomentumStorage;
  safelySaveChains: SafelySaveChains;
  pendingChainId: string | null;
  setPendingChainId: (chainId: string | null) => void;
  currentSessionId: string | null;
  setCurrentSessionId: (sessionId: string | null) => void;
  setShowBettingModal: (isOpen: boolean) => void;
  onNavigateToFocus?: () => void;
  taskLifecycleEvents?: TaskLifecycleEventPublisher;
  tr: (zh: string, en: string) => string;
}

function resolveSessionTiming(
  chain: Chain,
  options?: StartSessionOptions,
): { isForwardTimer: boolean; duration: number } {
  const isForwardTimer =
    options?.isDurationless ?? Boolean(chain.isDurationless);
  if (isForwardTimer) {
    return { isForwardTimer: true, duration: 0 };
  }
  if (options?.duration !== undefined) {
    return {
      isForwardTimer: false,
      duration: clampTaskDuration(options.duration),
    };
  }
  return {
    isForwardTimer: false,
    duration:
      chain.duration > 0 ? chain.duration : DEFAULT_TASK_DURATION_MINUTES,
  };
}

function buildActiveSession(params: {
  chainId: string;
  chain: Chain;
  bettingSessionId: string | null;
  dailyPlanItemId?: string;
  options?: StartSessionOptions;
}): ActiveSession {
  const timing = resolveSessionTiming(params.chain, params.options);
  return {
    id: params.bettingSessionId ?? crypto.randomUUID(),
    isForwardTimer: timing.isForwardTimer,
    chainId: params.chainId,
    dailyPlanItemId: params.dailyPlanItemId,
    startedAt: new Date(),
    duration: timing.duration,
    isPaused: false,
    totalPausedTime: 0,
  };
}

export function createStartChainHandler({
  state,
  getState,
  setState,
  storage,
  safelySaveChains,
  pendingChainId,
  setPendingChainId,
  currentSessionId,
  setCurrentSessionId,
  setShowBettingModal,
  onNavigateToFocus,
  taskLifecycleEvents,
  tr,
}: CreateStartChainHandlerParams) {
  const readState = resolveAppStateReader({ state, getState });
  function publishTaskLifecycleEvent(payload: TaskLifecycleEvent): void {
    taskLifecycleEvents?.publish(payload);
  }

  function findChain(chainId: string): Chain | null {
    return readState().chains.find((chain) => chain.id === chainId) ?? null;
  }

  function findScheduledSession(chainId: string): ScheduledSession | null {
    return (
      readState().scheduledSessions.find(
        (session) => session.chainId === chainId,
      ) ?? null
    );
  }

  function persistScheduledSessionRemoval(chainId: string): void {
    storage.removeScheduledSession(chainId).catch((error) => {
      logger.error(
        'SESSIONS',
        'Failed to persist scheduled sessions',
        { chainId },
        normalizeUnknownError(error),
      );
    });
  }

  function persistChains(chainId: string, chains: AppState['chains']): void {
    safelySaveChains(chains, readState().chains).catch((error) => {
      queryOptimizer.onDataChange('chains');
      logger.error(
        'SESSIONS',
        '开始任务时保存链条数据失败',
        { chainId },
        normalizeUnknownError(error),
      );
    });
  }

  async function maybeStartBettingSession(
    chainId: string,
    options?: StartSessionOptions,
  ): Promise<boolean> {
    if (!hasStorageCapability(storage, 'betting')) return false;
    if (pendingChainId) return false;

    try {
      const isGamblingEnabled = await storage.isGamblingModeEnabled();
      if (!isGamblingEnabled.ok || !isGamblingEnabled.value) return false;

      const chain = findChain(chainId);
      if (!chain) return true;

      const effectiveDuration = options
        ? resolveSessionTiming(chain, options).duration
        : chain.duration;
      const sessionId = await storage.createBettingSession(
        chainId,
        effectiveDuration,
      );
      if (!sessionId.ok) {
        logger.error('SESSIONS', 'Failed to create betting session', {
          chainId,
          code: sessionId.error.code,
          message: sessionId.error.message,
        });
        toast.error(
          tr(
            '无法创建押注会话：数据库可能处于只读状态（查看控制台）',
            'Failed to create betting session: database may be read-only (check console).',
          ),
        );
        return true;
      }

      setPendingChainId(chainId);
      setCurrentSessionId(sessionId.value);
      setShowBettingModal(true);
      return true;
    } catch (error) {
      logger.error(
        'SESSIONS',
        'Failed to check gambling mode',
        undefined,
        normalizeUnknownError(error),
      );
      return false;
    }
  }

  async function startSingleChain(
    chain: Chain,
    dailyPlanItemId?: string,
    options?: StartSessionOptions,
  ): Promise<void> {
    const currentState = readState();
    const existingScheduledSession = findScheduledSession(chain.id);
    const bettingSessionId =
      pendingChainId === chain.id ? currentSessionId : null;

    const activeSession = buildActiveSession({
      chainId: chain.id,
      chain,
      bettingSessionId,
      dailyPlanItemId,
      options,
    });
    const pendingFocusNote = consumePendingStartFocusNote(chain.id);
    const planItemNote = dailyPlanItemId
      ? currentState.dailyPlans
          .flatMap((plan) => plan.items)
          .find((item) => item.id === dailyPlanItemId)?.note
      : undefined;
    const initialFocusNote = (pendingFocusNote || planItemNote || '').trim();
    if (initialFocusNote) {
      setSessionFocusNote(getSessionFocusKey(activeSession), initialFocusNote);
    }
    const updatedScheduledSessions = currentState.scheduledSessions.filter(
      (session) => session.chainId !== chain.id,
    );
    const updatedDailyPlans = dailyPlanItemId
      ? currentState.dailyPlans.map((plan) =>
          plan.items.some((item) => item.id === dailyPlanItemId)
            ? setPlanItemStarted(plan, dailyPlanItemId, activeSession.startedAt)
            : plan,
        )
      : currentState.dailyPlans;

    const updatedChains = existingScheduledSession
      ? currentState.chains.map((item) =>
          item.id === chain.id
            ? { ...item, auxiliaryStreak: item.auxiliaryStreak + 1 }
            : item,
        )
      : currentState.chains;

    if (existingScheduledSession) {
      clearBookedPlanItemId();
      const nextBookingStats = recordBookingSuccess({
        chainId: chain.id,
        chainName: chain.name,
        scheduledAt: existingScheduledSession.scheduledAt,
      });
      notifyTaskCompleted(
        chain.name,
        nextBookingStats.currentStreak,
        tr('预约已完成', 'Schedule completed'),
      );
    }

    await storage.saveActiveSession(activeSession);
    if (updatedDailyPlans !== currentState.dailyPlans) {
      storage.saveDailyPlans(updatedDailyPlans).catch((error) => {
        logger.error(
          'SESSIONS',
          '开始任务时保存今日计划失败',
          undefined,
          normalizeUnknownError(error),
        );
      });
    }
    if (existingScheduledSession) {
      persistScheduledSessionRemoval(chain.id);
      persistChains(chain.id, updatedChains);
    }

    setState((prev) => ({
      ...prev,
      activeSession,
      scheduledSessions: updatedScheduledSessions,
      dailyPlans: updatedDailyPlans,
      chains: updatedChains,
      chainsRevision: prev.chainsRevision + 1,
    }));
    onNavigateToFocus?.();
  }

  const startGroupChain = createGroupStartFlow({
    readState,
    setState,
    storage,
    safelySaveChains,
    startChain: (chainId) => handleStartChain(chainId),
    publishTaskLifecycleEvent,
    tr,
  });

  async function handleStartChain(
    chainId: string,
    dailyPlanItemId?: string,
    options?: StartSessionOptions,
  ): Promise<void> {
    if (await maybeStartBettingSession(chainId, options)) return;

    const chain = findChain(chainId);
    if (!chain) return;

    if (chain.type === 'group') {
      await startGroupChain(chain);
      return;
    }

    try {
      await startSingleChain(chain, dailyPlanItemId, options);
    } catch (error) {
      logger.error(
        'SESSIONS',
        'Failed to start cloud session',
        undefined,
        normalizeUnknownError(error),
      );
      toast.error(
        tr(
          '任务未开始：云端保存失败，请重试。',
          'Task did not start: cloud save failed. Please retry.',
        ),
      );
    }
  }

  return handleStartChain;
}
