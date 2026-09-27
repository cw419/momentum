import type {
  ChainStore,
  DailyPlanStore,
  HistoryStore,
  MaintenanceStore,
  SessionStore,
  TaskTimeStatsStore,
} from '../../../storage/ports';
import type { DailyPlan } from '../../../types';
import { decodeDailyPlan } from '../../../serialization';
import * as chainsApi from './chains';
import * as historyApi from './history';
import * as sessionsApi from './sessions';
import { SupabaseStorageCore } from './SupabaseStorageCore';
import * as taskTimeApi from './taskTimeStats';
import {
  mapCompletionHistoryRow,
  type CompletionHistorySelectRow,
} from './historyMapper';

export abstract class SupabaseStorageData
  extends SupabaseStorageCore
  implements
    ChainStore,
    DailyPlanStore,
    SessionStore,
    HistoryStore,
    TaskTimeStatsStore,
    MaintenanceStore
{
  async getDailyPlans(): Promise<DailyPlan[]> {
    const user = await this.ctx.getCurrentUser();
    if (!user) return [];
    const client = this.ctx.getClient();
    const { data, error } = await client
      .from('daily_plans')
      .select('*')
      .eq('user_id', user.id)
      .order('plan_date', { ascending: false });
    if (error) {
      throw new Error(`Failed to fetch daily plans: ${error.message}`);
    }
    return (data ?? []).map((row) =>
      decodeDailyPlan({
        id: row.id,
        planDate: row.plan_date,
        createdAt: row.created_at,
        closedAt: row.closed_at,
        items: row.items,
      }),
    );
  }

  async saveDailyPlans(plans: DailyPlan[]): Promise<void> {
    const user = await this.ctx.getCurrentUser();
    if (!user) return;
    const client = this.ctx.getClient();
    const rows = plans.map((plan) => ({
      id: plan.id,
      plan_date: plan.planDate,
      created_at: plan.createdAt.toISOString(),
      closed_at: plan.closedAt?.toISOString() ?? null,
      items: plan.items.map((item) => ({
        ...item,
        createdAt: item.createdAt.toISOString(),
        startedAt: item.startedAt?.toISOString() ?? null,
        completedAt: item.completedAt?.toISOString() ?? null,
      })),
      user_id: user.id,
    }));
    const { error } = await client.from('daily_plans').upsert(rows, {
      onConflict: 'id',
    });
    if (error) throw new Error(`Failed to save daily plans: ${error.message}`);
  }

  getChains() {
    return this.deduplicatedRequest('getChains', () =>
      chainsApi.getChains(this.ctx),
    );
  }
  saveChains: ChainStore['saveChains'] = (chains) =>
    chainsApi.saveChains(this.ctx, chains);
  applyChainChanges: ChainStore['applyChainChanges'] = (previous, next) =>
    chainsApi.applyChainChanges(this.ctx, previous, next);
  upsertChain: ChainStore['upsertChain'] = (chain) =>
    chainsApi.upsertChain(this.ctx, chain);
  getActiveChains() {
    return this.deduplicatedRequest('getActiveChains', () =>
      chainsApi.getActiveChains(this.ctx),
    );
  }
  getDeletedChains() {
    return this.deduplicatedRequest('getDeletedChains', () =>
      chainsApi.getDeletedChains(this.ctx),
    );
  }
  softDeleteChain: ChainStore['softDeleteChain'] = (chainId) =>
    chainsApi.softDeleteChain(this.ctx, chainId);
  restoreChain: ChainStore['restoreChain'] = (chainId) =>
    chainsApi.restoreChain(this.ctx, chainId);
  permanentlyDeleteChain: ChainStore['permanentlyDeleteChain'] = (chainId) =>
    chainsApi.permanentlyDeleteChain(this.ctx, chainId);
  cleanupExpiredDeletedChains: ChainStore['cleanupExpiredDeletedChains'] = (
    olderThanDays,
  ) => chainsApi.cleanupExpiredDeletedChains(this.ctx, olderThanDays);

  getScheduledSessions() {
    return this.deduplicatedRequest('getScheduledSessions', () =>
      sessionsApi.getScheduledSessions(this.ctx),
    );
  }
  saveScheduledSessions: SessionStore['saveScheduledSessions'] = (sessions) =>
    sessionsApi.saveScheduledSessions(this.ctx, sessions);
  setScheduledSession: SessionStore['setScheduledSession'] = (session) =>
    sessionsApi.setScheduledSession(this.ctx, session);
  removeScheduledSession: SessionStore['removeScheduledSession'] = (chainId) =>
    sessionsApi.removeScheduledSession(this.ctx, chainId);
  setSessionPaused: NonNullable<SessionStore['setSessionPaused']> = async (
    session,
    paused,
    resumeAfterSeconds,
  ) => {
    if (!session.id) throw new Error('Session identity missing');
    const { error } = await this.ctx.getClient().rpc('change_focus_pause', {
      target_session: session.id,
      paused,
      resume_after_seconds: resumeAfterSeconds,
    });
    if (error) throw new Error(error.message);
  };
  finishSession: NonNullable<SessionStore['finishSession']> = async (
    session,
    successful,
    description,
    notes,
  ) => {
    if (!session.id)
      throw new Error('Session identity missing. Refresh before completing.');
    const { data, error } = await this.ctx
      .getClient()
      .rpc('finish_focus_session_with_result', {
        target_session: session.id,
        successful,
        completion_description: description,
        completion_notes: notes,
      });
    if (error) throw new Error(error.message);
    if (data === null) return null;
    if (typeof data !== 'object' || Array.isArray(data) || !data.record)
      throw new Error('Invalid session settlement response');
    return {
      record: mapCompletionHistoryRow(
        data.record as unknown as CompletionHistorySelectRow,
      ),
      newlyCompleted: data.newly_completed === true,
      completedGroupId:
        typeof data.completed_group_id === 'string'
          ? data.completed_group_id
          : undefined,
    };
  };
  scheduleSessionResume: NonNullable<SessionStore['scheduleSessionResume']> =
    async (session, resumeAt) => {
      if (!session.id) throw new Error('Session identity missing');
      const { error } = await this.ctx
        .getClient()
        .rpc('schedule_focus_resume', {
          target_session: session.id,
          resume_at: resumeAt?.toISOString() ?? null,
        });
      if (error) throw new Error(error.message);
    };

  getActiveSession() {
    return this.deduplicatedRequest('getActiveSession', () =>
      sessionsApi.getActiveSession(this.ctx),
    );
  }
  saveActiveSession: SessionStore['saveActiveSession'] = (session) =>
    sessionsApi.saveActiveSession(this.ctx, session);

  getCompletionHistory() {
    return this.deduplicatedRequest('getCompletionHistory', () =>
      historyApi.getCompletionHistory(this.ctx),
    );
  }
  saveCompletionHistory: HistoryStore['saveCompletionHistory'] = (history) =>
    historyApi.saveCompletionHistory(this.ctx, history);
  appendCompletionHistory: HistoryStore['appendCompletionHistory'] = (record) =>
    historyApi.appendCompletionHistory(this.ctx, record);
  updateCompletionHistory: HistoryStore['updateCompletionHistory'] = (
    id,
    updates,
  ) => historyApi.updateCompletionHistory(this.ctx, id, updates);

  getTaskTimeStats: TaskTimeStatsStore['getTaskTimeStats'] = async () =>
    taskTimeApi.projectTaskTimeStats(await this.getCompletionHistory());
  saveTaskTimeStats: TaskTimeStatsStore['saveTaskTimeStats'] = (stats) =>
    taskTimeApi.saveTaskTimeStats(this.ctx, stats);
  getLastCompletionTime: TaskTimeStatsStore['getLastCompletionTime'] = (
    chainId,
  ) => taskTimeApi.getLastCompletionTime(this.ctx, chainId);
  updateTaskTimeStats: TaskTimeStatsStore['updateTaskTimeStats'] = (
    chainId,
    actualDuration,
  ) => taskTimeApi.updateTaskTimeStats(this.ctx, chainId, actualDuration);
  getTaskAverageTime: TaskTimeStatsStore['getTaskAverageTime'] = (chainId) =>
    taskTimeApi.getTaskAverageTime(this.ctx, chainId);
}
