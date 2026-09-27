import type { Chain } from '../types';
import { changedFields } from '../utils/changedFields';

export function applyLocalChainChanges(
  current: Chain[],
  previous: Chain[],
  next: Chain[],
): Chain[] {
  const rows = new Map(current.map((chain) => [chain.id, chain]));
  const baseline = new Map(previous.map((chain) => [chain.id, chain]));
  for (const chain of next) {
    const before = baseline.get(chain.id);
    const stored = rows.get(chain.id);
    if (!before) {
      if (stored) throw new Error('Chain already exists');
      rows.set(chain.id, chain);
      continue;
    }
    const { expected, patch } = changedFields(before, chain);
    if (!Object.keys(patch).length) continue;
    if (!stored || stored.deletedAt)
      throw new Error('Chain no longer available');
    const unchanged = Object.keys(expected).every((key) => {
      const field = key as keyof Chain;
      return JSON.stringify(stored[field]) === JSON.stringify(expected[field]);
    });
    if (!unchanged) throw new Error('Chain changed. Refresh before saving.');
    rows.set(chain.id, { ...stored, ...patch } as Chain);
  }
  return [...rows.values()];
}
