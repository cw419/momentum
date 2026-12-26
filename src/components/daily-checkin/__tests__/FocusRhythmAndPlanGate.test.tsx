import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { Chain, CompletionHistory, DailyPlan } from '../../../types';
import { createTodayPlan, addPlanUnits } from '../../../utils/dailyPlans';
import { FocusRhythmPanel } from '../FocusRhythmPanel';
import { MorningPlanCheckinModal } from '../MorningPlanCheckinModal';
import { TodayPlanSection } from '../../dashboard/TodayPlanSection';

const tr = (zh: string) => zh;

const paperChain: Chain = {
  id: 'chain-paper',
  name: '论文积累',
  type: 'unit',
  trigger: '打开文献',
  duration: 50,
  description: '长期任务链描述',
  currentStreak: 0,
  auxiliaryStreak: 0,
  totalCompletions: 0,
  totalFailures: 0,
  auxiliaryFailures: 0,
  exceptions: [],
  auxiliaryExceptions: [],
  auxiliarySignal: '戴上耳机',
  auxiliaryDuration: 10,
  auxiliaryCompletionTrigger: '打开文献',
  createdAt: new Date('2026-12-01T00:00:00.000Z'),
};

describe('MorningPlanCheckinModal', () => {
  it('disables check-in confirmation until at least 1 daily plan unit exists', () => {
    const onConfirmCheckin = vi.fn().mockResolvedValue(undefined);
    const onAddPlanUnits = vi.fn().mockResolvedValue(undefined);
    const onRemovePlanUnits = vi.fn().mockResolvedValue(undefined);
    const onClose = vi.fn();

    const { rerender } = render(
      <MorningPlanCheckinModal
        isOpen
        isSubmitting={false}
        dailyPlans={[]}
        chains={[paperChain]}
        onAddPlanUnits={onAddPlanUnits}
        onRemovePlanUnits={onRemovePlanUnits}
        onConfirmCheckin={onConfirmCheckin}
        onClose={onClose}
        tr={tr}
      />,
    );

    const confirmBtn = screen.getByRole('button', {
      name: /确认今日计划并签到/,
    });
    expect(confirmBtn).toBeDisabled();

    fireEvent.click(screen.getByRole('button', { name: /论文积累.*50min/ }));
    expect(onAddPlanUnits).toHaveBeenCalledWith('chain-paper', 1);

    const populatedPlan = addPlanUnits(createTodayPlan(), 'chain-paper', 1);
    rerender(
      <MorningPlanCheckinModal
        isOpen
        isSubmitting={false}
        dailyPlans={[populatedPlan]}
        chains={[paperChain]}
        onAddPlanUnits={onAddPlanUnits}
        onRemovePlanUnits={onRemovePlanUnits}
        onConfirmCheckin={onConfirmCheckin}
        onClose={onClose}
        tr={tr}
      />,
    );

    const enabledConfirmBtn = screen.getByRole('button', {
      name: /确认今日计划并签到/,
    });
    expect(enabledConfirmBtn).toBeEnabled();
    fireEvent.click(enabledConfirmBtn);
    expect(onConfirmCheckin).toHaveBeenCalledTimes(1);
  });
});

describe('FocusRhythmPanel', () => {
  it('renders focus heatmap and notifies when a day cell is clicked', () => {
    const onSelectDate = vi.fn();
    const today = new Date();
    const history: CompletionHistory[] = [
      {
        id: 'hist-1',
        chainId: 'chain-paper',
        completedAt: today,
        duration: 50,
        actualDuration: 50,
        wasSuccessful: true,
      },
    ];
    const plans: DailyPlan[] = [
      addPlanUnits(createTodayPlan(today), 'chain-paper', 2),
    ];

    render(
      <FocusRhythmPanel
        history={history}
        dailyPlans={plans}
        onSelectDate={onSelectDate}
        tr={tr}
      />,
    );

    expect(screen.getByText('今日专注')).toBeInTheDocument();
    expect(screen.getByText('本周专注')).toBeInTheDocument();
    expect(screen.getByText('近 30 天活跃')).toBeInTheDocument();

    const grid = screen.getByRole('grid', { name: '专注时长热力图' });
    const cells = grid.querySelectorAll('button:not([disabled])');
    expect(cells.length).toBeGreaterThan(0);

    fireEvent.click(cells[cells.length - 1]!);
    expect(onSelectDate).toHaveBeenCalledTimes(1);
  });
});

describe('TodayPlanSection duration and daily note', () => {
  it('displays task duration, single note input for multiple units, and saves note on blur', () => {
    const onUpdatePlanItemNote = vi.fn().mockResolvedValue(undefined);
    const plan = addPlanUnits(createTodayPlan(), 'chain-paper', 2);
    const itemId = plan.items[0]!.id;

    render(
      <TodayPlanSection
        plans={[plan]}
        chains={[paperChain]}
        timelineChains={[paperChain]}
        history={[]}
        onAddUnits={vi.fn().mockResolvedValue(undefined)}
        onRemoveUnits={vi.fn().mockResolvedValue(undefined)}
        onUpdatePlanItemNote={onUpdatePlanItemNote}
        onCreateChainForToday={vi.fn()}
        onStartItem={vi.fn().mockResolvedValue(undefined)}
        tr={tr}
      />,
    );

    expect(screen.getAllByText('50min').length).toBeGreaterThanOrEqual(1);

    const noteInputs = screen.getAllByLabelText('论文积累 今日备注');
    expect(noteInputs).toHaveLength(1);
    fireEvent.change(noteInputs[0]!, {
      target: { value: '读 Attention 论文' },
    });
    fireEvent.blur(noteInputs[0]!);

    expect(onUpdatePlanItemNote).toHaveBeenCalledWith(
      itemId,
      '读 Attention 论文',
    );
  });
});
