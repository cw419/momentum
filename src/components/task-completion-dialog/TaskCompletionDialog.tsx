import React from 'react';
import { useI18n } from '../../i18n';
import { TaskCompletionDialogFooter } from './components/TaskCompletionDialogFooter';
import { TaskCompletionDialogHeader } from './components/TaskCompletionDialogHeader';
import { TaskDescriptionSection } from './components/TaskDescriptionSection';
import { useTaskCompletionDialog } from './hooks/useTaskCompletionDialog';
import { DialogShell } from '../shared/DialogShell';

interface TaskCompletionDialogProps {
  isOpen: boolean;
  chainName: string;
  chainId: string;
  isDurationless?: boolean;
  initialDescription?: string;
  remainingPlanUnitsForChain?: number;
  onComplete: (description: string, notes?: string) => void;
  onCompleteAndContinue?: (description: string, notes?: string) => void;
  onCancel: () => void;
}

export const TaskCompletionDialog: React.FC<TaskCompletionDialogProps> = ({
  isOpen,
  chainName,
  chainId,
  isDurationless = false,
  initialDescription = '',
  remainingPlanUnitsForChain = 0,
  onComplete,
  onCompleteAndContinue,
  onCancel,
}) => {
  const { tr } = useI18n();

  const {
    description,
    setDescription,
    recentDescriptions,
    showQuickFill,
    descriptionInputRef,
    handleSubmit,
    handleSubmitAndContinue,
    handleCancel,
    toggleQuickFill,
    handleQuickFill,
    handleDescriptionKeyDown,
  } = useTaskCompletionDialog({
    isOpen,
    chainId,
    isDurationless,
    initialDescription,
    onComplete,
    onCompleteAndContinue,
    onCancel,
  });

  if (!isOpen) return null;

  return (
    <DialogShell
      titleId="task-completion-dialog-title"
      onClose={handleCancel}
      initialFocusRef={descriptionInputRef}
      className="flex w-full max-w-lg flex-col overflow-hidden rounded-3xl bg-white shadow-2xl dark:bg-gray-800"
    >
      <TaskCompletionDialogHeader
        chainName={chainName}
        tr={tr}
        onCancel={handleCancel}
      />

      <div className="flex-1 space-y-4 overflow-y-auto p-6">
        <TaskDescriptionSection
          tr={tr}
          isDurationless={isDurationless}
          description={description}
          onDescriptionChange={setDescription}
          onDescriptionKeyDown={handleDescriptionKeyDown}
          descriptionInputRef={descriptionInputRef}
          recentDescriptions={recentDescriptions}
          showQuickFill={showQuickFill}
          onToggleQuickFill={toggleQuickFill}
          onQuickFill={handleQuickFill}
        />
      </div>

      <TaskCompletionDialogFooter
        tr={tr}
        disableComplete={false}
        remainingPlanUnitsForChain={remainingPlanUnitsForChain}
        onCancel={handleCancel}
        onSubmit={handleSubmit}
        onSubmitAndContinue={
          onCompleteAndContinue ? handleSubmitAndContinue : undefined
        }
      />
    </DialogShell>
  );
};
