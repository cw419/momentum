import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ActiveSession, Chain } from '../../../types';
import { FocusMode } from '../FocusModeContainer';

const useAutoResumeMock = vi.hoisted(() => vi.fn());
const useExceptionRuleFlowMock = vi.hoisted(() => vi.fn());
const useFocusTimersMock = vi.hoisted(() => vi.fn());
const useFullscreenMock = vi.hoisted(() => vi.fn());
const useStorageMock = vi.hoisted(() => vi.fn());

const flowActions = vi.hoisted(() => ({
  openPauseSelection: vi.fn(),
  openEarlyCompletionSelection: vi.fn(),
  handleRuleSelected: vi.fn(),
  handleCreateNewRule: vi.fn(),
  handleRuleSelectionCancel: vi.fn(),
}));

const autoResumeActions = vi.hoisted(() => ({
  scheduleAutoResume: vi.fn(),
  clearAutoResumeSchedule: vi.fn(),
}));

vi.mock('../../../storage/useStorage', () => ({
  useStorage: useStorageMock,
}));

vi.mock('../hooks/useAutoResume', () => ({
  useAutoResume: useAutoResumeMock,
}));

vi.mock('../hooks/useExceptionRuleFlow', () => ({
  useExceptionRuleFlow: useExceptionRuleFlowMock,
}));

vi.mock('../hooks/useFocusTimers', () => ({
  useFocusTimers: useFocusTimersMock,
}));

vi.mock('../hooks/useFullscreen', () => ({
  useFullscreen: useFullscreenMock,
}));

vi.mock('../../../i18n', () => ({
  useI18n: () => ({
    tr: (_zh: string, en: string) => en,
  }),
}));

vi.mock('../FocusModeView', () => ({
  FocusModeView: (props: {
    showCompletionDialog: boolean;
    showEarlyCompleteConfirm?: boolean;
    hasTimeExpired: boolean;
    showInterruptDialog: boolean;
    onEarlyCompleteClick: () => void;
    onConfirmEarlyComplete?: () => void;
    onConfirmInterrupt: () => void;
    onInterruptClick: () => void;
    onResumeNow: () => void;
  }) => (
    <div>
      <div data-testid="completion-open">
        {String(props.showCompletionDialog)}
      </div>
      <div data-testid="early-confirm-open">
        {String(Boolean(props.showEarlyCompleteConfirm))}
      </div>
      <div data-testid="time-expired">{String(props.hasTimeExpired)}</div>
      <div data-testid="interrupt-open">
        {String(props.showInterruptDialog)}
      </div>
      <button onClick={props.onEarlyCompleteClick}>early-complete</button>
      <button onClick={props.onConfirmEarlyComplete}>confirm-early</button>
      <button onClick={props.onInterruptClick}>open-interrupt</button>
      <button onClick={props.onConfirmInterrupt}>confirm-interrupt</button>
      <button onClick={props.onResumeNow}>resume-now</button>
    </div>
  ),
}));

function createSession(overrides: Partial<ActiveSession> = {}): ActiveSession {
  return {
    chainId: 'chain-1',
    startedAt: new Date('2026-02-06T10:00:00.000Z'),
    duration: 30,
    isPaused: false,
    totalPausedTime: 0,
    ...overrides,
  };
}

function createChain(overrides: Partial<Chain> = {}): Chain {
  return {
    id: 'chain-1',
    name: 'Focus',
    type: 'unit',
    sortOrder: 1,
    trigger: 'trigger',
    duration: 30,
    description: 'desc',
    currentStreak: 0,
    auxiliaryStreak: 0,
    totalCompletions: 0,
    totalFailures: 0,
    auxiliaryFailures: 0,
    exceptions: [],
    auxiliaryExceptions: [],
    auxiliarySignal: '',
    auxiliaryDuration: 10,
    auxiliaryCompletionTrigger: '',
    timeLimitExceptions: [],
    createdAt: new Date('2026-02-06T00:00:00.000Z'),
    ...overrides,
  } as Chain;
}

