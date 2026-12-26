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
          className="group relative flex cursor-pointer flex-col justify-between gap-3 rounded-2xl border border-gray-200/80 bg-white/95 p-4 shadow-sm transition-all duration-200 hover:border-indigo-200 hover:shadow-md dark:border-slate-800 dark:bg-slate-900/90 dark:hover:border-indigo-700/60"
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
                className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${typeConfig.bgColor}`}
              >
                <Icon
                  name={typeConfig.icon}
                  size={14}
                  className={typeConfig.color}
                />
              </div>
              <h3 className="truncate font-chinese text-base font-bold text-gray-900 transition-colors group-hover:text-indigo-600 dark:text-slate-100 dark:group-hover:text-indigo-400">
                {chain.name}
              </h3>
            </div>

            <div className="mt-2 flex flex-wrap items-center gap-1.5 text-xs">
              <span className="inline-flex items-center gap-1 rounded-md bg-gray-100 px-2 py-0.5 font-mono text-[11px] font-medium text-gray-600 dark:bg-slate-800 dark:text-slate-300">
                <Clock size={11} aria-hidden="true" />
                {durationText}
              </span>
              <span
                className={`rounded-md px-1.5 py-0.5 font-chinese text-[11px] font-medium ${
                  isGoal
                    ? 'bg-indigo-50 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-300'
                    : 'bg-sky-50 text-sky-700 dark:bg-sky-950/50 dark:text-sky-300'
                }`}
              >
                {isGoal ? tr('目标', 'Goal') : tr('周期', 'Periodic')}
              </span>
              {chain.currentStreak > 0 && (
                <span className="inline-flex items-center gap-0.5 rounded-md bg-orange-50 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-orange-600 dark:bg-orange-950/50 dark:text-orange-300">
                  <Flame size={11} aria-hidden="true" />#{chain.currentStreak}
                </span>
              )}
            </div>

            {chain.description && (
              <p className="mt-2 line-clamp-1 text-xs text-gray-500 dark:text-slate-400">
                {chain.description}
              </p>
            )}
          </div>

          <div className="flex items-center justify-between gap-2 border-t border-gray-100 pt-2.5 dark:border-slate-800">
            <span className="font-mono text-[11px] text-gray-400 dark:text-slate-500">
              {completionsText}
            </span>
            <div className="flex items-center gap-1.5">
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
                  className="focus-ring inline-flex items-center gap-1 rounded-lg border border-gray-200 bg-white px-2.5 py-1.5 font-chinese text-xs font-medium text-gray-600 transition-colors hover:border-indigo-300 hover:bg-indigo-50/60 hover:text-indigo-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:border-indigo-500/60 dark:hover:text-indigo-300"
                >
                  <Plus size={12} aria-hidden="true" />
                  <span>{tr('今日', 'Today')}</span>
                </button>
              )}
              <button
                type="button"
                onClick={(event) => {
                  event.stopPropagation();
                  onStartChain();
                }}
                className="focus-ring inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-3 py-1.5 font-chinese text-xs font-semibold text-white shadow-sm transition-colors hover:bg-indigo-700"
              >
                <Play size={12} aria-hidden="true" />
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
