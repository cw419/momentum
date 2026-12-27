import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { GlobalBookingModal } from '../GlobalBookingModal';
import { GlobalBookingBanner } from '../GlobalBookingBanner';
import { BookingExpiredBanner } from '../BookingExpiredBanner';
import { createUnitChain } from '../../../test/factories';
import { soundManager } from '../../../utils/soundManager';
import {
  getGlobalBookingStats,
  recordBookingFailure,
  recordBookingSuccess,
} from '../../../utils/local-preferences/bookingPreferences';

const tr = (zh: string, _en: string) => zh;

describe('GlobalBookingModal', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.spyOn(soundManager, 'unlock').mockImplementation(() => {});
    vi.spyOn(soundManager, 'playBookingGraceAlert').mockImplementation(
      () => {},
    );
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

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

  it('supports sound mute toggle, sound preview, and displays recent booking history', () => {
    recordBookingSuccess({ chainId: 'chain-a', chainName: '论文积累' });
    recordBookingFailure({
      chainId: 'chain-a',
      chainName: '论文积累',
      reason: '和室友聊天忘了',
    });

    const chainA = createUnitChain({ id: 'chain-a', name: '论文积累' });

    render(
      <GlobalBookingModal
        isOpen
        onClose={vi.fn()}
        chains={[chainA]}
        onConfirmBooking={vi.fn()}
        tr={tr}
      />,
    );

    // Test sound preview button
    fireEvent.click(screen.getByTestId('booking-modal-sound-test'));
    expect(soundManager.unlock).toHaveBeenCalled();
    expect(soundManager.playBookingGraceAlert).toHaveBeenCalledTimes(1);

    // Toggle mute off
    fireEvent.click(screen.getByTestId('booking-modal-sound-toggle'));
    expect(getGlobalBookingStats().soundEnabled).toBe(false);

    // Expand recent history
    expect(screen.getByText(/守约 1/)).toBeInTheDocument();
    expect(screen.getByText(/失约 1/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /最近记录/ }));
    expect(screen.getByTestId('booking-history-list')).toBeInTheDocument();
    expect(screen.getByText('和室友聊天忘了')).toBeInTheDocument();
  });
});

describe('GlobalBookingBanner', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.spyOn(soundManager, 'unlock').mockImplementation(() => {});
    vi.spyOn(soundManager, 'playBookingWarning').mockImplementation(() => {});
    vi.spyOn(soundManager, 'playBookingGraceAlert').mockImplementation(
      () => {},
    );
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('transitions from countdown to 30s grace alert with repeating chimes and triggers expiry after 30s', () => {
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
        soundEnabled
        onToggleSound={vi.fn()}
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
    expect(soundManager.playBookingGraceAlert).toHaveBeenCalledTimes(1);
    expect(onExpireBooking).not.toHaveBeenCalled();

    // Advance 5s -> repeats grace chime
    act(() => {
      vi.advanceTimersByTime(5_000);
    });
    expect(soundManager.playBookingGraceAlert).toHaveBeenCalledTimes(2);

    // Advance remaining 25s -> hard expires
    act(() => {
      vi.advanceTimersByTime(25_000);
    });

    expect(onExpireBooking).toHaveBeenCalledTimes(1);
  });

  it('allows starting task during 30s grace period and supports banner sound controls', () => {
    const baseTime = new Date('2026-12-26T10:00:00Z');
    vi.setSystemTime(baseTime);

    const chain = createUnitChain({ id: 'chain-a', name: '论文积累' });
    const onStartBookedTask = vi.fn();
    const onToggleSound = vi.fn();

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
        soundEnabled={false}
        onToggleSound={onToggleSound}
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
    // Muted -> no automatic grace chime
    expect(soundManager.playBookingGraceAlert).not.toHaveBeenCalled();

    // Click sound test -> plays preview
    fireEvent.click(screen.getByTestId('booking-banner-sound-test'));
    expect(soundManager.playBookingGraceAlert).toHaveBeenCalledTimes(1);

    // Click unmute
    fireEvent.click(screen.getByTestId('booking-banner-sound-toggle'));
    expect(onToggleSound).toHaveBeenCalledWith(true);

    fireEvent.click(
      screen.getByRole('button', { name: /立即开始任务（20s）/ }),
    );
    expect(onStartBookedTask).toHaveBeenCalledTimes(1);
  });
});

describe('BookingExpiredBanner', () => {
  it('renders missed booking penalty and submits optional reason on acknowledge or start', () => {
    const onAcknowledge = vi.fn();
    const onAcknowledgeAndStart = vi.fn();

    render(
      <BookingExpiredBanner
        pendingExpired={{
          historyEntryId: 'booking-1',
          chainId: 'chain-a',
          chainName: '论文积累',
          scheduledAt: '2026-12-27T10:00:00.000Z',
          expiresAt: '2026-12-27T10:15:00.000Z',
          failedAt: '2026-12-27T10:15:30.000Z',
          previousStreak: 3,
        }}
        canStartTask
        onAcknowledge={onAcknowledge}
        onAcknowledgeAndStart={onAcknowledgeAndStart}
        tr={tr}
      />,
    );

    expect(screen.getByTestId('booking-expired-banner')).toBeInTheDocument();
    expect(screen.getByText(/预约已超时失约：论文积累/)).toBeInTheDocument();
    expect(screen.getByText(/原连续 #3/)).toBeInTheDocument();

    const input = screen.getByLabelText('失约原因备注');
    fireEvent.change(input, { target: { value: '和室友说话忘了' } });

    fireEvent.click(screen.getByTestId('acknowledge-expired-booking-btn'));
    expect(onAcknowledge).toHaveBeenCalledWith('和室友说话忘了');

    fireEvent.click(screen.getByRole('button', { name: /确认并立即开始/ }));
    expect(onAcknowledgeAndStart).toHaveBeenCalledWith('和室友说话忘了');
  });
});
