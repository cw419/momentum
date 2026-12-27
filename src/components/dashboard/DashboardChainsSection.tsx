import React, { useMemo, useState } from 'react';
import {
  Archive,
  ArchiveRestore,
  Clock,
  Download,
  Plus,
  Search,
  Trash2,
  TreePine,
} from 'lucide-react';

import type { Chain, ChainTreeNode, ScheduledSession } from '../../types';
import { formatChainDurationLabel } from '../../utils/dailyPlans';
import { VirtualizedChainList } from '../VirtualizedChainList';

type ChainsTab = 'active' | 'archived';
type DirectionFilter = 'all' | 'goal' | 'periodic';

interface DashboardChainsSectionProps {
  topLevelChains: ChainTreeNode[];
  archivedChains?: Chain[];
  recycleBinCount: number;
  getScheduledSession: (chainId: string) => ScheduledSession | undefined;
  onStartChain: (chainId: string) => void;
  onScheduleChain: (chainId: string) => void;
  onViewChainDetail: (chainId: string) => void;
  onCancelScheduledSession?: (chainId: string) => void;
  onCompleteBooking?: (chainId: string) => void;
  onArchiveChain?: (chainId: string) => void;
  onUnarchiveChain?: (chainId: string) => void;
  onAddToToday?: (chainId: string) => void;
  onDeleteChain: (chainId: string) => void;
  onShowRecycleBin: () => void;
  onShowImportExport: () => void;
  onOpenRSIP?: () => void;
  onCreateChain: () => void;
  onCreateTaskGroup?: () => void;
  tr: (zh: string, en: string) => string;
}

function matchesSearch(
  chain: { name: string; description: string },
  q: string,
) {
  if (!q) return true;
  const lower = q.toLowerCase();
  return (
    chain.name.toLowerCase().includes(lower) ||
    chain.description.toLowerCase().includes(lower)
  );
}

const DashboardChainsSectionComponent: React.FC<
  DashboardChainsSectionProps
