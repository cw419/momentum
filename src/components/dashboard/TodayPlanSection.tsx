import { useEffect, useState } from 'react';
import { Clock, Minus, Play, Plus, StickyNote, Sun, X } from 'lucide-react';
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
  index?: number;
  chainName: string;
  onSaveNote?: (itemId: string, note: string) => Promise<void>;
  onStart?: () => void;
  onRemove?: () => void;
  tr: (zh: string, en: string) => string;
}

function PlanItemNoteInput({
  item,
  index,
  chainName,
  onSaveNote,
  onStart,
  onRemove,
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
    <div className="flex items-center gap-1.5 rounded-xl bg-amber-50/70 px-2.5 py-1.5 dark:bg-slate-900/60">
      {onStart && (
        <button
          type="button"
          onClick={onStart}
          aria-label={tr(
            `开启 ${chainName} #${(index ?? 0) + 1}`,
            `Start ${chainName} #${(index ?? 0) + 1}`,
          )}
          className="shrink-0 rounded-md p-1 text-primary-600 hover:bg-primary-50 dark:text-primary-400 dark:hover:bg-slate-800"
        >
          <Play size={13} />
        </button>
      )}
      {index !== undefined && (
        <span className="shrink-0 text-xs font-medium text-amber-700/80 dark:text-amber-300/80">
          #{index + 1}
        </span>
      )}
      <StickyNote
        size={13}
        className="shrink-0 text-amber-600/70 dark:text-amber-400/70"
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
        className="min-w-0 flex-1 bg-transparent text-xs text-gray-800 placeholder:text-gray-400 focus:outline-none dark:text-slate-200 dark:placeholder:text-slate-500"
      />
      {onRemove && (
        <button
          type="button"
          onClick={onRemove}
          aria-label={tr(
            `移除 ${chainName} #${(index ?? 0) + 1}`,
            `Remove ${chainName} #${(index ?? 0) + 1}`,
          )}
          className="shrink-0 rounded-md p-0.5 text-gray-400 hover:bg-gray-200/70 hover:text-gray-700 dark:hover:bg-slate-700 dark:hover:text-slate-200"
        >
          <X size={13} />
        </button>
      )}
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
  onRemovePlanItem,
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
    <section className="mb-8 rounded-3xl border border-amber-200 bg-amber-50/60 p-5 shadow-sm dark:border-amber-900/50 dark:bg-amber-950/20">
      <div className="mb-4 flex items-center gap-3">
        <Sun className="text-amber-600" size={22} />
        <div>
          <h2 className="font-chinese text-xl font-bold text-gray-950 dark:text-slate-100">
            {tr('今日计划', 'Today')}
          </h2>
          <p className="text-sm text-gray-600 dark:text-slate-300">
            {tr(
              '自由选择任一未完成单元开启专注',
              'Start any unfinished unit in any order',
            )}
          </p>
        </div>
      </div>

      {pending.size === 0 ? (
        <p className="mb-4 text-sm text-gray-600 dark:text-slate-300">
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
                className="flex flex-col gap-2 rounded-2xl bg-white p-3.5 shadow-sm dark:bg-slate-800"
              >
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onStartItem(chainId, firstItem.id)}
                    className="flex min-w-0 flex-1 items-center gap-2 text-left font-chinese font-semibold text-gray-900 dark:text-slate-100"
                  >
                    <Play size={16} className="shrink-0 text-primary-600" />
                    <span className="truncate">{chain.name}</span>
                    <span className="inline-flex shrink-0 items-center gap-0.5 rounded-full bg-amber-100/90 px-2 py-0.5 text-xs font-medium text-amber-800 dark:bg-amber-900/40 dark:text-amber-200">
                      <Clock size={11} aria-hidden="true" />
                      {durationLabel}
                    </span>
                    <span className="shrink-0 text-sm text-gray-500 dark:text-slate-400">
                      × {items.length}
                    </span>
                  </button>
                  <button
                    type="button"
                    aria-label={tr('增加一个单元', 'Add one unit')}
                    onClick={() => onAddUnits(chainId, 1)}
                    className="rounded-lg p-1 text-gray-500 hover:bg-gray-100 dark:text-slate-400 dark:hover:bg-slate-700"
                  >
                    <Plus size={16} />
                  </button>
                  <button
                    type="button"
                    aria-label={tr(
                      '减少一个未完成单元',
                      'Remove one unfinished unit',
                    )}
                    onClick={() => onRemoveUnits(chainId, 1)}
                    className="rounded-lg p-1 text-gray-500 hover:bg-gray-100 dark:text-slate-400 dark:hover:bg-slate-700"
                  >
                    <Minus size={16} />
                  </button>
                </div>

                {items.length === 1 ? (
                  <PlanItemNoteInput
                    item={firstItem}
                    chainName={chain.name}
                    onSaveNote={onUpdatePlanItemNote}
                    tr={tr}
                  />
                ) : (
                  <div className="space-y-1.5">
                    {items.map((item, idx) => (
                      <PlanItemNoteInput
                        key={item.id}
                        item={item}
                        index={idx}
                        chainName={chain.name}
                        onSaveNote={onUpdatePlanItemNote}
                        onStart={() => void onStartItem(chainId, item.id)}
                        onRemove={
                          onRemovePlanItem
                            ? () => void onRemovePlanItem(item.id)
                            : undefined
                        }
                        tr={tr}
                      />
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      <div className="border-t border-amber-200 pt-4 dark:border-amber-900/50">
        <p className="mb-2 text-sm font-semibold text-gray-700 dark:text-slate-200">
          {tr('添加任务', 'Add task')}
        </p>
        <div className="flex flex-wrap gap-2">
          {available.map((chain) => (
            <button
              key={chain.id}
              type="button"
              onClick={() => onAddUnits(chain.id, 1)}
              className="rounded-xl border border-amber-300 bg-white px-3 py-2 text-sm text-gray-800 hover:border-amber-500 dark:border-amber-800/60 dark:bg-slate-800 dark:text-slate-100"
            >
              <Plus className="mr-1 inline" size={14} />
              {chain.name}
              <span className="ml-1.5 text-xs text-amber-700/80 dark:text-amber-300/80">
                {formatChainDurationLabel(chain, tr)}
              </span>
            </button>
          ))}
          <button
            type="button"
            onClick={onCreateChainForToday}
            className="rounded-xl border border-dashed border-amber-400 bg-white px-3 py-2 text-sm font-medium text-amber-800 hover:border-amber-600 dark:bg-slate-800 dark:text-amber-200"
          >
            <Plus className="mr-1 inline" size={14} />
            {tr('创建新任务链', 'Create new chain')}
          </button>
        </div>
      </div>

      <div className="mt-4 border-t border-amber-200 pt-4 dark:border-amber-900/50">
        <p className="mb-2 text-sm font-semibold text-gray-700 dark:text-slate-200">
          {tr('已完成', 'Completed')}
        </p>
        <div>
          <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-emerald-700/80 dark:text-emerald-300/80">
            {tr('时间表', 'Timeline')}
          </p>
          <CompletedPlanTimeline
            history={history}
            completedPlanItems={completedPlanItems}
            chainById={timelineChainById}
            selectedDate={selectedTimelineDate}
            onSelectDate={onSelectTimelineDate}
            tr={tr}
          />
        </div>
      </div>
    </section>
  );
}
