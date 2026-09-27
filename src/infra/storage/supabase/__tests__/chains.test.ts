import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  getChains,
  getActiveChains,
  getDeletedChains,
  softDeleteChain,
  restoreChain,
  permanentlyDeleteChain,
  cleanupExpiredDeletedChains,
  saveChains,
  upsertChain,
  applyChainChanges,
} from '../chains';
import {
  createMockContext,
  createMockQueryBuilder,
  createSupabaseError,
  TEST_USER_ID,
} from './testHelpers';
import type { Chain } from '../../../../types';

vi.mock('../../../../utils/logger', () => ({
  logger: {
    warn: vi.fn(),
    error: vi.fn(),
    dbOperation: vi.fn(),
  },
}));

const createMockChainRow = (
  overrides: Partial<Record<string, unknown>> = {},
) => ({
  id: 'chain-1',
  name: 'Test Chain',
  parent_id: null,
  type: 'unit',
  sort_order: 1,
  trigger: 'Test trigger',
  duration: 30,
  description: 'Test description',
  current_streak: 5,
  auxiliary_streak: 0,
  total_completions: 10,
  total_failures: 2,
  auxiliary_failures: 0,
  exceptions: ['exception1'],
  auxiliary_exceptions: [],
  auxiliary_signal: 'Signal',
  auxiliary_duration: 15,
  auxiliary_completion_trigger: 'Complete',
  is_durationless: false,
  minimum_duration: null,
  task_repeat_count: null,
  time_limit_exceptions: [],
  deleted_at: null,
  created_at: '2024-01-01T00:00:00Z',
  last_completed_at: '2024-01-10T00:00:00Z',
  time_limit_hours: null,
  group_started_at: null,
  group_expires_at: null,
  is_task_group: null,
  group_repeat_count: null,
  ...overrides,
});

const createMockChain = (overrides: Partial<Chain> = {}): Chain =>
  ({
    id: 'chain-1',
    name: 'Test Chain',
    parentId: undefined,
    type: 'unit',
    sortOrder: 1,
    trigger: 'Test trigger',
    duration: 30,
    description: 'Test description',
    currentStreak: 5,
    auxiliaryStreak: 0,
    totalCompletions: 10,
    totalFailures: 2,
    auxiliaryFailures: 0,
    exceptions: ['exception1'],
    auxiliaryExceptions: [],
    auxiliarySignal: 'Signal',
    auxiliaryDuration: 15,
    auxiliaryCompletionTrigger: 'Complete',
    isDurationless: false,
    timeLimitExceptions: [],
    deletedAt: null,
    createdAt: new Date('2024-01-01T00:00:00Z'),
    lastCompletedAt: new Date('2024-01-10T00:00:00Z'),
    ...overrides,
  }) as Chain;

