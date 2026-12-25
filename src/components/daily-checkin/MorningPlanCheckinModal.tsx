import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Minus,
  Plus,
  StickyNote,
  Sun,
  X,
} from 'lucide-react';
import type { Chain, DailyPlan, DailyPlanItem } from '../../types';
import { formatChainDurationLabel, getTodayPlan } from '../../utils/dailyPlans';
import { DialogShell } from '../shared/DialogShell';

type TranslateFn = (zh: string, en: string) => string;

interface MorningPlanCheckinModalProps {
  isOpen: boolean;
  isSubmitting: boolean;
  dailyPlans: DailyPlan[];
  chains: Chain[];
  onAddPlanUnits: (chainId: string, count: number) => Promise<void>;
  onRemovePlanUnits: (chainId: string, count: number) => Promise<void>;
  onRemovePlanItem?: (itemId: string) => Promise<void>;
  onUpdatePlanItemNote?: (itemId: string, note: string) => Promise<void>;
  onCreateChainForToday?: () => void;
  onConfirmCheckin: () => Promise<void>;
  onClose: () => void;
  tr: TranslateFn;
}

function ModalNoteInput({
  item,
  index,
  chainName,
  onSaveNote,
  onRemove,
  tr,
}: {
  item: DailyPlanItem;
  index?: number;
  chainName: string;
  onSaveNote?: (itemId: string, note: string) => Promise<void>;
  onRemove?: () => void;
  tr: TranslateFn;
}) {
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
    <div className="flex items-center gap-1.5 rounded-lg bg-amber-50/80 px-2.5 py-1.5 dark:bg-slate-900/70">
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
          if (event.key === 'Enter') event.currentTarget.blur();
        }}
        aria-label={tr(
          `${chainName} 当日计划备注`,
          `Daily note for ${chainName}`,
        )}
        placeholder={tr(
          '可选当日备注（如：读xxx论文）',
          'Optional note for today (e.g. Read paper X)',
        )}
        className="min-w-0 flex-1 bg-transparent text-xs text-gray-800 placeholder:text-gray-400 focus:outline-none dark:text-slate-100 dark:placeholder:text-slate-500"
      />
      {onRemove && (
        <button
          type="button"
          onClick={onRemove}
          aria-label={tr('移除此单元', 'Remove this unit')}
          className="shrink-0 rounded p-0.5 text-gray-400 hover:bg-gray-200/70 hover:text-gray-700 dark:hover:bg-slate-700"
        >
          <X size={13} />
        </button>
      )}
    </div>
  );
}

