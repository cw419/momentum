import { SupabaseStorage } from '../supabaseStorage';
import { Chain } from '../../types';
import {
  getCurrentUser,
  isUserAuthenticated,
  supabase,
  waitForAuthentication,
} from '../../lib/supabase';

// Mock Supabase
vi.mock('../../lib/supabase', () => ({
  supabase: {
    from: vi.fn(),
  },
  getCurrentUser: vi.fn(() => Promise.resolve({ id: 'test-user-id' })),
  waitForAuthentication: vi.fn(() =>
    Promise.resolve({ user: { id: 'test-user-id' }, isAuthenticated: true }),
  ),
  isUserAuthenticated: vi.fn(() => Promise.resolve(true)),
}));

const mockSupabase = supabase as unknown as { from: ReturnType<typeof vi.fn> };

const createMockChain = (overrides: Partial<Chain> = {}): Chain => ({
  id: 'test-id',
  name: 'Test Chain',
  parentId: undefined,
  type: 'unit',
  sortOrder: 0,
  trigger: 'Test trigger',
  duration: 30,
  description: 'Test description',
  currentStreak: 0,
  auxiliaryStreak: 0,
  totalCompletions: 0,
  totalFailures: 0,
  auxiliaryFailures: 0,
  exceptions: [],
  auxiliaryExceptions: [],
  auxiliarySignal: 'Test signal',
  auxiliaryDuration: 15,
  auxiliaryCompletionTrigger: 'Test completion',
  isDurationless: false,
  createdAt: new Date(),
  ...overrides,
});

describe('SupabaseStorage', () => {
  let storage: SupabaseStorage;

  beforeEach(() => {
    storage = new SupabaseStorage();
    vi.clearAllMocks();

    (getCurrentUser as any).mockReset();
    (waitForAuthentication as any).mockReset();
    (isUserAuthenticated as any).mockReset();
    mockSupabase.from.mockReset();

    (getCurrentUser as any).mockResolvedValue({ id: 'test-user-id' });
    (waitForAuthentication as any).mockResolvedValue({
      user: { id: 'test-user-id' },
      isAuthenticated: true,
    });
    (isUserAuthenticated as any).mockResolvedValue(true);

    mockSupabase.from.mockImplementation(() => ({
      select: () => ({
        eq: () => ({
          order: () => ({
            data: [],
            error: null,
          }),
        }),
      }),
      upsert: () => ({
        select: () => ({
          data: [],
          error: null,
        }),
      }),
      delete: () => ({
        in: () => ({
          eq: () => ({
            error: null,
          }),
        }),
      }),
    }));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  describe('getChains', () => {
    it('should reject when user is not authenticated', async () => {
      (getCurrentUser as any).mockResolvedValueOnce(null);

      await expect(storage.getChains()).rejects.toThrow();
    });

    it('should propagate database errors', async () => {
      mockSupabase.from.mockReturnValueOnce({
        select: () => ({
          eq: () => ({
            order: () => ({
              data: null,
              error: { code: 'PGRST116', message: 'Table does not exist' },
            }),
          }),
        }),
      });

      await expect(storage.getChains()).rejects.toThrow();
    });

    it('should return transformed chain data on success', async () => {
      const mockData = [
        {
          id: 'chain1',
          name: 'Test Chain',
          parent_id: null,
          type: 'unit',
          sort_order: 1,
          trigger: 'Test',
          duration: 30,
          description: 'Test desc',
          current_streak: 0,
          auxiliary_streak: 0,
          total_completions: 0,
          total_failures: 0,
          auxiliary_failures: 0,
          exceptions: [],
          auxiliary_exceptions: [],
          auxiliary_signal: 'Signal',
          auxiliary_duration: 15,
          auxiliary_completion_trigger: 'Complete',
          created_at: '2023-01-01T00:00:00Z',
          last_completed_at: null,
        },
      ];

      mockSupabase.from.mockReturnValueOnce({
        select: () => ({
          eq: () => ({
            order: () => ({
              data: mockData,
              error: null,
            }),
          }),
        }),
      });

      const result = await storage.getChains();
      expect(result).toHaveLength(1);
      expect(result[0].id).toBe('chain1');
      expect(result[0].name).toBe('Test Chain');
    });
  });

  describe('saveChains', () => {
    it('rejects missing authentication', async () => {
      vi.mocked(getCurrentUser).mockResolvedValueOnce(null);
      await expect(storage.saveChains([createMockChain()])).rejects.toThrow(
        'not authenticated',
      );
    });
    it('propagates errors without a destructive schema fallback', async () => {
      mockSupabase.from.mockReturnValue({
        upsert: () => ({ error: { message: 'missing column' } }),
      });
      await expect(storage.saveChains([createMockChain()])).rejects.toThrow(
        'missing column',
      );
    });
    it('saves using one upsert request', async () => {
      const upsert = vi.fn().mockResolvedValue({ error: null });
      mockSupabase.from.mockReturnValue({ upsert });
      await storage.saveChains([createMockChain()]);
      expect(upsert).toHaveBeenCalledWith(
        [expect.objectContaining({ name: 'Test Chain' })],
        { onConflict: 'id' },
      );
    });
  });
});
