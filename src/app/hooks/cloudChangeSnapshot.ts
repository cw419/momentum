import type { AppState } from '../../types';
import type { MomentumStorage } from '../../storage/MomentumStorage';
import { loadAppDataSnapshot } from './appDataSnapshot';

export const APP_DATA_TABLES = [
  'chains',
  'daily_plans',
  'scheduled_sessions',
  'active_sessions',
  'completion_history',
  'rsip_nodes',
  'rsip_meta',
  'rsip_groups',
  'rsip_policy_library',
  'rsip_run_history',
  'rsip_task_links',
  'rsip_execution_records',
] as const;

export async function loadCloudChanges(
  storage: MomentumStorage,
  tables: Set<string>,
): Promise<Partial<AppState>> {
  if (tables.has('*')) return loadAppDataSnapshot(storage);
  const settlement =
    tables.has('active_sessions') || tables.has('completion_history');
  const loaders = {
    chains: () => storage.getActiveChains(),
    dailyPlans: () => storage.getDailyPlans(),
    scheduledSessions: () => storage.getScheduledSessions(),
    activeSession: () => storage.getActiveSession(),
    completionHistory: () => storage.getCompletionHistory(),
    taskTimeStats: () => storage.getTaskTimeStats(),
    rsipNodes: () => storage.getRSIPNodes(),
    rsipMeta: () => storage.getRSIPMeta(),
    rsipGroups: () => storage.getRSIPGroups(),
    rsipPolicyLibrary: () => storage.getRSIPPolicyLibrary(),
    rsipRunHistory: () => storage.getRSIPRunHistory(),
    rsipTaskLinks: () => storage.getRSIPTaskLinks(),
    rsipExecutionRecords: () => storage.getRSIPExecutionRecords(),
  };
  const affected: Record<keyof typeof loaders, boolean> = {
    chains: settlement || tables.has('chains'),
    dailyPlans: settlement || tables.has('daily_plans'),
    scheduledSessions: tables.has('scheduled_sessions'),
    activeSession: settlement,
    completionHistory: settlement,
    taskTimeStats: settlement,
    rsipNodes: tables.has('rsip_nodes'),
    rsipMeta: tables.has('rsip_meta'),
    rsipGroups: tables.has('rsip_groups'),
    rsipPolicyLibrary: tables.has('rsip_policy_library'),
    rsipRunHistory: tables.has('rsip_run_history'),
    rsipTaskLinks: tables.has('rsip_task_links'),
    rsipExecutionRecords: tables.has('rsip_execution_records'),
  };
  const keys = (Object.keys(loaders) as Array<keyof typeof loaders>).filter(
    (key) => affected[key],
  );
  return Object.fromEntries(
    await Promise.all(keys.map(async (key) => [key, await loaders[key]()])),
  ) as Partial<AppState>;
}
