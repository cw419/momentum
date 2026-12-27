import { beforeEach, describe, expect, it } from 'vitest';
import {
  acknowledgePendingExpiredBooking,
  BOOKING_GRACE_PERIOD_MS,
  clearBookedPlanItemId,
  DEFAULT_BOOKING_DURATION_MINUTES,
  getBookedPlanItemId,
  getBookingHistory,
  getBookingPhase,
  getBookingRemainingSeconds,
  getGlobalBookingStats,
  getPendingExpiredBooking,
  isBookingHardExpired,
  recordBookingFailure,
  recordBookingSuccess,
  setBookedPlanItemId,
  setBookingSoundEnabled,
  setDefaultBookingDuration,
  subscribeGlobalBookingStats,
} from '../bookingPreferences';

describe('bookingPreferences', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('tracks global booking streak, failures, sound preference, and default duration', () => {
    expect(getGlobalBookingStats()).toEqual({
      currentStreak: 0,
      totalSuccesses: 0,
      totalFailures: 0,
      defaultDurationMinutes: DEFAULT_BOOKING_DURATION_MINUTES,
      soundEnabled: true,
    });

    const events: number[] = [];
    const unsubscribe = subscribeGlobalBookingStats((stats) => {
      events.push(stats.currentStreak);
    });

    recordBookingSuccess();
    recordBookingSuccess();
    expect(getGlobalBookingStats().currentStreak).toBe(2);
    expect(getGlobalBookingStats().totalSuccesses).toBe(2);

    recordBookingFailure();
    expect(getGlobalBookingStats().currentStreak).toBe(0);
    expect(getGlobalBookingStats().totalFailures).toBe(1);

    setDefaultBookingDuration(10);
    expect(getGlobalBookingStats().defaultDurationMinutes).toBe(10);

    setBookingSoundEnabled(false);
    expect(getGlobalBookingStats().soundEnabled).toBe(false);

    expect(events).toEqual([1, 2, 0, 0, 0]);
    unsubscribe();
  });

  it('persists pending expired booking and booking history with acknowledgement reason', () => {
    recordBookingSuccess({
      chainId: 'chain-1',
      chainName: '论文写作',
      scheduledAt: new Date('2026-12-27T10:00:00.000Z'),
    });
    recordBookingFailure({
      chainId: 'chain-1',
      chainName: '论文写作',
      scheduledAt: new Date('2026-12-27T11:00:00.000Z'),
      expiresAt: new Date('2026-12-27T11:15:00.000Z'),
    });

    const pending = getPendingExpiredBooking();
    expect(pending).not.toBeNull();
    expect(pending?.chainName).toBe('论文写作');
    expect(pending?.previousStreak).toBe(1);

    acknowledgePendingExpiredBooking('和室友说话忘了');
    expect(getPendingExpiredBooking()).toBeNull();

    const history = getBookingHistory();
    expect(history).toHaveLength(2);
    expect(history[0]?.outcome).toBe('failure');
    expect(history[0]?.reason).toBe('和室友说话忘了');
    expect(history[1]?.outcome).toBe('success');
  });

  it('stores and clears booked daily plan item mapping', () => {
    setBookedPlanItemId('chain-1', 'plan-item-1');
    expect(getBookedPlanItemId('chain-1')).toBe('plan-item-1');
    expect(getBookedPlanItemId('chain-2')).toBeUndefined();

    clearBookedPlanItemId();
    expect(getBookedPlanItemId('chain-1')).toBeUndefined();
  });

  it('computes countdown, 30s grace window, and hard expiry accurately', () => {
    const expiresAt = new Date(1_000_000);

    // 10s before expiresAt -> countdown
    expect(getBookingPhase(expiresAt, 990_000)).toBe('countdown');
    expect(getBookingRemainingSeconds(expiresAt, 990_000)).toBe(10);
    expect(isBookingHardExpired(expiresAt, 990_000)).toBe(false);

    // Exactly at expiresAt -> grace (30s left)
    expect(getBookingPhase(expiresAt, 1_000_000)).toBe('grace');
    expect(getBookingRemainingSeconds(expiresAt, 1_000_000)).toBe(30);
    expect(isBookingHardExpired(expiresAt, 1_000_000)).toBe(false);

    // 12s into grace -> grace (18s left)
    expect(getBookingPhase(expiresAt, 1_012_000)).toBe('grace');
    expect(getBookingRemainingSeconds(expiresAt, 1_012_000)).toBe(18);
    expect(isBookingHardExpired(expiresAt, 1_012_000)).toBe(false);

    // At expiresAt + 30s -> expired
    expect(
      getBookingPhase(expiresAt, 1_000_000 + BOOKING_GRACE_PERIOD_MS),
    ).toBe('expired');
    expect(
      getBookingRemainingSeconds(
        expiresAt,
        1_000_000 + BOOKING_GRACE_PERIOD_MS,
      ),
    ).toBe(0);
    expect(
      isBookingHardExpired(expiresAt, 1_000_000 + BOOKING_GRACE_PERIOD_MS),
    ).toBe(true);
  });
});
