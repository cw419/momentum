import type {
  AuthGateway,
  BettingGateway,
  ChainStore,
  CheckinGateway,
  DailyPlanStore,
  HistoryStore,
  MaintenanceStore,
  RsipStore,
  SessionStore,
  StorageCapabilities,
  TaskTimeStatsStore,
  UserSettingsGateway,
} from './ports';

export interface MomentumStorage
  extends
    ChainStore,
    SessionStore,
    HistoryStore,
    RsipStore,
    TaskTimeStatsStore,
    MaintenanceStore,
    AuthGateway,
    UserSettingsGateway,
    BettingGateway,
    CheckinGateway,
    DailyPlanStore {
  readonly kind: 'supabase';
  readonly capabilities?: StorageCapabilities;
}
