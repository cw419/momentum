import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { GlobalBookingModal } from '../GlobalBookingModal';
import { GlobalBookingBanner } from '../GlobalBookingBanner';
import { createUnitChain } from '../../../test/factories';
import { soundManager } from '../../../utils/soundManager';

const tr = (zh: string, _en: string) => zh;

describe('GlobalBookingModal', () => {
  it('requires selecting a task before confirming and passes chosen duration and planItemId', () => {
    const chainA = createUnitChain({
      id: 'chain-a',
      name: '论文积累',
      duration: 50,
    });
    const chainB = createUnitChain({
      id: 'chain-b',
      name: '代码实验',
      duration: 30,
    });
    const onConfirmBooking = vi.fn();
    const onClose = vi.fn();

    const today = new Date();
    const todayKey = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;

    render(
      <GlobalBookingModal
        isOpen
        onClose={onClose}
        chains={[chainA, chainB]}
        dailyPlans={[
          {
            id: 'plan-1',
            planDate: todayKey,
            createdAt: today,
            items: [
              {
                id: 'item-1',
                dailyPlanId: 'plan-1',
                chainId: 'chain-a',
                status: 'pending',
                createdAt: today,
                note: '读 Attention 论文',
              },
            ],
          },
        ]}
        defaultDurationMinutes={15}
        onConfirmBooking={onConfirmBooking}
        tr={tr}
      />,
    );

    const confirmBtn = screen.getByRole('button', {
      name: /开始预约（15 分钟）/,
    });
    expect(confirmBtn).toBeDisabled();

    // Switch duration to 10 minutes
    fireEvent.click(screen.getByRole('button', { name: '10 分钟' }));

    // Select Today's Plan task
    fireEvent.click(screen.getByRole('button', { name: /论文积累/ }));

    const updatedConfirmBtn = screen.getByRole('button', {
      name: /开始预约（10 分钟）/,
    });
    expect(updatedConfirmBtn).toBeEnabled();
    fireEvent.click(updatedConfirmBtn);

    expect(onConfirmBooking).toHaveBeenCalledWith('chain-a', {
      durationMinutes: 10,
      planItemId: 'item-1',
    });
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});

describe('GlobalBookingBanner', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.spyOn(soundManager, 'playTimerFinished').mockImplementation(() => {});
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('transitions from countdown to 30s grace alert and triggers expiry after 30s', () => {
    const baseTime = new Date('2026-12-26T10:00:00Z');
    vi.setSystemTime(baseTime);

    const chain = createUnitChain({ id: 'chain-a', name: '论文积累' });
    const onStartBookedTask = vi.fn();
    const onCancelBooking = vi.fn();
    const onExpireBooking = vi.fn();

    render(
      <GlobalBookingBanner
        scheduledSession={{
          chainId: chain.id,
          scheduledAt: baseTime,
          expiresAt: new Date(baseTime.getTime() + 5_000),
          auxiliarySignal: '全局预约',
        }}
        chain={chain}
        globalStreak={2}
        onStartBookedTask={onStartBookedTask}
        onCancelBooking={onCancelBooking}
        onExpireBooking={onExpireBooking}
        tr={tr}
      />,
    );

    expect(screen.getByTestId('global-booking-banner')).toHaveAttribute(
      'data-booking-phase',
      'countdown',
    );
    expect(screen.getByText(/连续守约 #2/)).toBeInTheDocument();

    // Advance 5s -> enters 30s grace period
    act(() => {
      vi.advanceTimersByTime(5_000);
    });

    expect(screen.getByTestId('global-booking-banner')).toHaveAttribute(
      'data-booking-phase',
      'grace',
    );
    expect(screen.getByRole('alert')).toBeInTheDocument();
    expect(soundManager.playTimerFinished).toHaveBeenCalledTimes(1);
    expect(onExpireBooking).not.toHaveBeenCalled();

    // Advance 30s -> hard expires
    act(() => {
      vi.advanceTimersByTime(30_000);
    });

    expect(onExpireBooking).toHaveBeenCalledTimes(1);
  });

  it('allows starting task during 30s grace period', () => {
    const baseTime = new Date('2026-12-26T10:00:00Z');
    vi.setSystemTime(baseTime);

    const chain = createUnitChain({ id: 'chain-a', name: '论文积累' });
    const onStartBookedTask = vi.fn();

    render(
      <GlobalBookingBanner
        scheduledSession={{
          chainId: chain.id,
          scheduledAt: new Date(baseTime.getTime() - 60_000),
          expiresAt: new Date(baseTime.getTime() - 10_000), // 10s into grace (20s left)
          auxiliarySignal: '全局预约',
        }}
        chain={chain}
        globalStreak={1}
        onStartBookedTask={onStartBookedTask}
        onCancelBooking={vi.fn()}
        onExpireBooking={vi.fn()}
        tr={tr}
      />,
    );

    expect(screen.getByTestId('global-booking-banner')).toHaveAttribute(
      'data-booking-phase',
      'grace',
    );

    fireEvent.click(
      screen.getByRole('button', { name: /立即开始任务（20s）/ }),
    );
    expect(onStartBookedTask).toHaveBeenCalledTimes(1);
  });
});
