import React, { useEffect, useMemo, useState } from 'react';
import type { MomentumStorage } from './MomentumStorage';
import { StorageContext } from './storageContextValue';
import { StorageModeContext } from './storageModeContextValue';
import { isSupabaseConfigured } from '../utils/supabaseConfig';
import { realTimeSyncService } from '../services/RealTimeSyncService';
import { RecycleBinService } from '../services/RecycleBinService';
import { migrationCoordinator } from '../services/migration';
import { logger } from '../utils/logger';
import { useI18n } from '../i18n';
import { normalizeUnknownError } from '../utils/errors/normalizeError';

interface StorageProviderProps {
  storage?: MomentumStorage;
  children: React.ReactNode;
}

export function StorageProvider({ storage, children }: StorageProviderProps) {
  const { tr } = useI18n();
  const [dynamicStorage, setDynamicStorage] = useState<MomentumStorage | null>(
    storage ?? null,
  );
  const [loadError, setLoadError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const mode = storage?.kind ?? 'supabase';

  useEffect(() => {
    if (storage || !isSupabaseConfigured) return;
    let cancelled = false;
    setLoadError(false);
    import('../utils/supabaseStorage')
      .then(({ supabaseStorage }) => {
        if (!cancelled) setDynamicStorage(supabaseStorage);
      })
      .catch((error: unknown) => {
        logger.error(
          'STORAGE',
          'Failed to load cloud storage',
          undefined,
          normalizeUnknownError(error),
        );
        if (!cancelled) setLoadError(true);
      });
    return () => {
      cancelled = true;
    };
  }, [storage, attempt]);

  const resolvedStorage = storage ?? dynamicStorage;
  const storageModeContextValue = useMemo(
    () => ({
      mode,
      canUseSupabase: isSupabaseConfigured,
      isChoicePending: false,
      setMode: () => {},
      dismissFirstLaunchHint: () => {},
    }),
    [mode],
  );

  useEffect(() => {
    if (!resolvedStorage) return;

    realTimeSyncService.setStorage(resolvedStorage);
    RecycleBinService.setStorage(resolvedStorage);
    migrationCoordinator.setStorage(resolvedStorage);
    return () => {
      realTimeSyncService.setStorage(null);
      RecycleBinService.setStorage(null);
      migrationCoordinator.setStorage(null);
    };
  }, [resolvedStorage]);

  if (!resolvedStorage) {
    return (
      <div className="bg-background flex min-h-screen items-center justify-center">
        <div className="text-center">
          <div className="gradient-primary mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl shadow-lg">
            <div className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white"></div>
          </div>
          <p className="text-sm text-gray-500 dark:text-slate-400">
            {!isSupabaseConfigured
              ? tr(
                  '云端配置缺失，请检查安装版本。',
                  'Cloud configuration is missing. Check this installation.',
                )
              : loadError
                ? tr(
                    '云端加载失败，请重试。',
                    'Cloud storage failed to load. Please retry.',
                  )
                : tr('初始化云端存储…', 'Initializing cloud storage…')}
          </p>
          {loadError && (
            <button
              type="button"
              onClick={() => setAttempt((value) => value + 1)}
            >
              {tr('重试', 'Retry')}
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <StorageModeContext.Provider value={storageModeContextValue}>
      <StorageContext.Provider value={resolvedStorage}>
        {children}
      </StorageContext.Provider>
    </StorageModeContext.Provider>
  );
}
