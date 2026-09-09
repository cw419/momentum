import { preferenceStorage } from './preferenceStorage';
import { LOCAL_STORAGE_KEYS } from './keys';

export function getTaskTimeStats(): string | null {
  try {
    return preferenceStorage.getItem(LOCAL_STORAGE_KEYS.TASK_TIME_STATS);
  } catch {
    return null;
  }
}

export function setTaskTimeStats(data: string): void {
  try {
    preferenceStorage.setItem(LOCAL_STORAGE_KEYS.TASK_TIME_STATS, data);
  } catch {
    // ignore quota errors
  }
}
