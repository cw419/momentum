import { preferenceStorage } from './preferenceStorage';
export function getRaw(key: string): string | null {
  try {
    return preferenceStorage.getItem(key);
  } catch {
    return null;
  }
}

export function setRaw(key: string, value: string): void {
  try {
    preferenceStorage.setItem(key, value);
  } catch {
    // ignore quota errors
  }
}

export function remove(key: string): void {
  try {
    preferenceStorage.removeItem(key);
  } catch {
    // ignore errors
  }
}

export function getAllKeys(): string[] {
  try {
    const keys: string[] = [];
    for (let i = 0; i < preferenceStorage.length; i++) {
      const key = preferenceStorage.key(i);
      if (key) keys.push(key);
    }
    return keys;
  } catch {
    return [];
  }
}
