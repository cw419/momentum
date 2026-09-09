import { preferenceStorage } from './preferenceStorage';
import { LOCAL_STORAGE_KEYS } from './keys';
import type { Language } from './types';

export function getLanguage(): Language | null {
  try {
    const stored = preferenceStorage.getItem(LOCAL_STORAGE_KEYS.LANGUAGE);
    if (stored === 'en' || stored === 'zh') return stored;
    return null;
  } catch {
    return null;
  }
}

export function setLanguage(language: Language): void {
  try {
    preferenceStorage.setItem(LOCAL_STORAGE_KEYS.LANGUAGE, language);
  } catch {
    // ignore quota errors
  }
}
