import { preferenceStorage } from './preferenceStorage';
import { LOCAL_STORAGE_KEYS } from './keys';

export function getNotificationsEnabled(): boolean | null {
  try {
    const stored = preferenceStorage.getItem(
      LOCAL_STORAGE_KEYS.NOTIFICATIONS_ENABLED,
    );
    if (stored === 'true') return true;
    if (stored === 'false') return false;
    return null;
  } catch {
    return null;
  }
}

export function setNotificationsEnabled(enabled: boolean): void {
  try {
    preferenceStorage.setItem(
      LOCAL_STORAGE_KEYS.NOTIFICATIONS_ENABLED,
      enabled.toString(),
    );
  } catch {
    // ignore quota errors
  }
}
