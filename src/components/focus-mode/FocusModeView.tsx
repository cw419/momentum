import { useEffect, useRef, useState } from 'react';
import type {
  ActiveSession,
  Chain,
  ExceptionRule,
  ExceptionRuleType,
  PauseOptions,
  SessionContext,
} from '../../types';
import { useI18n } from '../../i18n';
import { FocusModeControls } from './FocusModeControls';
import { FocusModeDialogs } from './FocusModeDialogs';
import { FocusSessionHeader } from './FocusSessionHeader';
import { FocusTimerPanel } from './FocusTimerPanel';
import { LongPressInterruptButton } from './LongPressInterruptButton';
import { LayoutDashboard, Pencil, StickyNote } from 'lucide-react';
import { getAutoCompletionAt } from '../../hooks/domains/sessions/useSessionAutoCompletion';

interface FocusModeViewProps {
  session: ActiveSession;
  chain: Chain;
  isDurationless: boolean;
  timeRemaining: number;
  elapsedSeconds: number;
  progress: number;
  lastCompletionTime: number | null;
  hasReachedMinimum: boolean;
  minimumCountdown: number;
  hasTimeExpired: boolean;
  isFullscreen: boolean;
  onEnterFullscreen: () => void;
  onExitFullscreen: () => void;
  onReturnToWorkspace: () => void;
  onPauseClick: () => void;
  onEarlyCompleteClick: () => void;
  onInterruptClick: () => void;
  showRuleSelection: boolean;
  pendingActionType: 'pause' | 'early_completion' | null;
  sessionContext: SessionContext;
  onRuleSelected: (rule: ExceptionRule, pauseOptions?: PauseOptions) => void;
  onCreateNewRule: (name: string, type: ExceptionRuleType) => void;
  onRuleSelectionCancel: () => void;
  showCompletionDialog: boolean;
  showEarlyCompleteConfirm?: boolean;
  earlyCompleteThresholdMinutes?: number;
  onCancelEarlyCompleteConfirm?: () => void;
  onConfirmEarlyComplete?: () => void;
  focusNote?: string;
  onFocusNoteChange?: (note: string) => void;
  remainingPlanUnitsForChain?: number;
  onDirectComplete: (description?: string, notes?: string) => void;
  onCompleteAndContinue?: (description?: string, notes?: string) => void;
  onCompletionCancel: () => void;
  showInterruptDialog: boolean;
  onCancelInterrupt: () => void;
  onConfirmInterrupt: () => void;
  autoResumeAt: number | null;
  resumeCountdown: number;
  elapsedPauseTime: number;
  onResumeNow: () => void;
  onCancelAutoResume: () => void;
}