> = ({
  topLevelChains,
  archivedChains = [],
  recycleBinCount,
  getScheduledSession,
  onStartChain,
  onScheduleChain,
  onViewChainDetail,
  onCancelScheduledSession,
  onCompleteBooking,
  onArchiveChain,
  onUnarchiveChain,
  onAddToToday,
  onDeleteChain,
  onShowRecycleBin,
  onShowImportExport,
  onOpenRSIP,
  onCreateChain,
  tr,
}) => {
  const [activeTab, setActiveTab] = useState<ChainsTab>('active');
  const [directionFilter, setDirectionFilter] =
    useState<DirectionFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const trimmedQuery = searchQuery.trim();

  const filteredActiveChains = useMemo(() => {
    return topLevelChains.filter((chain) => {
      if (!matchesSearch(chain, trimmedQuery)) return false;
      if (directionFilter === 'goal') return chain.taskDirection === 'goal';
      if (directionFilter === 'periodic') {
        return chain.taskDirection !== 'goal';
      }
      return true;
    });
  }, [topLevelChains, trimmedQuery, directionFilter]);

  const goalChains = useMemo(
    () =>
      filteredActiveChains.filter((chain) => chain.taskDirection === 'goal'),
    [filteredActiveChains],
  );
  const periodicChains = useMemo(
    () =>
      filteredActiveChains.filter((chain) => chain.taskDirection !== 'goal'),
    [filteredActiveChains],
  );
  const filteredArchivedChains = useMemo(
    () => archivedChains.filter((chain) => matchesSearch(chain, trimmedQuery)),
    [archivedChains, trimmedQuery],
  );

  const shouldShowGrouped =
    directionFilter === 'all' &&
    goalChains.length > 0 &&
    periodicChains.length > 0;

  return (
    <section className="w-full animate-slide-up rounded-3xl border border-[#DCD8CF] bg-[#F8F7F4] p-5 shadow-sm dark:border-[#33312D] dark:bg-[#1D1C1A] md:p-6">
      <div className="mb-5 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div className="min-w-0">
          <h2 className="mb-1 font-chinese text-xl font-bold tracking-tight text-stone-900 dark:text-stone-100 sm:text-2xl">
            {tr('你的任务链', 'Your Task Chains')}
          </h2>
          <p className="font-chinese text-sm text-stone-500 dark:text-stone-400">
            {tr(
              '按目标项目与周期习惯分组管理，暂不推进的任务可随时归档',
              'Grouped by goals and periodic habits; archive paused tasks anytime',
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onCreateChain}
            aria-label={tr('新建链', 'New Chain')}
            className="focus-ring flex min-h-10 shrink-0 items-center gap-1.5 rounded-xl bg-stone-900 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-indigo-600 dark:bg-stone-100 dark:text-stone-950 dark:hover:bg-indigo-200"
          >
            <Plus size={16} aria-hidden="true" />
            <span className="font-chinese font-semibold">
              {tr('新建链', 'New Chain')}
            </span>
          </button>
          <button
            type="button"
            onClick={onShowRecycleBin}
            aria-label={tr('回收箱', 'Recycle bin')}
            className="focus-ring relative flex min-h-10 shrink-0 items-center gap-1.5 rounded-xl px-3 py-2 text-sm font-medium text-stone-600 transition-colors hover:bg-[#EFECE6] hover:text-stone-900 dark:text-stone-300 dark:hover:bg-[#2C2A26] dark:hover:text-white"
          >
            <Trash2 size={16} aria-hidden="true" />
            <span className="font-chinese font-medium">
              {tr('回收箱', 'Recycle bin')}
            </span>
            {recycleBinCount > 0 && (
              <span className="absolute -right-1.5 -top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-red-500 text-xs font-bold text-white">
                {recycleBinCount > 99 ? '99+' : recycleBinCount}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={onShowImportExport}
            aria-label={tr('数据管理', 'Data')}
            className="focus-ring flex min-h-10 shrink-0 items-center gap-1.5 rounded-xl px-3 py-2 text-sm font-medium text-stone-600 transition-colors hover:bg-[#EFECE6] hover:text-stone-900 dark:text-stone-300 dark:hover:bg-[#2C2A26] dark:hover:text-white"
          >
            <Download size={16} aria-hidden="true" />
            <span className="font-chinese font-medium">
              {tr('数据管理', 'Data')}
            </span>
          </button>
          <button
            type="button"
            onClick={onOpenRSIP}
            aria-label={tr('国策树', 'RSIP Tree')}
            className="focus-ring flex min-h-10 shrink-0 items-center gap-1.5 rounded-xl px-3 py-2 text-sm font-medium text-stone-600 transition-colors hover:bg-[#EFECE6] hover:text-stone-900 dark:text-stone-300 dark:hover:bg-[#2C2A26] dark:hover:text-white"
          >
            <TreePine size={16} aria-hidden="true" />
            <span className="font-chinese font-medium">
              {tr('国策树', 'RSIP Tree')}
            </span>
          </button>
        </div>
      </div>

      {/* Filter & Archive Toolbar */}
      <div className="mb-5 flex flex-col gap-3 rounded-2xl border border-[#E5E2DA] bg-[#F2F0EB] p-3 dark:border-[#33312D] dark:bg-[#242320] sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2.5">
          <div
            role="tablist"
            aria-label={tr('任务链视图', 'Task chain view')}
            className="inline-flex rounded-xl bg-[#E7E4DD] p-1 dark:bg-[#1A1917]"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'active'}
              onClick={() => setActiveTab('active')}
              className={`rounded-lg px-3.5 py-1.5 font-chinese text-sm font-semibold transition-colors ${
                activeTab === 'active'
                  ? 'bg-[#FDFCFA] text-stone-900 shadow-sm dark:bg-[#33312D] dark:text-stone-100'
                  : 'text-stone-600 hover:text-stone-900 dark:text-stone-400 dark:hover:text-stone-200'
              }`}
            >
              {tr(
                `活跃 (${topLevelChains.length})`,
                `Active (${topLevelChains.length})`,
              )}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'archived'}
              onClick={() => setActiveTab('archived')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 font-chinese text-sm font-semibold transition-colors ${
                activeTab === 'archived'
                  ? 'bg-[#FDFCFA] text-stone-900 shadow-sm dark:bg-[#33312D] dark:text-stone-100'
                  : 'text-stone-600 hover:text-stone-900 dark:text-stone-400 dark:hover:text-stone-200'
              }`}
            >
              <Archive size={14} aria-hidden="true" />
              <span>
                {tr(
                  `已归档 (${archivedChains.length})`,
                  `Archived (${archivedChains.length})`,
                )}
              </span>
            </button>
          </div>

          {activeTab === 'active' && (
            <div className="flex items-center gap-1.5">
              {(
                [
                  { id: 'all', label: tr('全部', 'All') },
                  { id: 'goal', label: tr('目标项目', 'Goals') },
                  { id: 'periodic', label: tr('周期习惯', 'Periodic') },
                ] as const
              ).map((pill) => (
                <button
                  key={pill.id}
                  type="button"
                  onClick={() => setDirectionFilter(pill.id)}
                  aria-pressed={directionFilter === pill.id}
                  className={`rounded-xl px-3 py-1.5 font-chinese text-sm font-medium transition-colors ${
                    directionFilter === pill.id
                      ? 'bg-indigo-100/80 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300'
                      : 'text-stone-600 hover:bg-[#E7E4DD] hover:text-stone-900 dark:text-stone-400 dark:hover:bg-[#33312D] dark:hover:text-stone-200'
                  }`}
                >
                  {pill.label}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="relative sm:w-64">
          <Search
            size={15}
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-stone-400"
            aria-hidden="true"
          />
          <input
            type="search"
            value={searchQuery}
            onChange={(event) => setSearchQuery(event.target.value)}
            placeholder={tr('搜索任务链…', 'Search chains…')}
            aria-label={tr('搜索任务链', 'Search chains')}
            className="w-full rounded-xl border border-[#DCD8CF] bg-[#FDFCFA] py-2 pl-9 pr-3 text-sm text-stone-800 placeholder:text-stone-400 focus:border-indigo-400 focus:outline-none dark:border-[#3A3833] dark:bg-[#1D1C1A] dark:text-stone-100 dark:placeholder:text-stone-500"
          />
        </div>
      </div>

      {activeTab === 'active' ? (
        filteredActiveChains.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-gray-200 bg-white/60 px-6 py-10 text-center font-chinese text-sm text-gray-500 dark:border-slate-800 dark:bg-slate-900/40 dark:text-slate-400">
            {tr('没有匹配的任务链。', 'No matching task chains.')}
          </div>
        ) : shouldShowGrouped ? (
          <div className="space-y-6">
            <div>
              <div className="mb-3 flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-full bg-indigo-500" />
                <h3 className="font-chinese text-sm font-bold text-stone-700 dark:text-stone-200">
                  {tr(
                    `目标项目 (${goalChains.length})`,
                    `Goal Projects (${goalChains.length})`,
                  )}
                </h3>
              </div>
              <VirtualizedChainList
                topLevelChains={goalChains}
                getScheduledSession={getScheduledSession}
                onStartChain={onStartChain}
                onScheduleChain={onScheduleChain}
                onViewDetail={onViewChainDetail}
                onCancelScheduledSession={onCancelScheduledSession}
                onCompleteBooking={onCompleteBooking}
                onArchive={onArchiveChain}
                onAddToToday={onAddToToday}
                onDelete={onDeleteChain}
              />
            </div>

            <div>
              <div className="mb-3 flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-full bg-sky-500" />
                <h3 className="font-chinese text-sm font-bold text-stone-700 dark:text-stone-200">
                  {tr(
                    `周期习惯 (${periodicChains.length})`,
                    `Periodic Habits (${periodicChains.length})`,
                  )}
                </h3>
              </div>
              <VirtualizedChainList
                topLevelChains={periodicChains}
                getScheduledSession={getScheduledSession}
                onStartChain={onStartChain}
                onScheduleChain={onScheduleChain}
                onViewDetail={onViewChainDetail}
                onCancelScheduledSession={onCancelScheduledSession}
                onCompleteBooking={onCompleteBooking}
                onArchive={onArchiveChain}
                onAddToToday={onAddToToday}
                onDelete={onDeleteChain}
              />
            </div>
          </div>
        ) : (
          <VirtualizedChainList
            topLevelChains={filteredActiveChains}
            getScheduledSession={getScheduledSession}
            onStartChain={onStartChain}
            onScheduleChain={onScheduleChain}
            onViewDetail={onViewChainDetail}
            onCancelScheduledSession={onCancelScheduledSession}
            onCompleteBooking={onCompleteBooking}
            onArchive={onArchiveChain}
            onAddToToday={onAddToToday}
            onDelete={onDeleteChain}
          />
        )
      ) : filteredArchivedChains.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-gray-200 bg-white/60 px-6 py-10 text-center font-chinese text-sm text-gray-500 dark:border-slate-800 dark:bg-slate-900/40 dark:text-slate-400">
          {tr(
            '暂无已归档的任务链。短期不做的任务可从卡片右上角菜单归档。',
            'No archived chains yet. Archive paused tasks from any card menu.',
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {filteredArchivedChains.map((chain) => (
            <div
              key={chain.id}
              className="flex flex-col justify-between gap-3 rounded-2xl border border-gray-200/70 bg-gray-50/80 p-4 dark:border-slate-800 dark:bg-slate-900/60"
            >
              <div className="min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="truncate font-chinese text-sm font-semibold text-gray-700 dark:text-slate-200">
                    {chain.name}
                  </h3>
                  <span className="inline-flex shrink-0 items-center gap-1 rounded-md bg-white px-2 py-0.5 font-mono text-[11px] text-gray-500 dark:bg-slate-800 dark:text-slate-400">
                    <Clock size={10} aria-hidden="true" />
                    {formatChainDurationLabel(chain, tr)}
                  </span>
                </div>
                {chain.description && (
                  <p className="mt-1.5 line-clamp-1 text-xs text-gray-500 dark:text-slate-400">
                    {chain.description}
                  </p>
                )}
              </div>

              <div className="flex items-center justify-between gap-2 border-t border-gray-200/70 pt-2.5 dark:border-slate-800">
                <span className="font-mono text-[11px] text-gray-400 dark:text-slate-500">
                  {tr(
                    `${chain.totalCompletions} 次完成`,
                    `${chain.totalCompletions} completions`,
                  )}
                </span>
                <div className="flex items-center gap-1.5">
                  {onUnarchiveChain && (
                    <button
                      type="button"
                      onClick={() => onUnarchiveChain(chain.id)}
                      className="focus-ring inline-flex items-center gap-1 rounded-lg border border-indigo-200 bg-white px-2.5 py-1.5 font-chinese text-xs font-medium text-indigo-600 transition-colors hover:bg-indigo-50 dark:border-indigo-800 dark:bg-slate-800 dark:text-indigo-300 dark:hover:bg-indigo-950/60"
                    >
                      <ArchiveRestore size={12} aria-hidden="true" />
                      <span>{tr('恢复活跃', 'Unarchive')}</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onDeleteChain(chain.id)}
                    aria-label={tr(
                      `删除链条：${chain.name}`,
                      `Delete chain: ${chain.name}`,
                    )}
                    className="focus-ring rounded-lg p-1.5 text-gray-400 transition-colors hover:bg-red-50 hover:text-red-500 dark:text-slate-500 dark:hover:bg-red-950/40 dark:hover:text-red-400"
                  >
                    <Trash2 size={13} aria-hidden="true" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
};

export const DashboardChainsSection = React.memo(
  DashboardChainsSectionComponent,
);

DashboardChainsSection.displayName = 'DashboardChainsSection';
