import { lazy, Suspense, useEffect, useState } from 'react';
import { isDev } from '../../utils/env';
import { lazyWithChunkRecovery } from '../../utils/lazyWithChunkRecovery';
import {
  getGlobalBookingStats,
  subscribeGlobalBookingStats,
} from '../../utils/local-preferences/bookingPreferences';
import {
  getLastCompletionNote,
  setPendingStartFocusNote,
} from '../../utils/local-preferences/sessionFocusNote';
import { GlobalBookingModal } from '../booking/GlobalBookingModal';
import { ChainCardSkeleton } from './ChainCardSkeleton';
import { DashboardChainsSection } from './DashboardChainsSection';
import { DashboardEmptyState } from './DashboardEmptyState';
import { DashboardHero } from './DashboardHero';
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
  const [pendingFocusNote, setPendingFocusNote] = useState('');
  const pendingChain = pendingStart
    ? chains.find((chain) => chain.id === pendingStart.chainId)
    : null;
  const pendingPlanItem = pendingStart?.planItemId
    ? dailyPlans
        .flatMap((plan) => plan.items)
        .find((item) => item.id === pendingStart.planItemId)
    : undefined;
  const pendingLastProgress = pendingChain
    ? getLastCompletionNote(history, pendingChain.id)
    : undefined;

  useEffect(() => {
    if (pendingStart) {
      setPendingFocusNote(pendingPlanItem?.note ?? '');
    } else {
      setPendingFocusNote('');
    }
  }, [pendingStart, pendingPlanItem?.note]);

  const confirmStart = () => {
    if (!pendingStart) return;
    const request = pendingStart;
    const trimmedNote = pendingFocusNote.trim();
    setPendingStart(null);
    setPendingStartFocusNote(request.chainId, trimmedNote);
    if (
      request.planItemId &&
      onUpdatePlanItemNote &&
      trimmedNote !== (pendingPlanItem?.note ?? '').trim()
    ) {
      void onUpdatePlanItemNote(request.planItemId, trimmedNote);
    }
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
          canBook={!isLoading && chains.length > 0}
          hasActiveBooking={hasActiveBooking}
          bookingStreak={bookingStats.currentStreak}
          onOpenBooking={() => setShowBookingModal(true)}
          tr={tr}
        />
        <DashboardHero
          language={language}
          nextStepLabel={t('dashboard.hero.nextStep')}
          tr={tr}
        />

        <div className="mb-6 animate-fade-in">
          <Suspense fallback={<CheckinPlaceholder />}>
            {canUseCheckin ? (
              <DailyCheckin
                className="w-full"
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
          {pendingLastProgress && (
            <p className="mt-3 rounded-xl border border-[#E5E2DA] bg-[#F3F1EC] px-3 py-2 text-xs text-stone-600 dark:border-[#33312D] dark:bg-[#22211E] dark:text-stone-300">
              <span className="font-semibold text-stone-700 dark:text-stone-200">
                {tr('上次推进：', 'Last progress: ')}
              </span>
              {pendingLastProgress}
            </p>
          )}
          <div className="mt-3">
            <input
              type="text"
              value={pendingFocusNote}
              onChange={(event) => setPendingFocusNote(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter') {
                  event.preventDefault();
                  confirmStart();
                }
              }}
              aria-label={tr(
                '本轮具体目标（可选）',
                'Session focus (optional)',
              )}
              placeholder={tr(
                '本轮具体推进什么？（可选，直接回车开始）',
                'What will you focus on? (optional, Enter to start)',
              )}
              className="w-full rounded-xl border border-[#DCD8CF] bg-[#FDFCFA] px-3.5 py-2.5 text-sm text-stone-800 placeholder:text-stone-400 focus:border-indigo-400 focus:outline-none dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100 dark:placeholder:text-slate-500"
            />
          </div>
          <p className="mt-2.5 text-xs text-gray-500 dark:text-slate-400">
            {tr(
              '写下的目标会在专注中显示，并在完成时自动预填，也可在专注过程中随时补充。',
              'Shown during focus and pre-filled on completion. You can also edit it anytime while focusing.',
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
