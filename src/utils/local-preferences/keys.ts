export const LOCAL_STORAGE_KEYS = {
  // UI Preferences
  THEME: 'theme',
  LANGUAGE: 'language',
  NOTIFICATIONS_ENABLED: 'notifications_enabled',
  WEEKLY_FOCUS_GOAL_MINUTES: 'momentum:weekly-focus-goal-minutes',
  GLOBAL_BOOKING_STATS: 'momentum:global-booking-stats',
  GLOBAL_BOOKING_PLAN_ITEM: 'momentum:global-booking-plan-item',
  SESSION_FOCUS_NOTES: 'momentum:session-focus-notes',
  GLOBAL_BOOKING_PENDING_EXPIRED: 'momentum:global-booking-pending-expired',
  GLOBAL_BOOKING_HISTORY: 'momentum:global-booking-history',

  // Ephemeral UI State
  RSIP_CANVAS_STATE: 'momentum:rsip-canvas-state',
  AUTO_RESUME: 'momentum_auto_resume',

  // Service Caches
  TIMER_PREFIX: 'momentum_timer_',
  EXCEPTION_RULES: 'momentum_exception_rules',
  EXCEPTION_RULES_USAGE: 'momentum_rule_usage_records',
  EXCEPTION_RULES_MIGRATION: 'momentum_exception_rules_migration',
  TASK_TIME_STATS: 'momentum_task_time_stats',
} as const;
