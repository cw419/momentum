import type { CompletionHistory, TaskTimeStats } from '../../../types';
import type { SupabaseStorageContext } from './types';
import { getCompletionHistory } from './history';

export async function getTaskTimeStats(
  ctx: SupabaseStorageContext,
): Promise<TaskTimeStats[]> {
  return projectTaskTimeStats(await getCompletionHistory(ctx));
}

export function projectTaskTimeStats(
  records: CompletionHistory[],
): TaskTimeStats[] {
  const history = records.filter((record) => record.wasSuccessful);
  const stats = new Map<string, TaskTimeStats>();
  for (const record of history) {
    const duration = record.actualDuration ?? record.duration;
    const previous = stats.get(record.chainId);
    const totalTime = (previous?.totalTime ?? 0) + duration;
    const totalCompletions = (previous?.totalCompletions ?? 0) + 1;
    stats.set(record.chainId, {
      chainId: record.chainId,
      totalTime,
      totalCompletions,
      lastCompletionTime: previous?.lastCompletionTime ?? duration,
      averageCompletionTime: Math.round(totalTime / totalCompletions),
    });
  }
  return [...stats.values()];
}
// Statistics are a projection of history, never a second writable data source.
export async function saveTaskTimeStats(
  _ctx: SupabaseStorageContext,
  _stats: TaskTimeStats[],
): Promise<void> {}
export async function updateTaskTimeStats(
  _ctx: SupabaseStorageContext,
  _chainId: string,
  _duration: number,
): Promise<void> {}
export async function getLastCompletionTime(
  ctx: SupabaseStorageContext,
  chainId: string,
): Promise<number | null> {
  return (
    (await getTaskTimeStats(ctx)).find((stats) => stats.chainId === chainId)
      ?.lastCompletionTime ?? null
  );
}
export async function getTaskAverageTime(
  ctx: SupabaseStorageContext,
  chainId: string,
): Promise<number | null> {
  return (
    (await getTaskTimeStats(ctx)).find((stats) => stats.chainId === chainId)
      ?.averageCompletionTime ?? null
  );
}
