import type { CompletionHistory } from '../types';

export type HeatmapIntensity = 0 | 1 | 2 | 3 | 4;

export interface HeatmapCell {
  date: string;
  weekday: number;
  minutes: number;
  completedCount: number;
  intensity: HeatmapIntensity;
  isToday: boolean;
  isFuture: boolean;
}

export interface FocusRhythmSummary {
  todayMinutes: number;
  thisWeekMinutes: number;
  lastWeekMinutes: number;
  weekDeltaMinutes: number;
  activeDaysLast30: number;
}

export interface FocusHeatmapData {
  weeks: HeatmapCell[][];
  summary: FocusRhythmSummary;
}

interface DayBucket {
  minutes: number;
  completedCount: number;
}

export function formatLocalDateKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function startOfLocalDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

function addLocalDays(date: Date, days: number): Date {
  const next = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  next.setDate(next.getDate() + days);
  return next;
}

function startOfIsoWeek(date: Date): Date {
  const day = startOfLocalDay(date);
  const weekday = (day.getDay() + 6) % 7;
  return addLocalDays(day, -weekday);
}

export function getHeatmapIntensity(minutes: number): HeatmapIntensity {
  if (minutes <= 0) return 0;
  if (minutes < 30) return 1;
  if (minutes < 90) return 2;
  if (minutes < 180) return 3;
  return 4;
}

export function formatFocusMinutes(minutes: number): string {
  const safe = Math.max(0, Math.round(minutes));
  if (safe < 60) return `${safe}m`;
  const hours = Math.floor(safe / 60);
  const remaining = safe % 60;
  return remaining === 0 ? `${hours}h` : `${hours}h ${remaining}m`;
}

function resolveRecordMinutes(
  record: CompletionHistory,
  completedAt: Date,
): number {
  const rawDuration = record.actualDuration ?? record.duration ?? 0;
  let minutes = Math.max(0, Math.round(rawDuration));
  if (record.startedAt) {
    const startedAt =
      record.startedAt instanceof Date
        ? record.startedAt
        : new Date(record.startedAt);
    const spanMs = completedAt.getTime() - startedAt.getTime();
    if (!Number.isNaN(startedAt.getTime()) && spanMs > 0) {
      const spanMinutes = Math.max(1, Math.ceil(spanMs / 60_000));
      minutes = Math.min(minutes, spanMinutes);
    }
  }
  return minutes;
}

function aggregateDailyBuckets(
  history: CompletionHistory[],
): Map<string, DayBucket> {
  const buckets = new Map<string, DayBucket>();
  for (const record of history) {
    if (!record.wasSuccessful) continue;
    const completedAt =
      record.completedAt instanceof Date
        ? record.completedAt
        : new Date(record.completedAt);
    if (Number.isNaN(completedAt.getTime())) continue;

    const minutes = resolveRecordMinutes(record, completedAt);
    const key = formatLocalDateKey(completedAt);
    const current = buckets.get(key) ?? { minutes: 0, completedCount: 0 };
    buckets.set(key, {
      minutes: current.minutes + minutes,
      completedCount: current.completedCount + 1,
    });
  }
  return buckets;
}

function sumRangeMinutes(
  buckets: Map<string, DayBucket>,
  start: Date,
  end: Date,
): number {
  let total = 0;
  for (
    let cursor = startOfLocalDay(start);
    cursor <= end;
    cursor = addLocalDays(cursor, 1)
  ) {
    const bucket = buckets.get(formatLocalDateKey(cursor));
    if (bucket) total += bucket.minutes;
  }
  return total;
}

function countActiveDays(
  buckets: Map<string, DayBucket>,
  start: Date,
  end: Date,
): number {
  let count = 0;
  for (
    let cursor = startOfLocalDay(start);
    cursor <= end;
    cursor = addLocalDays(cursor, 1)
  ) {
    const bucket = buckets.get(formatLocalDateKey(cursor));
    if (bucket && bucket.minutes > 0) count += 1;
  }
  return count;
}

export function buildFocusHeatmapData(
  history: CompletionHistory[],
  options: { weeks?: number; today?: Date } = {},
): FocusHeatmapData {
  const weekCount = Math.max(1, options.weeks ?? 16);
  const today = startOfLocalDay(options.today ?? new Date());
  const todayKey = formatLocalDateKey(today);
  const buckets = aggregateDailyBuckets(history);

  const currentWeekStart = startOfIsoWeek(today);
  const gridStart = addLocalDays(currentWeekStart, -(weekCount - 1) * 7);

  const weeks: HeatmapCell[][] = [];
  for (let weekIndex = 0; weekIndex < weekCount; weekIndex += 1) {
    const column: HeatmapCell[] = [];
    for (let weekday = 0; weekday < 7; weekday += 1) {
      const cellDate = addLocalDays(gridStart, weekIndex * 7 + weekday);
      const dateKey = formatLocalDateKey(cellDate);
      const isFuture = cellDate > today;
      const bucket = isFuture ? undefined : buckets.get(dateKey);
      const minutes = bucket?.minutes ?? 0;
      column.push({
        date: dateKey,
        weekday,
        minutes,
        completedCount: bucket?.completedCount ?? 0,
        intensity: isFuture ? 0 : getHeatmapIntensity(minutes),
        isToday: dateKey === todayKey,
        isFuture,
      });
    }
    weeks.push(column);
  }

  const todayMinutes = buckets.get(todayKey)?.minutes ?? 0;
  const thisWeekMinutes = sumRangeMinutes(buckets, currentWeekStart, today);
  const lastWeekStart = addLocalDays(currentWeekStart, -7);
  const lastWeekEnd = addLocalDays(currentWeekStart, -1);
  const lastWeekMinutes = sumRangeMinutes(buckets, lastWeekStart, lastWeekEnd);
  const activeDaysLast30 = countActiveDays(
    buckets,
    addLocalDays(today, -29),
    today,
  );

  return {
    weeks,
    summary: {
      todayMinutes,
      thisWeekMinutes,
      lastWeekMinutes,
      weekDeltaMinutes: thisWeekMinutes - lastWeekMinutes,
      activeDaysLast30,
    },
  };
}
