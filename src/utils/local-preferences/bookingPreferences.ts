import { preferenceStorage } from './preferenceStorage';
import { LOCAL_STORAGE_KEYS } from './keys';
import { randomId } from '../random';

export const BOOKING_GRACE_PERIOD_MS = 30_000;
export const BOOKING_WARNING_SECONDS = 60;
export const BOOKING_GRACE_REPEAT_MS = 5_000;
export const BOOKING_DURATION_PRESETS = [5, 10, 15, 30] as const;
export const DEFAULT_BOOKING_DURATION_MINUTES = 15;
export const GLOBAL_BOOKING_SIGNAL = '全局预约';
const MAX_BOOKING_HISTORY_ENTRIES = 50;

export type BookingPhase = 'countdown' | 'grace' | 'expired';

export interface GlobalBookingStats {
  currentStreak: number;
  totalSuccesses: number;
  totalFailures: number;
  defaultDurationMinutes: number;
  soundEnabled: boolean;
}

export interface PendingExpiredBooking {
  historyEntryId: string;
  chainId: string;
  chainName: string;
  scheduledAt: string;
  expiresAt: string;
  failedAt: string;
  previousStreak: number;
}

export interface BookingHistoryEntry {
  id: string;
  chainId: string;
  chainName: string;
  outcome: 'success' | 'failure';
  scheduledAt: string;
  resolvedAt: string;
  reason?: string;
}

export interface BookingOutcomeMeta {
  chainId: string;
  chainName: string;
  scheduledAt?: Date;
  expiresAt?: Date;
  reason?: string;
}

const DEFAULT_STATS: GlobalBookingStats = {
  currentStreak: 0,
  totalSuccesses: 0,
  totalFailures: 0,
  defaultDurationMinutes: DEFAULT_BOOKING_DURATION_MINUTES,
  soundEnabled: true,
};

type StatsListener = (stats: GlobalBookingStats) => void;
type PendingExpiredListener = (pending: PendingExpiredBooking | null) => void;
type HistoryListener = (history: BookingHistoryEntry[]) => void;

const statsListeners = new Set<StatsListener>();
const pendingExpiredListeners = new Set<PendingExpiredListener>();
const historyListeners = new Set<HistoryListener>();

function emitStats(stats: GlobalBookingStats): void {
  for (const listener of statsListeners) {
    listener(stats);
  }
}

function emitPendingExpired(pending: PendingExpiredBooking | null): void {
  for (const listener of pendingExpiredListeners) {
    listener(pending);
  }
}

function emitHistory(history: BookingHistoryEntry[]): void {
  for (const listener of historyListeners) {
    listener(history);
  }
}

export function subscribeGlobalBookingStats(
  listener: StatsListener,
): () => void {
  statsListeners.add(listener);
  return () => {
    statsListeners.delete(listener);
  };
}

export function subscribePendingExpiredBooking(
  listener: PendingExpiredListener,
): () => void {
  pendingExpiredListeners.add(listener);
  return () => {
    pendingExpiredListeners.delete(listener);
  };
}

export function subscribeBookingHistory(listener: HistoryListener): () => void {
  historyListeners.add(listener);
  return () => {
    historyListeners.delete(listener);
  };
}

function clampDuration(minutes: number): number {
  if (!Number.isFinite(minutes)) return DEFAULT_BOOKING_DURATION_MINUTES;
  return Math.min(120, Math.max(1, Math.round(minutes)));
}

function sanitizeNonNegativeInt(value: unknown): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) {
    return 0;
  }
  return Math.floor(value);
}

