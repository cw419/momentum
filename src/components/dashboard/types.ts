import type { ScheduleChainOptions } from '../../hooks/domains/sessions/scheduling';
import type {
  Chain,
  CompletionHistory,
  ExceptionRule,
  RSIPExecutionRecord,
  RSIPLibraryEntry,
  RSIPMeta,
  RSIPNode,
  RSIPNodeGroup,
  RSIPRunRecord,
  RSIPTaskLink,
  ScheduledSession,
  StartSessionOptions,
  DailyPlan,
} from '../../types';

interface DashboardImportOptions {
  history?: CompletionHistory[];
  rsipNodes?: RSIPNode[];
  rsipMeta?: RSIPMeta;
  rsipGroups?: RSIPNodeGroup[];
  rsipPolicyLibrary?: RSIPLibraryEntry[];
  rsipRunHistory?: RSIPRunRecord[];
  rsipExecutionRecords?: RSIPExecutionRecord[];
  rsipTaskLinks?: RSIPTaskLink[];
  exceptionRules?: ExceptionRule[];
}

export interface DashboardProps {
  chains: Chain[];
  /** Includes archived goal chains for the completed-task timeline only. */
  timelineChains?: Chain[];
  chainsRevision: number;
  dailyPlans: DailyPlan[];
  scheduledSessions: ScheduledSession[];
  isLoading?: boolean;
  onCreateChain: () => void;
  onCreateChainForToday: () => void;
  onCreateTaskGroup?: () => void;
  onOpenRSIP?: () => void;
  onStartChain: (chainId: string, options?: StartSessionOptions) => void;
  onAddPlanUnits: (chainId: string, count: number) => Promise<void>;
  onRemovePlanUnits: (chainId: string, count: number) => Promise<void>;
  onRemovePlanItem?: (itemId: string) => Promise<void>;
  onUpdatePlanItemNote?: (
    itemId: string,
    note: string,
    options?: { singleItemOnly?: boolean },
  ) => Promise<void>;
  onStartPlanItem: (
    chainId: string,
    itemId: string,
    options?: StartSessionOptions,
  ) => Promise<void>;
  onScheduleChain: (chainId: string, options?: ScheduleChainOptions) => void;
  onViewChainDetail: (chainId: string) => void;
  onCancelScheduledSession?: (chainId: string) => void;
  onCompleteBooking?: (chainId: string) => void;
  onDeleteChain: (chainId: string) => void;
  onArchiveChain?: (chainId: string) => void | Promise<void>;
  onUnarchiveChain?: (chainId: string) => void | Promise<void>;
  onImportChains: (
    chains: Chain[],
    options?: DashboardImportOptions,
  ) => Promise<void>;
  onRestoreChains?: (chainIds: string[]) => void | Promise<void>;
  onPermanentDeleteChains?: (chainIds: string[]) => void | Promise<void>;
  history?: CompletionHistory[];
  rsipNodes?: RSIPNode[];
  rsipMeta?: RSIPMeta;
  rsipGroups?: RSIPNodeGroup[];
  rsipPolicyLibrary?: RSIPLibraryEntry[];
  rsipRunHistory?: RSIPRunRecord[];
  rsipExecutionRecords?: RSIPExecutionRecord[];
  rsipTaskLinks?: RSIPTaskLink[];
  userPreferences?: unknown;
}