describe('FocusModeContainer', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useStorageMock.mockReturnValue({ kind: 'local' });
    useAutoResumeMock.mockReturnValue({
      autoResumeAt: null,
      resumeCountdown: null,
      elapsedPauseTime: 0,
      ...autoResumeActions,
    });
    useExceptionRuleFlowMock.mockReturnValue({
      showRuleSelection: false,
      pendingActionType: null,
      ...flowActions,
    });
    useFocusTimersMock.mockReturnValue({
      timeRemaining: 1200,
      forwardElapsedSeconds: 0,
      lastCompletionTime: null,
      hasReachedMinimum: false,
      minimumCountdown: 0,
      hasTimeExpired: false,
    });
    useFullscreenMock.mockReturnValue({
      isFullscreen: false,
      enterFullscreen: vi.fn(),
      exitFullscreen: vi.fn(),
    });
  });

  it('opens completion dialog immediately for durationless chains and handles interrupt/resume actions', () => {
    const onInterrupt = vi.fn();
    const onResume = vi.fn();

    render(
      <FocusMode
        session={createSession({ duration: 0 })}
        chain={createChain({ isDurationless: true })}
        onComplete={vi.fn()}
        onInterrupt={onInterrupt}
        onPause={vi.fn()}
        onResume={onResume}
      />,
    );

    fireEvent.click(screen.getByText('early-complete'));
    expect(screen.getByTestId('completion-open').textContent).toBe('true');
    expect(flowActions.openEarlyCompletionSelection).not.toHaveBeenCalled();

    fireEvent.click(screen.getByText('open-interrupt'));
    expect(screen.getByTestId('interrupt-open').textContent).toBe('true');

    fireEvent.click(screen.getByText('confirm-interrupt'));
    expect(onInterrupt).toHaveBeenCalledWith('User interrupted');

    fireEvent.click(screen.getByText('resume-now'));
    expect(autoResumeActions.clearAutoResumeSchedule).toHaveBeenCalledTimes(1);
    expect(onResume).toHaveBeenCalledTimes(1);
  });

  it('shows lightweight confirm below 15m/50% threshold and opens completion directly past threshold', () => {
    // 30m planned -> threshold = 15m (900s). timeRemaining = 1200s => elapsed = 600s (< 900s)
    const { rerender } = render(
      <FocusMode
        session={createSession({ duration: 30 })}
        chain={createChain({ isDurationless: false })}
        onComplete={vi.fn()}
        onInterrupt={vi.fn()}
        onPause={vi.fn()}
        onResume={vi.fn()}
      />,
    );

    fireEvent.click(screen.getByText('early-complete'));
    expect(flowActions.openEarlyCompletionSelection).not.toHaveBeenCalled();
    expect(screen.getByTestId('early-confirm-open').textContent).toBe('true');
    expect(screen.getByTestId('completion-open').textContent).toBe('false');

    fireEvent.click(screen.getByText('confirm-early'));
    expect(screen.getByTestId('early-confirm-open').textContent).toBe('false');
    expect(screen.getByTestId('completion-open').textContent).toBe('true');

    // Past threshold: 30m planned, timeRemaining = 600s => elapsed = 1200s (>= 900s)
    useFocusTimersMock.mockReturnValue({
      timeRemaining: 600,
      forwardElapsedSeconds: 0,
      lastCompletionTime: null,
      hasReachedMinimum: false,
      minimumCountdown: 0,
      hasTimeExpired: false,
    });
    rerender(
      <FocusMode
        session={createSession({
          duration: 30,
          startedAt: new Date('2026-02-06T11:00:00.000Z'),
        })}
        chain={createChain({ isDurationless: false })}
        onComplete={vi.fn()}
        onInterrupt={vi.fn()}
        onPause={vi.fn()}
        onResume={vi.fn()}
      />,
    );
    fireEvent.click(screen.getByText('early-complete'));
    expect(screen.getByTestId('completion-open').textContent).toBe('true');
    expect(screen.getByTestId('early-confirm-open').textContent).toBe('false');
  });

  it('reopens normal completion after a timed session has expired', () => {
    useFocusTimersMock.mockReturnValue({
      timeRemaining: 0,
      forwardElapsedSeconds: 0,
      lastCompletionTime: null,
      hasReachedMinimum: false,
      minimumCountdown: 0,
      hasTimeExpired: true,
    });

    render(
      <FocusMode
        session={createSession({ duration: 30 })}
        chain={createChain({ isDurationless: false })}
        onComplete={vi.fn()}
        onInterrupt={vi.fn()}
        onPause={vi.fn()}
        onResume={vi.fn()}
      />,
    );

    fireEvent.click(screen.getByText('early-complete'));
    expect(screen.getByTestId('completion-open').textContent).toBe('true');
    expect(flowActions.openEarlyCompletionSelection).not.toHaveBeenCalled();
  });
});
