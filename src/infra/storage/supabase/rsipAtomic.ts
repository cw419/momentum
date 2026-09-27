import type { RSIPMeta, RSIPNode } from '../../../types';
import { RSIPAtomicIntentError } from '../../../storage/rsipAtomicError';
import { buildRSIPNodeRows } from './rsipPayloadBuilder';
import type { SupabaseStorageContext } from './types';

function throwIntentError(error: { message: string; code?: string }): never {
  throw new RSIPAtomicIntentError(error.message, {
    isOutcomeAmbiguous: !error.code,
    code: error.code,
    cause: error,
  });
}

export async function createRSIPNodesWithMeta(
  ctx: SupabaseStorageContext,
  nodes: RSIPNode[],
  meta: RSIPMeta,
): Promise<void> {
  const user = await ctx.getCurrentUser();
  if (!user) throw new Error('User not authenticated');
  const { error } = await ctx.getClient().rpc('create_rsip_nodes_with_meta', {
    p_intent_key: `create:${nodes
      .map((node) => node.id)
      .sort()
      .join(':')}`,
    p_nodes: buildRSIPNodeRows(nodes, user.id),
    p_meta: {
      last_added_at: meta.lastAddedAt?.toISOString() ?? null,
      allow_multiple_per_day: meta.allowMultiplePerDay ?? false,
      last_tree_opened_at: meta.lastTreeOpenedAt?.toISOString() ?? null,
      daily_tree_open_required: meta.dailyTreeOpenRequired ?? false,
      tree_open_streak: meta.treeOpenStreak ?? 0,
      current_run_number: meta.currentRunNumber ?? 1,
      current_run_started_at: meta.currentRunStartedAt?.toISOString() ?? null,
    },
  });
  if (error) throwIntentError(error);
}

export async function archiveRSIPNodesAndRemove(
  ctx: SupabaseStorageContext,
  nodeIds: string[],
): Promise<void> {
  const { error } = await ctx.getClient().rpc('archive_rsip_nodes_and_remove', {
    p_intent_key: `archive:${[...nodeIds].sort().join(':')}`,
    p_node_ids: nodeIds,
  });
  if (error) throwIntentError(error);
}
