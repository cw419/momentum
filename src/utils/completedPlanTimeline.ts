import type { EventInput } from '@fullcalendar/core';
import type { Chain, CompletionHistory, DailyPlanItem } from '../types';

function localDate(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

interface TimelineRecord {
  id: string;
  chainId: string;
  startedAt: Date;
  completedAt: Date;
  description?: string;
  notes?: string;
}

function toTimelineEvent(
  record: TimelineRecord,
  chainById: Map<string, Chain>,
  tr: (zh: string, en: string) => string,
): EventInput {
  const chain = chainById.get(record.chainId);
  const start = record.startedAt;
  const completed = record.completedAt;
  // FullCalendar requires a positive interval. Normal sessions are longer.
  const end =
    completed.getTime() > start.getTime()
      ? completed
      : new Date(start.getTime() + 60 * 1000);

  const isGoal = chain?.taskDirection === 'goal';

  return {
    id: record.id,
    title: `✓ [${tr(
      isGoal ? '目标项' : '周期项',
      isGoal ? 'Goal' : 'Periodic',
    )}] ${chain?.name ?? ''}`,
    start,
    end,
    backgroundColor: isGoal ? '#eef2ff' : '#f0f9ff',
    borderColor: isGoal ? '#6366f1' : '#0ea5e9',
    textColor: isGoal ? '#312e81' : '#0c4a6e',
    classNames: [
      isGoal ? 'momentum-fc-event--goal' : 'momentum-fc-event--periodic',
    ],
    extendedProps: {
      durationMinutes: Math.max(
        1,
        Math.round((end.getTime() - start.getTime()) / 60000),
      ),
      description: record.description,
      notes: record.notes,
      taskDirection: chain?.taskDirection ?? 'periodic',
      completionStatus: 'completed',
    },
  } satisfies EventInput;
}

/**
 * Builds today's timeline from all successful completion history. Completed
 * daily-plan units remain a fallback for pre-migration records that still have
 * timestamps on the plan item but not on their completion-history entry.
 */
export function completedHistoryToEvents(
  history: CompletionHistory[],
  completedPlanItems: DailyPlanItem[],
  chainById: Map<string, Chain>,
  tr: (zh: string, en: string) => string,
  today: string = localDate(new Date()),
): EventInput[] {
  const timedHistory = history
    .filter(
      (item) =>
        item.wasSuccessful &&
        item.startedAt &&
        localDate(item.completedAt) === today,
    )
    .map((item) => ({
      id: item.id ?? `${item.chainId}-${item.completedAt.getTime()}`,
      chainId: item.chainId,
      startedAt: item.startedAt!,
      completedAt: item.completedAt,
      description: item.description,
      notes: item.notes,
    }));
  const legacyHistoryIds = new Set(
    history
      .filter((item) => item.id && !item.startedAt)
      .map((item) => item.id!),
  );
  const legacyPlannedRecords = completedPlanItems
    .filter(
      (item) =>
        item.status === 'completed' &&
        item.startedAt &&
        item.completedAt &&
        localDate(item.completedAt) === today &&
        (!item.completionHistoryId ||
          legacyHistoryIds.has(item.completionHistoryId)),
    )
    .map((item) => ({
      id: `plan-${item.id}`,
      chainId: item.chainId,
      startedAt: item.startedAt!,
      completedAt: item.completedAt!,
    }));

  return [...timedHistory, ...legacyPlannedRecords]
    .filter((item) => {
      const chain = chainById.get(item.chainId);
      return chain != null && chain.deletedAt == null;
    })
    .map((item) => toTimelineEvent(item, chainById, tr));
}
