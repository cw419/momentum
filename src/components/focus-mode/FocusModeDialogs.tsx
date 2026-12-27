import type {
  ExceptionRule,
  ExceptionRuleType,
  PauseOptions,
  SessionContext,
} from '../../types';
import { RuleSelectionDialog } from '../RuleSelectionDialog';
import { TaskCompletionDialog } from '../TaskCompletionDialog';
import { UserFeedbackDisplay } from '../UserFeedbackDisplay';
import { DialogShell } from '../shared/DialogShell';
import { useI18n } from '../../i18n';
import { InterruptConfirmDialog } from './InterruptConfirmDialog';

interface FocusModeDialogsProps {
  chainId: string;
  chainName: string;
  isDurationless: boolean;
  showRuleSelection: boolean;
  pendingActionType: 'pause' | 'early_completion' | null;
  sessionContext: SessionContext;
  onRuleSelected: (rule: ExceptionRule, pauseOptions?: PauseOptions) => void;
  onCreateNewRule: (name: string, type: ExceptionRuleType) => void;
  onRuleSelectionCancel: () => void;
  showCompletionDialog: boolean;
  showEarlyCompleteConfirm?: boolean;
  earlyCompleteElapsedMinutes?: number;
  earlyCompleteThresholdMinutes?: number;
  onCancelEarlyCompleteConfirm?: () => void;
  onConfirmEarlyComplete?: () => void;
  initialCompletionDescription?: string;
  remainingPlanUnitsForChain?: number;
  onDirectComplete: (description?: string, notes?: string) => void;
  onCompleteAndContinue?: (description?: string, notes?: string) => void;
  onCompletionCancel: () => void;
  showInterruptDialog: boolean;
  onCancelInterrupt: () => void;
  onConfirmInterrupt: () => void;
}

export function FocusModeDialogs({
  chainId,
  chainName,
  isDurationless,
  showRuleSelection,
  pendingActionType,
  sessionContext,
  onRuleSelected,
  onCreateNewRule,
  onRuleSelectionCancel,
  showCompletionDialog,
  showEarlyCompleteConfirm = false,
  earlyCompleteElapsedMinutes = 1,
  earlyCompleteThresholdMinutes = 15,
  onCancelEarlyCompleteConfirm,
  onConfirmEarlyComplete,
  initialCompletionDescription,
  remainingPlanUnitsForChain = 0,
  onDirectComplete,
  onCompleteAndContinue,
  onCompletionCancel,
  showInterruptDialog,
  onCancelInterrupt,
  onConfirmInterrupt,
}: FocusModeDialogsProps) {
  const { tr } = useI18n();
  return (
    <>
      {showRuleSelection && pendingActionType && (
        <RuleSelectionDialog
          isOpen
          actionType={pendingActionType}
          sessionContext={sessionContext}
          onRuleSelected={onRuleSelected}
          onCreateNewRule={onCreateNewRule}
          onCancel={onRuleSelectionCancel}
        />
      )}
      {showEarlyCompleteConfirm &&
        onCancelEarlyCompleteConfirm &&
        onConfirmEarlyComplete && (
          <DialogShell
            titleId="early-complete-confirm-title"
            descriptionId="early-complete-confirm-desc"
            role="alertdialog"
            onClose={onCancelEarlyCompleteConfirm}
            className="w-full max-w-md rounded-3xl border border-[#DCD8CF] bg-[#FDFCFA] p-6 shadow-2xl dark:border-[#33312D] dark:bg-[#1D1C1A]"
          >
            <h2
              id="early-complete-confirm-title"
              className="font-chinese text-lg font-bold text-stone-900 dark:text-stone-100"
            >
              {tr(
                '才刚开始不久，确定要提前结束吗？',
                'Just getting started — finish early?',
              )}
            </h2>
            <p
              id="early-complete-confirm-desc"
              className="mt-3 font-chinese text-sm leading-relaxed text-stone-600 dark:text-stone-300"
            >
              {tr(
                `当前已专注 ${earlyCompleteElapsedMinutes} 分钟（尚未达到 ${earlyCompleteThresholdMinutes} 分钟建议专注时长）。如果任务确实已告一段落，可直接按实际耗时记录。`,
                `You’ve focused for ${earlyCompleteElapsedMinutes} min (under the ${earlyCompleteThresholdMinutes} min suggested mark). If the task is genuinely wrapped up, you can still record the actual time.`,
              )}
            </p>
            <div className="mt-6 flex flex-col gap-2.5">
              <button
                type="button"
                data-dialog-initial-focus
                onClick={onCancelEarlyCompleteConfirm}
                className="w-full rounded-xl bg-indigo-600 px-4 py-2.5 font-chinese text-sm font-semibold text-white shadow-sm transition-colors hover:bg-indigo-700"
              >
                {tr('再专注一会儿', 'Keep focusing')}
              </button>
              <button
                type="button"
                onClick={onConfirmEarlyComplete}
                className="w-full rounded-xl border border-[#DCD8CF] bg-[#F8F7F4] px-4 py-2.5 font-chinese text-sm font-medium text-stone-700 transition-colors hover:bg-[#EFECE6] dark:border-[#3A3833] dark:bg-[#262522] dark:text-stone-200 dark:hover:bg-[#33312D]"
              >
                {tr(
                  `已告一段落，直接完成（按 ${earlyCompleteElapsedMinutes} 分钟记录）`,
                  `Wrapped up — complete now (${earlyCompleteElapsedMinutes}m)`,
                )}
              </button>
            </div>
          </DialogShell>
        )}
      <TaskCompletionDialog
        isOpen={showCompletionDialog}
        chainName={chainName}
        chainId={chainId}
        isDurationless={isDurationless}
        initialDescription={initialCompletionDescription}
        remainingPlanUnitsForChain={remainingPlanUnitsForChain}
        onComplete={onDirectComplete}
        onCompleteAndContinue={onCompleteAndContinue}
        onCancel={onCompletionCancel}
      />
      <InterruptConfirmDialog
        isOpen={showInterruptDialog}
        onCancel={onCancelInterrupt}
        onConfirm={onConfirmInterrupt}
      />
      <UserFeedbackDisplay />
    </>
  );
}
