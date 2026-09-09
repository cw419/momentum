import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { CompletionHistory } from '../../../../types';
import type { SupabaseStorageContext } from '../types';

const history = vi.hoisted(() => ({ getCompletionHistory: vi.fn() }));
vi.mock('../history', () => history);

import {
  getLastCompletionTime,
  getTaskAverageTime,
  getTaskTimeStats,
  saveTaskTimeStats,
  updateTaskTimeStats,
} from '../taskTimeStats';

const ctx = {} as SupabaseStorageContext;

function completion(
  chainId: string,
  actualDuration: number,
  completedAt: string,
  wasSuccessful = true,
): CompletionHistory {
  return {
    chainId,
    duration: 30,
    actualDuration,
    wasSuccessful,
    completedAt: new Date(completedAt),
  };
}

describe('supabase/taskTimeStats', () => {
  beforeEach(() => vi.clearAllMocks());

  it('derives statistics from cloud completion history', async () => {
    history.getCompletionHistory.mockResolvedValue([
      completion('chain-1', 20, '2026-09-08T12:00:00Z'),
      completion('chain-1', 40, '2026-09-08T11:00:00Z'),
      completion('chain-1', 80, '2026-09-08T10:00:00Z', false),
      completion('chain-2', 15, '2026-09-08T09:00:00Z'),
    ]);

    expect(await getTaskTimeStats(ctx)).toEqual([
      {
        chainId: 'chain-1',
        totalTime: 60,
        totalCompletions: 2,
        lastCompletionTime: 20,
        averageCompletionTime: 30,
      },
      {
        chainId: 'chain-2',
        totalTime: 15,
        totalCompletions: 1,
        lastCompletionTime: 15,
        averageCompletionTime: 15,
      },
    ]);
    expect(await getLastCompletionTime(ctx, 'chain-1')).toBe(20);
    expect(await getTaskAverageTime(ctx, 'chain-1')).toBe(30);
    expect(await getTaskAverageTime(ctx, 'missing')).toBeNull();
  });

  it('does not create a second writable statistics data source', async () => {
    await expect(saveTaskTimeStats(ctx, [])).resolves.toBeUndefined();
    await expect(
      updateTaskTimeStats(ctx, 'chain-1', 30),
    ).resolves.toBeUndefined();
    expect(history.getCompletionHistory).not.toHaveBeenCalled();
  });
});