export function MorningPlanCheckinModal({
  isOpen,
  isSubmitting,
  dailyPlans,
  chains,
  onAddPlanUnits,
  onRemovePlanUnits,
  onRemovePlanItem,
  onUpdatePlanItemNote,
  onCreateChainForToday,
  onConfirmCheckin,
  onClose,
  tr,
}: MorningPlanCheckinModalProps) {
  if (!isOpen) return null;

  const todayPlan = getTodayPlan(dailyPlans);
  const allTodayItems = todayPlan?.items ?? [];
  const pendingItems = allTodayItems.filter(
    (item) => item.status === 'pending',
  );
  const totalTodayUnits = allTodayItems.length;
  const canConfirm = totalTodayUnits > 0 && !isSubmitting;

  const chainById = new Map(chains.map((chain) => [chain.id, chain]));
  const groupedPending = new Map<string, DailyPlanItem[]>();
  for (const item of pendingItems) {
    groupedPending.set(item.chainId, [
      ...(groupedPending.get(item.chainId) ?? []),
      item,
    ]);
  }

  const availableChains = chains.filter(
    (chain) =>
      chain.type !== 'group' &&
      !chain.goalCompletedAt &&
      chain.deletedAt == null,
  );

  return (
    <DialogShell
      titleId="morning-plan-checkin-title"
      descriptionId="morning-plan-checkin-description"
      onClose={onClose}
      className="flex max-h-[85vh] w-full max-w-2xl flex-col overflow-hidden rounded-3xl border border-amber-200 bg-white shadow-2xl dark:border-slate-700 dark:bg-slate-800"
    >
      <div className="flex items-start justify-between border-b border-amber-100 bg-amber-50/70 px-6 py-4 dark:border-slate-700 dark:bg-slate-900/60">
        <div className="flex items-center gap-3">
          <Sun className="h-6 w-6 text-amber-600" aria-hidden="true" />
          <div>
            <h2
              id="morning-plan-checkin-title"
              className="font-chinese text-lg font-bold text-gray-950 dark:text-slate-100"
            >
              {tr('写清今日计划以完成签到', 'Plan your day to check in')}
            </h2>
            <p
              id="morning-plan-checkin-description"
              className="text-xs text-gray-600 dark:text-slate-300"
            >
              {tr(
                '至少添加 1 个今日任务单元才算签到成功，可为具体单元写上当日备注。',
                'Add at least 1 task unit to complete check-in. Optional notes can be added per unit.',
              )}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label={tr('关闭', 'Close')}
          className="rounded-lg p-1 text-gray-400 hover:bg-gray-100 hover:text-gray-600 dark:hover:bg-slate-700"
        >
          <X size={18} />
        </button>
      </div>

      <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
        <div>
          <p className="mb-2 text-sm font-semibold text-gray-800 dark:text-slate-100">
            {tr(
              `已安排今日任务（${totalTodayUnits} 个单元）`,
              `Planned for today (${totalTodayUnits} units)`,
            )}
          </p>
          {groupedPending.size === 0 ? (
            <div className="rounded-2xl border border-dashed border-amber-300 bg-amber-50/40 px-4 py-5 text-center text-sm text-amber-900/80 dark:border-amber-800/60 dark:bg-amber-950/20 dark:text-amber-200/80">
              {tr(
                '还没有添加今日计划单元。请从下方选择任务添加到今天。',
                'No units planned yet. Select tasks below to add to today.',
              )}
            </div>
          ) : (
            <div className="space-y-2.5">
              {[...groupedPending.entries()].map(([chainId, items]) => {
                const chain = chainById.get(chainId);
                if (!chain) return null;
                const durationLabel = formatChainDurationLabel(chain, tr);
                return (
                  <div
                    key={chainId}
                    className="rounded-2xl border border-gray-200 bg-white p-3 dark:border-slate-700 dark:bg-slate-800/90"
                  >
                    <div className="mb-2 flex items-center justify-between gap-2">
                      <div className="flex min-w-0 items-center gap-2">
                        <span className="truncate font-chinese font-semibold text-gray-900 dark:text-slate-100">
                          {chain.name}
                        </span>
                        <span className="inline-flex shrink-0 items-center gap-0.5 rounded-full bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-800 dark:bg-amber-900/40 dark:text-amber-200">
                          <Clock size={11} aria-hidden="true" />
                          {durationLabel}
                        </span>
                        <span className="text-xs font-medium text-gray-500 dark:text-slate-400">
                          × {items.length}
                        </span>
                      </div>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => void onAddPlanUnits(chainId, 1)}
                          aria-label={tr('增加一个单元', 'Add one unit')}
                          className="rounded-lg p-1 text-gray-500 hover:bg-gray-100 dark:text-slate-300 dark:hover:bg-slate-700"
                        >
                          <Plus size={15} />
                        </button>
                        <button
                          type="button"
                          onClick={() => void onRemovePlanUnits(chainId, 1)}
                          aria-label={tr('减少一个单元', 'Remove one unit')}
                          className="rounded-lg p-1 text-gray-500 hover:bg-gray-100 dark:text-slate-300 dark:hover:bg-slate-700"
                        >
                          <Minus size={15} />
                        </button>
                      </div>
                    </div>

                    {items.length === 1 ? (
                      <ModalNoteInput
                        item={items[0]!}
                        chainName={chain.name}
                        onSaveNote={onUpdatePlanItemNote}
                        tr={tr}
                      />
                    ) : (
                      <div className="space-y-1.5">
                        {items.map((item, idx) => (
                          <ModalNoteInput
                            key={item.id}
                            item={item}
                            index={idx}
                            chainName={chain.name}
                            onSaveNote={onUpdatePlanItemNote}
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
        </div>

        <div className="border-t border-gray-100 pt-4 dark:border-slate-700">
          <p className="mb-2 text-sm font-semibold text-gray-800 dark:text-slate-100">
            {tr('选择要加入今天的任务', 'Add tasks to today')}
          </p>
          <div className="flex flex-wrap gap-2">
            {availableChains.map((chain) => (
              <button
                key={chain.id}
                type="button"
                onClick={() => void onAddPlanUnits(chain.id, 1)}
                className="rounded-xl border border-amber-300 bg-white px-3 py-1.5 text-sm text-gray-800 hover:border-amber-500 dark:border-amber-800/70 dark:bg-slate-900 dark:text-slate-100"
              >
                <Plus className="mr-1 inline" size={14} />
                {chain.name}
                <span className="ml-1.5 text-xs text-amber-700/80 dark:text-amber-300/80">
                  {formatChainDurationLabel(chain, tr)}
                </span>
              </button>
            ))}
            {onCreateChainForToday && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onCreateChainForToday();
                }}
                className="rounded-xl border border-dashed border-amber-400 bg-white px-3 py-1.5 text-sm font-medium text-amber-800 hover:border-amber-600 dark:bg-slate-900 dark:text-amber-200"
              >
                <Plus className="mr-1 inline" size={14} />
                {tr('创建新任务链', 'Create new chain')}
              </button>
            )}
          </div>
        </div>
      </div>

      <div className="flex items-center justify-between gap-3 border-t border-gray-100 bg-gray-50/70 px-6 py-4 dark:border-slate-700 dark:bg-slate-900/60">
        <p className="text-xs text-gray-500 dark:text-slate-400">
          {totalTodayUnits === 0
            ? tr('请至少添加 1 个任务单元后再签到', 'Add at least 1 unit first')
            : tr('确认后立即完成今日签到', 'Ready to complete check-in')}
        </p>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl bg-gray-100 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-200 dark:bg-slate-700 dark:text-slate-100 dark:hover:bg-slate-600"
          >
            {tr('暂不签到', 'Cancel')}
          </button>
          <button
            type="button"
            disabled={!canConfirm}
            onClick={() => {
              void onConfirmCheckin().then(() => onClose());
            }}
            className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-sm font-semibold text-white transition ${
              canConfirm
                ? 'bg-primary-600 hover:bg-primary-700'
                : 'cursor-not-allowed bg-gray-300 text-gray-500 dark:bg-slate-700 dark:text-slate-400'
            }`}
          >
            <CheckCircle2 size={16} />
            {isSubmitting
              ? tr('签到中...', 'Checking in...')
              : tr('确认今日计划并签到', 'Confirm plan & check in')}
          </button>
        </div>
      </div>
    </DialogShell>
  );
}
