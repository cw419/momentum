import type {
  ActiveSession,
  Chain,
  CompletionHistory,
  DeletedChain,
  RSIPExecutionRecord,
  RSIPLibraryEntry,
  RSIPMeta,
  RSIPNode,
  RSIPNodeGroup,
  RSIPRunRecord,
  RSIPTaskLink,
  ScheduledSession,
  TaskTimeStats,
  DailyPlan,
} from '../types';
import type { PetState } from '../types/pet';
import type {
  AuthenticationResult,
  AuthSession,
  AuthStateChangeEvent,
  AuthUser,
} from '../domain/auth';
import type {
  BetPlacementRequest,
  BetPlacementResult,
} from '../domain/betting';
import type { CheckinResult, CheckinStats } from '../domain/checkin';
import type { AppError } from '../domain/errors';
import type { Result } from '../domain/result';
import type {
  GamblingSettings,
  UpdateSettingsResult,
} from '../domain/userSettings';

export interface ChainStore {
  getChains(): Promise<Chain[]>;
  saveChains(chains: Chain[]): Promise<void>;
  /** Apply changed fields only. Omitted chains are never deleted. */
  applyChainChanges(previous: Chain[], next: Chain[]): Promise<void>;
  upsertChain(chain: Chain): Promise<void>;
  getActiveChains(): Promise<Chain[]>;
  getDeletedChains(): Promise<DeletedChain[]>;
  softDeleteChain(chainId: string): Promise<void>;
  restoreChain(chainId: string): Promise<void>;
  permanentlyDeleteChain(chainId: string): Promise<void>;
  cleanupExpiredDeletedChains(olderThanDays?: number): Promise<number>;
}

export interface DailyPlanStore {
  getDailyPlans(): Promise<DailyPlan[]>;
  saveDailyPlans(plans: DailyPlan[]): Promise<void>;
}

export interface SessionStore {
  setSessionPaused?(
    session: ActiveSession,
    paused: boolean,
    resumeAfterSeconds?: number,
  ): Promise<void>;
  finishSession?(
    session: ActiveSession,
    successful: boolean,
    description?: string,
    notes?: string,
  ): Promise<{
    record: CompletionHistory;
    completedGroupId?: string;
    newlyCompleted: boolean;
  } | null>;
  scheduleSessionResume?(
    session: ActiveSession,
    resumeAt: Date | null,
  ): Promise<void>;
  subscribeToChanges?(
    callback: (table?: string) => void,
    tables?: readonly string[],
  ): () => void;

  getScheduledSessions(): Promise<ScheduledSession[]>;
  saveScheduledSessions(sessions: ScheduledSession[]): Promise<void>;
  setScheduledSession(session: ScheduledSession): Promise<void>;
  removeScheduledSession(chainId: string): Promise<void>;
  getActiveSession(): Promise<ActiveSession | null>;
  saveActiveSession(session: ActiveSession | null): Promise<void>;
}

export interface HistoryStore {
  getCompletionHistory(): Promise<CompletionHistory[]>;
  saveCompletionHistory(history: CompletionHistory[]): Promise<void>;
  appendCompletionHistory(record: CompletionHistory): Promise<void>;
  updateCompletionHistory(
    id: string,
    updates: Pick<CompletionHistory, 'description' | 'notes'>,
  ): Promise<void>;
}

export interface RsipStore {
  archiveRSIPNodesAndRemove?(
    nodeIds: string[],
  ): Promise<{ nodes: RSIPNode[]; library: RSIPLibraryEntry[] }>;
  createRSIPNodesWithMeta?(nodes: RSIPNode[], meta: RSIPMeta): Promise<void>;
  getRSIPNodes(): Promise<RSIPNode[]>;
  saveRSIPNodes(nodes: RSIPNode[]): Promise<void>;
  upsertRSIPNode(node: RSIPNode): Promise<void>;
  removeRSIPNodes(nodeIds: string[]): Promise<void>;
  getRSIPMeta(): Promise<RSIPMeta>;
  saveRSIPMeta(meta: RSIPMeta): Promise<void>;
  getRSIPGroups(): Promise<RSIPNodeGroup[]>;
  saveRSIPGroups(groups: RSIPNodeGroup[]): Promise<void>;
  getRSIPPolicyLibrary(): Promise<RSIPLibraryEntry[]>;
  saveRSIPPolicyLibrary(entries: RSIPLibraryEntry[]): Promise<void>;
  upsertRSIPLibraryEntry(entry: RSIPLibraryEntry): Promise<void>;
  getRSIPRunHistory(): Promise<RSIPRunRecord[]>;
  saveRSIPRunHistory(records: RSIPRunRecord[]): Promise<void>;
  appendRSIPRunRecord(record: RSIPRunRecord): Promise<void>;
  getRSIPTaskLinks(): Promise<RSIPTaskLink[]>;
  saveRSIPTaskLinks(links: RSIPTaskLink[]): Promise<void>;
  getRSIPExecutionRecords(): Promise<RSIPExecutionRecord[]>;
  appendRSIPExecutionRecord(record: RSIPExecutionRecord): Promise<void>;
}

