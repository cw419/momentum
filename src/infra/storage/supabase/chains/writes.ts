import type { Chain } from '../../../../types';
import type { Json } from '../../../../lib/database.types';
import { buildChainRow } from '../chainMapper';
import type { SupabaseStorageContext } from '../types';
import { changedFields } from '../../../../utils/changedFields';

export async function applyChainChanges(
  ctx: SupabaseStorageContext,
  previous: Chain[],
  next: Chain[],
): Promise<void> {
  const user = await ctx.getCurrentUser();
  if (!user) throw new Error('User not authenticated');
  const existing = new Map(previous.map((chain) => [chain.id, chain]));
  const changes: Json[] = [];
  for (const chain of next) {
    const before = existing.get(chain.id);
    if (before === chain) continue;
    const row = buildChainRow(chain, user.id, true);
    if (!before) {
      changes.push({ id: chain.id, create: row });
      continue;
    }
    const { expected, patch } = changedFields(
      buildChainRow(before, user.id, true),
      row,
    );
    if (Object.keys(patch).length)
      changes.push({ id: chain.id, expected, patch });
  }
  if (!changes.length) return;
  const { error } = await ctx
    .getClient()
    .rpc('apply_chain_changes', { changes });
  if (error) throw new Error(`Failed to save chains: ${error.message}`);
}

/** Bulk merge for imports and maintenance. Deletion always uses an explicit command. */
export async function saveChains(
  ctx: SupabaseStorageContext,
  chains: Chain[],
): Promise<void> {
  if (!chains.length) return;
  const user = await ctx.getCurrentUser();
  if (!user) throw new Error('User not authenticated');
  if (new Set(chains.map((chain) => chain.id)).size !== chains.length) {
    throw new Error('Duplicate chain id detected');
  }
  const { error } = await ctx
    .getClient()
    .from('chains')
    .upsert(
      chains.map((chain) => buildChainRow(chain, user.id, true)),
      { onConflict: 'id' },
    );
  if (error) throw new Error(`Failed to save chains: ${error.message}`);
}

export const upsertChain = (ctx: SupabaseStorageContext, chain: Chain) =>
  saveChains(ctx, [chain]);
