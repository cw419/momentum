import type { Dispatch, SetStateAction } from 'react';
import type { AppState, StartSessionOptions } from '../../types';
import type { MomentumStorage } from '../../storage/MomentumStorage';
import {
  addPlanUnits,
  closeOverdueDailyPlans,
  createTodayPlan,
  getTodayPlan,
  removePendingPlanUnits,
  removePlanItemById,
  updatePlanItemNote as applyPlanItemNote,
} from '../../utils/dailyPlans';
import { resolveAppStateReader } from './appStateAccess';
import { logger } from '../../utils/logger';
import { toast } from '../../utils/toast';
import { normalizeUnknownError } from '../../utils/errors/normalizeError';

interface Params {
  state?: AppState;
  getState?: () => AppState;
  setState: Dispatch<SetStateAction<AppState>>;
  storage: MomentumStorage;
  startChain: (
    chainId: string,
    dailyPlanItemId?: string,
    options?: StartSessionOptions,
  ) => Promise<void>;
}

export function useDailyPlanDomain({
  state,
  getState,
  setState,
  storage,
  startChain,
}: Params) {
  const readState = resolveAppStateReader({ state, getState });

  async function persist(plans: AppState['dailyPlans']) {
    const before = readState().dailyPlans;
    setState((previous) => ({ ...previous, dailyPlans: plans }));
    try {
      await storage.saveDailyPlans(plans);
    } catch (error) {
      setState((current) =>
        current.dailyPlans === plans
          ? { ...current, dailyPlans: before }
          : current,
      );
      logger.error(
        'DAILY_PLAN',
        '保存今日计划失败',
        undefined,
        normalizeUnknownError(error),
      );
      toast.error(
        '今日计划保存失败，请检查网络后重试 / Could not save today’s plan. Check your connection and retry.',
      );
    }
  }

  function planForToday() {
    const current = readState();
    const closed = closeOverdueDailyPlans(current.dailyPlans);
    const existing = getTodayPlan(closed);
    return { plans: closed, plan: existing ?? createTodayPlan() };
  }

  async function addUnits(chainId: string, count: number) {
    const { plans, plan } = planForToday();
    const nextPlan = addPlanUnits(plan, chainId, count);
    const withoutCurrent = plans.filter(
      (candidate) => candidate.id !== plan.id,
    );
    await persist([...withoutCurrent, nextPlan]);
  }

  async function removeUnits(chainId: string, count: number) {
    const { plans, plan } = planForToday();
    if (!getTodayPlan(plans)) return;
    const nextPlan = removePendingPlanUnits(plan, chainId, count);
    await persist(
      plans.map((candidate) =>
        candidate.id === plan.id ? nextPlan : candidate,
      ),
    );
  }

  async function removePlanItem(itemId: string) {
    const { plans, plan } = planForToday();
    if (!getTodayPlan(plans)) return;
    const nextPlan = removePlanItemById(plan, itemId);
    await persist(
      plans.map((candidate) =>
        candidate.id === plan.id ? nextPlan : candidate,
      ),
    );
  }

  async function updatePlanItemNote(
    itemId: string,
    note: string,
    options?: { singleItemOnly?: boolean },
  ) {
    const { plans, plan } = planForToday();
    if (!getTodayPlan(plans)) return;
    const nextPlan = applyPlanItemNote(plan, itemId, note, options);
    await persist(
      plans.map((candidate) =>
        candidate.id === plan.id ? nextPlan : candidate,
      ),
    );
  }

  async function startPlanItem(
    chainId: string,
    itemId: string,
    options?: StartSessionOptions,
  ) {
    await startChain(chainId, itemId, options);
  }

  return {
    addUnits,
    removeUnits,
    removePlanItem,
    updatePlanItemNote,
    startPlanItem,
  };
}
