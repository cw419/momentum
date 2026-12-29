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
import { StartTaskConfirmDialog } from './StartTaskConfirmDialog';
import { TodayPlanSection } from './TodayPlanSection';
import type { StartSessionOptions } from '../../types';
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
  const pendingLastProgress = pendingChain
    ? getLastCompletionNote(history, pendingChain.id)
    : undefined;

  const confirmStart = (trimmedNote: string, options: StartSessionOptions) => {
    if (!pendingStart) return;
    const request = pendingStart;
    setPendingStart(null);
    setPendingStartFocusNote(request.chainId, trimmedNote);
    if (
      request.planItemId &&
      onUpdatePlanItemNote &&
      trimmedNote !== (pendingPlanItem?.note ?? '').trim()
    ) {
      void onUpdatePlanItemNote(request.planItemId, trimmedNote, {
        singleItemOnly: true,
      });
    }
    if (request.planItemId) {
      void onStartPlanItem(request.chainId, request.planItemId, options);
      return;
    }
    onStartChain(request.chainId, options);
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
        <StartTaskConfirmDialog
          chain={pendingChain}
          initialNote={pendingPlanItem?.note ?? ''}
          lastProgress={pendingLastProgress}
          onCancel={() => setPendingStart(null)}
          onConfirm={confirmStart}
          tr={tr}
        />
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