function sanitizeStats(raw: unknown): GlobalBookingStats {
  if (!raw || typeof raw !== 'object') return { ...DEFAULT_STATS };
  const record = raw as Partial<GlobalBookingStats>;
  return {
    currentStreak: sanitizeNonNegativeInt(record.currentStreak),
    totalSuccesses: sanitizeNonNegativeInt(record.totalSuccesses),
    totalFailures: sanitizeNonNegativeInt(record.totalFailures),
    defaultDurationMinutes: clampDuration(
      typeof record.defaultDurationMinutes === 'number'
        ? record.defaultDurationMinutes
        : DEFAULT_BOOKING_DURATION_MINUTES,
    ),
    soundEnabled:
      typeof record.soundEnabled === 'boolean' ? record.soundEnabled : true,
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

function isValidHistoryEntry(item: unknown): item is BookingHistoryEntry {
  if (!item || typeof item !== 'object') return false;
  const entry = item as Partial<BookingHistoryEntry>;
  return (
    typeof entry.id === 'string' &&
    typeof entry.chainId === 'string' &&
    typeof entry.chainName === 'string' &&
    (entry.outcome === 'success' || entry.outcome === 'failure') &&
    typeof entry.scheduledAt === 'string' &&
    typeof entry.resolvedAt === 'string'
  );
}

export function getBookingHistory(): BookingHistoryEntry[] {
  try {
    const raw = preferenceStorage.getItem(
      LOCAL_STORAGE_KEYS.GLOBAL_BOOKING_HISTORY,
    );
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isValidHistoryEntry);
  } catch {
    return [];
  }
}

function saveBookingHistory(
  entries: BookingHistoryEntry[],
): BookingHistoryEntry[] {
  const trimmed = entries.slice(0, MAX_BOOKING_HISTORY_ENTRIES);
  try {
    preferenceStorage.setItem(
      LOCAL_STORAGE_KEYS.GLOBAL_BOOKING_HISTORY,
      JSON.stringify(trimmed),
    );
  } catch {
    // ignore quota errors
  }
  emitHistory(trimmed);
  return trimmed;
}

function appendBookingHistoryEntry(
  entry: BookingHistoryEntry,
): BookingHistoryEntry[] {
  const current = getBookingHistory();
  return saveBookingHistory([entry, ...current]);
}

function isValidPendingExpired(item: unknown): item is PendingExpiredBooking {
  if (!item || typeof item !== 'object') return false;
  const record = item as Partial<PendingExpiredBooking>;
  return (
    typeof record.historyEntryId === 'string' &&
    typeof record.chainId === 'string' &&
    typeof record.chainName === 'string' &&
    typeof record.scheduledAt === 'string' &&
    typeof record.expiresAt === 'string' &&
    typeof record.failedAt === 'string' &&
    typeof record.previousStreak === 'number'
  );
}

export function getPendingExpiredBooking(): PendingExpiredBooking | null {
  try {
    const raw = preferenceStorage.getItem(
      LOCAL_STORAGE_KEYS.GLOBAL_BOOKING_PENDING_EXPIRED,
    );
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return isValidPendingExpired(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

function savePendingExpiredBooking(
  pending: PendingExpiredBooking | null,
): PendingExpiredBooking | null {
  try {
    if (!pending) {
      preferenceStorage.removeItem(
        LOCAL_STORAGE_KEYS.GLOBAL_BOOKING_PENDING_EXPIRED,
      );
    } else {
      preferenceStorage.setItem(
        LOCAL_STORAGE_KEYS.GLOBAL_BOOKING_PENDING_EXPIRED,
        JSON.stringify(pending),
      );
    }
  } catch {
    // ignore quota errors
  }
  emitPendingExpired(pending);
  return pending;
}

export function acknowledgePendingExpiredBooking(reason?: string): void {
  const pending = getPendingExpiredBooking();
  const trimmedReason = reason?.trim();
  if (pending && trimmedReason) {
    const history = getBookingHistory();
    const updated = history.map((entry) =>
      entry.id === pending.historyEntryId
        ? { ...entry, reason: trimmedReason }
        : entry,
    );
    saveBookingHistory(updated);
  }
  savePendingExpiredBooking(null);
}

export function recordBookingSuccess(
  meta?: BookingOutcomeMeta,
): GlobalBookingStats {
  const current = getGlobalBookingStats();
  const next = saveGlobalBookingStats({
    ...current,
    currentStreak: current.currentStreak + 1,
    totalSuccesses: current.totalSuccesses + 1,
  });

  if (meta) {
    const nowIso = new Date().toISOString();
    appendBookingHistoryEntry({
      id: randomId('booking'),
      chainId: meta.chainId,
      chainName: meta.chainName,
      outcome: 'success',
      scheduledAt: (meta.scheduledAt ?? new Date()).toISOString(),
      resolvedAt: nowIso,
    });
  }

  return next;
}

export function recordBookingFailure(
  meta?: BookingOutcomeMeta,
): GlobalBookingStats {
  const current = getGlobalBookingStats();
  const previousStreak = current.currentStreak;
  const next = saveGlobalBookingStats({
    ...current,
    currentStreak: 0,
    totalFailures: current.totalFailures + 1,
  });

  if (meta) {
    const nowIso = new Date().toISOString();
    const entryId = randomId('booking');
    const scheduledIso = (meta.scheduledAt ?? new Date()).toISOString();
    const expiresIso = (meta.expiresAt ?? new Date()).toISOString();

    appendBookingHistoryEntry({
      id: entryId,
      chainId: meta.chainId,
      chainName: meta.chainName,
      outcome: 'failure',
      scheduledAt: scheduledIso,
      resolvedAt: nowIso,
      reason: meta.reason?.trim() || undefined,
    });

    savePendingExpiredBooking({
      historyEntryId: entryId,
      chainId: meta.chainId,
      chainName: meta.chainName,
      scheduledAt: scheduledIso,
      expiresAt: expiresIso,
      failedAt: nowIso,
      previousStreak,
    });
  }

  return next;
}

export function setDefaultBookingDuration(minutes: number): GlobalBookingStats {
  const current = getGlobalBookingStats();
  return saveGlobalBookingStats({
    ...current,
    defaultDurationMinutes: clampDuration(minutes),
  });
}

export function setBookingSoundEnabled(enabled: boolean): GlobalBookingStats {
  const current = getGlobalBookingStats();
  return saveGlobalBookingStats({
    ...current,
    soundEnabled: enabled,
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
