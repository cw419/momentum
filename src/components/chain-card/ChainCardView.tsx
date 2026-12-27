import React from 'react';
import { Clock, Flame, Play, Plus } from 'lucide-react';
import { Icon } from '../../utils/iconMap';
import { formatTime, formatTimeDescriptionByLanguage } from '../../utils/time';
import { CardOverflowMenu } from '../shared/CardOverflowMenu';
import { ChainDeleteConfirmModal } from './components/ChainDeleteConfirmModal';
import type { ChainCardViewProps } from './types';

function getDurationLabel(
  chain: ChainCardViewProps['chain'],
  language: ChainCardViewProps['language'],
  lastCompletionTime: number | null,
  tr: ChainCardViewProps['tr'],
): string {
  if (!chain.isDurationless && chain.duration !== 0) {
    return formatTime(chain.duration, language);
  }
  if (!lastCompletionTime) return tr('首次执行', 'First time');
  return `${tr('上次：', 'Last: ')}${formatTimeDescriptionByLanguage(lastCompletionTime, language)}`;
}

export const ChainCardView: React.FC<ChainCardViewProps> = React.memo(
  ({
    chain,
    typeConfig,
    language,
    tr,
    showMenu,
    showDeleteConfirm,
    lastCompletionTime,
    onViewDetail,
    onStartChain,
    onToggleMenu,
    onArchive,
    onAddToToday,
    onShowDeleteConfirm,
    onConfirmDelete,
    onCancelDelete,
  }) => {
    const durationText = getDurationLabel(
      chain,
      language,
      lastCompletionTime,
      tr,
    );
    const completionNoun =
      chain.totalCompletions === 1 ? 'completion' : 'completions';
    const completionsText =
      language === 'zh'
        ? `${chain.totalCompletions} 次完成`
        : `${chain.totalCompletions} ${completionNoun}`;
    const isGoal = chain.taskDirection === 'goal';

    return (
      <div className="relative">
        <div
          className="group relative flex cursor-pointer flex-col justify-between gap-3.5 rounded-2xl border border-[#DCD8CF] bg-[#FDFCFA] p-4 shadow-sm transition-all duration-200 hover:border-indigo-300 hover:shadow-md dark:border-[#33312D] dark:bg-[#22211E] dark:hover:border-indigo-500/60"
          onClick={onViewDetail}
          role="button"
          tabIndex={0}
          aria-label={tr(
            `查看详情：${chain.name}`,
            `View details: ${chain.name}`,
          )}
          onKeyDown={(event) => {
            if (event.target !== event.currentTarget) return;
            if (event.key === 'Enter' || event.key === ' ') {
              event.preventDefault();
              onViewDetail();
            }
          }}
        >
          <CardOverflowMenu
            isOpen={showMenu}
            moreLabel={tr('更多选项', 'More options')}
            archiveLabel={tr('归档任务', 'Archive')}
            deleteLabel={tr('删除链条', 'Delete chain')}
            onToggle={onToggleMenu}
            onArchive={onArchive}
            onDelete={onShowDeleteConfirm}
          />

          <div className="min-w-0 pr-8">
            <div className="flex items-center gap-2.5">
              <div
                className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${typeConfig.bgColor}`}
              >
                <Icon
                  name={typeConfig.icon}
                  size={16}
                  className={typeConfig.color}
                />
              </div>
              <h3 className="truncate font-chinese text-base font-bold text-stone-900 transition-colors group-hover:text-indigo-600 dark:text-stone-100 dark:group-hover:text-indigo-400">
                {chain.name}
              </h3>
            </div>

            <div className="mt-2.5 flex flex-wrap items-center gap-2 text-xs">
              <span className="inline-flex items-center gap-1 rounded-lg bg-[#EFECE6] px-2.5 py-0.5 font-mono text-xs font-medium text-stone-700 dark:bg-[#33312D] dark:text-stone-300">
                <Clock size={12} aria-hidden="true" />
                {durationText}
              </span>
              <span
                className={`rounded-lg px-2 py-0.5 font-chinese text-xs font-medium ${
                  isGoal
                    ? 'bg-indigo-100/80 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300'
                    : 'bg-sky-100/80 text-sky-800 dark:bg-sky-950/50 dark:text-sky-300'
                }`}
              >
                {isGoal ? tr('目标', 'Goal') : tr('周期', 'Periodic')}
              </span>
              {chain.currentStreak > 0 && (
                <span className="inline-flex items-center gap-0.5 rounded-lg bg-orange-100/80 px-2 py-0.5 font-mono text-xs font-semibold text-orange-700 dark:bg-orange-950/50 dark:text-orange-300">
                  <Flame size={12} aria-hidden="true" />#{chain.currentStreak}
                </span>
              )}
            </div>

            {chain.description && (
              <p className="mt-2.5 line-clamp-1 text-sm text-stone-600 dark:text-stone-400">
                {chain.description}
              </p>
            )}
          </div>

          <div className="flex items-center justify-between gap-2 border-t border-[#E8E5DD] pt-3 dark:border-[#33312D]">
            <span className="font-mono text-xs text-stone-500 dark:text-stone-400">
              {completionsText}
            </span>
            <div className="flex items-center gap-2">
              {onAddToToday && (
                <button
                  type="button"
                  onClick={(event) => {
                    event.stopPropagation();
                    onAddToToday();
                  }}
                  aria-label={tr(
                    `加入今日计划：${chain.name}`,
                    `Add to Today: ${chain.name}`,
                  )}
                  className="focus-ring inline-flex items-center gap-1 rounded-xl border border-[#DCD8CF] bg-[#F8F7F4] px-3 py-1.5 font-chinese text-sm font-medium text-stone-700 transition-colors hover:border-indigo-400 hover:bg-indigo-50/70 hover:text-indigo-700 dark:border-[#3A3833] dark:bg-[#2C2A26] dark:text-stone-200 dark:hover:border-indigo-500/60 dark:hover:text-indigo-300"
                >
                  <Plus size={14} aria-hidden="true" />
                  <span>{tr('今日', 'Today')}</span>
                </button>
              )}
              <button
                type="button"
                onClick={(event) => {
                  event.stopPropagation();
                  onStartChain();
                }}
                className="focus-ring inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-1.5 font-chinese text-sm font-semibold text-white shadow-sm transition-colors hover:bg-indigo-700"
              >
                <Play size={14} aria-hidden="true" />
                <span>{tr('开始任务', 'Start')}</span>
              </button>
            </div>
          </div>
        </div>

        <ChainDeleteConfirmModal
          isOpen={showDeleteConfirm}
          chain={chain}
          language={language}
          tr={tr}
          onCancel={onCancelDelete}
          onConfirm={onConfirmDelete}
        />
      </div>
    );
  },
);

ChainCardView.displayName = 'ChainCardView';
