import { useEffect, useState } from 'react';
import { Clock, Minus, Play, Plus, StickyNote, Sun } from 'lucide-react';
import type {
  Chain,
  CompletionHistory,
  DailyPlan,
  DailyPlanItem,
} from '../../types';
import { formatChainDurationLabel } from '../../utils/dailyPlans';
import { CompletedPlanTimeline } from './CompletedPlanTimeline';

interface Props {
  plans: DailyPlan[];
  chains: Chain[];
  timelineChains: Chain[];
  history?: CompletionHistory[];
  selectedTimelineDate?: string;
  onSelectTimelineDate?: (date: string) => void;
  onAddUnits: (chainId: string, count: number) => Promise<void>;
  onRemoveUnits: (chainId: string, count: number) => Promise<void>;
  onRemovePlanItem?: (itemId: string) => Promise<void>;
  onUpdatePlanItemNote?: (itemId: string, note: string) => Promise<void>;
  onCreateChainForToday: () => void;
  onStartItem: (chainId: string, itemId: string) => Promise<void>;
  tr: (zh: string, en: string) => string;
}

function localDate() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

interface PlanItemNoteInputProps {
  item: DailyPlanItem;
  chainName: string;
  onSaveNote?: (itemId: string, note: string) => Promise<void>;
  tr: (zh: string, en: string) => string;
}

function PlanItemNoteInput({
  item,
  chainName,
  onSaveNote,
  tr,
}: PlanItemNoteInputProps) {
  const [draft, setDraft] = useState(item.note ?? '');

  useEffect(() => {
    setDraft(item.note ?? '');
  }, [item.note]);

  const commit = () => {
    if (!onSaveNote) return;
    const trimmed = draft.trim();
    if (trimmed === (item.note ?? '')) return;
    void onSaveNote(item.id, trimmed);
  };

  return (
    <div className="flex items-center gap-1.5 rounded-xl bg-gray-50 px-2.5 py-1.5 dark:bg-slate-900/70">
      <StickyNote
        size={13}
        className="shrink-0 text-gray-400 dark:text-slate-500"
        aria-hidden="true"
      />
      <input
        type="text"
        value={draft}
        onChange={(event) => setDraft(event.target.value)}
        onBlur={commit}
        onKeyDown={(event) => {
          if (event.key === 'Enter') {
            event.currentTarget.blur();
          }
        }}
        aria-label={tr(
          `${chainName} 今日备注`,
          `Today's note for ${chainName}`,
        )}
        placeholder={tr(
          '添加今日备注（如：读xxx论文）',
          'Add today note (e.g. Read paper X)',
        )}
        className="min-w-0 flex-1 bg-transparent text-xs text-gray-700 placeholder:text-gray-400 focus:outline-none dark:text-slate-200 dark:placeholder:text-slate-500"
      />
    </div>
  );
}

