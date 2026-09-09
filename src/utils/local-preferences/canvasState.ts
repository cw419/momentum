import { preferenceStorage } from './preferenceStorage';
import { LOCAL_STORAGE_KEYS } from './keys';
import type { CanvasState } from './types';

export function getCanvasState(): CanvasState | null {
  try {
    const stored = preferenceStorage.getItem(
      LOCAL_STORAGE_KEYS.RSIP_CANVAS_STATE,
    );
    if (!stored) return null;

    const parsed = JSON.parse(stored) as CanvasState;
    if (
      typeof parsed.scale === 'number' &&
      typeof parsed.positionX === 'number' &&
      typeof parsed.positionY === 'number'
    ) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

export function setCanvasState(state: CanvasState): void {
  try {
    preferenceStorage.setItem(
      LOCAL_STORAGE_KEYS.RSIP_CANVAS_STATE,
      JSON.stringify(state),
    );
  } catch {
    // ignore quota errors
  }
}

export function clearCanvasState(): void {
  try {
    preferenceStorage.removeItem(LOCAL_STORAGE_KEYS.RSIP_CANVAS_STATE);
  } catch {
    // ignore errors
  }
}
