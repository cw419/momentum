import { useEffect, useMemo, useState } from 'react';
import { CalendarClock, Check, Clock, StickyNote, Sun, X } from 'lucide-react';
import type { Chain, DailyPlan } from '../../types';
import { DialogShell } from '../shared/DialogShell';
import {
  BOOKING_DURATION_PRESETS,
  DEFAULT_BOOKING_DURATION_MINUTES,
} from '../../utils/local-preferences/bookingPreferences';
import { formatChainDurationLabel } from '../../utils/dailyPlans';

interface BookingTargetOption {
  chainId: string;
  chain: Chain;
  planItemId?: string;
  pendingCount?: number;
  note?: string;
}

interface GlobalBookingModalProps {
  isOpen: boolean;
  onClose: () => void;
  chains: Chain[];
  dailyPlans?: DailyPlan[];
  defaultDurationMinutes?: number;
  onConfirmBooking: (
    chainId: string,
    options: { durationMinutes: number; planItemId?: string },
  ) => void;
  tr: (zh: string, en: string) => string;
}

function getLocalDateKey(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

function collectTodayOptions(
  todayPlan: DailyPlan | undefined,
  chainById: Map<string, Chain>,
): BookingTargetOption[] {
  if (!todayPlan) return [];
  const grouped = new Map<string, BookingTargetOption>();

  for (const item of todayPlan.items) {
    if (item.status !== 'pending') continue;
    const chain = chainById.get(item.chainId);
    if (!chain) continue;

    const existing = grouped.get(item.chainId);
    if (existing) {
      existing.pendingCount = (existing.pendingCount ?? 1) + 1;
      existing.note = existing.note || item.note;
    } else {
      grouped.set(item.chainId, {
        chainId: chain.id,
        chain,
        planItemId: item.id,
        pendingCount: 1,
        note: item.note,
      });
    }
  }

  return Array.from(grouped.values());
}

function buildBookingOptions(chains: Chain[], dailyPlans: DailyPlan[]) {
  const activeUnitChains = chains.filter(
    (chain) =>
      chain.type !== 'group' && !chain.deletedAt && !chain.goalCompletedAt,
  );
  const chainById = new Map(activeUnitChains.map((c) => [c.id, c]));
  const todayPlan = dailyPlans.find(
    (plan) => plan.planDate === getLocalDateKey(),
  );
  const todayOptions = collectTodayOptions(todayPlan, chainById);
  const todayIds = new Set(todayOptions.map((option) => option.chainId));
  const otherChainOptions = activeUnitChains
    .filter((chain) => !todayIds.has(chain.id))
    .map((chain) => ({ chainId: chain.id, chain }));

  return { todayOptions, otherChainOptions };
}

export function GlobalBookingModal({
  isOpen,
  onClose,
  chains,
  dailyPlans = [],
  defaultDurationMinutes = DEFAULT_BOOKING_DURATION_MINUTES,
  onConfirmBooking,
  tr,
}: GlobalBookingModalProps) {
  const [selectedChainId, setSelectedChainId] = useState<string | null>(null);
  const [selectedPlanItemId, setSelectedPlanItemId] = useState<
    string | undefined
  >(undefined);
  const [durationMinutes, setDurationMinutes] = useState<number>(
    defaultDurationMinutes,
  );

  useEffect(() => {
    if (isOpen) {
      setSelectedChainId(null);
      setSelectedPlanItemId(undefined);
      setDurationMinutes(defaultDurationMinutes);
    }
  }, [isOpen, defaultDurationMinutes]);

  const { todayOptions, otherChainOptions } = useMemo(
    () => buildBookingOptions(chains, dailyPlans),
    [chains, dailyPlans],
  );

  const hasAnyOptions = todayOptions.length > 0 || otherChainOptions.length > 0;

  const handleSelectOption = (option: BookingTargetOption) => {
    setSelectedChainId(option.chainId);
    setSelectedPlanItemId(option.planItemId);
  };

  const handleConfirm = () => {
    if (!selectedChainId) return;
    onConfirmBooking(selectedChainId, {
      durationMinutes,
      planItemId: selectedPlanItemId,
    });
    onClose();
  };

  const renderOptionRow = (option: BookingTargetOption) => {
    const isSelected = selectedChainId === option.chainId;
    const durationLabel = formatChainDurationLabel(option.chain, tr);

    return (
      <button
        key={option.chainId}
        type="button"
        onClick={() => handleSelectOption(option)}
        aria-pressed={isSelected}
        className={`flex w-full items-start justify-between gap-3 rounded-2xl border px-3.5 py-3 text-left transition-all ${
          isSelected
            ? 'border-blue-500 bg-blue-50/90 ring-2 ring-blue-500/20 dark:border-blue-400 dark:bg-blue-950/50'
            : 'border-gray-200 bg-white hover:border-blue-300 hover:bg-gray-50 dark:border-slate-700 dark:bg-slate-800/70 dark:hover:border-slate-500'
        }`}
      >
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="truncate font-chinese text-sm font-semibold text-gray-900 dark:text-slate-100">
              {option.chain.name}
            </span>
            <span className="rounded-md bg-gray-100 px-1.5 py-0.5 font-mono text-[11px] text-gray-600 dark:bg-slate-700 dark:text-slate-300">
              {durationLabel}
            </span>
            {option.pendingCount && option.pendingCount > 1 && (
              <span className="rounded-md bg-amber-100 px-1.5 py-0.5 font-mono text-[11px] font-medium text-amber-800 dark:bg-amber-900/40 dark:text-amber-300">
                × {option.pendingCount}
              </span>
            )}
          </div>
          {option.note && (
            <div className="mt-1 flex items-center gap-1 text-xs text-amber-700 dark:text-amber-300">
              <StickyNote size={12} className="shrink-0" aria-hidden="true" />
              <span className="truncate font-chinese">{option.note}</span>
            </div>
          )}
        </div>
        <span
          className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border ${
            isSelected
              ? 'border-blue-500 bg-blue-500 text-white'
              : 'border-gray-300 dark:border-slate-600'
          }`}
          aria-hidden="true"
        >
          {isSelected && <Check size={12} />}
        </span>
      </button>
    );
  };

  if (!isOpen) return null;

  return (
    <DialogShell
      titleId="global-booking-modal-title"
      descriptionId="global-booking-modal-desc"
      onClose={onClose}
      className="w-full max-w-lg rounded-3xl border border-gray-200 bg-white p-6 shadow-2xl dark:border-slate-700 dark:bg-slate-800"
    >
      <div className="space-y-5">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-500/10 text-blue-600 dark:bg-blue-500/20 dark:text-blue-400">
              <CalendarClock size={20} aria-hidden="true" />
            </div>
            <h2
              id="global-booking-modal-title"
              className="font-chinese text-lg font-bold text-gray-900 dark:text-slate-100"
            >
              {tr('预约任务', 'Schedule a Task')}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={tr('关闭', 'Close')}
            className="rounded-xl p-1.5 text-gray-400 transition-colors hover:bg-gray-100 hover:text-gray-600 dark:hover:bg-slate-700 dark:hover:text-slate-200"
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>

        <p
          id="global-booking-modal-desc"
          className="font-chinese text-sm text-gray-600 dark:text-slate-300"
        >
          {tr(
            '先选定要推进的任务和准备时长。倒计时结束前（含 30 秒缓冲）点击「立即开始任务」即算守约。',
            'Pick the task you will start and your prep buffer. Click “Start Task Now” before the timer (plus 30s grace window) runs out.',
          )}
        </p>

        <div>
          <div className="mb-2 flex items-center gap-1.5 text-xs font-medium text-gray-600 dark:text-slate-400">
            <Clock size={14} aria-hidden="true" />
            <span className="font-chinese">
              {tr('缓冲时长', 'Prep duration')}
            </span>
          </div>
          <div className="grid grid-cols-4 gap-2">
            {BOOKING_DURATION_PRESETS.map((preset) => {
              const active = durationMinutes === preset;
              return (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setDurationMinutes(preset)}
                  aria-pressed={active}
                  className={`rounded-xl border py-2 font-mono text-sm font-semibold transition-colors ${
                    active
                      ? 'border-blue-500 bg-blue-500 text-white shadow-sm'
                      : 'border-gray-200 bg-gray-50 text-gray-700 hover:border-blue-300 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                  }`}
                >
                  {tr(`${preset} 分钟`, `${preset}m`)}
                </button>
              );
            })}
          </div>
        </div>

        <div className="max-h-72 space-y-4 overflow-y-auto pr-1">
          {!hasAnyOptions && (
            <div className="rounded-2xl border border-dashed border-gray-300 p-6 text-center font-chinese text-sm text-gray-500 dark:border-slate-700 dark:text-slate-400">
              {tr(
                '暂无可预约的任务链，请先新建一个任务链。',
                'No active tasks available. Create a task chain first.',
              )}
            </div>
          )}

          {todayOptions.length > 0 && (
            <div className="space-y-2">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-700 dark:text-amber-300">
                <Sun size={13} aria-hidden="true" />
                <span className="font-chinese">
                  {tr('今日计划待办', "Today's Pending Plan")}
                </span>
              </div>
              <div className="space-y-2">
                {todayOptions.map(renderOptionRow)}
              </div>
            </div>
          )}

          {otherChainOptions.length > 0 && (
            <div className="space-y-2">
              <div className="font-chinese text-xs font-semibold text-gray-500 dark:text-slate-400">
                {todayOptions.length > 0
                  ? tr('其他任务链', 'Other Task Chains')
                  : tr('选择任务链', 'Select a Task Chain')}
              </div>
              <div className="space-y-2">
                {otherChainOptions.map(renderOptionRow)}
              </div>
            </div>
          )}
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-gray-200 pt-4 dark:border-slate-700">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-gray-200 bg-white px-4 py-2.5 font-chinese text-sm font-medium text-gray-700 transition-colors hover:bg-gray-50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            {tr('取消', 'Cancel')}
          </button>
          <button
            type="button"
            onClick={handleConfirm}
            disabled={!selectedChainId}
            className="rounded-xl bg-blue-600 px-5 py-2.5 font-chinese text-sm font-semibold text-white shadow-sm transition-colors hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-gray-300 disabled:text-gray-500 dark:disabled:bg-slate-700 dark:disabled:text-slate-400"
          >
            {tr(
              `开始预约（${durationMinutes} 分钟）`,
              `Start Booking (${durationMinutes}m)`,
            )}
          </button>
        </div>
      </div>
    </DialogShell>
  );
}
