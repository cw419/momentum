import { describe, expect, it } from 'vitest';
import { createUnitChain } from '../../test/factories';
import { applyLocalChainChanges } from '../localChainChanges';

describe('chain edit isolation', () => {
  it('preserves another device’s new chain and completion counters', () => {
    const before = createUnitChain({
      id: 'a',
      name: 'Before',
      totalCompletions: 1,
    });
    const remote = { ...before, totalCompletions: 2 };
    const other = createUnitChain({ id: 'b' });
    const result = applyLocalChainChanges(
      [remote, other],
      [before],
      [{ ...before, name: 'After' }],
    );
    expect(result).toEqual([{ ...remote, name: 'After' }, other]);
  });
  it('rejects a conflicting field without modifying any original row', () => {
    const before = createUnitChain({ id: 'a', name: 'Before' });
    const remote = { ...before, name: 'Remote' };
    expect(() =>
      applyLocalChainChanges(
        [remote],
        [before],
        [{ ...before, name: 'Local' }],
      ),
    ).toThrow('Chain changed');
    expect(remote.name).toBe('Remote');
  });
  it('cannot resurrect a deleted chain through an edit', () => {
    const before = createUnitChain({ id: 'a' });
    const deleted = { ...before, deletedAt: new Date() };
    expect(() =>
      applyLocalChainChanges(
        [deleted],
        [before],
        [{ ...before, name: 'Edited' }],
      ),
    ).toThrow('no longer available');
  });
});
