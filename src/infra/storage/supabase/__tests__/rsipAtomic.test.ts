import { describe, expect, it } from 'vitest';
import {
  archiveRSIPNodesAndRemove,
  createRSIPNodesWithMeta,
} from '../rsipAtomic';
import { createMockContext } from './testHelpers';
import type { RSIPNode } from '../../../../types';

describe('RSIP atomic commands', () => {
  const node: RSIPNode = {
    id: 'node-id',
    title: 'Policy',
    rule: 'Do it',
    sortOrder: 1,
    createdAt: new Date('2026-09-26T00:00:00Z'),
  };
  it('uses the same creation identity on replay and sends nodes and metadata together', async () => {
    const ctx = createMockContext();
    await createRSIPNodesWithMeta(ctx, [node], { lastAddedAt: node.createdAt });
    await createRSIPNodesWithMeta(ctx, [node], { lastAddedAt: node.createdAt });
    expect(ctx.mockClient.rpc.mock.calls[0]).toEqual(
      ctx.mockClient.rpc.mock.calls[1],
    );
    expect(ctx.mockClient.rpc).toHaveBeenCalledWith(
      'create_rsip_nodes_with_meta',
      expect.objectContaining({
        p_intent_key: 'create:node-id',
        p_nodes: [expect.objectContaining({ id: 'node-id', title: 'Policy' })],
        p_meta: expect.objectContaining({
          last_added_at: node.createdAt.toISOString(),
        }),
      }),
    );
    expect(ctx.mockClient.from).not.toHaveBeenCalled();
  });
  it('archives through the server instead of deleting rows client-side', async () => {
    const ctx = createMockContext();
    await archiveRSIPNodesAndRemove(ctx, ['b', 'a']);
    expect(ctx.mockClient.rpc).toHaveBeenCalledWith(
      'archive_rsip_nodes_and_remove',
      { p_intent_key: 'archive:a:b', p_node_ids: ['b', 'a'] },
    );
    expect(ctx.mockClient.from).not.toHaveBeenCalled();
  });
  it('reports ambiguous network failures without a non-atomic fallback', async () => {
    const ctx = createMockContext();
    ctx.mockClient.rpc.mockResolvedValue({
      data: null,
      error: { message: 'Failed to fetch', code: '' },
    });
    await expect(
      createRSIPNodesWithMeta(ctx, [node], {}),
    ).rejects.toMatchObject({ isOutcomeAmbiguous: true });
    expect(ctx.mockClient.from).not.toHaveBeenCalled();
  });
});
