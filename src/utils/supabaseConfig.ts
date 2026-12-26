/* cspell:disable */
/**
 * Supabase 配置检查与环境自动路由 - 轻量级模块，不导入 Supabase SDK
 * - Production: 连接正式库 (gtgnzcjurmtdnzsivgfo)
 * - Staging (*--*.netlify.app / branch-deploy / deploy-preview): 自动路由至独立测试库 (xnrfoprxgxdkkpjjautp)
 */
import { isStaging } from './env';

const envSupabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const envSupabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

export const CLOUD_DATABASE_URL = 'https://gtgnzcjurmtdnzsivgfo.supabase.co';
export const STAGING_DATABASE_URL = 'https://xnrfoprxgxdkkpjjautp.supabase.co';
const STAGING_PUBLISHABLE_KEY =
  'sb_publishable_jBuPN1qOu6kkGgzv6IjUww_YQ2xcrhY';
/* cspell:enable */

const ALLOWED_DATABASE_URLS = new Set([
  CLOUD_DATABASE_URL,
  STAGING_DATABASE_URL,
]);

const useBuiltInStagingTarget =
  isStaging && (!envSupabaseUrl || envSupabaseUrl === CLOUD_DATABASE_URL);

export const resolvedSupabaseUrl: string | undefined = useBuiltInStagingTarget
  ? STAGING_DATABASE_URL
  : envSupabaseUrl;

export const resolvedSupabaseAnonKey: string | undefined =
  useBuiltInStagingTarget ? STAGING_PUBLISHABLE_KEY : envSupabaseAnonKey;

export const isStagingPointingToProd =
  isStaging && resolvedSupabaseUrl === CLOUD_DATABASE_URL;

export const activeSupabaseRef = (() => {
  if (!resolvedSupabaseUrl) return null;
  try {
    return new URL(resolvedSupabaseUrl).hostname.split('.')[0] ?? null;
  } catch {
    return null;
  }
})();

export const isSupabaseConfigured = Boolean(
  resolvedSupabaseUrl &&
  resolvedSupabaseAnonKey &&
  ALLOWED_DATABASE_URLS.has(resolvedSupabaseUrl) &&
  !isStagingPointingToProd,
);
