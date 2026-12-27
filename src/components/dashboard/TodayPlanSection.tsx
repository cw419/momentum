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
    <div className="flex items-center gap-2 rounded-xl border border-[#E5E2DA] bg-[#F3F1EC] px-3 py-2 dark:border-[#33312D] dark:bg-[#1A1917]">
      <StickyNote
        size={15}
        className="shrink-0 text-stone-400 dark:text-stone-500"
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
        className="min-w-0 flex-1 bg-transparent text-sm text-stone-800 placeholder:text-stone-400 focus:outline-none dark:text-stone-100 dark:placeholder:text-stone-500"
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

  const totalPendingUnits = [...pending.values()].reduce(
    (sum, list) => sum + list.length,
    0,
  );

  return (
    <section className="mb-8 grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
      {/* Left 58%: Today's Pending Plan + Add Tasks */}
      <div className="rounded-3xl border border-[#DCD8CF] bg-[#F8F7F4] p-5 shadow-sm dark:border-[#33312D] dark:bg-[#1D1C1A] md:p-6 lg:col-span-7">
        <div className="mb-5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-100/80 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-400">
              <Sun size={20} aria-hidden="true" />
            </div>
            <div>
              <h2 className="font-chinese text-xl font-bold tracking-tight text-stone-900 dark:text-stone-100">
                {tr('今日计划', 'Today')}
              </h2>
              <p className="text-sm text-stone-500 dark:text-stone-400">
                {tr(
                  '自由选择任一未完成单元开启专注',
                  'Start any unfinished unit in any order',
                )}
              </p>
            </div>
          </div>
          {totalPendingUnits > 0 && (
            <span className="rounded-full bg-indigo-100/80 px-3 py-1 font-mono text-sm font-semibold text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300">
              {tr(`待完成 ${totalPendingUnits}`, `${totalPendingUnits} left`)}
            </span>
          )}
        </div>

        {pending.size === 0 ? (
          <p className="mb-5 rounded-2xl border border-dashed border-[#D6D2C9] bg-[#F2F0EB] px-4 py-6 text-center text-sm text-stone-600 dark:border-[#3A3833] dark:bg-[#242320] dark:text-stone-400">
            {tr('还没有未完成的计划单元。', 'No unfinished units yet.')}
          </p>
        ) : (
          <div className="mb-6 grid gap-3.5 sm:grid-cols-2">
            {[...pending.entries()].map(([chainId, items]) => {
              const chain = chainById.get(chainId);
              if (!chain) return null;
              const durationLabel = formatChainDurationLabel(chain, tr);
              const firstItem = items[0]!;
              return (
                <div
                  key={chainId}
                  className="flex flex-col gap-3 rounded-2xl border border-[#E5E2DA] bg-[#FDFCFA] p-4 shadow-sm transition-colors hover:border-indigo-300 dark:border-[#383631] dark:bg-[#262522] dark:hover:border-indigo-500/60"
                >
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onStartItem(chainId, firstItem.id)}
                      className="group flex min-w-0 flex-1 items-center gap-2.5 text-left font-chinese text-base font-bold text-stone-900 dark:text-stone-100"
                    >
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-indigo-100/80 text-indigo-600 transition-colors group-hover:bg-indigo-600 group-hover:text-white dark:bg-indigo-950/60 dark:text-indigo-400 dark:group-hover:bg-indigo-500 dark:group-hover:text-white">
                        <Play size={15} />
                      </span>
                      <span className="truncate">{chain.name}</span>
                      <span className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-[#EFECE6] px-2 py-0.5 font-mono text-xs font-medium text-stone-700 dark:bg-[#33312D] dark:text-stone-300">
                        <Clock size={12} aria-hidden="true" />
                        {durationLabel}
                      </span>
                      <span className="shrink-0 font-mono text-sm font-bold text-indigo-600 dark:text-indigo-400">
                        × {items.length}
                      </span>
                    </button>
                    <button
                      type="button"
                      aria-label={tr('增加一个单元', 'Add one unit')}
                      onClick={() => onAddUnits(chainId, 1)}
                      className="rounded-lg p-1.5 text-stone-500 transition-colors hover:bg-[#EFECE6] hover:text-stone-900 dark:text-stone-400 dark:hover:bg-[#33312D] dark:hover:text-stone-100"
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
                      className="rounded-lg p-1.5 text-stone-500 transition-colors hover:bg-[#EFECE6] hover:text-stone-900 dark:text-stone-400 dark:hover:bg-[#33312D] dark:hover:text-stone-100"
                    >
                      <Minus size={16} />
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

        <div className="border-t border-[#E5E2DA] pt-4 dark:border-[#33312D]">
          <p className="mb-3 text-sm font-semibold text-stone-700 dark:text-stone-300">
            {tr('添加任务', 'Add task')}
          </p>
          <div className="flex flex-wrap gap-2">
            {available.map((chain) => (
              <button
                key={chain.id}
                type="button"
                onClick={() => onAddUnits(chain.id, 1)}
                className="rounded-xl border border-[#DDD9D0] bg-[#FDFCFA] px-3.5 py-2 text-sm font-medium text-stone-800 transition-colors hover:border-indigo-400 hover:bg-indigo-50/70 hover:text-indigo-700 dark:border-[#3A3833] dark:bg-[#262522] dark:text-stone-200 dark:hover:border-indigo-500/60 dark:hover:text-indigo-300"
              >
                <Plus className="mr-1.5 inline" size={14} />
                {chain.name}
                <span className="ml-1.5 font-mono text-xs text-stone-500 dark:text-stone-400">
                  {formatChainDurationLabel(chain, tr)}
                </span>
              </button>
            ))}
            <button
              type="button"
              onClick={onCreateChainForToday}
              className="rounded-xl border border-dashed border-[#C7C2B7] bg-transparent px-3.5 py-2 text-sm font-medium text-stone-700 transition-colors hover:border-indigo-400 hover:text-indigo-600 dark:border-[#44413B] dark:text-stone-300 dark:hover:border-indigo-500 dark:hover:text-indigo-300"
            >
              <Plus className="mr-1.5 inline" size={14} />
              {tr('创建新任务链', 'Create new chain')}
            </button>
          </div>
        </div>
      </div>

      {/* Right 42%: Completed Timeline Calendar */}
      <div className="rounded-3xl border border-[#DCD8CF] bg-[#F8F7F4] p-5 shadow-sm dark:border-[#33312D] dark:bg-[#1D1C1A] lg:col-span-5">
        <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-chinese text-lg font-bold text-stone-900 dark:text-stone-100">
            {tr('已完成 · 时间表', 'Completed · Timeline')}
          </h3>
          <div className="flex items-center gap-3 text-xs font-medium text-stone-600 dark:text-stone-400">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-indigo-500" />
              {tr('目标项', 'Goal')}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-sky-500" />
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
