import { lazy, Suspense, useEffect, useState } from 'react';
import { CalendarClock } from 'lucide-react';
import { isDev } from '../../utils/env';
import { lazyWithChunkRecovery } from '../../utils/lazyWithChunkRecovery';
import {
  getGlobalBookingStats,
  subscribeGlobalBookingStats,
} from '../../utils/local-preferences/bookingPreferences';
import { GlobalBookingModal } from '../booking/GlobalBookingModal';
import { ChainCardSkeleton } from './ChainCardSkeleton';
import { DashboardChainsSection } from './DashboardChainsSection';
import { DashboardEmptyState } from './DashboardEmptyState';
import { DashboardHero } from './DashboardHero';
import { DashboardRecommendSection } from './DashboardRecommendSection';
import { DashboardTopBar } from './DashboardTopBar';
import { TodayPlanSection } from './TodayPlanSection';
import { DialogShell } from '../shared/DialogShell';
import type { DashboardProps } from './types';
import type { DashboardController } from './useDashboardController';

const ImportExportModal = lazy(
  lazyWithChunkRecovery(
    () =>
      import('../ImportExportModal').then((module) => ({
        default: module.ImportExportModal,
      })),
    'ImportExportModal',
  ),
);
const RecycleBinModal = lazy(
  lazyWithChunkRecovery(
    () =>
      import('../RecycleBinModal').then((module) => ({
        default: module.RecycleBinModal,
      })),
    'RecycleBinModal',
  ),
);
const AccountModal = lazy(
  lazyWithChunkRecovery(
    () =>
      import('../AccountModal').then((module) => ({
        default: module.AccountModal,
      })),
    'AccountModal',
  ),
);
const PerformanceMonitor = lazy(
  lazyWithChunkRecovery(
    () =>
      import('../PerformanceMonitor').then((module) => ({
        default: module.PerformanceMonitor,
      })),
    'PerformanceMonitor',
  ),
);
const DailyCheckin = lazy(
  lazyWithChunkRecovery(
    () =>
      import('../DailyCheckin').then((module) => ({
        default: module.DailyCheckin,
      })),
    'DailyCheckin',
  ),
);
const DailyCheckinDemo = lazy(
  lazyWithChunkRecovery(
    () =>
      import('../DailyCheckinDemo').then((module) => ({
        default: module.DailyCheckinDemo,
      })),
    'DailyCheckinDemo',
  ),
);

const CheckinPlaceholder = () => (
  <div className="mx-auto h-24 max-w-2xl animate-pulse rounded-2xl bg-gray-100 dark:bg-slate-800" />
);

type DashboardViewProps = DashboardProps & DashboardController;

