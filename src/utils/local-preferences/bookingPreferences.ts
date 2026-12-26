import { preferenceStorage } from './preferenceStorage';
import { LOCAL_STORAGE_KEYS } from './keys';

export const BOOKING_GRACE_PERIOD_MS = 30_000;
export const BOOKING_DURATION_PRESETS = [5, 10, 15, 30] as const;
export const DEFAULT_BOOKING_DURATION_MINUTES = 15;
export const GLOBAL_BOOKING_SIGNAL = '全局预约';

export type BookingPhase = 'countdown' | 'grace' | 'expired';

export interface GlobalBookingStats {
  currentStreak: number;
  totalSuccesses: number;
  totalFailures: number;
  defaultDurationMinutes: number;
}

const DEFAULT_STATS: GlobalBookingStats = {
  currentStreak: 0,
  totalSuccesses: 0,
  totalFailures: 0,
  defaultDurationMinutes: DEFAULT_BOOKING_DURATION_MINUTES,
};

type StatsListener = (stats: GlobalBookingStats) => void;
const listeners = new Set<StatsListener>();

function emitStats(stats: GlobalBookingStats): void {
  for (const listener of listeners) {
    listener(stats);
  }
}

export function subscribeGlobalBookingStats(
  listener: StatsListener,
): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function clampDuration(minutes: number): number {
  if (!Number.isFinite(minutes)) return DEFAULT_BOOKING_DURATION_MINUTES;
  return Math.min(120, Math.max(1, Math.round(minutes)));
}

function sanitizeStats(raw: unknown): GlobalBookingStats {
  if (!raw || typeof raw !== 'object') return { ...DEFAULT_STATS };
  const record = raw as Partial<GlobalBookingStats>;
  return {
    currentStreak:
      typeof record.currentStreak === 'number' &&
      Number.isFinite(record.currentStreak) &&
      record.currentStreak >= 0
        ? Math.floor(record.currentStreak)
        : 0,
    totalSuccesses:
      typeof record.totalSuccesses === 'number' &&
      Number.isFinite(record.totalSuccesses) &&
      record.totalSuccesses >= 0
        ? Math.floor(record.totalSuccesses)
        : 0,
    totalFailures:
      typeof record.totalFailures === 'number' &&
      Number.isFinite(record.totalFailures) &&
      record.totalFailures >= 0
        ? Math.floor(record.totalFailures)
        : 0,
    defaultDurationMinutes: clampDuration(
      typeof record.defaultDurationMinutes === 'number'
        ? record.defaultDurationMinutes
        : DEFAULT_BOOKING_DURATION_MINUTES,
    ),
  };
}

export function getGlobalBookingStats(): GlobalBookingStats {
  try {
    const raw = preferenceStorage.getItem(
      LOCAL_STORAGE_KEYS.GLOBAL_BOOKING_STATS,
    );
    if (!raw) return { ...DEFAULT_STATS };
    return sanitizeStats(JSON.parse(raw));
  } catch {
    return { ...DEFAULT_STATS };
  }
}

function saveGlobalBookingStats(stats: GlobalBookingStats): GlobalBookingStats {
  try {
    preferenceStorage.setItem(
      LOCAL_STORAGE_KEYS.GLOBAL_BOOKING_STATS,
      JSON.stringify(stats),
    );
  } catch {
    // ignore quota errors
  }
  emitStats(stats);
  return stats;
}

export function recordBookingSuccess(): GlobalBookingStats {
  const current = getGlobalBookingStats();
  return saveGlobalBookingStats({
    ...current,
    currentStreak: current.currentStreak + 1,
    totalSuccesses: current.totalSuccesses + 1,
  });
}

export function recordBookingFailure(): GlobalBookingStats {
  const current = getGlobalBookingStats();
  return saveGlobalBookingStats({
    ...current,
    currentStreak: 0,
    totalFailures: current.totalFailures + 1,
  });
}

export function setDefaultBookingDuration(minutes: number): GlobalBookingStats {
  const current = getGlobalBookingStats();
  return saveGlobalBookingStats({
    ...current,
    defaultDurationMinutes: clampDuration(minutes),
  });
}

interface BookedPlanItemMapping {
  chainId: string;
  planItemId: string;
}

export function setBookedPlanItemId(
  chainId: string,
  planItemId?: string,
): void {
  try {
    if (!planItemId) {
      preferenceStorage.removeItem(LOCAL_STORAGE_KEYS.GLOBAL_BOOKING_PLAN_ITEM);
      return;
    }
    const payload: BookedPlanItemMapping = { chainId, planItemId };
    preferenceStorage.setItem(
      LOCAL_STORAGE_KEYS.GLOBAL_BOOKING_PLAN_ITEM,
      JSON.stringify(payload),
    );
  } catch {
    // ignore storage errors
  }
}

export function getBookedPlanItemId(chainId: string): string | undefined {
  try {
    const raw = preferenceStorage.getItem(
      LOCAL_STORAGE_KEYS.GLOBAL_BOOKING_PLAN_ITEM,
    );
    if (!raw) return undefined;
    const parsed = JSON.parse(raw) as Partial<BookedPlanItemMapping>;
    return parsed.chainId === chainId && typeof parsed.planItemId === 'string'
      ? parsed.planItemId
      : undefined;
  } catch {
    return undefined;
  }
}

export function clearBookedPlanItemId(): void {
  try {
    preferenceStorage.removeItem(LOCAL_STORAGE_KEYS.GLOBAL_BOOKING_PLAN_ITEM);
  } catch {
    // ignore storage errors
  }
}

export function getBookingPhase(
  expiresAt: Date,
  nowMs: number = Date.now(),
): BookingPhase {
  const expiresMs = expiresAt.getTime();
  if (nowMs < expiresMs) return 'countdown';
  if (nowMs < expiresMs + BOOKING_GRACE_PERIOD_MS) return 'grace';
  return 'expired';
}

export function isBookingHardExpired(
  expiresAt: Date,
  nowMs: number = Date.now(),
): boolean {
  return getBookingPhase(expiresAt, nowMs) === 'expired';
}

export function getBookingRemainingSeconds(
  expiresAt: Date,
  nowMs: number = Date.now(),
): number {
  const phase = getBookingPhase(expiresAt, nowMs);
  if (phase === 'countdown') {
    return Math.max(0, Math.ceil((expiresAt.getTime() - nowMs) / 1000));
  }
  if (phase === 'grace') {
    return Math.max(
      0,
      Math.ceil((expiresAt.getTime() + BOOKING_GRACE_PERIOD_MS - nowMs) / 1000),
    );
  }
  return 0;
}
