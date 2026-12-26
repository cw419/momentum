import React from 'react';
import { RotateCw } from 'lucide-react';

export const TaskCompletionDialogFooter: React.FC<{
  tr: (zh: string, en: string) => string;
  disableComplete: boolean;
  remainingPlanUnitsForChain?: number;
  onCancel: () => void;
  onSubmit: () => void;
  onSubmitAndContinue?: () => void;
}> = ({
  tr,
  disableComplete,
  remainingPlanUnitsForChain = 0,
  onCancel,
  onSubmit,
  onSubmitAndContinue,
}) => {
  return (
    <div className="flex-shrink-0 border-t border-gray-200 bg-gray-50 p-6 dark:border-gray-700 dark:bg-gray-700/50">
      <div className="flex flex-wrap items-center justify-end gap-3">
        <button
          type="button"
          onClick={onCancel}
          aria-label={tr('取消', 'Cancel')}
          className="px-4 py-2 text-gray-600 transition-colors hover:text-gray-800 dark:text-gray-400 dark:hover:text-gray-200"
        >
          {tr('取消', 'Cancel')}
        </button>
        <button
          type="button"
          onClick={onSubmit}
          disabled={disableComplete}
          aria-label={tr('完成任务', 'Complete task')}
          className="rounded-xl bg-green-600 px-5 py-2 text-white transition-colors hover:bg-green-700 disabled:cursor-not-allowed disabled:bg-gray-300"
        >
          {tr('完成任务', 'Complete')}
        </button>
        {onSubmitAndContinue && (
          <button
            type="button"
            onClick={onSubmitAndContinue}
            disabled={disableComplete}
            aria-label={tr('完成并再来一轮', 'Complete and start next round')}
            title={tr(
              '快捷键：⌘/Ctrl + Shift + Enter',
              'Shortcut: Cmd/Ctrl + Shift + Enter',
            )}
            className="inline-flex items-center gap-1.5 rounded-xl bg-primary-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-primary-700 disabled:cursor-not-allowed disabled:bg-gray-300"
          >
            <RotateCw className="h-4 w-4" aria-hidden="true" />
            <span>{tr('完成并再来一轮', 'Complete & Next')}</span>
            {remainingPlanUnitsForChain > 0 && (
              <span className="rounded-full bg-white/20 px-1.5 py-0.5 text-[11px]">
                {tr(
                  `剩余 ${remainingPlanUnitsForChain}`,
                  `${remainingPlanUnitsForChain} left`,
                )}
              </span>
            )}
            <kbd className="hidden rounded bg-white/15 px-1.5 py-0.5 text-[10px] font-normal sm:inline">
              ⌘⇧↵
            </kbd>
          </button>
        )}
      </div>
    </div>
  );
};
