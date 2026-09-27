import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ExceptionRuleType, type ExceptionRule } from '../../types';
import { useRuleSelectionRules } from './useRuleSelectionRules';

const manager = vi.hoisted(() => ({
  getAllRules: vi.fn(),
  createChainRule: vi.fn(),
}));
vi.mock('../../services/ExceptionRuleManager', () => ({
  exceptionRuleManager: manager,
}));
const params = {
  chainId: 'chain',
  actionType: 'pause' as const,
  language: 'en' as const,
  tr: (_zh: string, en: string) => en,
};
const rule = (
  id: string,
  fields: Partial<ExceptionRule> = {},
): ExceptionRule => ({
  id,
  name: id,
  scope: 'chain',
  chainId: 'chain',
  type: ExceptionRuleType.PAUSE_ONLY,
  isActive: true,
  createdAt: new Date(),
  usageCount: 0,
  ...fields,
});

describe('rule selection queries', () => {
  beforeEach(() => vi.clearAllMocks());
  it('includes applicable global rules and excludes inactive or other-chain rules', async () => {
    manager.getAllRules.mockResolvedValue([
      rule('own'),
      rule('global', { scope: 'global', chainId: undefined }),
      rule('inactive', { isActive: false }),
      rule('other', { chainId: 'other' }),
      rule('early', { type: ExceptionRuleType.EARLY_COMPLETION_ONLY }),
    ]);
    const { result } = renderHook(() => useRuleSelectionRules(params));
    await act(() => result.current.loadRules());
    expect(result.current.rules.map((item) => item.id)).toEqual([
      'own',
      'global',
    ]);
  });
  it('does not mutate storage for an empty result or a failed read', async () => {
    manager.getAllRules
      .mockResolvedValueOnce([])
      .mockRejectedValueOnce(new Error('offline'));
    const { result } = renderHook(() => useRuleSelectionRules(params));
    await act(() => result.current.loadRules());
    expect(result.current.rules).toEqual([]);
    await act(() => result.current.loadRules());
    expect(result.current.error).not.toBeNull();
    expect(manager.createChainRule).not.toHaveBeenCalled();
  });
});
