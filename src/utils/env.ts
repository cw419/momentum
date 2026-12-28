const mode = import.meta.env.MODE;
const configuredAppEnv = import.meta.env.VITE_APP_ENV;

// Keep semantics aligned with previous `process.env.NODE_ENV === 'development'` checks:
// - `isDev` is only true for Vite's default dev mode ("development"), not for "test".
export const isDev = mode === 'development';
export const isProd = mode === 'production';

export const isTest = mode === 'test';

function isStagingPreviewHostname(hostname: string): boolean {
  const isNetlifyPreview =
    hostname.includes('--') && hostname.endsWith('.netlify.app');
  const isCloudflarePagesPreview =
    hostname.endsWith('.pages.dev') && hostname.split('.').length >= 4;
  return isNetlifyPreview || isCloudflarePagesPreview;
}

const isPreviewHost =
  typeof window !== 'undefined' &&
  isStagingPreviewHostname(window.location.hostname);

export const appEnv: 'production' | 'staging' | 'development' | 'test' =
  configuredAppEnv === 'staging' || isPreviewHost
    ? 'staging'
    : configuredAppEnv === 'production'
      ? 'production'
      : isDev
        ? 'development'
        : isTest
          ? 'test'
          : 'production';

export const isStaging = appEnv === 'staging';
