/**
 * Supabase 配置检查 - 轻量级模块，不导入 Supabase SDK
 * 用于在加载重量级 SDK 之前判断是否需要 Supabase
 */
import { isStaging } from './env';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

export const CLOUD_DATABASE_URL = 'https://gtgnzcjurmtdnzsivgfo.supabase.co';
export const STAGING_DATABASE_URL = 'https://xnrfoprxgxdkkpjjautp.supabase.co';

const ALLOWED_DATABASE_URLS = new Set([
  CLOUD_DATABASE_URL,
  STAGING_DATABASE_URL,
]);

export const isStagingPointingToProd =
  isStaging && supabaseUrl === CLOUD_DATABASE_URL;

export const activeSupabaseRef = (() => {
  if (!supabaseUrl) return null;
  try {
    return new URL(supabaseUrl).hostname.split('.')[0] ?? null;
  } catch {
    return null;
  }
})();

export const isSupabaseConfigured = Boolean(
  supabaseUrl &&
  supabaseAnonKey &&
  ALLOWED_DATABASE_URLS.has(supabaseUrl) &&
  !isStagingPointingToProd,
);