export function TodayPlanSection({
  plans = [],
  chains,
  timelineChains,
  history = [],
  selectedTimelineDate,
  onSelectTimelineDate,
  onAddUnits,
  onRemoveUnits,
  onRemovePlanItem: _onRemovePlanItem,
  onUpdatePlanItemNote,
  onCreateChainForToday,
  onStartItem,
  tr,
}: Props) {
  const plan = plans.find(
    (candidate) => candidate.planDate === localDate() && !candidate.closedAt,
  );
  const chainById = new Map(chains.map((chain) => [chain.id, chain]));
  const timelineChainById = new Map(
    timelineChains.map((chain) => [chain.id, chain]),
  );
  const pending = new Map<string, DailyPlanItem[]>();
  const completedPlanItems = plans.flatMap((dailyPlan) =>
    dailyPlan.items.filter((item) => item.status === 'completed'),
  );
  for (const item of plan?.items ?? []) {
    if (item.status === 'pending') {
      pending.set(item.chainId, [...(pending.get(item.chainId) ?? []), item]);
    }
  }
  const available = chains.filter(
    (chain) =>
      chain.type !== 'group' &&
      !chain.goalCompletedAt &&
      chain.deletedAt == null,
  );

  return (
    <section className="mx-auto mb-10 max-w-5xl rounded-3xl border border-gray-200/80 bg-white/95 p-5 shadow-sm backdrop-blur-sm dark:border-slate-800 dark:bg-slate-900/90 md:p-6">
      <div className="mb-5 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-400">
            <Sun size={18} aria-hidden="true" />
          </div>
          <div>
            <h2 className="font-chinese text-lg font-bold tracking-tight text-gray-950 dark:text-slate-100">
              {tr('今日计划', 'Today')}
            </h2>
            <p className="text-xs text-gray-500 dark:text-slate-400">
              {tr(
                '自由选择任一未完成单元开启专注',
                'Start any unfinished unit in any order',
              )}
            </p>
          </div>
        </div>
        {pending.size > 0 && (
          <span className="rounded-full bg-indigo-50 px-2.5 py-1 font-mono text-xs font-semibold text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-300">
            {tr(
              `待完成 ${[...pending.values()].reduce((sum, list) => sum + list.length, 0)}`,
              `${[...pending.values()].reduce((sum, list) => sum + list.length, 0)} left`,
            )}
          </span>
        )}
      </div>

      {pending.size === 0 ? (
        <p className="mb-4 rounded-2xl border border-dashed border-gray-200 bg-gray-50/60 px-4 py-4 text-center text-sm text-gray-500 dark:border-slate-800 dark:bg-slate-800/30 dark:text-slate-400">
          {tr('还没有未完成的计划单元。', 'No unfinished units yet.')}
        </p>
      ) : (
        <div className="mb-5 grid gap-3 sm:grid-cols-2">
          {[...pending.entries()].map(([chainId, items]) => {
            const chain = chainById.get(chainId);
            if (!chain) return null;
            const durationLabel = formatChainDurationLabel(chain, tr);
            const firstItem = items[0]!;
            return (
              <div
                key={chainId}
                className="flex flex-col gap-2 rounded-2xl border border-gray-200/80 bg-white p-3.5 transition-colors hover:border-indigo-200 dark:border-slate-700/80 dark:bg-slate-800/80 dark:hover:border-indigo-700/60"
              >
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onStartItem(chainId, firstItem.id)}
                    className="group flex min-w-0 flex-1 items-center gap-2 text-left font-chinese text-sm font-semibold text-gray-900 dark:text-slate-100"
                  >
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600 transition-colors group-hover:bg-indigo-600 group-hover:text-white dark:bg-indigo-950/60 dark:text-indigo-400 dark:group-hover:bg-indigo-500 dark:group-hover:text-white">
                      <Play size={13} />
                    </span>
                    <span className="truncate">{chain.name}</span>
                    <span className="inline-flex shrink-0 items-center gap-0.5 rounded-md bg-gray-100 px-1.5 py-0.5 font-mono text-[11px] font-medium text-gray-600 dark:bg-slate-700 dark:text-slate-300">
                      <Clock size={10} aria-hidden="true" />
                      {durationLabel}
                    </span>
                    <span className="shrink-0 font-mono text-xs font-semibold text-indigo-600 dark:text-indigo-400">
                      × {items.length}
                    </span>
                  </button>
                  <button
                    type="button"
                    aria-label={tr('增加一个单元', 'Add one unit')}
                    onClick={() => onAddUnits(chainId, 1)}
                    className="rounded-lg p-1 text-gray-400 transition-colors hover:bg-gray-100 hover:text-gray-700 dark:text-slate-500 dark:hover:bg-slate-700 dark:hover:text-slate-200"
                  >
                    <Plus size={15} />
                  </button>
                  <button
                    type="button"
                    aria-label={tr(
                      '减少一个未完成单元',
                      'Remove one unfinished unit',
                    )}
                    onClick={() => onRemoveUnits(chainId, 1)}
                    className="rounded-lg p-1 text-gray-400 transition-colors hover:bg-gray-100 hover:text-gray-700 dark:text-slate-500 dark:hover:bg-slate-700 dark:hover:text-slate-200"
                  >
                    <Minus size={15} />
                  </button>
                </div>

                <PlanItemNoteInput
                  item={firstItem}
                  chainName={chain.name}
                  onSaveNote={onUpdatePlanItemNote}
                  tr={tr}
                />
              </div>
            );
          })}
        </div>
      )}

      <div className="border-t border-gray-100 pt-4 dark:border-slate-800">
        <p className="mb-2.5 text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-slate-400">
          {tr('添加任务', 'Add task')}
        </p>
        <div className="flex flex-wrap gap-1.5">
          {available.map((chain) => (
            <button
              key={chain.id}
              type="button"
              onClick={() => onAddUnits(chain.id, 1)}
              className="rounded-xl border border-gray-200 bg-gray-50/70 px-3 py-1.5 text-xs font-medium text-gray-700 transition-colors hover:border-indigo-300 hover:bg-indigo-50/60 hover:text-indigo-700 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-200 dark:hover:border-indigo-500/60 dark:hover:text-indigo-300"
            >
              <Plus className="mr-1 inline" size={12} />
              {chain.name}
              <span className="ml-1.5 font-mono text-[11px] text-gray-400 dark:text-slate-500">
                {formatChainDurationLabel(chain, tr)}
              </span>
            </button>
          ))}
          <button
            type="button"
            onClick={onCreateChainForToday}
            className="rounded-xl border border-dashed border-gray-300 bg-transparent px-3 py-1.5 text-xs font-medium text-gray-600 transition-colors hover:border-indigo-400 hover:text-indigo-600 dark:border-slate-700 dark:text-slate-300 dark:hover:border-indigo-500 dark:hover:text-indigo-300"
          >
            <Plus className="mr-1 inline" size={12} />
            {tr('创建新任务链', 'Create new chain')}
          </button>
        </div>
      </div>

      <div className="mt-5 border-t border-gray-100 pt-4 dark:border-slate-800">
        <div className="mb-2.5 flex items-center justify-between">
          <p className="text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-slate-400">
            {tr('已完成 · 时间表', 'Completed · Timeline')}
          </p>
          <div className="flex items-center gap-3 text-[11px] text-gray-500 dark:text-slate-400">
            <span className="inline-flex items-center gap-1">
              <span className="h-2 w-2 rounded-full bg-indigo-500" />
              {tr('目标项', 'Goal')}
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-2 w-2 rounded-full bg-sky-500" />
              {tr('周期项', 'Periodic')}
            </span>
          </div>
        </div>
        <CompletedPlanTimeline
          history={history}
          completedPlanItems={completedPlanItems}
          chainById={timelineChainById}
          selectedDate={selectedTimelineDate}
          onSelectDate={onSelectTimelineDate}
          tr={tr}
        />
      </div>
    </section>
  );
}
