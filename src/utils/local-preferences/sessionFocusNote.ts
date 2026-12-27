import type { CompletionHistory } from '../../types';
import { preferenceStorage } from './preferenceStorage';
import { LOCAL_STORAGE_KEYS } from './keys';
import { decodeLegacyHtmlEntities } from '../decodeLegacyHtmlEntities';

interface SessionFocusStore {
  sessions: Record<string, string>;
  pendingByChain: Record<string, string>;
}

function readStore(): SessionFocusStore {
  try {
    const raw = preferenceStorage.getItem(
      LOCAL_STORAGE_KEYS.SESSION_FOCUS_NOTES,
    );
    if (!raw) return { sessions: {}, pendingByChain: {} };
    const parsed = JSON.parse(raw) as Partial<SessionFocusStore>;
    return {
      sessions:
        parsed.sessions && typeof parsed.sessions === 'object'
          ? parsed.sessions
          : {},
      pendingByChain:
        parsed.pendingByChain && typeof parsed.pendingByChain === 'object'
          ? parsed.pendingByChain
          : {},
    };
  } catch {
    return { sessions: {}, pendingByChain: {} };
  }
}

function writeStore(store: SessionFocusStore): void {
  try {
    preferenceStorage.setItem(
      LOCAL_STORAGE_KEYS.SESSION_FOCUS_NOTES,
      JSON.stringify(store),
    );
  } catch {
    // ignore storage errors
  }
}

export function getSessionFocusKey(session: {
  id?: string;
  chainId: string;
  startedAt: Date;
}): string {
  return session.id || `${session.chainId}:${session.startedAt.getTime()}`;
}

export function getSessionFocusNote(sessionKey: string): string {
  if (!sessionKey) return '';
  return readStore().sessions[sessionKey] ?? '';
}

export function setSessionFocusNote(sessionKey: string, note: string): void {
  if (!sessionKey) return;
  const store = readStore();
  const trimmed = note.trim();
  if (trimmed) {
    store.sessions[sessionKey] = trimmed;
  } else {
    delete store.sessions[sessionKey];
  }
  writeStore(store);
}

export function clearSessionFocusNote(sessionKey: string): void {
  if (!sessionKey) return;
  const store = readStore();
  if (!(sessionKey in store.sessions)) return;
  delete store.sessions[sessionKey];
  writeStore(store);
}

export function setPendingStartFocusNote(chainId: string, note: string): void {
  if (!chainId) return;
  const store = readStore();
  const trimmed = note.trim();
  if (trimmed) {
    store.pendingByChain[chainId] = trimmed;
  } else {
    delete store.pendingByChain[chainId];
  }
  writeStore(store);
}

export function consumePendingStartFocusNote(chainId: string): string {
  if (!chainId) return '';
  const store = readStore();
  const value = store.pendingByChain[chainId] ?? '';
  if (chainId in store.pendingByChain) {
    delete store.pendingByChain[chainId];
    writeStore(store);
  }
  return value;
}

export function getLastCompletionNote(
  history: CompletionHistory[] | undefined,
  chainId: string,
): string | undefined {
  if (!history || history.length === 0) return undefined;
  let latest: CompletionHistory | null = null;
  let latestTime = -1;

  for (const record of history) {
    if (record.chainId !== chainId || !record.wasSuccessful) continue;
    const text = (record.description || record.notes || '').trim();
    if (!text) continue;
    const ts = new Date(record.completedAt).getTime();
    if (ts > latestTime) {
      latestTime = ts;
      latest = record;
    }
  }

  return latest
    ? decodeLegacyHtmlEntities(
        (latest.description || latest.notes || '').trim(),
      ) || undefined
    : undefined;
}
