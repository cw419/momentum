import React, { useCallback } from 'react';
import type { ChainTreeNode, ScheduledSession } from '../types';
import { ChainCard } from './ChainCard';
import { GroupCard } from './GroupCard';
import { getNextUnitInGroup } from '../utils/chainTree';
import { useI18n } from '../i18n';

interface VirtualizedChainListProps {
  topLevelChains: ChainTreeNode[];
  getScheduledSession: (chainId: string) => ScheduledSession | undefined;
  onStartChain: (chainId: string) => void;
  onScheduleChain: (chainId: string) => void;
  onViewDetail: (chainId: string) => void;
  onCancelScheduledSession?: (chainId: string) => void;
  onCompleteBooking?: (chainId: string) => void;
  onArchive?: (chainId: string) => void;
  onAddToToday?: (chainId: string) => void;
  onDelete: (chainId: string) => void;
}

export const VirtualizedChainList: React.FC<VirtualizedChainListProps> =
  React.memo(
    ({
      topLevelChains,
      getScheduledSession,
      onStartChain,
      onScheduleChain,
      onViewDetail,
      onCancelScheduledSession,
      onCompleteBooking,
      onArchive,
      onAddToToday,
      onDelete,
    }) => {
      const { tr } = useI18n();
      // Render individual chain item
      const renderChainItem = useCallback(
        (chainNode: ChainTreeNode) => {
          if (chainNode.type === 'group') {
            const nextUnit = getNextUnitInGroup(chainNode);
            const session = getScheduledSession(
              nextUnit ? nextUnit.id : chainNode.id,
            );
            return (
              <GroupCard
                group={chainNode}
                scheduledSession={session}
                onStartChain={onStartChain}
                onScheduleChain={onScheduleChain}
                onViewDetail={onViewDetail}
                onCancelScheduledSession={onCancelScheduledSession}
                onCompleteBooking={onCompleteBooking}
                onDelete={onDelete}
              />
            );
          } else {
            return (
              <ChainCard
                chain={chainNode}
                scheduledSession={getScheduledSession(chainNode.id)}
                onStartChain={onStartChain}
                onScheduleChain={onScheduleChain}
                onViewDetail={onViewDetail}
                onCancelScheduledSession={onCancelScheduledSession}
                onCompleteBooking={onCompleteBooking}
                onArchive={onArchive}
                onAddToToday={onAddToToday}
                onDelete={onDelete}
              />
            );
          }
        },
        [
          getScheduledSession,
          onStartChain,
          onScheduleChain,
          onViewDetail,
          onCancelScheduledSession,
          onCompleteBooking,
          onArchive,
          onAddToToday,
          onDelete,
        ],
      );

      return (
        <div
          role="list"
          aria-label={tr('任务链列表', 'Task chains list')}
          className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3"
        >
          {topLevelChains.map((chainNode) => (
            <div
              key={chainNode.id}
              role="listitem"
              className="chain-card-item"
              style={{
                contentVisibility: 'auto',
                containIntrinsicSize: 'auto 140px',
              }}
            >
              {renderChainItem(chainNode)}
            </div>
          ))}
        </div>
      );
    },
  );
VirtualizedChainList.displayName = 'VirtualizedChainList';
