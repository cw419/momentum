import { describe, expect, it } from 'vitest';
import {
  addPlanUnits,
  closeOverdueDailyPlans,
  createTodayPlan,
  getLocalPlanDate,
  removePendingPlanUnits,
  removePlanItemById,
  setPlanItemStarted,
  setPlanItemStatus,
  updatePlanItemNote,
} from '../dailyPlans';

describe('dailyPlans', () => {
  it('uses the local calendar date', () => {
    expect(getLocalPlanDate(new Date(2026, 7, 24, 23, 30))).toBe('2026-08-24');
  });

  it('represents each planned repetition as an independent plan unit', () => {
    const plan = addPlanUnits(createTodayPlan(new Date(2026, 7, 24)), 'A', 3);
    expect(plan.items).toHaveLength(3);
    expect(plan.items.every((item) => item.chainId === 'A')).toBe(true);
  });

  it('only removes unfinished plan units', () => {
    const plan = addPlanUnits(createTodayPlan(), 'A', 3);
    const completed = setPlanItemStatus(plan, plan.items[0]!.id, 'completed');
    const reduced = removePendingPlanUnits(completed, 'A', 2);
    expect(reduced.items).toHaveLength(1);
    expect(reduced.items[0]!.status).toBe('completed');
  });

  it('records the actual start and completion times for a plan unit', () => {
    const plan = addPlanUnits(createTodayPlan(), 'A', 1);
    const startedAt = new Date('2026-08-24T09:10:00.000Z');
    const completedAt = new Date('2026-08-24T09:43:00.000Z');
    const started = setPlanItemStarted(plan, plan.items[0]!.id, startedAt);
    const completed = setPlanItemStatus(
      started,
      plan.items[0]!.id,
      'completed',
      completedAt,
      'history-1',
    );

    expect(completed.items[0]).toMatchObject({
      startedAt,
      completedAt,
      completionHistoryId: 'history-1',
    });
  });

  it('closes overdue plans without removing completed units', () => {
    const plan = addPlanUnits(createTodayPlan(new Date(2026, 7, 23)), 'A', 2);
    const completed = setPlanItemStatus(plan, plan.items[0]!.id, 'completed');
    const [closed] = closeOverdueDailyPlans([completed], '2026-08-24');
    expect(closed?.closedAt).toBeDefined();
    expect(closed?.items.map((item) => item.status)).toEqual([
      'completed',
      'incomplete',
    ]);
  });

  it('syncs daily note across all pending units of a chain and inherits on new units', () => {
    const plan = addPlanUnits(createTodayPlan(), 'A', 2);
    const firstId = plan.items[0]!.id;

    const withNote = updatePlanItemNote(plan, firstId, '  读 Attention 论文  ');
    expect(withNote.items[0]!.note).toBe('读 Attention 论文');
    expect(withNote.items[1]!.note).toBe('读 Attention 论文');

    const withThird = addPlanUnits(withNote, 'A', 1);
    expect(withThird.items[2]!.note).toBe('读 Attention 论文');

    const cleared = updatePlanItemNote(withThird, firstId, '   ');
    expect(cleared.items.every((item) => item.note === undefined)).toBe(true);
  });

  it('updates only the targeted pending unit when singleItemOnly is true', () => {
    const plan = addPlanUnits(createTodayPlan(), 'A', 2);
    const firstId = plan.items[0]!.id;
    const withShared = updatePlanItemNote(plan, firstId, '默认备注');

    const singleUpdated = updatePlanItemNote(
      withShared,
      firstId,
      '第一轮专属目标',
      {
        singleItemOnly: true,
      },
    );
    expect(singleUpdated.items[0]!.note).toBe('第一轮专属目标');
    expect(singleUpdated.items[1]!.note).toBe('默认备注');

    const singleCleared = updatePlanItemNote(singleUpdated, firstId, '  ', {
      singleItemOnly: true,
    });
    expect(singleCleared.items[0]!.note).toBeUndefined();
    expect(singleCleared.items[1]!.note).toBe('默认备注');
  });

  it('removes a specific pending plan item by id without removing completed items', () => {
    const plan = addPlanUnits(createTodayPlan(), 'A', 2);
    const firstId = plan.items[0]!.id;
    const secondId = plan.items[1]!.id;
    const completedFirst = setPlanItemStatus(plan, firstId, 'completed');

    expect(removePlanItemById(completedFirst, firstId).items).toHaveLength(2);
    const removedSecond = removePlanItemById(completedFirst, secondId);
    expect(removedSecond.items).toHaveLength(1);
    expect(removedSecond.items[0]!.id).toBe(firstId);
  });
});
