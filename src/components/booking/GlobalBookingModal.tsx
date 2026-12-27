import { useEffect, useMemo, useState } from 'react';
import {
  BellRing,
  CalendarClock,
  Check,
  CheckCircle2,
  Clock,
  History,
  StickyNote,
  Sun,
  Volume2,
  VolumeX,
  X,
  XCircle,
} from 'lucide-react';
import type { Chain, DailyPlan } from '../../types';
import { DialogShell } from '../shared/DialogShell';
import {
  BOOKING_DURATION_PRESETS,
  DEFAULT_BOOKING_DURATION_MINUTES,
  getBookingHistory,
  getGlobalBookingStats,
  setBookingSoundEnabled,
  subscribeBookingHistory,
  subscribeGlobalBookingStats,
} from '../../utils/local-preferences/bookingPreferences';
import { soundManager } from '../../utils/soundManager';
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

function formatShortTimestamp(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  const hours = String(date.getHours()).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');
  return `${month}-${day} ${hours}:${minutes}`;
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
  const [bookingStats, setBookingStats] = useState(() =>
    getGlobalBookingStats(),
  );
  const [bookingHistory, setBookingHistory] = useState(() =>
    getBookingHistory(),
  );
  const [showHistory, setShowHistory] = useState(false);

  useEffect(() => {
    const unsubStats = subscribeGlobalBookingStats(setBookingStats);
    const unsubHistory = subscribeBookingHistory(setBookingHistory);
    return () => {
      unsubStats();
      unsubHistory();
    };
  }, []);

  useEffect(() => {
    if (isOpen) {
      setSelectedChainId(null);
      setSelectedPlanItemId(undefined);
      setDurationMinutes(defaultDurationMinutes);
      setBookingStats(getGlobalBookingStats());
      setBookingHistory(getBookingHistory());
    }
  }, [isOpen, defaultDurationMinutes]);

  const { todayOptions, otherChainOptions } = useMemo(
    () => buildBookingOptions(chains, dailyPlans),
    [chains, dailyPlans],
  );

  const hasAnyOptions = todayOptions.length > 0 || otherChainOptions.length > 0;
  const totalAttempts =
    bookingStats.totalSuccesses + bookingStats.totalFailures;
  const adherenceRate =
    totalAttempts > 0
      ? Math.round((bookingStats.totalSuccesses / totalAttempts) * 100)
      : null;
  const recentHistory = bookingHistory.slice(0, 5);

  const handleSelectOption = (option: BookingTargetOption) => {
    setSelectedChainId(option.chainId);
    setSelectedPlanItemId(option.planItemId);
  };

  const handleToggleSound = () => {
    const nextEnabled = !bookingStats.soundEnabled;
    if (nextEnabled) {
      soundManager.unlock();
    }
    setBookingSoundEnabled(nextEnabled);
  };

  const handleTestSound = () => {
    soundManager.unlock();
    soundManager.playBookingGraceAlert();
  };

  const handleConfirm = () => {
    if (!selectedChainId) return;
    soundManager.unlock();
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
      <div className="space-y-4">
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

        {/* Duration presets */}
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

        {/* Sound controls */}
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-gray-200/90 bg-gray-50/80 px-3.5 py-2.5 dark:border-slate-700 dark:bg-slate-900/50">
          <div className="flex items-center gap-2 text-xs text-gray-700 dark:text-slate-300">
            {bookingStats.soundEnabled ? (
              <Volume2
                size={15}
                className="text-blue-600 dark:text-blue-400"
                aria-hidden="true"
              />
            ) : (
              <VolumeX size={15} className="text-gray-400" aria-hidden="true" />
            )}
            <span className="font-chinese font-medium">
              {tr('倒计时音效提醒', 'Countdown sound alerts')}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleToggleSound}
              aria-pressed={!bookingStats.soundEnabled}
              data-testid="booking-modal-sound-toggle"
              className={`rounded-lg border px-2.5 py-1 font-chinese text-xs font-medium transition-colors ${
                bookingStats.soundEnabled
                  ? 'border-blue-200 bg-blue-50 text-blue-700 hover:bg-blue-100 dark:border-blue-800 dark:bg-blue-950/50 dark:text-blue-300'
                  : 'border-gray-200 bg-white text-gray-500 hover:bg-gray-100 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-400'
              }`}
            >
              {bookingStats.soundEnabled
                ? tr('已开启', 'On')
                : tr('已静音', 'Muted')}
            </button>

            <button
              type="button"
              onClick={handleTestSound}
              data-testid="booking-modal-sound-test"
              className="flex items-center gap-1 rounded-lg border border-gray-200 bg-white px-2.5 py-1 font-chinese text-xs font-medium text-gray-700 transition-colors hover:border-blue-300 hover:text-blue-600 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200 dark:hover:border-blue-500"
            >
              <BellRing size={12} aria-hidden="true" />
              <span>{tr('试听', 'Test')}</span>
            </button>
          </div>
        </div>

        {/* Adherence stats & recent booking history */}
        {(totalAttempts > 0 || recentHistory.length > 0) && (
          <div className="rounded-2xl border border-gray-200/80 bg-gray-50/60 px-3.5 py-2.5 dark:border-slate-700 dark:bg-slate-900/40">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex flex-wrap items-center gap-2 font-mono text-gray-600 dark:text-slate-300">
                <span className="font-chinese font-semibold text-emerald-700 dark:text-emerald-400">
                  {tr(
                    `守约 ${bookingStats.totalSuccesses}`,
                    `Kept ${bookingStats.totalSuccesses}`,
                  )}
                </span>
                <span>·</span>
                <span className="font-chinese font-semibold text-rose-600 dark:text-rose-400">
                  {tr(
                    `失约 ${bookingStats.totalFailures}`,
                    `Missed ${bookingStats.totalFailures}`,
                  )}
                </span>
                {adherenceRate !== null && (
                  <>
                    <span>·</span>
                    <span>{adherenceRate}%</span>
                  </>
                )}
              </div>

              {recentHistory.length > 0 && (
                <button
                  type="button"
                  onClick={() => setShowHistory((prev) => !prev)}
                  className="flex items-center gap-1 font-chinese text-xs font-medium text-blue-600 hover:underline dark:text-blue-400"
                >
                  <History size={12} aria-hidden="true" />
                  <span>
                    {showHistory
                      ? tr('收起记录', 'Hide log')
                      : tr(
                          `最近记录 (${recentHistory.length})`,
                          `Recent (${recentHistory.length})`,
                        )}
                  </span>
                </button>
              )}
            </div>

            {showHistory && recentHistory.length > 0 && (
              <ul
                data-testid="booking-history-list"
                className="mt-2.5 space-y-1.5 border-t border-gray-200/80 pt-2 dark:border-slate-700"
              >
                {recentHistory.map((entry) => (
                  <li
                    key={entry.id}
                    className="flex items-start justify-between gap-2 text-xs"
                  >
                    <div className="flex min-w-0 items-start gap-1.5">
                      {entry.outcome === 'success' ? (
                        <CheckCircle2
                          size={13}
                          className="mt-0.5 shrink-0 text-emerald-500"
                          aria-hidden="true"
                        />
                      ) : (
                        <XCircle
                          size={13}
                          className="mt-0.5 shrink-0 text-rose-500"
                          aria-hidden="true"
                        />
                      )}
                      <div className="min-w-0">
                        <span className="font-chinese font-medium text-gray-800 dark:text-slate-200">
                          {entry.chainName}
                        </span>
                        {entry.reason && (
                          <p className="truncate font-chinese text-[11px] text-gray-500 dark:text-slate-400">
                            {entry.reason}
                          </p>
                        )}
                      </div>
                    </div>
                    <span className="shrink-0 font-mono text-[11px] text-gray-400 dark:text-slate-500">
                      {formatShortTimestamp(entry.resolvedAt)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        <div className="max-h-64 space-y-4 overflow-y-auto pr-1">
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