export function DashboardView({
  chains,
  timelineChains = chains,
  scheduledSessions,
  chainsRevision: _chainsRevision,
  dailyPlans,
  isLoading = false,
  onCreateChain,
  onCreateChainForToday,
  onCreateTaskGroup: _onCreateTaskGroup,
  onOpenRSIP,
  onStartChain,
  onAddPlanUnits,
  onRemovePlanUnits,
  onRemovePlanItem,
  onUpdatePlanItemNote,
  onStartPlanItem,
  onScheduleChain,
  onViewChainDetail,
  onCancelScheduledSession,
  onCompleteBooking,
  onDeleteChain,
  onArchiveChain,
  onUnarchiveChain,
  onImportChains: _onImportChains,
  onRestoreChains: _onRestoreChains,
  onPermanentDeleteChains: _onPermanentDeleteChains,
  history,
  rsipNodes,
  rsipMeta,
  rsipGroups,
  rsipPolicyLibrary,
  rsipRunHistory,
  rsipExecutionRecords,
  rsipTaskLinks,
  userPreferences,
  t,
  tr,
  language,
  topLevelChains,
  recycleBinCount,
  canUseCheckin,
  showImportExport,
  showRecycleBin,
  showAccountModal,
  showPerformanceMonitor,
  getScheduledSession,
  handleImport,
  handleRestore,
  handlePermanentDelete,
  showImportExportModal,
  hideImportExportModal,
  showRecycleBinModal,
  hideRecycleBinModal,
  showAccount,
  hideAccount,
  togglePerformanceMonitor,
}: DashboardViewProps) {
  const [selectedTimelineDate, setSelectedTimelineDate] = useState<
    string | undefined
  >(undefined);
  const [showBookingModal, setShowBookingModal] = useState(false);
  const [bookingStats, setBookingStats] = useState(() =>
    getGlobalBookingStats(),
  );
  useEffect(() => {
    return subscribeGlobalBookingStats(setBookingStats);
  }, []);
  const hasActiveBooking = scheduledSessions.length > 0;
  const [pendingStart, setPendingStart] = useState<{
    chainId: string;
    planItemId?: string;
  } | null>(null);
  const pendingChain = pendingStart
    ? chains.find((chain) => chain.id === pendingStart.chainId)
    : null;
  const pendingPlanItem = pendingStart?.planItemId
    ? dailyPlans
        .flatMap((plan) => plan.items)
        .find((item) => item.id === pendingStart.planItemId)
    : undefined;

  const confirmStart = () => {
    if (!pendingStart) return;
    const request = pendingStart;
    setPendingStart(null);
    if (request.planItemId) {
      void onStartPlanItem(request.chainId, request.planItemId);
      return;
    }
    onStartChain(request.chainId);
  };

  return (
    <div className="bg-background min-h-screen p-4 md:p-6">
      <div className="mx-auto max-w-7xl">
        <DashboardTopBar
          settingsTitle={t('settings.title')}
          settingsButtonText={t('settings.button')}
          onShowAccountModal={showAccount}
        />
        <DashboardHero
          language={language}
          nextStepLabel={t('dashboard.hero.nextStep')}
          tr={tr}
        />

        <div className="mb-10 animate-fade-in">
          <Suspense fallback={<CheckinPlaceholder />}>
            {canUseCheckin ? (
              <DailyCheckin
                className="mx-auto max-w-5xl"
                history={history}
                dailyPlans={dailyPlans}
                chains={chains}
                selectedTimelineDate={selectedTimelineDate}
                onSelectTimelineDate={setSelectedTimelineDate}
                onAddPlanUnits={onAddPlanUnits}
                onRemovePlanUnits={onRemovePlanUnits}
                onRemovePlanItem={onRemovePlanItem}
                onUpdatePlanItemNote={onUpdatePlanItemNote}
                onCreateChainForToday={onCreateChainForToday}
              />
            ) : (
              <DailyCheckinDemo className="mx-auto max-w-2xl" />
            )}
          </Suspense>
        </div>

        {!isLoading && chains.length > 0 && (
          <div
            data-testid="global-booking-bar"
            className="mx-auto mb-8 flex max-w-5xl flex-wrap items-center justify-between gap-3 rounded-2xl border border-gray-200/80 bg-white/95 px-5 py-3.5 shadow-sm dark:border-slate-800 dark:bg-slate-900/90"
          >
            <div className="flex min-w-0 items-center gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-400">
                <CalendarClock size={18} aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-chinese text-sm font-semibold text-gray-900 dark:text-slate-100">
                    {tr('全局预约启动', 'Global Booking')}
                  </span>
                  {bookingStats.currentStreak > 0 && (
                    <span className="rounded-full bg-indigo-50 px-2 py-0.5 font-mono text-xs font-semibold text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-300">
                      {tr(
                        `连续守约 #${bookingStats.currentStreak}`,
                        `Streak #${bookingStats.currentStreak}`,
                      )}
                    </span>
                  )}
                  {bookingStats.totalSuccesses + bookingStats.totalFailures >
                    0 && (
                    <span className="rounded-full bg-gray-100 px-2 py-0.5 font-mono text-xs text-gray-600 dark:bg-slate-800 dark:text-slate-300">
                      {tr(
                        `守约 ${bookingStats.totalSuccesses} · 失约 ${bookingStats.totalFailures}`,
                        `Kept ${bookingStats.totalSuccesses} · Missed ${bookingStats.totalFailures}`,
                      )}
                    </span>
                  )}
                </div>
                <p className="font-chinese text-xs text-gray-500 dark:text-slate-400">
                  {hasActiveBooking
                    ? tr(
                        '当前已有预约倒计时进行中，请在页面顶部及时开始任务。',
                        'A booking countdown is active at the top of the screen.',
                      )
                    : tr(
                        '启动有阻力时，先预约一个任务和缓冲时间，倒计时结束前（含 30 秒缓冲）点开始即可。',
                        'Feeling resistance? Book a task with a short prep timer and start before the 30s grace window ends.',
                      )}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setShowBookingModal(true)}
              data-testid="global-booking-trigger"
              className="focus-ring flex shrink-0 items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 font-chinese text-xs font-semibold text-white shadow-sm transition-colors hover:bg-indigo-700"
            >
              <CalendarClock size={15} aria-hidden="true" />
              <span>
                {hasActiveBooking
                  ? tr('更换预约任务', 'Change Booked Task')
                  : tr('预约任务', 'Book a Task')}
              </span>
            </button>
          </div>
        )}

        <TodayPlanSection
          plans={dailyPlans}
          chains={chains}
          timelineChains={timelineChains}
          history={history}
          selectedTimelineDate={selectedTimelineDate}
          onSelectTimelineDate={setSelectedTimelineDate}
          onAddUnits={onAddPlanUnits}
          onRemoveUnits={onRemovePlanUnits}
          onRemovePlanItem={onRemovePlanItem}
          onUpdatePlanItemNote={onUpdatePlanItemNote}
          onCreateChainForToday={onCreateChainForToday}
          onStartItem={(chainId, itemId) => {
            setPendingStart({ chainId, planItemId: itemId });
            return Promise.resolve();
          }}
          tr={tr}
        />

        {isLoading && (
          <div className="animate-slide-up py-6">
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
              <ChainCardSkeleton />
              <ChainCardSkeleton />
              <ChainCardSkeleton />
            </div>
          </div>
        )}

        {!isLoading && chains.length === 0 && (
          <DashboardEmptyState
            onCreateChain={onCreateChain}
            onShowImportExport={showImportExportModal}
            onOpenRSIP={onOpenRSIP}
            tr={tr}
          />
        )}

        {!isLoading && chains.length !== 0 && (
          <>
            <DashboardRecommendSection
              chains={topLevelChains}
              onStartChain={(chainId) => setPendingStart({ chainId })}
              tr={tr}
            />
            <DashboardChainsSection
              topLevelChains={topLevelChains}
              archivedChains={timelineChains.filter(
                (chain) =>
                  chain.type !== 'group' &&
                  Boolean(chain.goalCompletedAt) &&
                  chain.deletedAt == null,
              )}
              recycleBinCount={recycleBinCount}
              getScheduledSession={getScheduledSession}
              onStartChain={(chainId) => setPendingStart({ chainId })}
              onScheduleChain={onScheduleChain}
              onViewChainDetail={onViewChainDetail}
              onCancelScheduledSession={onCancelScheduledSession}
              onCompleteBooking={onCompleteBooking}
              onArchiveChain={
                onArchiveChain
                  ? (chainId) => void onArchiveChain(chainId)
                  : undefined
              }
              onUnarchiveChain={
                onUnarchiveChain
                  ? (chainId) => void onUnarchiveChain(chainId)
                  : undefined
              }
              onAddToToday={(chainId) => void onAddPlanUnits(chainId, 1)}
              onDeleteChain={onDeleteChain}
              onShowRecycleBin={showRecycleBinModal}
              onShowImportExport={showImportExportModal}
              onOpenRSIP={onOpenRSIP}
              onCreateChain={onCreateChain}
              tr={tr}
            />
          </>
        )}
      </div>

      {showImportExport && (
        <Suspense fallback={null}>
          <ImportExportModal
            chains={chains}
            history={history}
            rsipNodes={rsipNodes}
            rsipMeta={rsipMeta}
            rsipGroups={rsipGroups}
            rsipPolicyLibrary={rsipPolicyLibrary}
            rsipRunHistory={rsipRunHistory}
            rsipExecutionRecords={rsipExecutionRecords}
            rsipTaskLinks={rsipTaskLinks}
            userPreferences={userPreferences}
            onImport={handleImport}
            onClose={hideImportExportModal}
          />
        </Suspense>
      )}

      {pendingStart && pendingChain && (
        <DialogShell
          titleId="start-task-confirm-title"
          descriptionId="start-task-confirm-description"
          role="alertdialog"
          onClose={() => setPendingStart(null)}
          className="w-full max-w-md rounded-3xl border border-gray-200 bg-white p-6 shadow-2xl dark:border-slate-600 dark:bg-slate-800"
        >
          <h2
            id="start-task-confirm-title"
            className="font-chinese text-xl font-bold text-gray-950 dark:text-slate-100"
          >
            {tr('确认开启任务？', 'Start this task?')}
          </h2>
          <p
            id="start-task-confirm-description"
            className="mt-3 font-chinese text-gray-600 dark:text-slate-300"
          >
            {tr('即将开启：', 'About to start: ')}
            <span className="font-semibold text-gray-950 dark:text-white">
              {pendingChain.name}
            </span>
          </p>
          {pendingPlanItem?.note && (
            <p className="mt-2 rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
              {tr('今日备注：', "Today's note: ")}
              {pendingPlanItem.note}
            </p>
          )}
          <p className="mt-2 text-sm text-gray-500 dark:text-slate-400">
            {tr(
              '确认后将进入该任务的专注流程。',
              'Confirming opens this task’s focus session.',
            )}
          </p>
          <div className="mt-6 flex justify-end gap-3">
            <button
              type="button"
              data-dialog-initial-focus
              onClick={() => setPendingStart(null)}
              className="rounded-xl bg-gray-100 px-4 py-2.5 font-chinese font-medium text-gray-700 transition hover:bg-gray-200 dark:bg-slate-700 dark:text-slate-100 dark:hover:bg-slate-600"
            >
              {tr('取消', 'Cancel')}
            </button>
            <button
              type="button"
              onClick={confirmStart}
              className="rounded-xl bg-primary-600 px-4 py-2.5 font-chinese font-medium text-white transition hover:bg-primary-700"
            >
              {tr('确认开启', 'Start task')}
            </button>
          </div>
        </DialogShell>
      )}
      <GlobalBookingModal
        isOpen={showBookingModal}
        onClose={() => setShowBookingModal(false)}
        chains={chains}
        dailyPlans={dailyPlans}
        defaultDurationMinutes={bookingStats.defaultDurationMinutes}
        onConfirmBooking={(chainId, options) => {
          onScheduleChain(chainId, options);
        }}
        tr={tr}
      />

      {showRecycleBin && (
        <Suspense fallback={null}>
          <RecycleBinModal
            isOpen
            onClose={hideRecycleBinModal}
            onRestore={handleRestore}
            onPermanentDelete={handlePermanentDelete}
          />
        </Suspense>
      )}
      {showAccountModal && (
        <Suspense fallback={null}>
          <AccountModal isOpen onClose={hideAccount} />
        </Suspense>
      )}
      {isDev && (
        <Suspense fallback={null}>
          <PerformanceMonitor
            isVisible={showPerformanceMonitor}
            onToggle={togglePerformanceMonitor}
          />
        </Suspense>
      )}
    </div>
  );
}
