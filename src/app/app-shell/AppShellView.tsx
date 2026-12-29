import { Suspense, useEffect, useState } from 'react';
import { ActiveSessionBar } from '../../components/ActiveSessionBar';
import { BookingExpiredBanner } from '../../components/booking/BookingExpiredBanner';
import { GlobalBookingBanner } from '../../components/booking/GlobalBookingBanner';
import { Dashboard } from '../../components/Dashboard';
import { useI18n } from '../../i18n';
import { fireAndForget as runAsync } from '../../utils/fireAndForget';
import { getTodayPlan } from '../../utils/dailyPlans';
import {
  acknowledgePendingExpiredBooking,
  getBookedPlanItemId,
  getGlobalBookingStats,
  getPendingExpiredBooking,
  setBookingSoundEnabled,
  subscribeGlobalBookingStats,
  subscribePendingExpiredBooking,
} from '../../utils/local-preferences/bookingPreferences';
import { AppShellProfiler } from './AppShellProfiler';
import { LoadingFallback } from './LoadingFallback';
import type { AppShellViewProps } from './types';
import {
  AuxiliaryJudgment,
  BettingModal,
  ChainDetail,
  ChainEditor,
  FocusMode,
  GroupView,
  RSIPView,
  TaskGroupEditor,
} from './lazyViews';

