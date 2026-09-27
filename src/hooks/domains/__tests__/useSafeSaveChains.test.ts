import { renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import {
  createLocalStorageMock,
  createUnitChain,
} from '../../../test/factories';
import { useSafeSaveChains } from '../useSafeSaveChains';

describe('useSafeSaveChains', () => {
  it('sends the edit and its baseline without reading or resaving unrelated rows', async () => {
    const storage = createLocalStorageMock();
    const before = createUnitChain();
    const after = { ...before, name: 'Renamed' };
    const { result } = renderHook(() => useSafeSaveChains(storage));
    await result.current([after], [before]);
    expect(storage.applyChainChanges).toHaveBeenCalledWith([before], [after]);
    expect(storage.getChains).not.toHaveBeenCalled();
    expect(storage.saveChains).not.toHaveBeenCalled();
  });
  it('propagates a failed command once, without hidden retries', async () => {
    const storage = createLocalStorageMock({
      applyChainChanges: vi.fn().mockRejectedValue(new Error('conflict')),
    });
    const { result } = renderHook(() => useSafeSaveChains(storage));
    await expect(result.current([], [])).rejects.toThrow('conflict');
    expect(storage.applyChainChanges).toHaveBeenCalledTimes(1);
  });
});
