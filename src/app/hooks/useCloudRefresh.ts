import { useEffect } from 'react';
import type { Dispatch, SetStateAction } from 'react';
import type { AppState } from '../../types';
import type { MomentumStorage } from '../../storage/MomentumStorage';
import { loadAppDataSnapshot } from './appDataSnapshot';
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
    const refresh = async () => {
      if (running) {
        dirty = true;
        return;
      }
      running = true;
      const before = appShellStore.getState();
      try {
        const data = await loadAppDataSnapshot(storage);
        if (!cancelled && appShellStore.getState() === before) {
          setState((previous) => ({
            ...previous,
            ...data,
            chainsRevision: previous.chainsRevision + 1,
          }));
        } else if (!cancelled) dirty = true;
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
          schedule();
        }
      }
    };
    const schedule = () => {
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => {
        void refresh();
      }, 300);
    };
    const onVisible = () => {
      if (document.visibilityState === 'visible') schedule();
    };
    const unsubscribe = storage.subscribeToChanges(schedule);
    const interval = setInterval(onVisible, 30_000);
    window.addEventListener('online', schedule);
    window.addEventListener('focus', schedule);
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      cancelled = true;
      unsubscribe();
      clearInterval(interval);
      if (timer) clearTimeout(timer);
      window.removeEventListener('online', schedule);
      window.removeEventListener('focus', schedule);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [ready, setState, storage]);
}