export function FocusModeView(props: FocusModeViewProps) {
  const { language, tr } = useI18n();
  const { session, chain, focusNote = '', onFocusNoteChange } = props;
  const [isEditingNote, setIsEditingNote] = useState(false);
  const [noteDraft, setNoteDraft] = useState(focusNote);
  const noteInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isEditingNote) {
      noteInputRef.current?.focus();
    }
  }, [isEditingNote]);

  const openNoteEditor = () => {
    setNoteDraft(focusNote);
    setIsEditingNote(true);
  };

  const commitNoteEditor = () => {
    setIsEditingNote(false);
    onFocusNoteChange?.(noteDraft.trim());
  };
  const remainingGraceMinutes =
    props.hasTimeExpired && !props.isDurationless && !session.isPaused
      ? Math.max(
          1,
          Math.ceil(
            (getAutoCompletionAt(session, false).getTime() - Date.now()) /
              60_000,
          ),
        )
      : null;

  return (
    <main
      className={`relative flex min-h-screen items-center justify-center overflow-hidden bg-[var(--surface-canvas)] px-4 py-20 sm:px-6 ${session.isPaused ? 'focus-paused' : 'focus-running'}`}
    >
      <div className="relative z-10 w-full max-w-5xl animate-fade-in pt-14">
        <button
          type="button"
          onClick={props.onReturnToWorkspace}
          className="focus-ring absolute left-0 top-0 flex items-center gap-2 rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm font-medium text-gray-700 shadow-sm transition hover:bg-gray-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
        >
          <LayoutDashboard size={16} aria-hidden="true" />
          {tr('返回工作台', 'Workspace')}
        </button>
        <FocusSessionHeader
          chain={chain}
          language={language}
          isFullscreen={props.isFullscreen}
          onEnterFullscreen={props.onEnterFullscreen}
          onExitFullscreen={props.onExitFullscreen}
          tr={tr}
        />
        {onFocusNoteChange && (
          <div className="mx-auto mb-6 flex max-w-xl justify-center">
            {isEditingNote ? (
              <div className="flex w-full items-center gap-2 rounded-2xl border border-indigo-300 bg-[#FDFCFA] px-4 py-2.5 shadow-sm dark:border-indigo-500/60 dark:bg-[#22211E]">
                <StickyNote
                  size={15}
                  className="shrink-0 text-indigo-500"
                  aria-hidden="true"
                />
                <input
                  ref={noteInputRef}
                  type="text"
                  value={noteDraft}
                  onChange={(event) => setNoteDraft(event.target.value)}
                  onBlur={commitNoteEditor}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter') {
                      event.preventDefault();
                      commitNoteEditor();
                    } else if (event.key === 'Escape') {
                      setIsEditingNote(false);
                    }
                  }}
                  aria-label={tr('本轮具体目标', 'Session focus goal')}
                  placeholder={tr(
                    '写下本轮具体要推进的内容…',
                    'Write what you are focusing on this round…',
                  )}
                  className="min-w-0 flex-1 bg-transparent text-sm text-stone-800 placeholder:text-stone-400 focus:outline-none dark:text-stone-100 dark:placeholder:text-stone-500"
                />
              </div>
            ) : (
              <button
                type="button"
                onClick={openNoteEditor}
                data-testid="focus-session-note-trigger"
                className="group inline-flex max-w-full items-center gap-2 rounded-2xl border border-transparent bg-[#F8F7F4]/90 px-4 py-2 text-sm text-stone-700 transition-colors hover:border-[#DCD8CF] hover:bg-[#FDFCFA] dark:bg-[#1D1C1A]/90 dark:text-stone-200 dark:hover:border-[#3A3833]"
              >
                <StickyNote
                  size={15}
                  className={
                    focusNote
                      ? 'shrink-0 text-indigo-500'
                      : 'shrink-0 text-stone-400'
                  }
                  aria-hidden="true"
                />
                <span className="truncate font-chinese">
                  {focusNote
                    ? tr(`本轮焦点：${focusNote}`, `Focus: ${focusNote}`)
                    : tr(
                        '+ 记下本轮具体目标（随时可写）',
                        '+ Add focus goal for this round',
                      )}
                </span>
                <Pencil
                  size={13}
                  className="shrink-0 text-stone-400 opacity-0 transition-opacity group-hover:opacity-100"
                  aria-hidden="true"
                />
              </button>
            )}
          </div>
        )}
        <FocusTimerPanel
          session={session}
          chain={chain}
          isDurationless={props.isDurationless}
          timeRemaining={props.timeRemaining}
          elapsedSeconds={props.elapsedSeconds}
          progress={props.progress}
          lastCompletionTime={props.lastCompletionTime}
          hasReachedMinimum={props.hasReachedMinimum}
          hasTimeExpired={props.hasTimeExpired}
          minimumCountdown={props.minimumCountdown}
          language={language}
          tr={tr}
        />
        <FocusModeControls
          session={session}
          chain={chain}
          isDurationless={props.isDurationless}
          hasReachedMinimum={props.hasReachedMinimum}
          hasTimeExpired={props.hasTimeExpired}
          onPauseClick={props.onPauseClick}
          onEarlyCompleteClick={props.onEarlyCompleteClick}
          autoResumeAt={props.autoResumeAt}
          resumeCountdown={props.resumeCountdown}
          elapsedPauseTime={props.elapsedPauseTime}
          onResumeNow={props.onResumeNow}
          onCancelAutoResume={props.onCancelAutoResume}
        />
        {remainingGraceMinutes !== null && (
          <p className="mt-4 text-center text-xs text-amber-700 dark:text-amber-300">
            {tr(
              `已超出设定时长，若未手动操作将在 ${remainingGraceMinutes} 分钟后自动完成`,
              `Past planned time — will auto-complete in ${remainingGraceMinutes} min`,
            )}
          </p>
        )}
      </div>
      {!session.isPaused && (
        <LongPressInterruptButton
          label={tr('长按中断', 'Hold to interrupt')}
          onInterrupt={props.onInterruptClick}
        />
      )}
      <FocusModeDialogs
        chainId={chain.id}
        chainName={chain.name}
        isDurationless={props.isDurationless}
        showRuleSelection={props.showRuleSelection}
        pendingActionType={props.pendingActionType}
        sessionContext={props.sessionContext}
        onRuleSelected={props.onRuleSelected}
        onCreateNewRule={props.onCreateNewRule}
        onRuleSelectionCancel={props.onRuleSelectionCancel}
        showCompletionDialog={props.showCompletionDialog}
        showEarlyCompleteConfirm={props.showEarlyCompleteConfirm}
        earlyCompleteElapsedMinutes={Math.max(
          1,
          Math.ceil(props.elapsedSeconds / 60),
        )}
        earlyCompleteThresholdMinutes={props.earlyCompleteThresholdMinutes}
        onCancelEarlyCompleteConfirm={props.onCancelEarlyCompleteConfirm}
        onConfirmEarlyComplete={props.onConfirmEarlyComplete}
        initialCompletionDescription={focusNote}
        remainingPlanUnitsForChain={props.remainingPlanUnitsForChain}
        onDirectComplete={props.onDirectComplete}
        onCompleteAndContinue={props.onCompleteAndContinue}
        onCompletionCancel={props.onCompletionCancel}
        showInterruptDialog={props.showInterruptDialog}
        onCancelInterrupt={props.onCancelInterrupt}
        onConfirmInterrupt={props.onConfirmInterrupt}
      />
    </main>
  );
}