describe('chains.ts', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('getChains', () => {
    it('should reject when user is not authenticated', async () => {
      const ctx = createMockContext({ user: null });

      await expect(getChains(ctx)).rejects.toThrow();
    });

    it('should return mapped chains on success', async () => {
      const mockData = [createMockChainRow()];
      const queryBuilder = createMockQueryBuilder({
        data: mockData,
        error: null,
      });
      const ctx = createMockContext({ queryBuilder });

      const result = await getChains(ctx);

      expect(result).toHaveLength(1);
      expect(result[0].id).toBe('chain-1');
      expect(result[0].name).toBe('Test Chain');
      expect(result[0].type).toBe('unit');
      expect(result[0].exceptions).toEqual(['exception1']);
    });

    it('should reject on PGRST116 error (table not found)', async () => {
      const queryBuilder = createMockQueryBuilder({
        data: null,
        error: createSupabaseError('PGRST116', 'relation does not exist'),
      });
      const ctx = createMockContext({ queryBuilder });

      await expect(getChains(ctx)).rejects.toThrow();
    });

    it('should reject when data fetch throws error', async () => {
      const ctx = createMockContext();
      ctx.mockClient.from.mockImplementation(() => {
        throw new Error('Network error');
      });

      await expect(getChains(ctx)).rejects.toThrow();
    });

    it('should map group chains correctly', async () => {
      const mockData = [
        createMockChainRow({
          id: 'group-1',
          type: 'group',
          time_limit_hours: 24,
          group_started_at: '2024-01-01T00:00:00Z',
          group_expires_at: '2024-01-02T00:00:00Z',
          is_task_group: true,
          group_repeat_count: 3,
        }),
      ];
      const queryBuilder = createMockQueryBuilder({
        data: mockData,
        error: null,
      });
      const ctx = createMockContext({ queryBuilder });

      const result = await getChains(ctx);

      expect(result).toHaveLength(1);
      expect(result[0].type).toBe('group');
      expect((result[0] as any).timeLimitHours).toBe(24);
      expect((result[0] as any).isTaskGroup).toBe(true);
    });
  });

  describe('getActiveChains', () => {
    it('should filter out deleted chains', async () => {
      const mockData = [
        createMockChainRow({ id: 'chain-1', deleted_at: null }),
      ];
      const queryBuilder = createMockQueryBuilder({
        data: mockData,
        error: null,
      });
      const ctx = createMockContext({ queryBuilder });

      const result = await getActiveChains(ctx);

      expect(result).toHaveLength(1);
      expect(result[0].id).toBe('chain-1');
    });

    it('should reject without a fallback when deleted_at column is missing', async () => {
      const ctx = createMockContext();
      let callCount = 0;
      ctx.mockClient.from = vi.fn().mockImplementation(() => {
        callCount += 1;
        if (callCount === 1) {
          return createMockQueryBuilder({
            data: null,
            error: createSupabaseError('42703', 'deleted_at does not exist'),
          });
        }
        return createMockQueryBuilder({
          data: [
            createMockChainRow({ id: 'active-1', deleted_at: null }),
            createMockChainRow({
              id: 'deleted-1',
              deleted_at: '2026-01-01T00:00:00Z',
            }),
          ],
          error: null,
        });
      });

      await expect(getActiveChains(ctx)).rejects.toThrow();
    });

    it('should reject on relation-missing errors', async () => {
      const queryBuilder = createMockQueryBuilder({
        data: null,
        error: createSupabaseError('PGRST116', 'relation does not exist'),
      });
      const ctx = createMockContext({ queryBuilder });

      await expect(getActiveChains(ctx)).rejects.toThrow();
    });
  });

  describe('getDeletedChains', () => {
    it('should return only deleted chains sorted by deletedAt descending', async () => {
      const mockData = [
        createMockChainRow({
          id: 'chain-3',
          deleted_at: '2024-01-20T00:00:00Z',
        }),
        createMockChainRow({
          id: 'chain-2',
          deleted_at: '2024-01-15T00:00:00Z',
        }),
      ];
      const queryBuilder = createMockQueryBuilder({
        data: mockData,
        error: null,
      });
      const ctx = createMockContext({ queryBuilder });

      const result = await getDeletedChains(ctx);

      expect(result).toHaveLength(2);
      expect(result[0].id).toBe('chain-3');
      expect(result[1].id).toBe('chain-2');
    });

    it('should reject on error', async () => {
      const ctx = createMockContext({ user: null });

      await expect(getDeletedChains(ctx)).rejects.toThrow();
    });

    it('should reject without a fallback when deleted_at column is missing and keep descending order', async () => {
      const ctx = createMockContext();
      let callCount = 0;
      ctx.mockClient.from = vi.fn().mockImplementation(() => {
        callCount++;
        if (callCount === 1) {
          return createMockQueryBuilder({
            data: null,
            error: createSupabaseError('42703', 'deleted_at does not exist'),
          });
        }

        return createMockQueryBuilder({
          data: [
            createMockChainRow({
              id: 'chain-old',
              deleted_at: '2024-01-01T00:00:00Z',
            }),
            createMockChainRow({ id: 'chain-live', deleted_at: null }),
            createMockChainRow({
              id: 'chain-new',
              deleted_at: '2024-02-01T00:00:00Z',
            }),
          ],
          error: null,
        });
      });

      await expect(getDeletedChains(ctx)).rejects.toThrow();
    });
  });

  describe('softDeleteChain', () => {
    it('should throw error when user is not authenticated', async () => {
      const ctx = createMockContext({ user: null });

      await expect(softDeleteChain(ctx, 'chain-1')).rejects.toThrow(
        'User not authenticated',
      );
    });

    it('should soft delete chain and its children', async () => {
      const mockData = [
        createMockChainRow({ id: 'parent', parent_id: null }),
        createMockChainRow({ id: 'child', parent_id: 'parent' }),
      ];
      const queryBuilder = createMockQueryBuilder({
        data: mockData,
        error: null,
      });
      const ctx = createMockContext({ queryBuilder });

      await softDeleteChain(ctx, 'parent');

      expect(ctx.mockClient.from).toHaveBeenCalledWith('chains');
    });

    it('never permanently deletes when soft-delete fails', async () => {
      const ctx = createMockContext();
      const read = createMockQueryBuilder({ data: [createMockChainRow()] });
      const write = createMockQueryBuilder({
        error: createSupabaseError('42703', 'deleted_at missing'),
      });
      ctx.mockClient.from.mockReturnValueOnce(read).mockReturnValue(write);
      await expect(softDeleteChain(ctx, 'chain-1')).rejects.toThrow(
        'deleted_at missing',
      );
      expect(write.delete).not.toHaveBeenCalled();
      expect(write.update).toHaveBeenCalledWith({
        deleted_at: expect.any(String),
      });
    });
  });

  describe('restoreChain', () => {
    it('should throw error when user is not authenticated', async () => {
      const ctx = createMockContext({ user: null });

      await expect(restoreChain(ctx, 'chain-1')).rejects.toThrow(
        'User not authenticated',
      );
    });

    it('should restore chain and its children', async () => {
      const mockData = [
        createMockChainRow({
          id: 'parent',
          deleted_at: '2024-01-15T00:00:00Z',
        }),
        createMockChainRow({
          id: 'child',
          parent_id: 'parent',
          deleted_at: '2024-01-15T00:00:00Z',
        }),
      ];
      const queryBuilder = createMockQueryBuilder({
        data: mockData,
        error: null,
      });
      const ctx = createMockContext({ queryBuilder });

      await restoreChain(ctx, 'parent');

      expect(ctx.mockClient.from).toHaveBeenCalledWith('chains');
      expect(ctx.clearSchemaCache).toHaveBeenCalled();
    });

    it('should throw error when database does not support soft delete', async () => {
      const mockData = [createMockChainRow({ id: 'chain-1' })];

      const ctx = createMockContext();
      let callCount = 0;
      ctx.mockClient.from = vi.fn().mockImplementation(() => {
        callCount++;
        if (callCount === 1) {
          return createMockQueryBuilder({ data: mockData, error: null });
        }
        return createMockQueryBuilder({
          data: null,
          error: createSupabaseError('42703', 'deleted_at does not exist'),
        });
      });
      ctx.retryOperation = vi.fn().mockImplementation((op) => op());

      await expect(restoreChain(ctx, 'chain-1')).rejects.toThrow(
        'Database does not support soft delete',
      );
    });
  });

  describe('permanentlyDeleteChain', () => {
    it('should throw error when user is not authenticated', async () => {
      const ctx = createMockContext({ user: null });

      await expect(permanentlyDeleteChain(ctx, 'chain-1')).rejects.toThrow(
        'User not authenticated',
      );
    });

    it('should permanently delete chain and its children', async () => {
      const mockData = [
        createMockChainRow({ id: 'parent' }),
        createMockChainRow({ id: 'child', parent_id: 'parent' }),
      ];
      const queryBuilder = createMockQueryBuilder({
        data: mockData,
        error: null,
      });
      const ctx = createMockContext({ queryBuilder });

      await permanentlyDeleteChain(ctx, 'parent');

      expect(ctx.mockClient.from).toHaveBeenCalledWith('chains');
    });

    it('should throw error on delete failure', async () => {
      const mockData = [createMockChainRow({ id: 'chain-1' })];

      const ctx = createMockContext();
      let callCount = 0;
      ctx.mockClient.from = vi.fn().mockImplementation(() => {
        callCount++;
        if (callCount === 1) {
          return createMockQueryBuilder({ data: mockData, error: null });
        }
        return createMockQueryBuilder({
          data: null,
          error: createSupabaseError('UNKNOWN', 'Delete failed'),
        });
      });

      await expect(permanentlyDeleteChain(ctx, 'chain-1')).rejects.toThrow(
        'Permanent delete chain failed',
      );
    });
  });

  describe('cleanupExpiredDeletedChains', () => {
    it('should return 0 when user is not authenticated', async () => {
      const ctx = createMockContext({ user: null });

      const result = await cleanupExpiredDeletedChains(ctx, 30);

      expect(result).toBe(0);
    });

    it('should return 0 when no expired chains found', async () => {
      const queryBuilder = createMockQueryBuilder({ data: [], error: null });
      const ctx = createMockContext({ queryBuilder });

      const result = await cleanupExpiredDeletedChains(ctx, 30);

      expect(result).toBe(0);
    });

    it('should return 0 when database does not support soft delete', async () => {
      const ctx = createMockContext();
      ctx.mockClient.from = vi.fn().mockReturnValue(
        createMockQueryBuilder({
          data: null,
          error: createSupabaseError('42703', 'deleted_at does not exist'),
        }),
      );

      const result = await cleanupExpiredDeletedChains(ctx, 30);

      expect(result).toBe(0);
    });

    it('should cleanup expired chains and return count', async () => {
      const expiredChains = [{ id: 'chain-1' }, { id: 'chain-2' }];

      const ctx = createMockContext();
      let callCount = 0;
      ctx.mockClient.from = vi.fn().mockImplementation(() => {
        callCount++;
        if (callCount === 1) {
          return createMockQueryBuilder({ data: expiredChains, error: null });
        }
        return createMockQueryBuilder({ data: null, error: null });
      });

      const result = await cleanupExpiredDeletedChains(ctx, 30);

      expect(result).toBe(2);
    });
  });

  describe('chain writes', () => {
    it('merges submitted rows without querying or deleting other chains', async () => {
      const query = createMockQueryBuilder();
      const ctx = createMockContext({ queryBuilder: query });
      await saveChains(ctx, [createMockChain()]);
      expect(query.upsert).toHaveBeenCalledWith(
        [expect.objectContaining({ id: 'chain-1', user_id: TEST_USER_ID })],
        { onConflict: 'id' },
      );
      expect(query.delete).not.toHaveBeenCalled();
      expect(query.select).not.toHaveBeenCalled();
      await saveChains(ctx, []);
      expect(query.upsert).toHaveBeenCalledTimes(1);
    });
    it('rejects duplicate ids and unauthenticated writes', async () => {
      await expect(
        saveChains(createMockContext(), [createMockChain(), createMockChain()]),
      ).rejects.toThrow('Duplicate');
      await expect(
        upsertChain(createMockContext({ user: null }), createMockChain()),
      ).rejects.toThrow('not authenticated');
    });
    it.each(['42703', 'PGRST204', 'NETWORK'])(
      'surfaces %s without dropping fields or retrying a full snapshot',
      async (code) => {
        const query = createMockQueryBuilder({
          error: createSupabaseError(code, 'save failed'),
        });
        await expect(
          saveChains(createMockContext({ queryBuilder: query }), [
            createMockChain(),
          ]),
        ).rejects.toThrow('save failed');
        expect(query.upsert).toHaveBeenCalledTimes(1);
        expect(query.delete).not.toHaveBeenCalled();
      },
    );
    it('submits only changed fields with their edit baseline', async () => {
      const ctx = createMockContext();
      const chain = createMockChain();
      const unchanged = createMockChain({ id: 'other' });
      await applyChainChanges(
        ctx,
        [chain, unchanged],
        [{ ...chain, name: 'Renamed' }, unchanged],
      );
      expect(ctx.mockClient.rpc).toHaveBeenCalledWith('apply_chain_changes', {
        changes: [
          {
            id: chain.id,
            expected: { name: chain.name },
            patch: { name: 'Renamed' },
          },
        ],
      });
      expect(ctx.mockClient.from).not.toHaveBeenCalled();
    });
    it('does nothing for equivalent hydrated snapshots and omitted rows', async () => {
      const ctx = createMockContext();
      const chain = createMockChain();
      await applyChainChanges(
        ctx,
        [chain],
        [{ ...chain, createdAt: new Date(chain.createdAt) }],
      );
      await applyChainChanges(ctx, [chain], []);
      expect(ctx.mockClient.rpc).not.toHaveBeenCalled();
    });
    it('surfaces a concurrent edit conflict', async () => {
      const ctx = createMockContext();
      ctx.mockClient.rpc.mockResolvedValue({
        data: null,
        error: { code: '40001', message: 'Chain changed' },
      });
      const chain = createMockChain();
      await expect(
        applyChainChanges(ctx, [chain], [{ ...chain, name: 'new' }]),
      ).rejects.toThrow('Chain changed');
    });
  });
});
