import type { Chain, DeletedChain } from '../../../../types';
import { mapChainRowToChain } from '../chainMapper';
import type { SupabaseStorageContext } from '../types';

async function queryChains(
  ctx: SupabaseStorageContext,
  status: 'all' | 'active' | 'deleted',
): Promise<Chain[]> {
  const user = await ctx.getCurrentUser();
  if (!user) throw new Error('User not authenticated');
  let query = ctx.getClient().from('chains').select('*').eq('user_id', user.id);
  if (status === 'active') query = query.is('deleted_at', null);
  if (status === 'deleted') query = query.not('deleted_at', 'is', null);
  const { data, error } = await query.order(
    status === 'deleted' ? 'deleted_at' : 'created_at',
    { ascending: false },
  );
  if (error) throw new Error(`Failed to fetch chains: ${error.message}`);
  return (data ?? []).map(mapChainRowToChain);
}

export const getChains = (ctx: SupabaseStorageContext) =>
  queryChains(ctx, 'all');
export const getActiveChains = (ctx: SupabaseStorageContext) =>
  queryChains(ctx, 'active');
export async function getDeletedChains(
  ctx: SupabaseStorageContext,
): Promise<DeletedChain[]> {
  return (await queryChains(ctx, 'deleted')).filter(
    (chain): chain is DeletedChain => chain.deletedAt != null,
  );
}
