const mode = import.meta.env.MODE;
const configuredAppEnv = import.meta.env.VITE_APP_ENV;

// Keep semantics aligned with previous `process.env.NODE_ENV === 'development'` checks:
// - `isDev` is only true for Vite's default dev mode ("development"), not for "test".
export const isDev = mode === 'development';
export const isProd = mode === 'production';

export const isTest = mode === 'test';

const isNetlifyPreviewHost =
  typeof window !== 'undefined' &&
  window.location.hostname.includes('--') &&
  window.location.hostname.endsWith('.netlify.app');

export const appEnv: 'production' | 'staging' | 'development' | 'test' =
  configuredAppEnv === 'staging' || isNetlifyPreviewHost
    ? 'staging'
    : configuredAppEnv === 'production'
      ? 'production'
      : isDev
        ? 'development'
        : isTest
          ? 'test'
          : 'production';

export const isStaging = appEnv === 'staging';
