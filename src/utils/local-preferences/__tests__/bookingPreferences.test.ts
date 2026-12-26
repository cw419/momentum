import { beforeEach, describe, expect, it } from 'vitest';
import {
  BOOKING_GRACE_PERIOD_MS,
  clearBookedPlanItemId,
  DEFAULT_BOOKING_DURATION_MINUTES,
  getBookedPlanItemId,
  getBookingPhase,
  getBookingRemainingSeconds,
  getGlobalBookingStats,
  isBookingHardExpired,
  recordBookingFailure,
  recordBookingSuccess,
  setBookedPlanItemId,
  setDefaultBookingDuration,
  subscribeGlobalBookingStats,
} from '../bookingPreferences';

describe('bookingPreferences', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('tracks global booking streak, failures, and default duration', () => {
    expect(getGlobalBookingStats()).toEqual({
      currentStreak: 0,
      totalSuccesses: 0,
      totalFailures: 0,
      defaultDurationMinutes: DEFAULT_BOOKING_DURATION_MINUTES,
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

    expect(events).toEqual([1, 2, 0, 0]);
    unsubscribe();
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
