import { useEffect, useMemo, useState } from 'react';
import type {
  ActiveSession,
  Chain,
  ExceptionRule,
  PauseOptions,
  SessionContext,
} from '../../types';
import { useStorage } from '../../storage/useStorage';
import {
  clearSessionFocusNote,
  getSessionFocusKey,
  getSessionFocusNote,
  setSessionFocusNote,
} from '../../utils/local-preferences/sessionFocusNote';
import { useAutoResume } from './hooks/useAutoResume';
import { useExceptionRuleFlow } from './hooks/useExceptionRuleFlow';
import { useFocusTimers } from './hooks/useFocusTimers';
import { useFullscreen } from './hooks/useFullscreen';
import { FocusModeView } from './FocusModeView';
import { useI18n } from '../../i18n';
import { isSessionForwardTimer } from '../../utils/taskDuration';

interface FocusModeProps {
  session: ActiveSession;
  chain: Chain;
  remainingPlanUnitsForChain?: number;
  onComplete: (description?: string, notes?: string) => void;
  onCompleteAndContinue?: (description?: string, notes?: string) => void;
  onInterrupt: (reason?: string) => void;
  onPause: (duration?: number) => void;
  onResume: () => void;
  onReturnToWorkspace: () => void;
  onRuleUsed?: (
    rule: ExceptionRule,
    actionType: 'pause' | 'early_completion',
    pauseOptions?: PauseOptions,
  ) => void;
}

