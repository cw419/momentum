import { useEffect, useState, type ReactNode } from 'react';
import type { SessionStore, UserSettingsGateway } from '../storage/ports';
import {
  connectPreferences,
  refreshPreferences,
} from '../utils/local-preferences/preferenceStorage';
import { normalizeUnknownError } from '../utils/errors/normalizeError';
import { logger } from '../utils/logger';

export function CloudPreferencesGate({
  storage,
  children,
}: {
  storage: Pick<UserSettingsGateway, 'getPreferences' | 'writePreference'> &
    Pick<SessionStore, 'subscribeToChanges'>;
  children: ReactNode;
}) {
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (!storage.getPreferences || !storage.writePreference) {
      setReady(true);
      return;
    }
    let cancelled = false;
    let disconnect: (() => void) | undefined;
    let unsubscribe: (() => void) | undefined;
    const refresh = () => {
      void refreshPreferences().catch((error: unknown) =>
        logger.warn(
          'PREFERENCES',
          'Refresh failed',
          undefined,
          normalizeUnknownError(error),
        ),
      );
    };
    setFailed(false);
    void connectPreferences({
      read: storage.getPreferences,
      write: storage.writePreference,
    })
      .then((cleanup) => {
        if (cancelled) {
          cleanup();
          return;
        }
        disconnect = cleanup;
        unsubscribe = storage.subscribeToChanges?.(refresh, [
          'account_preferences',
        ]);
        setReady(true);
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });
    window.addEventListener('online', refresh);
    window.addEventListener('focus', refresh);
    return () => {
      cancelled = true;
      disconnect?.();
      unsubscribe?.();
      window.removeEventListener('online', refresh);
      window.removeEventListener('focus', refresh);
    };
  }, [storage, attempt]);
  if (ready) return <>{children}</>;
  return (
    <div role="status" className="p-8">
      {failed
        ? '云端数据加载失败 / Cloud data could not be loaded'
        : '正在读取云端数据 / Loading cloud data'}
      {failed && (
        <button onClick={() => setAttempt((value) => value + 1)}>
          重试 / Retry
        </button>
      )}
    </div>
  );
}
