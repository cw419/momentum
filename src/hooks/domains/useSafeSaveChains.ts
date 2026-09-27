import { useCallback } from 'react';
import type { MomentumStorage } from '../../storage/MomentumStorage';
import type { SafelySaveChains } from './useChainsDomain';

export function useSafeSaveChains(storage: MomentumStorage): SafelySaveChains {
  return useCallback(
    (next, previous) => storage.applyChainChanges(previous, next),
    [storage],
  );
}
