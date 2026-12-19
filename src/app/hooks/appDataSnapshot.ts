import type { MomentumStorage } from '../../storage/MomentumStorage';

export async function loadAppDataSnapshot(storage: MomentumStorage) {
  const [
    chains,
    dailyPlans,
    scheduledSessions,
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
  ] = await Promise.all([
    storage.getActiveChains(),
    storage.getDailyPlans(),
    storage.getScheduledSessions(),
    storage.getActiveSession(),
    storage.getCompletionHistory(),
    storage.getRSIPNodes(),
    storage.getRSIPMeta(),
    storage.getRSIPGroups(),
    storage.getRSIPPolicyLibrary(),
    storage.getRSIPRunHistory(),
    storage.getRSIPTaskLinks(),
    storage.getRSIPExecutionRecords(),
    storage.getTaskTimeStats(),
  ]);

  return {
    chains,
    dailyPlans,
    scheduledSessions,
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
  };
}
