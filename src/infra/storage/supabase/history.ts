import type { CompletionHistory } from '../../../types';
import type { SupabaseStorageContext } from './types';
import {
  buildCompletionHistoryRowsWithNewFields,
  mapBasicCompletionHistoryRow,
  mapCompletionHistoryRow,
  type CompletionHistoryBasicRow,
  type CompletionHistorySelectRow,
} from './historyMapper';

const COMPLETION_HISTORY_CONFLICT_TARGET = 'user_id,chain_id,completed_at';
const COMPLETION_HISTORY_CHUNK_SIZE = 500;

function isMissingTimingColumns(error: {
  code?: string;
  message?: string;
}): boolean {
  return (
    error.code === '42703' ||
    error.code === 'PGRST204' ||
    error.message?.includes('started_at') === true ||
    error.message?.includes('actual_duration') === true ||
    error.message?.includes('is_forward_timed') === true
  );
}

function chunk<T>(items: T[], size: number): T[][] {
  if (items.length <= size) return [items];
  const chunks: T[][] = [];
  for (let i = 0; i < items.length; i += size) {
    chunks.push(items.slice(i, i + size));
  }
  return chunks;
}

export async function getCompletionHistory(
  ctx: SupabaseStorageContext,
): Promise<CompletionHistory[]> {
  const user = await ctx.getCurrentUser();
  if (!user) return [];

  const client = ctx.getClient();

  const selectFull =
    'id, chain_id, started_at, completed_at, duration, was_successful, reason_for_failure, actual_duration, is_forward_timed, description, notes';
  const selectBasic =
    'id, chain_id, completed_at, duration, was_successful, reason_for_failure, description, notes';

  const { data, error } = await client
    .from('completion_history')
    .select(selectFull)
    .eq('user_id', user.id)
    .order('completed_at', { ascending: false });

  if (!error && data) {
    return (data as CompletionHistorySelectRow[]).map(mapCompletionHistoryRow);
  }

  if (error && !isMissingTimingColumns(error)) throw new Error(error.message);

  const { data: basicData, error: basicError } = await client
    .from('completion_history')
    .select(selectBasic)
    .eq('user_id', user.id)
    .order('completed_at', { ascending: false });

  if (basicError) throw new Error(basicError.message);
  if (!basicData) return [];

  return (basicData as CompletionHistoryBasicRow[]).map(
    mapBasicCompletionHistoryRow,
  );
}

async function persistCompletionHistory(
  ctx: SupabaseStorageContext,
  userId: string,
  history: CompletionHistory[],
): Promise<void> {
  if (history.length === 0) return;

  const client = ctx.getClient();

  for (const currentChunk of chunk(history, COMPLETION_HISTORY_CHUNK_SIZE)) {
    const { error } = await client
      .from('completion_history')
      .upsert(buildCompletionHistoryRowsWithNewFields(userId, currentChunk), {
        onConflict: COMPLETION_HISTORY_CONFLICT_TARGET,
        ignoreDuplicates: true,
      });
    if (error)
      throw new Error(`Failed to save completion history: ${error.message}`);
  }
}

/** Import is an idempotent append. Existing records are never replaced or deleted. */
export async function saveCompletionHistory(
  ctx: SupabaseStorageContext,
  history: CompletionHistory[],
): Promise<void> {
  const user = await ctx.getCurrentUser();
  if (!user) throw new Error('User not authenticated');
  await persistCompletionHistory(ctx, user.id, history);
}

export async function appendCompletionHistory(
  ctx: SupabaseStorageContext,
  record: CompletionHistory,
): Promise<void> {
  const user = await ctx.getCurrentUser();
  if (!user) throw new Error('User not authenticated');
  await persistCompletionHistory(ctx, user.id, [record]);
}

export async function updateCompletionHistory(
  ctx: SupabaseStorageContext,
  id: string,
  updates: Pick<CompletionHistory, 'description' | 'notes'>,
): Promise<void> {
  const user = await ctx.getCurrentUser();
  if (!user) throw new Error('Not authenticated');

  const { error } = await ctx
    .getClient()
    .from('completion_history')
    .update({
      description: updates.description ?? null,
      notes: updates.notes ?? null,
    })
    .eq('id', id)
    .eq('user_id', user.id);
  if (error) throw error;
}
