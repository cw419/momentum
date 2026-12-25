import React, { useMemo, useState } from 'react';
import {
  CheckCircle,
  Gift,
  Calendar,
  Loader2,
  AlertCircle,
  ChevronDown,
  ChevronUp,
  Clock,
} from 'lucide-react';
import type { Chain, CompletionHistory, DailyPlan } from '../types';
import { useCheckinDomain } from '../hooks/domains/useCheckinDomain';
import { useI18n } from '../i18n';
import {
  buildFocusHeatmapData,
  formatFocusMinutes,
} from '../utils/focusHeatmap';
import { FocusRhythmPanel } from './daily-checkin/FocusRhythmPanel';
import { MorningPlanCheckinModal } from './daily-checkin/MorningPlanCheckinModal';

interface DailyCheckinProps {
  className?: string;
  history?: CompletionHistory[];
  dailyPlans?: DailyPlan[];
  chains?: Chain[];
  selectedTimelineDate?: string;
  onSelectTimelineDate?: (date: string) => void;
  onAddPlanUnits?: (chainId: string, count: number) => Promise<void>;
  onRemovePlanUnits?: (chainId: string, count: number) => Promise<void>;
  onRemovePlanItem?: (itemId: string) => Promise<void>;
  onUpdatePlanItemNote?: (itemId: string, note: string) => Promise<void>;
  onCreateChainForToday?: () => void;
}

interface DailyCheckinActionAreaProps {
  hasCheckedInToday: boolean;
  isCheckingIn: boolean;
  requirePlanBeforeCheckin: boolean;
  successMessage: string | null;
  error: string | null;
  onCheckinClick: () => void;
  onClearError: () => void;
  tr: (zh: string, en: string) => string;
}

