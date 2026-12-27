import type {
  ExceptionRule,
  ExceptionRuleType,
  PauseOptions,
  SessionContext,
} from '../../types';
import { RuleSelectionDialog } from '../RuleSelectionDialog';
import { TaskCompletionDialog } from '../TaskCompletionDialog';
import { UserFeedbackDisplay } from '../UserFeedbackDisplay';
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
  initialCompletionDescription,
  remainingPlanUnitsForChain = 0,
  onDirectComplete,
  onCompleteAndContinue,
  onCompletionCancel,
  showInterruptDialog,
  onCancelInterrupt,
  onConfirmInterrupt,
}: FocusModeDialogsProps) {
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
