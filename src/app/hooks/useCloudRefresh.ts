import { useEffect } from 'react';
import type { Dispatch, SetStateAction } from 'react';
import type { AppState } from '../../types';
import type { MomentumStorage } from '../../storage/MomentumStorage';
import { APP_DATA_TABLES, loadCloudChanges } from './cloudChangeSnapshot';
import { appShellStore } from '../../stores/appShellStore';
import { normalizeUnknownError } from '../../utils/errors/normalizeError';
import { logger } from '../../utils/logger';
import { toast } from '../../utils/toast';

export function useCloudRefresh(
  storage: MomentumStorage,
  ready: boolean,
  setState: Dispatch<SetStateAction<AppState>>,
) {
  useEffect(() => {
    if (!ready || !storage.subscribeToChanges) return;
    let cancelled = false;
    let running = false;
    let dirty = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let reportedError = false;
    let pendingTables = new Set<string>();
    const refresh = async () => {
      if (running) {
        dirty = true;
        return;
      }
      running = true;
      const tables = pendingTables;
      pendingTables = new Set();
      const before = appShellStore.getState();
      try {
        const data = await loadCloudChanges(storage, tables);
        const changedKeys = Object.keys(data) as Array<keyof AppState>;
        const current = appShellStore.getState();
        if (
          !cancelled &&
          changedKeys.every((key) => current[key] === before[key])
        ) {
          setState((previous) => ({
            ...previous,
            ...data,
            chainsRevision: previous.chainsRevision + (data.chains ? 1 : 0),
          }));
        } else if (!cancelled) {
          for (const table of tables) pendingTables.add(table);
          dirty = true;
        }
        reportedError = false;
      } catch (error) {
        logger.warn(
          'CLOUD_SYNC',
          'Cloud refresh failed',
          undefined,
          normalizeUnknownError(error),
        );
        if (!reportedError && !cancelled)
          toast.error(
            '云端同步失败，请检查网络后重试 / Cloud sync failed. Check your connection.',
          );
        reportedError = true;
      } finally {
        running = false;
        if (dirty && !cancelled) {
          dirty = false;
          schedulePending();
        }
      }
    };
    const schedulePending = () => {
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => {
        void refresh();
      }, 300);
    };
    const schedule = (table?: string) => {
      pendingTables.add(table ?? '*');
      schedulePending();
    };
    const onWake = () => schedule();
    const onVisible = () => {
      if (document.visibilityState === 'visible') schedule();
    };
    const unsubscribe = storage.subscribeToChanges(schedule, APP_DATA_TABLES);
    window.addEventListener('online', onWake);
    window.addEventListener('focus', onWake);
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      cancelled = true;
      unsubscribe();
      if (timer) clearTimeout(timer);
      window.removeEventListener('online', onWake);
      window.removeEventListener('focus', onWake);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [ready, setState, storage]);
}
