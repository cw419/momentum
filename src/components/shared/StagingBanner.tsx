import { useEffect } from 'react';
import { FlaskConical } from 'lucide-react';
import { isStaging } from '../../utils/env';
import { useI18n } from '../../i18n';

const STAGING_TITLE_PREFIX = '[TEST] ';

export function StagingBanner() {
  const { tr } = useI18n();

  useEffect(() => {
    if (!isStaging) return;
    const originalTitle = document.title;
    if (!originalTitle.startsWith(STAGING_TITLE_PREFIX)) {
      document.title = `${STAGING_TITLE_PREFIX}${originalTitle}`;
    }
    if ('serviceWorker' in navigator) {
      void navigator.serviceWorker
        .getRegistrations()
        .then((registrations) =>
          Promise.all(registrations.map((reg) => reg.unregister())),
        )
        .catch(() => {
          // ignore service worker cleanup errors
        });
    }
    return () => {
      document.title = originalTitle;
    };
  }, []);

  if (!isStaging) return null;

  return (
    <div
      role="status"
      className="pointer-events-none fixed bottom-3 left-3 z-[150] flex items-center gap-1.5 rounded-full border border-amber-600/30 bg-amber-400/95 px-3 py-1.5 text-xs font-semibold text-amber-950 shadow-lg backdrop-blur-sm dark:border-amber-300/40 dark:bg-amber-400 dark:text-slate-950"
    >
      <FlaskConical className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>{tr('测试环境 · Staging', 'Staging Preview')}</span>
    </div>
  );
}
