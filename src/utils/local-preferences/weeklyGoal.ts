import { preferenceStorage } from './preferenceStorage';
import { LOCAL_STORAGE_KEYS } from './keys';

export const DEFAULT_WEEKLY_FOCUS_GOAL_MINUTES = 600;
const MIN_GOAL_MINUTES = 60;
const MAX_GOAL_MINUTES = 10080;

export function getWeeklyFocusGoalMinutes(): number {
  try {
    const raw = preferenceStorage.getItem(
      LOCAL_STORAGE_KEYS.WEEKLY_FOCUS_GOAL_MINUTES,
    );
    if (!raw) return DEFAULT_WEEKLY_FOCUS_GOAL_MINUTES;
    const parsed = Number.parseInt(raw, 10);
    if (!Number.isFinite(parsed) || parsed < MIN_GOAL_MINUTES) {
      return DEFAULT_WEEKLY_FOCUS_GOAL_MINUTES;
    }
    return Math.min(parsed, MAX_GOAL_MINUTES);
  } catch {
    return DEFAULT_WEEKLY_FOCUS_GOAL_MINUTES;
  }
}

export function setWeeklyFocusGoalMinutes(minutes: number): number {
  const clamped = Math.min(
    MAX_GOAL_MINUTES,
    Math.max(MIN_GOAL_MINUTES, Math.round(minutes)),
  );
  try {
    preferenceStorage.setItem(
      LOCAL_STORAGE_KEYS.WEEKLY_FOCUS_GOAL_MINUTES,
      String(clamped),
    );
  } catch {
    // ignore quota errors
  }
  return clamped;
}
