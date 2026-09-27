import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  ExceptionRuleType,
  type ExceptionRule,
  type SessionContext,
} from '../../../../types';
import { useExceptionRuleOperations } from '../useExceptionRuleOperations';

const exceptionRuleManagerMock = vi.hoisted(() => ({
  useRule: vi.fn(),
  validateRuleForAction: vi.fn(),
  createChainRule: vi.fn(),
}));

const userFeedbackHandlerMock = vi.hoisted(() => ({
  showErrorMessage: vi.fn(),
  showProgress: vi.fn(),
  updateProgress: vi.fn(),
  hideProgress: vi.fn(),
  showSuccess: vi.fn(),
  showWarning: vi.fn(),
  removeMessage: vi.fn(),
}));

vi.mock('../../../../services/ExceptionRuleManager', () => ({
  exceptionRuleManager: exceptionRuleManagerMock,
}));

vi.mock('../../../../services/UserFeedbackHandler', () => ({
  userFeedbackHandler: userFeedbackHandlerMock,
}));

const sessionContext: SessionContext = {
  sessionId: 'session-1',
  chainId: 'chain-1',
  chainName: 'Deep work',
  startedAt: new Date('2026-07-14T01:00:00.000Z'),
  elapsedTime: 600,
  remainingTime: 1200,
  isDurationless: false,
};

function createRule(overrides: Partial<ExceptionRule> = {}): ExceptionRule {
  return {
    id: overrides.id ?? 'rule-1',
    name: overrides.name ?? 'Take a break',
    description: overrides.description,
    type: overrides.type ?? ExceptionRuleType.PAUSE_ONLY,
    chainId: overrides.chainId,
    scope: overrides.scope ?? 'global',
    createdAt: overrides.createdAt ?? new Date('2026-07-14T00:00:00.000Z'),
    lastUsedAt: overrides.lastUsedAt,
    usageCount: overrides.usageCount ?? 0,
    isActive: overrides.isActive ?? true,
    isArchived: overrides.isArchived,
  };
}

function createParams(
  pendingActionType: 'pause' | 'early_completion' | null = 'pause',
) {
  return {
    pendingActionType,
    sessionContext,
    onPause: vi.fn(),
    onRequestCompletionDialog: vi.fn(),
    scheduleAutoResume: vi.fn(),
    clearAutoResumeSchedule: vi.fn(),
    onRuleUsed: vi.fn(),
    finishFlow: vi.fn(),
    tr: (_zh: string, en: string) => en,
  };
}

describe('useExceptionRuleOperations', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    exceptionRuleManagerMock.useRule.mockResolvedValue({ success: true });
    exceptionRuleManagerMock.validateRuleForAction.mockResolvedValue(true);
  });
  it('does not record usage or report success when the actual pause fails', async () => {
    const params = createParams();
    params.onPause.mockRejectedValue(new Error('offline'));
    const { result } = renderHook(() => useExceptionRuleOperations(params));
    await act(() => result.current.handleRuleSelected(createRule()));
    expect(exceptionRuleManagerMock.useRule).not.toHaveBeenCalled();
    expect(userFeedbackHandlerMock.showSuccess).not.toHaveBeenCalled();
    expect(params.finishFlow).not.toHaveBeenCalled();
    expect(userFeedbackHandlerMock.showWarning).toHaveBeenCalledWith(
      'Operation failed',
      'offline',
    );
  });
  it('records a confirmed pause and schedules its resume', async () => {
    const params = createParams();
    const { result } = renderHook(() => useExceptionRuleOperations(params));
    const options = { duration: 300, autoResume: true };
    await act(() => result.current.handleRuleSelected(createRule(), options));
    expect(params.onPause).toHaveBeenCalledWith(300);
    expect(exceptionRuleManagerMock.useRule).toHaveBeenCalledWith(
      'rule-1',
      sessionContext,
      'pause',
      options,
    );
    expect(params.scheduleAutoResume).toHaveBeenCalledWith(5);
    expect(params.finishFlow).toHaveBeenCalled();
    expect(userFeedbackHandlerMock.showSuccess).toHaveBeenCalled();
  });
  it('opens the completion confirmation without claiming the task is complete', async () => {
    const params = createParams('early_completion');
    const { result } = renderHook(() => useExceptionRuleOperations(params));
    await act(() =>
      result.current.handleRuleSelected(
        createRule({ type: ExceptionRuleType.EARLY_COMPLETION_ONLY }),
      ),
    );
    expect(params.onRequestCompletionDialog).toHaveBeenCalled();
    expect(params.onPause).not.toHaveBeenCalled();
    expect(userFeedbackHandlerMock.showSuccess).not.toHaveBeenCalled();
  });
  it('creates a rule scoped to the current chain', async () => {
    const params = createParams();
    exceptionRuleManagerMock.createChainRule.mockResolvedValue({
      rule: createRule({ scope: 'chain', chainId: sessionContext.chainId }),
    });
    const { result } = renderHook(() => useExceptionRuleOperations(params));
    await act(() =>
      result.current.handleCreateNewRule(
        ' Rest ',
        ExceptionRuleType.PAUSE_ONLY,
      ),
    );
    expect(exceptionRuleManagerMock.createChainRule).toHaveBeenCalledWith(
      sessionContext.chainId,
      'Rest',
      ExceptionRuleType.PAUSE_ONLY,
    );
    expect(params.onPause).toHaveBeenCalled();
  });
  it('rejects inactive and other-chain rules', async () => {
    const params = createParams();
    const { result } = renderHook(() => useExceptionRuleOperations(params));
    await act(() =>
      result.current.handleRuleSelected(createRule({ isActive: false })),
    );
    await act(() =>
      result.current.handleRuleSelected(
        createRule({ scope: 'chain', chainId: 'other' }),
      ),
    );
    expect(params.onPause).not.toHaveBeenCalled();
    expect(exceptionRuleManagerMock.useRule).not.toHaveBeenCalled();
  });
});