export function FocusMode({
  session,
  chain,
  remainingPlanUnitsForChain = 0,
  onComplete,
  onCompleteAndContinue,
  onInterrupt,
  onPause,
  onResume,
  onReturnToWorkspace,
  onRuleUsed,
}: FocusModeProps) {
  const { tr } = useI18n();
  const storage = useStorage();
  const isDurationless =
    isSessionForwardTimer(session, chain) || session.duration === 0;

  const [showCompletionDialog, setShowCompletionDialog] = useState(false);
  const [showEarlyCompleteConfirm, setShowEarlyCompleteConfirm] =
    useState(false);
  const [showInterruptDialog, setShowInterruptDialog] = useState(false);
  const sessionFocusKey = getSessionFocusKey(session);
  const [focusNote, setFocusNote] = useState(() =>
    getSessionFocusNote(sessionFocusKey),
  );

  useEffect(() => {
    setFocusNote(getSessionFocusNote(sessionFocusKey));
  }, [sessionFocusKey]);

  const handleFocusNoteChange = (nextNote: string) => {
    setFocusNote(nextNote);
    setSessionFocusNote(sessionFocusKey, nextNote);
  };

  const {
    autoResumeAt,
    resumeCountdown,
    elapsedPauseTime,
    scheduleAutoResume,
    clearAutoResumeSchedule,
  } = useAutoResume({
    storage,
    session,
    onResume,
  });

  const {
    timeRemaining,
    forwardElapsedSeconds,
    lastCompletionTime,
    hasReachedMinimum,
    minimumCountdown,
    hasTimeExpired,
  } = useFocusTimers({
    session,
    chain,
    isDurationless,
    storage,
    onTimeUp: () => setShowCompletionDialog(true),
  });

  const elapsedSeconds = isDurationless
    ? forwardElapsedSeconds
    : session.duration * 60 - timeRemaining;
  const progress = isDurationless
    ? 100
    : ((session.duration * 60 - timeRemaining) / (session.duration * 60)) * 100;

  const sessionContext = useMemo<SessionContext>(() => {
    const sessionId = `${session.chainId}_${session.startedAt.getTime()}`;
    return {
      sessionId,
      chainId: session.chainId,
      chainName: chain.name,
      startedAt: session.startedAt,
      elapsedTime: elapsedSeconds,
      remainingTime: isDurationless ? undefined : timeRemaining,
      isDurationless,
    };
  }, [
    chain.name,
    elapsedSeconds,
    isDurationless,
    session.chainId,
    session.startedAt,
    timeRemaining,
  ]);

  const exceptionRuleFlow = useExceptionRuleFlow({
    sessionContext,
    onPause,
    onRuleUsed,
    scheduleAutoResume,
    clearAutoResumeSchedule,
    onRequestCompletionDialog: () => setShowCompletionDialog(true),
  });

  const { isFullscreen, enterFullscreen, exitFullscreen } = useFullscreen();

  const earlyCompleteThresholdSeconds = isDurationless
    ? 0
    : Math.min(15 * 60, Math.floor((session.duration * 60) / 2));

  const handleEarlyCompleteClick = () => {
    if (hasTimeExpired || isDurationless) {
      setShowCompletionDialog(true);
      return;
    }
    if (elapsedSeconds < earlyCompleteThresholdSeconds) {
      setShowEarlyCompleteConfirm(true);
      return;
    }
    setShowCompletionDialog(true);
  };

  const handleConfirmEarlyComplete = () => {
    setShowEarlyCompleteConfirm(false);
    setShowCompletionDialog(true);
  };

  const handleDirectComplete = (description?: string, notes?: string) => {
    setShowCompletionDialog(false);
    clearSessionFocusNote(sessionFocusKey);
    onComplete(description, notes);
  };

  const handleDirectCompleteAndContinue = onCompleteAndContinue
    ? (description?: string, notes?: string) => {
        setShowCompletionDialog(false);
        clearSessionFocusNote(sessionFocusKey);
        onCompleteAndContinue(description, notes);
      }
    : undefined;

  const handleConfirmInterrupt = () => {
    setShowInterruptDialog(false);
    clearSessionFocusNote(sessionFocusKey);
    onInterrupt(tr('用户主动中断', 'User interrupted'));
  };

  const handleResumeNow = () => {
    clearAutoResumeSchedule();
    onResume();
  };

  return (
    <FocusModeView
      session={session}
      chain={chain}
      isDurationless={isDurationless}
      timeRemaining={timeRemaining}
      elapsedSeconds={elapsedSeconds}
      progress={progress}
      lastCompletionTime={lastCompletionTime}
      hasReachedMinimum={hasReachedMinimum}
      minimumCountdown={minimumCountdown}
      hasTimeExpired={hasTimeExpired}
      isFullscreen={isFullscreen}
      onEnterFullscreen={enterFullscreen}
      onExitFullscreen={exitFullscreen}
      onReturnToWorkspace={onReturnToWorkspace}
      onPauseClick={exceptionRuleFlow.openPauseSelection}
      onEarlyCompleteClick={handleEarlyCompleteClick}
      onInterruptClick={() => setShowInterruptDialog(true)}
      showRuleSelection={exceptionRuleFlow.showRuleSelection}
      pendingActionType={exceptionRuleFlow.pendingActionType}
      sessionContext={sessionContext}
      onRuleSelected={exceptionRuleFlow.handleRuleSelected}
      onCreateNewRule={exceptionRuleFlow.handleCreateNewRule}
      onRuleSelectionCancel={exceptionRuleFlow.handleRuleSelectionCancel}
      showCompletionDialog={showCompletionDialog}
      showEarlyCompleteConfirm={showEarlyCompleteConfirm}
      earlyCompleteThresholdMinutes={Math.max(
        1,
        Math.round(earlyCompleteThresholdSeconds / 60),
      )}
      onCancelEarlyCompleteConfirm={() => setShowEarlyCompleteConfirm(false)}
      onConfirmEarlyComplete={handleConfirmEarlyComplete}
      focusNote={focusNote}
      onFocusNoteChange={handleFocusNoteChange}
      remainingPlanUnitsForChain={remainingPlanUnitsForChain}
      onDirectComplete={handleDirectComplete}
      onCompleteAndContinue={handleDirectCompleteAndContinue}
      onCompletionCancel={() => setShowCompletionDialog(false)}
      showInterruptDialog={showInterruptDialog}
      onCancelInterrupt={() => setShowInterruptDialog(false)}
      onConfirmInterrupt={handleConfirmInterrupt}
      autoResumeAt={autoResumeAt}
      resumeCountdown={resumeCountdown}
      elapsedPauseTime={elapsedPauseTime}
      onResumeNow={handleResumeNow}
      onCancelAutoResume={clearAutoResumeSchedule}
    />
  );
}