export interface TaskTimeStatsStore {
  getTaskTimeStats(): Promise<TaskTimeStats[]>;
  saveTaskTimeStats(stats: TaskTimeStats[]): Promise<void>;
  getLastCompletionTime(chainId: string): Promise<number | null>;
  updateTaskTimeStats(chainId: string, actualDuration: number): Promise<void>;
  getTaskAverageTime(chainId: string): Promise<number | null>;
}

export interface MaintenanceStore {
  clearCache(): void;
}

export interface AuthGateway {
  getCurrentUser(): Promise<Result<AuthUser | null, AppError>>;
  waitForAuthentication(
    maxWaitTime?: number,
  ): Promise<Result<AuthenticationResult, AppError>>;
  isUserAuthenticated(): Promise<Result<boolean, AppError>>;
  signUp(email: string, password: string): Promise<Result<void, AppError>>;
  signIn(email: string, password: string): Promise<Result<void, AppError>>;
  signOut(): Promise<Result<void, AppError>>;
  onAuthStateChange(
    callback: (event: AuthStateChangeEvent, session: AuthSession) => void,
  ): Result<() => void, AppError>;
}

export interface UserSettingsGateway {
  getPreferences?(): Promise<Record<string, string>>;
  writePreference?(
    key: string,
    value: string | null,
    previous: string | null,
  ): Promise<void>;

  getGamblingSettings(): Promise<Result<GamblingSettings, AppError>>;
  toggleGamblingMode(): Promise<Result<UpdateSettingsResult, AppError>>;
  isGamblingModeEnabled(): Promise<Result<boolean, AppError>>;
}

export interface BettingGateway {
  createBettingSession(
    chainId: string,
    duration: number,
  ): Promise<Result<string, AppError>>;
  deleteBettingSession(sessionId: string): Promise<Result<void, AppError>>;
  completeTaskWithBetting(
    sessionId: string,
    wasSuccessful: boolean,
    completionNotes?: string,
  ): Promise<Result<unknown, AppError>>;
  placeBet(
    betRequest: BetPlacementRequest,
  ): Promise<Result<BetPlacementResult, AppError>>;
  getUserAvailablePoints(): Promise<Result<number, AppError>>;
  getTodayBetAmount(): Promise<Result<number, AppError>>;
}

export interface CheckinGateway {
  performDailyCheckin(): Promise<Result<CheckinResult, AppError>>;
  getUserCheckinStats(): Promise<Result<CheckinStats, AppError>>;
}

export interface PetStore {
  getPetState(): Promise<PetState | null>;
  savePetState(pet: PetState): Promise<void>;
}

export interface StorageCapabilities {
  auth: boolean;
  userSettings: boolean;
  betting: boolean;
  checkin: boolean;
  cloudSync: boolean;
}

type StorageCapability = keyof StorageCapabilities;

export interface StorageCapabilityProvider {
  kind: 'local' | 'supabase';
  capabilities?: StorageCapabilities;
}

export const LOCAL_STORAGE_CAPABILITIES: StorageCapabilities = {
  auth: false,
  userSettings: false,
  betting: false,
  checkin: false,
  cloudSync: false,
};

export const SUPABASE_STORAGE_CAPABILITIES: StorageCapabilities = {
  auth: true,
  userSettings: true,
  betting: true,
  checkin: true,
  cloudSync: true,
};

export function hasStorageCapability(
  storage: StorageCapabilityProvider,
  capability: StorageCapability,
): boolean {
  if (storage.capabilities) {
    return storage.capabilities[capability];
  }

  return storage.kind === 'supabase';
}
