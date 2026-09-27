import { useCallback, useEffect, useRef } from 'react';
import type { RSIPMeta, RSIPNode, RSIPNodeGroup } from '../../../types';
import { getInheritedGroupId } from '../../../utils/rsipGroupRelations';
import type { RSIPViewProps } from '../../RSIPView.types';
import type {
  RSIPViewActionSlice,
  RSIPViewStateSlice,
} from './useRSIPViewModel.types';

interface UseRSIPViewCreationActionsParams {
  state: RSIPViewStateSlice;
  props: Pick<
    RSIPViewProps,
    | 'onSaveMeta'
    | 'onSaveNodes'
    | 'onSaveGroups'
    | 'onCreateGroup'
    | 'onCreateNodes'
  >;
}

export function useRSIPViewCreationActions({
  state,
  props,
}: UseRSIPViewCreationActionsParams): Pick<
  RSIPViewActionSlice,
  | 'handleModeChange'
  | 'handleRecordTreeOpened'
  | 'handleCreateGroup'
  | 'handleAddSingle'
  | 'handleApplySplitTemplate'
  | 'handleAddSplitRow'
  | 'handleSubmitSplit'
> {
  const {
    meta,
    groups,
    nodes,
    canAddToday,
    splitTemplates,
    selectedParentId,
    selectedGroupId,
    title,
    rule,
    createUseTimer,
    createTimerMinutes,
    createType,
    createEmoji,
    createIsPassive,
    splitGoal,
    splitItems,
    setSelectedGroupId,
    setTitle,
    setRule,
    setSplitGoal,
    setSplitItems,
    tr,
  } = state;
  const {
    onSaveMeta,
    onSaveNodes,
    onSaveGroups,
    onCreateGroup,
    onCreateNodes,
  } = props;
  const nodeCreationInFlightRef = useRef(false);
  const pendingCreationRef = useRef<{
    signature: string;
    nodes: RSIPNode[];
    meta: RSIPMeta;
  }>();
  const groupCreationInFlightRef = useRef(false);
  const metaSaveQueueRef = useRef<Promise<void>>(Promise.resolve());
  const latestMetaRef = useRef(meta);
  useEffect(() => {
    latestMetaRef.current = meta;
  }, [meta]);

  const persistAtomicCreation = useCallback(
    async (createdNodes: RSIPNode[]) => {
      if (!onCreateNodes) return;
      const signature = JSON.stringify(
        createdNodes.map(({ id, createdAt, sortOrder, ...draft }) => draft),
      );
      if (pendingCreationRef.current?.signature !== signature) {
        const now = createdNodes[0].createdAt;
        pendingCreationRef.current = {
          signature,
          nodes: createdNodes,
          meta: {
            ...meta,
            lastAddedAt: now,
            currentRunNumber: meta.currentRunNumber ?? 1,
            currentRunStartedAt: meta.currentRunStartedAt ?? now,
          },
        };
      }
      const pending = pendingCreationRef.current;
      await onCreateNodes(pending.nodes, pending.meta);
      pendingCreationRef.current = undefined;
    },
    [meta, onCreateNodes],
  );

  const enqueueMetaUpdate = useCallback(
    (update: (current: RSIPMeta) => RSIPMeta) => {
      const queuedSave = metaSaveQueueRef.current
        .catch(() => undefined)
        .then(async () => {
          const previousMeta = latestMetaRef.current;
          const nextMeta = update(previousMeta);
          latestMetaRef.current = nextMeta;
          try {
            await onSaveMeta(nextMeta);
          } catch (error) {
            if (latestMetaRef.current === nextMeta) {
              latestMetaRef.current = previousMeta;
            }
            throw error;
          }
        });
      metaSaveQueueRef.current = queuedSave;
      return queuedSave;
    },
    [onSaveMeta],
  );

  const handleModeChange = useCallback(
    (mode: 'free' | 'strict') => {
      return enqueueMetaUpdate((current) => ({
        ...current,
        allowMultiplePerDay: mode === 'free',
      }));
    },
    [enqueueMetaUpdate],
  );

  const handleRecordTreeOpened = useCallback(() => {
    const now = new Date();
    const today = now.toDateString();
    return enqueueMetaUpdate((current) => {
      const lastOpened = current.lastTreeOpenedAt
        ? new Date(current.lastTreeOpenedAt).toDateString()
        : null;

      let treeOpenStreak = current.treeOpenStreak ?? 0;
      if (lastOpened !== today) {
        const yesterday = new Date(now);
        yesterday.setDate(yesterday.getDate() - 1);
        treeOpenStreak =
          lastOpened === yesterday.toDateString() ? treeOpenStreak + 1 : 1;
      }

      return { ...current, lastTreeOpenedAt: now, treeOpenStreak };
    });
  }, [enqueueMetaUpdate]);

  const handleCreateGroup = useCallback(async () => {
    if (groupCreationInFlightRef.current) {
      return;
    }
    const titleInput = window.prompt(
      tr('请输入国策组名称', 'Enter policy group name'),
    );
    if (!titleInput?.trim()) {
      return;
    }

    const toleranceInput = window.prompt(
      tr('请输入容错值（整数）', 'Enter fault tolerance (integer)'),
      '1',
    );
    const parsedFaultTolerance = Number(toleranceInput ?? '1');
    const faultTolerance = Number.isFinite(parsedFaultTolerance)
      ? Math.max(0, Math.floor(parsedFaultTolerance))
      : 1;
    const emoji =
      window
        .prompt(
          tr('可选：输入国策组 Emoji', 'Optional: input group emoji'),
          '🧱',
        )
        ?.trim() || undefined;

    if (onCreateGroup) {
      groupCreationInFlightRef.current = true;
      try {
        const group = await onCreateGroup(
          titleInput.trim(),
          faultTolerance,
          emoji,
        );
        setSelectedGroupId(group.id);
      } finally {
        groupCreationInFlightRef.current = false;
      }
      return;
    }

    if (!onSaveGroups) {
      return;
    }

    const nextGroup: RSIPNodeGroup = {
      id: crypto.randomUUID(),
      title: titleInput.trim(),
      faultTolerance,
      emoji,
      createdAt: new Date(),
    };
    groupCreationInFlightRef.current = true;
    try {
      await onSaveGroups([...groups, nextGroup]);
      setSelectedGroupId(nextGroup.id);
    } finally {
      groupCreationInFlightRef.current = false;
    }
  }, [groups, onCreateGroup, onSaveGroups, setSelectedGroupId, tr]);

  const handleAddSingle = useCallback(async () => {
    if (
      !canAddToday ||
      !title.trim() ||
      !rule.trim() ||
      nodeCreationInFlightRef.current
    ) {
      return;
    }

    const newNode: RSIPNode = {
      id: crypto.randomUUID(),
      parentId: selectedParentId || undefined,
      groupId: getInheritedGroupId(nodes, selectedParentId, selectedGroupId),
      title: title.trim(),
      rule: rule.trim(),
      sortOrder: Math.floor(Date.now() / 1000),
      createdAt: new Date(),
      useTimer: createUseTimer,
      timerMinutes: createUseTimer ? createTimerMinutes : undefined,
      type: createType,
      emoji: createEmoji,
      isPassive: createIsPassive,
    };
    nodeCreationInFlightRef.current = true;
    try {
      if (onCreateNodes) {
        await persistAtomicCreation([newNode]);
        setTitle('');
        setRule('');
        return;
      }
      await onSaveNodes([...nodes, newNode]);
      setTitle('');
      setRule('');
      await enqueueMetaUpdate((current) => ({
        ...current,
        lastAddedAt: new Date(),
      }));
    } finally {
      nodeCreationInFlightRef.current = false;
    }
  }, [
    canAddToday,
    createEmoji,
    createIsPassive,
    createTimerMinutes,
    createType,
    createUseTimer,
    enqueueMetaUpdate,
    persistAtomicCreation,
    nodes,
    onSaveNodes,
    onCreateNodes,
    rule,
    selectedGroupId,
    selectedParentId,
    setRule,
    setTitle,
    title,
  ]);

  const handleApplySplitTemplate = useCallback(
    (templateKey: string) => {
      const template = splitTemplates[templateKey];
      if (!template) {
        return;
      }

      setSplitGoal(template.goal);
      setSplitItems(
        template.items.map((item) => ({
          ...item,
          id: crypto.randomUUID(),
        })),
      );
    },
    [setSplitGoal, setSplitItems, splitTemplates],
  );

  const handleAddSplitRow = useCallback(() => {
    setSplitItems((prev) => [
      ...prev,
      { id: crypto.randomUUID(), title: '', rule: '', isPassive: false },
    ]);
  }, [setSplitItems]);

  const handleSubmitSplit = useCallback(async () => {
    if (!canAddToday || nodeCreationInFlightRef.current) {
      return;
    }

    const validItems = splitItems.filter(
      (item) => item.title.trim().length > 0 && item.rule.trim().length > 0,
    );
    if (validItems.length === 0) {
      return;
    }

    const baseSort = Math.floor(Date.now() / 1000);
    const createdAt = new Date();
    const inheritedGroupId = getInheritedGroupId(
      nodes,
      selectedParentId,
      selectedGroupId,
    );
    const newNodes = validItems.map((item, index) => ({
      id: crypto.randomUUID(),
      parentId: selectedParentId || undefined,
      groupId: inheritedGroupId,
      title: item.title.trim(),
      rule: item.rule.trim(),
      sortOrder: baseSort + index,
      createdAt,
      type: createType,
      emoji: createEmoji,
      isPassive: item.isPassive,
      splitFromGoal: splitGoal.trim() || undefined,
    }));

    nodeCreationInFlightRef.current = true;
    try {
      if (onCreateNodes) await persistAtomicCreation(newNodes);
      else await onSaveNodes([...nodes, ...newNodes]);
      setSplitItems([]);
      setSplitGoal('');
      if (!onCreateNodes)
        await enqueueMetaUpdate((current) => ({
          ...current,
          lastAddedAt: new Date(),
        }));
    } finally {
      nodeCreationInFlightRef.current = false;
    }
  }, [
    canAddToday,
    createEmoji,
    createType,
    enqueueMetaUpdate,
    persistAtomicCreation,
    onCreateNodes,
    nodes,
    onSaveNodes,
    selectedGroupId,
    selectedParentId,
    setSplitGoal,
    setSplitItems,
    splitGoal,
    splitItems,
  ]);

  return {
    handleModeChange,
    handleRecordTreeOpened,
    handleCreateGroup,
    handleAddSingle,
    handleApplySplitTemplate,
    handleAddSplitRow,
    handleSubmitSplit,
  };
}
