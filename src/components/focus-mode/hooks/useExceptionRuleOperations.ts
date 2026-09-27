import { useRef } from 'react';
import { ExceptionRuleType } from '../../../types';
import type {
  ExceptionRule,
  PauseOptions,
  SessionContext,
} from '../../../types';
import { exceptionRuleManager } from '../../../services/ExceptionRuleManager';
import { userFeedbackHandler } from '../../../services/UserFeedbackHandler';
import { toError } from '../../../utils/errorHandling';
import { logger } from '../../../utils/logger';

export type PendingActionType = 'pause' | 'early_completion';

export function useExceptionRuleOperations(params: {
  pendingActionType: PendingActionType | null;
  sessionContext: SessionContext;
  onPause: (duration?: number) => void | Promise<void>;
  onRequestCompletionDialog: () => void;
  scheduleAutoResume: (minutes: number) => void;
  clearAutoResumeSchedule: () => void;
  onRuleUsed?: (
    rule: ExceptionRule,
    actionType: PendingActionType,
    pauseOptions?: PauseOptions,
  ) => void;
  finishFlow: () => void;
  tr: (zh: string, en: string) => string;
}) {
  const { pendingActionType, sessionContext, tr } = params;
  const busy = useRef(false);

  function reportError(error: unknown) {
    logger.error(
      'FOCUS_MODE',
      'Rule operation failed',
      undefined,
      toError(error),
    );
    userFeedbackHandler.showWarning(
      tr('操作失败', 'Operation failed'),
      toError(error).message,
    );
  }

  async function applyRule(rule: ExceptionRule, pauseOptions?: PauseOptions) {
    if (!pendingActionType) return;
    const valid = await exceptionRuleManager.validateRuleForAction(
      rule.id,
      pendingActionType,
    );
    if (
      !valid ||
      !rule.isActive ||
      rule.isArchived ||
      (rule.scope === 'chain' && rule.chainId !== sessionContext.chainId)
    ) {
      throw new Error(
        tr(
          '此规则不能用于当前操作',
          'This rule cannot be used for this action',
        ),
      );
    }
    if (pendingActionType === 'pause') {
      await params.onPause(
        pauseOptions?.autoResume ? pauseOptions.duration : undefined,
      );
      if (pauseOptions?.duration && pauseOptions.autoResume) {
        params.scheduleAutoResume(Math.floor(pauseOptions.duration / 60));
      }
    }
    await exceptionRuleManager.useRule(
      rule.id,
      sessionContext,
      pendingActionType,
      pauseOptions,
    );
    params.onRuleUsed?.(rule, pendingActionType, pauseOptions);
    params.finishFlow();
    if (pendingActionType === 'early_completion') {
      params.clearAutoResumeSchedule();
      params.onRequestCompletionDialog();
    } else {
      userFeedbackHandler.showSuccess(tr('已暂停', 'Paused'), rule.name);
    }
  }

  async function handleRuleSelected(
    rule: ExceptionRule,
    pauseOptions?: PauseOptions,
  ): Promise<void> {
    if (busy.current || !pendingActionType) return;
    busy.current = true;
    try {
      await applyRule(rule, pauseOptions);
    } catch (error) {
      reportError(error);
    } finally {
      busy.current = false;
    }
  }

  async function handleCreateNewRule(
    name: string,
    type: ExceptionRuleType,
  ): Promise<void> {
    if (busy.current || !pendingActionType) return;
    busy.current = true;
    try {
      if (!name.trim())
        throw new Error(tr('规则名称不能为空', 'Rule name cannot be empty'));
      const result = await exceptionRuleManager.createChainRule(
        sessionContext.chainId,
        name.trim(),
        type,
      );
      await applyRule(result.rule);
    } catch (error) {
      reportError(error);
    } finally {
      busy.current = false;
    }
  }

  return { handleRuleSelected, handleCreateNewRule };
}
