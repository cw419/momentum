import { describe, expect, it } from 'vitest';
import { createSupabaseStorageMock } from '../../../test/factories';
import { loadCloudChanges } from '../cloudChangeSnapshot';

describe('cloud change snapshots', () => {
  it('does not reload unrelated data after an RSIP edit', async () => {
    const storage = createSupabaseStorageMock();
    const data = await loadCloudChanges(storage, new Set(['rsip_nodes']));
    expect(data).toEqual({ rsipNodes: [] });
    expect(storage.getCompletionHistory).not.toHaveBeenCalled();
    expect(storage.getActiveChains).not.toHaveBeenCalled();
    expect(storage.getDailyPlans).not.toHaveBeenCalled();
  });
  it('refreshes session settlement projections together', async () => {
    const storage = createSupabaseStorageMock();
    expect(
      await loadCloudChanges(storage, new Set(['active_sessions'])),
    ).toEqual({
      chains: [],
      dailyPlans: [],
      activeSession: null,
      completionHistory: [],
      taskTimeStats: [],
    });
    expect(storage.getRSIPNodes).not.toHaveBeenCalled();
  });
  it('rejects a failed slice so the caller retains its current snapshot', async () => {
    const storage = createSupabaseStorageMock();
    storage.getActiveChains.mockRejectedValue(new Error('offline'));
    await expect(
      loadCloudChanges(storage, new Set(['chains'])),
    ).rejects.toThrow('offline');
  });
});