function DailyCheckinActionArea({
  hasCheckedInToday,
  isCheckingIn,
  requirePlanBeforeCheckin,
  successMessage,
  error,
  onCheckinClick,
  onClearError,
  tr,
}: DailyCheckinActionAreaProps) {
  const buttonLabel = requirePlanBeforeCheckin
    ? tr('立即签到（需先写清今日计划）', 'Check in now (daily plan required)')
    : tr('立即签到', 'Check in now');

  return (
    <div className="space-y-4">
      {hasCheckedInToday ? (
        <div className="flex items-center justify-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50/70 px-4 py-3 text-sm font-medium text-emerald-800 dark:border-emerald-800/70 dark:bg-emerald-950/30 dark:text-emerald-200">
          <CheckCircle className="h-5 w-5 text-emerald-500" />
          <span>
            {tr(
              '今天已完成计划并签到，保持专注节奏！',
              'Daily plan confirmed & checked in today!',
            )}
          </span>
        </div>
      ) : (
        <button
          type="button"
          onClick={onCheckinClick}
          disabled={isCheckingIn}
          aria-label={tr('立即签到', 'Check in now')}
          className={`w-full rounded-xl px-6 py-3.5 text-base font-semibold transition duration-200 ${
            isCheckingIn
              ? 'cursor-not-allowed bg-gray-200 text-gray-500 dark:bg-gray-700 dark:text-gray-400'
              : 'transform bg-gradient-to-r from-primary-500 to-primary-600 text-white shadow-md hover:scale-[1.01] hover:from-primary-600 hover:to-primary-700 hover:shadow-lg active:scale-[0.99]'
          }`}
        >
          {isCheckingIn ? (
            <div className="flex items-center justify-center">
              <Loader2
                className="mr-2.5 h-5 w-5 animate-spin"
                aria-hidden="true"
              />
              {tr('签到中...', 'Checking in...')}
            </div>
          ) : (
            <div className="flex items-center justify-center">
              <Gift className="mr-2.5 h-5 w-5" aria-hidden="true" />
              {buttonLabel}
            </div>
          )}
        </button>
      )}

      {successMessage && (
        <div className="rounded-lg border border-green-200 bg-green-50 p-3.5 dark:border-green-800 dark:bg-green-900/20">
          <div className="flex items-center">
            <CheckCircle className="mr-2.5 h-5 w-5 text-green-500" />
            <p className="text-sm font-medium text-green-700 dark:text-green-300">
              {successMessage}
            </p>
          </div>
        </div>
      )}

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-3.5 dark:border-red-800 dark:bg-red-900/20">
          <div className="flex items-center justify-between">
            <div className="flex items-center">
              <AlertCircle className="mr-2.5 h-5 w-5 text-red-500" />
              <p className="text-sm text-red-700 dark:text-red-300">{error}</p>
            </div>
            <button
              type="button"
              onClick={onClearError}
              aria-label={tr('关闭', 'Close')}
              className="text-red-400 hover:text-red-600 dark:hover:text-red-300"
            >
              <svg
                className="h-4 w-4"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
                aria-hidden="true"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M6 18L18 6M6 6l12 12"
                />
              </svg>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export const DailyCheckin: React.FC<DailyCheckinProps> = ({
  className = '',
  history = [],
  dailyPlans = [],
  chains = [],
  selectedTimelineDate,
  onSelectTimelineDate,
  onAddPlanUnits,
  onRemovePlanUnits,
  onRemovePlanItem,
  onUpdatePlanItemNote,
  onCreateChainForToday,
}) => {
  const { tr } = useI18n();
  const [showPlanModal, setShowPlanModal] = useState(false);
  const {
    stats,
    isLoading,
    isCheckingIn,
    error,
    successMessage,
    isCollapsed,
    clearError,
    toggleCollapsed,
    loadStats,
    handleCheckin,
  } = useCheckinDomain();

  const todayFocusMinutes = useMemo(
    () => buildFocusHeatmapData(history, { weeks: 1 }).summary.todayMinutes,
    [history],
  );

  const requirePlanBeforeCheckin = Boolean(onAddPlanUnits && onRemovePlanUnits);

  const handleCheckinButtonClick = () => {
    if (requirePlanBeforeCheckin) {
      setShowPlanModal(true);
      return;
    }
    void handleCheckin();
  };

  if (isLoading) {
    return (
      <div
        className={`rounded-xl border border-gray-200 bg-white p-6 shadow-sm dark:border-gray-700 dark:bg-gray-800 ${className}`}
      >
        <div className="flex items-center justify-center py-8">
          <Loader2 className="h-8 w-8 animate-spin text-primary-500" />
          <span className="ml-3 text-gray-600 dark:text-gray-300">
            {tr('加载签到数据...', 'Loading check-in data...')}
          </span>
        </div>
      </div>
    );
  }

  if (error && !stats) {
    return (
      <div
        className={`rounded-xl border border-gray-200 bg-white p-6 shadow-sm dark:border-gray-700 dark:bg-gray-800 ${className}`}
      >
        <div className="flex items-center justify-center py-8">
          <AlertCircle className="h-8 w-8 text-red-500" />
          <div className="ml-3">
            <p className="font-medium text-red-600 dark:text-red-400">
              {tr('签到功能暂不可用', 'Daily check-in unavailable')}
            </p>
            <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
              {error}
            </p>
            <button
              type="button"
              onClick={loadStats}
              aria-label={tr('重试', 'Retry')}
              className="mt-2 text-sm text-primary-600 hover:text-primary-700 dark:text-primary-400 dark:hover:text-primary-300"
            >
              {tr('重试', 'Retry')}
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      className={`rounded-2xl border border-gray-200 bg-white p-6 shadow-sm dark:border-gray-700 dark:bg-gray-800 ${className}`}
    >
      <div className="mb-5 flex items-center justify-between">
        <button
          type="button"
          onClick={toggleCollapsed}
          aria-label={tr('展开/折叠签到', 'Toggle check-in')}
          aria-expanded={!isCollapsed}
          className="flex items-center text-xl font-semibold text-gray-900 transition-colors hover:text-primary-600 dark:text-gray-100 dark:hover:text-primary-400"
        >
          <Calendar
            className="mr-2 h-5 w-5 text-primary-500"
            aria-hidden="true"
          />
          {tr('每日签到与专注节奏', 'Daily Check-in & Focus Rhythm')}
          {isCollapsed ? (
            <ChevronDown
              className="ml-2 h-5 w-5 text-gray-500"
              aria-hidden="true"
            />
          ) : (
            <ChevronUp
              className="ml-2 h-5 w-5 text-gray-500"
              aria-hidden="true"
            />
          )}
        </button>
        <div className="flex items-center space-x-2">
          {isCollapsed && stats && (
            <div className="flex items-center space-x-3 text-sm text-gray-600 dark:text-gray-400">
              <div className="flex items-center gap-1">
                <Clock className="h-4 w-4 text-emerald-500" />
                {formatFocusMinutes(todayFocusMinutes)}
              </div>
              {stats.has_checked_in_today ? (
                <CheckCircle className="h-4 w-4 text-green-500" />
              ) : (
                <div className="h-2 w-2 animate-pulse rounded-full bg-red-500" />
              )}
            </div>
          )}
          <button
            type="button"
            onClick={loadStats}
            aria-label={tr('刷新数据', 'Refresh')}
            className="p-1 text-gray-400 transition-colors hover:text-gray-600 dark:hover:text-gray-300"
            title={tr('刷新数据', 'Refresh')}
          >
            <svg
              className="h-4 w-4"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
              aria-hidden="true"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"
              />
            </svg>
          </button>
        </div>
      </div>

      <div
        className={`overflow-hidden transition-[max-height,opacity] duration-300 ease-in-out ${
          isCollapsed ? 'max-h-0 opacity-0' : 'max-h-[1200px] opacity-100'
        }`}
      >
        <FocusRhythmPanel
          history={history}
          dailyPlans={dailyPlans}
          selectedDate={selectedTimelineDate}
          onSelectDate={onSelectTimelineDate}
          tr={tr}
        />

        <DailyCheckinActionArea
          hasCheckedInToday={Boolean(stats?.has_checked_in_today)}
          isCheckingIn={isCheckingIn}
          requirePlanBeforeCheckin={requirePlanBeforeCheckin}
          successMessage={successMessage}
          error={stats ? error : null}
          onCheckinClick={handleCheckinButtonClick}
          onClearError={clearError}
          tr={tr}
        />
      </div>

      {requirePlanBeforeCheckin && (
        <MorningPlanCheckinModal
          isOpen={showPlanModal}
          isSubmitting={isCheckingIn}
          dailyPlans={dailyPlans}
          chains={chains}
          onAddPlanUnits={onAddPlanUnits!}
          onRemovePlanUnits={onRemovePlanUnits!}
          onRemovePlanItem={onRemovePlanItem}
          onUpdatePlanItemNote={onUpdatePlanItemNote}
          onCreateChainForToday={onCreateChainForToday}
          onConfirmCheckin={handleCheckin}
          onClose={() => setShowPlanModal(false)}
          tr={tr}
        />
      )}
    </div>
  );
};
