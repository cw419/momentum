import { useEffect } from 'react';
import { AlertTriangle, FlaskConical } from 'lucide-react';
import { isStaging } from '../../utils/env';
import {
  activeSupabaseRef,
  isStagingPointingToProd,
} from '../../utils/supabaseConfig';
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
        );
    }
    return () => {
      document.title = originalTitle;
    };
  }, []);

  if (!isStaging) return null;

  if (isStagingPointingToProd) {
    return (
      <div
        role="alert"
        className="fixed inset-x-0 top-0 z-[200] flex items-center justify-center gap-2 bg-red-600 px-4 py-2 text-xs font-semibold text-white shadow-lg"
      >
        <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span>
          {tr(
            '测试环境误连正式库，已阻止连接！请在 Netlify Branch deploys 环境变量中配置 Staging 数据库。',
            'Staging build points to Production DB — connection blocked! Set Staging Supabase env vars for Branch deploys in Netlify.',
          )}
        </span>
      </div>
    );
  }

  const shortRef = activeSupabaseRef ? activeSupabaseRef.slice(0, 6) : null;

  return (
    <div
      role="status"
      title={
        activeSupabaseRef ? `Supabase project: ${activeSupabaseRef}` : undefined
      }
      className="pointer-events-none fixed bottom-3 left-3 z-[150] flex items-center gap-1.5 rounded-full border border-amber-600/30 bg-amber-400/95 px-3 py-1.5 text-xs font-semibold text-amber-950 shadow-lg backdrop-blur-sm dark:border-amber-300/40 dark:bg-amber-400 dark:text-slate-950"
    >
      <FlaskConical className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>
        {shortRef
          ? tr(`测试环境 · db:${shortRef}`, `Staging · db:${shortRef}`)
          : tr('测试环境 · Staging', 'Staging Preview')}
      </span>
    </div>
  );
}
