import { describe, expect, it, vi } from 'vitest';
import {
  createSupabaseStorageMock,
  createUnitChain,
} from '../../../test/factories';
import { loadAppDataSnapshot } from '../appDataSnapshot';

describe('loadAppDataSnapshot', () => {
  it('loads independent datasets in parallel', async () => {
    const storage = createSupabaseStorageMock();
    const chain = createUnitChain({ id: 'chain-1' });
    vi.mocked(storage.getActiveChains).mockResolvedValue([chain]);

    const snapshot = await loadAppDataSnapshot(storage);

    expect(snapshot.chains).toEqual([chain]);
    expect(storage.getTaskTimeStats).toHaveBeenCalledTimes(1);
  });

  it('rejects when a cloud read fails instead of masking it as empty data', async () => {
    const storage = createSupabaseStorageMock();
    vi.mocked(storage.getRSIPNodes).mockRejectedValue(new Error('unavailable'));

    await expect(loadAppDataSnapshot(storage)).rejects.toThrow('unavailable');
  });
});
