import type { CompletionHistory } from '../types';

export function mergeCompletionHistory(
  existing: CompletionHistory[],
  incoming: CompletionHistory[],
): CompletionHistory[] {
  const records = new Map<string, CompletionHistory>();
  for (const record of [...existing, ...incoming]) {
    const key = `${record.chainId}:${record.completedAt.getTime()}`;
    if (!records.has(key)) records.set(key, record);
  }
  return [...records.values()];
}
