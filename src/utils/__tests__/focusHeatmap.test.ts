import { describe, expect, it } from 'vitest';
import type { CompletionHistory } from '../../types';
import {
  buildFocusHeatmapData,
  formatFocusMinutes,
  getHeatmapIntensity,
} from '../focusHeatmap';

function makeRecord(
  overrides: Partial<CompletionHistory> & { completedAt: Date },
): CompletionHistory {
  return {
    id: crypto.randomUUID(),
    chainId: 'chain-1',
    duration: 45,
    wasSuccessful: true,
    ...overrides,
  };
}

describe('focusHeatmap', () => {
  it('maps focus minutes to 5 intensity levels', () => {
    expect(getHeatmapIntensity(0)).toBe(0);
    expect(getHeatmapIntensity(1)).toBe(1);
    expect(getHeatmapIntensity(29)).toBe(1);
    expect(getHeatmapIntensity(30)).toBe(2);
    expect(getHeatmapIntensity(89)).toBe(2);
    expect(getHeatmapIntensity(90)).toBe(3);
    expect(getHeatmapIntensity(179)).toBe(3);
    expect(getHeatmapIntensity(180)).toBe(4);
    expect(getHeatmapIntensity(300)).toBe(4);
  });

  it('formats minutes concisely', () => {
    expect(formatFocusMinutes(0)).toBe('0m');
    expect(formatFocusMinutes(45)).toBe('45m');
    expect(formatFocusMinutes(60)).toBe('1h');
    expect(formatFocusMinutes(135)).toBe('2h 15m');
  });

  it('aggregates successful sessions by local date and computes summary metrics', () => {
    // 2026-12-25 is a Friday
    const today = new Date(2026, 11, 25, 15, 0, 0);
    const history: CompletionHistory[] = [
      // Today: 50 + 40 = 90m (intensity 3)
      makeRecord({
        completedAt: new Date(2026, 11, 25, 9, 0, 0),
        duration: 45,
        actualDuration: 50,
      }),
      makeRecord({
        completedAt: new Date(2026, 11, 25, 11, 0, 0),
        duration: 40,
      }),
      // Failed session today should be ignored
      makeRecord({
        completedAt: new Date(2026, 11, 25, 12, 0, 0),
        duration: 60,
        wasSuccessful: false,
      }),
      // Earlier this week (Monday 2026-12-21): 60m
      makeRecord({
        completedAt: new Date(2026, 11, 21, 10, 0, 0),
        duration: 60,
      }),
      // Last week (Wednesday 2026-12-16): 100m
      makeRecord({
        completedAt: new Date(2026, 11, 16, 14, 0, 0),
        duration: 100,
      }),
      // Outside 30 days (2026-11-10): 180m (intensity 4)
      makeRecord({
        completedAt: new Date(2026, 10, 10, 14, 0, 0),
        duration: 180,
      }),
    ];

    const data = buildFocusHeatmapData(history, { weeks: 16, today });

    expect(data.weeks).toHaveLength(16);
    expect(data.weeks[15]).toHaveLength(7);

    // Friday is index 4 (Mon=0..Sun=6), Saturday (5) and Sunday (6) are future
    const fridayCell = data.weeks[15]![4]!;
    expect(fridayCell.date).toBe('2026-12-25');
    expect(fridayCell.isToday).toBe(true);
    expect(fridayCell.isFuture).toBe(false);
    expect(fridayCell.minutes).toBe(90);
    expect(fridayCell.completedCount).toBe(2);
    expect(fridayCell.intensity).toBe(3);

    expect(data.weeks[15]![5]!.isFuture).toBe(true);
    expect(data.weeks[15]![6]!.isFuture).toBe(true);

    expect(data.summary.todayMinutes).toBe(90);
    expect(data.summary.thisWeekMinutes).toBe(150);
    expect(data.summary.lastWeekMinutes).toBe(100);
    expect(data.summary.weekDeltaMinutes).toBe(50);
    expect(data.summary.activeDaysLast30).toBe(3);
  });

  it('clamps legacy early-completion records by startedAt-to-completedAt span', () => {
    const today = new Date(2026, 11, 25, 15, 0, 0);
    const history: CompletionHistory[] = [
      makeRecord({
        startedAt: new Date(2026, 11, 25, 14, 0, 0),
        completedAt: new Date(2026, 11, 25, 14, 1, 0),
        duration: 50,
        actualDuration: 50,
      }),
    ];

    const data = buildFocusHeatmapData(history, { weeks: 1, today });
    expect(data.summary.todayMinutes).toBe(1);
  });
});