export function AppShellView({
  app,
  dashboard,
  rsip,
  session,
}: AppShellViewProps) {
  const { tr } = useI18n();
  const [bookingStats, setBookingStats] = useState(() =>
    getGlobalBookingStats(),
  );
  const [pendingExpiredBooking, setPendingExpiredBooking] = useState(() =>
    getPendingExpiredBooking(),
  );

  useEffect(() => {
    const unsubStats = subscribeGlobalBookingStats(setBookingStats);
    const unsubExpired = subscribePendingExpiredBooking(
      setPendingExpiredBooking,
    );
    return () => {
      unsubStats();
      unsubExpired();
    };
  }, []);

  const activeBooking =
    !session.activeSession && dashboard.scheduledSessions.length > 0
      ? dashboard.scheduledSessions[0]
      : null;
  const bookedChain = activeBooking
    ? (dashboard.chains.find((chain) => chain.id === activeBooking.chainId) ??
      null)
    : null;
  const todayPlan = getTodayPlan(dashboard.dailyPlans ?? []);
  const bookedPlanItem = activeBooking
    ? (() => {
        const storedItemId = getBookedPlanItemId(activeBooking.chainId);
        if (storedItemId && todayPlan) {
          const exact = todayPlan.items.find(
            (item) => item.id === storedItemId && item.status === 'pending',
          );
          if (exact) return exact;
        }
        return todayPlan?.items.find(
          (item) =>
            item.chainId === activeBooking.chainId && item.status === 'pending',
        );
      })()
    : undefined;

  const handleStartBookedTask = () => {
    if (!activeBooking) return;
    if (bookedPlanItem) {
      runAsync(
        dashboard.startPlanItem(activeBooking.chainId, bookedPlanItem.id),
      );
      return;
    }
    runAsync(dashboard.handleStartChain(activeBooking.chainId));
  };

  const renderAuxiliaryJudgment = () => {
    const auxiliaryJudgmentChain = session.auxiliaryJudgmentChain;
    if (!auxiliaryJudgmentChain) return null;

    return (
      <Suspense fallback={null}>
        <AuxiliaryJudgment
          chain={auxiliaryJudgmentChain}
          onJudgmentFailure={() =>
            session.handleAuxiliaryJudgmentFailure(auxiliaryJudgmentChain.id)
          }
          onJudgmentAllow={(exceptionRule) =>
            session.handleAuxiliaryJudgmentAllow(
              auxiliaryJudgmentChain.id,
              exceptionRule,
            )
          }
          onCancel={session.clearAuxiliaryJudgment}
        />
      </Suspense>
    );
  };

  const renderCurrentView = () => {
    if (!app.isInitialized) {
      return (
        <div className="bg-background flex min-h-screen items-center justify-center">
          <div className="text-center">
            <div className="gradient-primary mx-auto mb-6 flex h-16 w-16 items-center justify-center rounded-3xl shadow-xl">
              <div className="h-5 w-5 animate-spin rounded-full border-2 border-white/30 border-t-white"></div>
            </div>
            <h2 className="mb-2 font-chinese text-2xl font-bold text-gray-900 dark:text-slate-100">
              {tr('正在初始化…', 'Initializing…')}
            </h2>
            <p className="font-mono text-sm text-gray-600 dark:text-slate-400">
              {tr('正在初始化应用', 'INITIALIZING APPLICATION')}
            </p>
          </div>
        </div>
      );
    }

    const editorProps = {
      chain: dashboard.editingChain ?? undefined,
      isEditing: !!dashboard.editingChain,
      isActiveSession: Boolean(
        dashboard.editingChain &&
        session.activeSession &&
        dashboard.editingChain.id === session.activeSession.chainId,
      ),
      initialParentId: dashboard.editorParentId ?? undefined,
      onSave: dashboard.handleSaveChain,
      onCancel: dashboard.handleBackToDashboard,
      rsipNodes: rsip.nodes,
      rsipTaskLinks: rsip.taskLinks,
      onUpsertRSIPTaskLinks: rsip.upsertTaskLinks,
    };

    switch (app.currentView) {
      case 'editor':
        return (
          <Suspense fallback={<LoadingFallback />}>
            <ChainEditor {...editorProps} />
            {renderAuxiliaryJudgment()}
          </Suspense>
        );

      case 'taskgroup-editor':
        return (
          <Suspense fallback={<LoadingFallback />}>
            <TaskGroupEditor {...editorProps} />
          </Suspense>
        );

      case 'focus':
        if (!session.activeSession || !session.activeChain) return null;

        return (
          <Suspense fallback={<LoadingFallback />}>
            <AppShellProfiler id="focus-view">
              <FocusMode
                session={session.activeSession}
                chain={session.activeChain}
                remainingPlanUnitsForChain={session.remainingPlanUnitsForChain}
                onComplete={session.handleCompleteSession}
                onCompleteAndContinue={(description, notes) =>
                  runAsync(
                    session.handleCompleteAndContinueSession(
                      description,
                      notes,
                    ),
                  )
                }
                onInterrupt={session.handleInterruptSession}
                onPause={session.handlePauseSession}
                onResume={session.handleResumeSession}
                onReturnToWorkspace={() => app.onNavigateToView('dashboard')}
              />
            </AppShellProfiler>
            {renderAuxiliaryJudgment()}
          </Suspense>
        );

      case 'detail': {
        if (!dashboard.viewingChain) return null;
        const { viewingChain, handleDeleteChain } = dashboard;

        return (
          <Suspense fallback={<LoadingFallback />}>
            <ChainDetail
              chain={viewingChain}
              history={dashboard.completionHistory}
              onBack={dashboard.handleBackToDashboard}
              onEdit={() => dashboard.handleEditChain(viewingChain.id)}
              onDelete={() => runAsync(handleDeleteChain(viewingChain.id))}
              onCompleteGoal={() =>
                runAsync(dashboard.handleCompleteGoalChain(viewingChain.id))
              }
              onUpdateCompletionHistory={dashboard.updateCompletionHistory}
            />
            {renderAuxiliaryJudgment()}
          </Suspense>
        );
      }

      case 'group': {
        if (!dashboard.viewingGroupNode) return null;

        const viewingGroupNode = dashboard.viewingGroupNode;

        return (
          <Suspense fallback={<LoadingFallback />}>
            <GroupView
              group={viewingGroupNode}
              scheduledSessions={dashboard.scheduledSessions}
              availableUnits={dashboard.chains}
              onBack={dashboard.handleBackToDashboard}
              onStartChain={dashboard.handleStartChain}
              onScheduleChain={dashboard.handleScheduleChain}
              onViewDetail={dashboard.handleViewChainDetail}
              onEditChain={dashboard.handleEditChain}
              onDeleteChain={dashboard.handleDeleteChain}
              onAddUnit={() => dashboard.handleCreateChain(viewingGroupNode.id)}
              onImportUnits={dashboard.handleImportUnits}
              onUpdateTaskRepeatCount={dashboard.handleUpdateTaskRepeatCount}
              onReorderUnit={dashboard.handleReorderUnit}
            />
            {renderAuxiliaryJudgment()}
          </Suspense>
        );
      }

      case 'rsip':
        return (
          <Suspense fallback={<LoadingFallback />}>
            <AppShellProfiler id="rsip-view">
              <RSIPView
                nodes={rsip.nodes}
                meta={rsip.meta}
                groups={rsip.groups}
                policyLibrary={rsip.policyLibrary}
                runHistory={rsip.runHistory}
                executionRecords={rsip.executionRecords}
                taskLinks={rsip.taskLinks}
                chains={rsip.chains}
                onBack={rsip.onBack}
                onCreateNodes={rsip.createNodes}
                onSaveNodes={rsip.saveNodes}
                onSaveMeta={rsip.saveMeta}
                onSaveGroups={rsip.saveGroups}
                onSaveTaskLinks={rsip.saveTaskLinks}
                onMarkExecuted={rsip.markExecuted}
                onMarkViolated={rsip.markViolated}
                onReinforceNode={rsip.reinforceNode}
                onRestoreFromLibrary={rsip.restoreFromLibrary}
                onCreateGroup={rsip.createGroup}
                onUpsertTaskLinks={rsip.upsertTaskLinks}
                onGetTaskActions={rsip.getTaskActions}
                onStartChain={rsip.handleStartChain}
                onScheduleChain={rsip.handleScheduleChain}
              />
            </AppShellProfiler>
          </Suspense>
        );

      default:
        return (
          <>
            <AppShellProfiler id="dashboard-view">
              <Dashboard
                chains={dashboard.chains}
                timelineChains={dashboard.timelineChains}
                chainsRevision={dashboard.chainsRevision}
                dailyPlans={dashboard.dailyPlans}
                scheduledSessions={dashboard.scheduledSessions}
                isLoading={app.isLoadingData}
                onCreateChain={dashboard.handleCreateChain}
                onCreateChainForToday={dashboard.handleCreateChainForToday}
                onCreateTaskGroup={dashboard.handleCreateTaskGroup}
                onOpenRSIP={dashboard.openRSIP}
                onStartChain={(chainId, options) =>
                  dashboard.handleStartChain(chainId, undefined, options)
                }
                onAddPlanUnits={dashboard.addUnits}
                onRemovePlanUnits={dashboard.removeUnits}
                onRemovePlanItem={dashboard.removePlanItem}
                onUpdatePlanItemNote={dashboard.updatePlanItemNote}
                onStartPlanItem={dashboard.startPlanItem}
                onScheduleChain={dashboard.handleScheduleChain}
                onViewChainDetail={dashboard.handleViewChainDetail}
                onCancelScheduledSession={
                  dashboard.handleCancelScheduledSession
                }
                onCompleteBooking={dashboard.handleCompleteBooking}
                onDeleteChain={dashboard.handleDeleteChain}
                onArchiveChain={dashboard.handleArchiveChain}
                onUnarchiveChain={dashboard.handleUnarchiveChain}
                onImportChains={dashboard.handleImportChains}
                onRestoreChains={dashboard.handleRestoreChains}
                onPermanentDeleteChains={dashboard.handlePermanentDeleteChains}
                history={dashboard.completionHistory}
                rsipNodes={rsip.nodes}
                rsipMeta={rsip.meta}
                rsipGroups={rsip.groups}
                rsipPolicyLibrary={rsip.policyLibrary}
                rsipRunHistory={rsip.runHistory}
                rsipExecutionRecords={rsip.executionRecords}
                rsipTaskLinks={rsip.taskLinks}
              />
            </AppShellProfiler>
            {renderAuxiliaryJudgment()}
          </>
        );
    }
  };

  return (
    <div>
      <a
        href="#main"
        onClick={() => document.getElementById('main')?.focus()}
        className="focus-ring sr-only z-[200] rounded-xl bg-white/95 px-4 py-2 text-sm font-medium text-gray-900 shadow-lg focus:not-sr-only focus:fixed focus:left-4 focus:top-4 dark:bg-slate-900/90 dark:text-slate-100"
      >
        {tr('跳转到主要内容', 'Skip to main content')}
      </a>

      {app.isInitialized && activeBooking && bookedChain && (
        <GlobalBookingBanner
          scheduledSession={activeBooking}
          chain={bookedChain}
          todayNote={bookedPlanItem?.note}
          globalStreak={bookingStats.currentStreak}
          soundEnabled={bookingStats.soundEnabled}
          onToggleSound={setBookingSoundEnabled}
          onStartBookedTask={handleStartBookedTask}
          onCancelBooking={() =>
            dashboard.handleCancelScheduledSession(activeBooking.chainId)
          }
          onExpireBooking={() =>
            dashboard.handleExpireScheduledSession?.(activeBooking.chainId)
          }
          tr={tr}
        />
      )}

      {app.isInitialized &&
        !activeBooking &&
        !session.activeSession &&
        pendingExpiredBooking && (
          <BookingExpiredBanner
            pendingExpired={pendingExpiredBooking}
            canStartTask={dashboard.chains.some(
              (chain) =>
                chain.id === pendingExpiredBooking.chainId && !chain.deletedAt,
            )}
            onAcknowledge={(reason) => {
              acknowledgePendingExpiredBooking(reason);
            }}
            onAcknowledgeAndStart={(reason) => {
              const targetChainId = pendingExpiredBooking.chainId;
              acknowledgePendingExpiredBooking(reason);
              runAsync(dashboard.handleStartChain(targetChainId));
            }}
            tr={tr}
          />
        )}

      <main id="main" tabIndex={-1}>
        {renderCurrentView()}
      </main>

      {app.currentView !== 'focus' &&
        session.activeSession &&
        session.activeChain && (
          <ActiveSessionBar
            session={session.activeSession}
            chain={session.activeChain}
            onOpenFocus={() => app.onNavigateToView('focus')}
            onPause={session.handlePauseSession}
            onResume={session.handleResumeSession}
            isMobile={false}
          />
        )}

      {session.bettingModal.isOpen && session.bettingModal.sessionId && (
        <Suspense fallback={null}>
          <BettingModal
            isOpen={session.bettingModal.isOpen}
            onClose={session.handleBetCancelled}
            onBetPlaced={session.handleBetPlaced}
            sessionId={session.bettingModal.sessionId}
            chainName={
              session.bettingModal.chainName ?? tr('未知任务', 'Unknown Task')
            }
            taskDuration={session.bettingModal.taskDuration}
          />
        </Suspense>
      )}
    </div>
  );
}
