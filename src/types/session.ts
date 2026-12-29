export interface ScheduledSession {
  chainId: string;
  scheduledAt: Date;
  expiresAt: Date;
  auxiliarySignal: string; // 记录使用的预约信号
}

export interface StartSessionOptions {
  duration?: number;
  isDurationless?: boolean;
}

export interface ActiveSession {
  id?: string;
  chainId: string;
  /** Present only when the session was launched from a daily-plan unit. */
  dailyPlanItemId?: string;
  startedAt: Date;
  duration: number;
  isPaused: boolean;
  pausedAt?: Date;
  autoResumeAt?: Date;
  autoCompleteAt?: Date;
  totalPausedTime: number;
  // 正向计时相关字段
  isForwardTimer?: boolean; // 是否为正向计时模式
  forwardElapsedTime?: number; // 正向计时已用时间（秒）
}

export interface CompletionHistory {
  /** Stable identity for editing a single completion record. */
  id?: string;
  chainId: string;
  /** Actual focus-session start, recorded for new timeline events. */
  startedAt?: Date;
  completedAt: Date;
  duration: number;
  wasSuccessful: boolean;
  reasonForFailure?: string;
  // 实际用时相关字段
  actualDuration?: number; // 实际用时（分钟）
  isForwardTimed?: boolean; // 是否为正向计时任务
  // 任务完成描述和备注
  description?: string; // 任务完成描述
  notes?: string; // 备注
}
