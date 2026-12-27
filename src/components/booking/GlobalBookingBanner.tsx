import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  BellRing,
  CalendarClock,
  Play,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type { Chain, ScheduledSession } from '../../types';
import { formatDuration } from '../../utils/time';
import { soundManager } from '../../utils/soundManager';
import { systemNotificationService } from '../../services/platform/SystemNotificationService';
import { fireAndForget } from '../../utils/fireAndForget';
import {
  BOOKING_GRACE_REPEAT_MS,
  BOOKING_WARNING_SECONDS,
  getBookingPhase,
  getBookingRemainingSeconds,
} from '../../utils/local-preferences/bookingPreferences';

interface GlobalBookingBannerProps {
  scheduledSession: ScheduledSession;
  chain: Chain;
  todayNote?: string;
  globalStreak: number;
  soundEnabled?: boolean;
  onToggleSound?: (enabled: boolean) => void;
  onStartBookedTask: () => void;
  onCancelBooking: () => void;
  onExpireBooking: () => void;
  tr: (zh: string, en: string) => string;
}

function getBannerCopy(params: {
  isGrace: boolean;
  chainName: string;
  remainingSeconds: number;
  todayNote?: string;
  tr: (zh: string, en: string) => string;
}) {
  const { isGrace, chainName, remainingSeconds, todayNote, tr } = params;
  if (isGrace) {
    return {
      title: tr(
        `预约时间到！立即开始「${chainName}」`,
        `Time's up! Start “${chainName}” now`,
      ),
      subtitle: tr(
        `倒计时已结束！请在 ${remainingSeconds} 秒内点击开始任务，否则本次预约将判定失败`,
        `Countdown finished! Click Start within ${remainingSeconds}s or this booking will fail`,
      ),
      countdownText: `${remainingSeconds}s`,
      startLabel: tr(
        `立即开始任务（${remainingSeconds}s）`,
        `Start Now (${remainingSeconds}s)`,
      ),
      cancelAria: tr('放弃预约', 'Abandon booking'),
      cancelText: tr('放弃', 'Give up'),
    };
  }
  return {
    title: tr(`正在预约：${chainName}`, `Booked: ${chainName}`),
    subtitle: todayNote
      ? tr(`今日备注：${todayNote}`, `Today's note: ${todayNote}`)
      : tr(
          '倒计时结束前点击右侧按钮即可进入专注（结束后有 30 秒缓冲）',
          'Click Start before the timer ends (30s grace window after 00:00)',
        ),
    countdownText: formatDuration(remainingSeconds),
    startLabel: tr('立即开始任务', 'Start Task Now'),
    cancelAria: tr('取消预约', 'Cancel booking'),
    cancelText: tr('取消', 'Cancel'),
  };
}

export function GlobalBookingBanner({
  scheduledSession,
  chain,
  todayNote,
  globalStreak,
  soundEnabled = true,
  onToggleSound,
  onStartBookedTask,
  onCancelBooking,
  onExpireBooking,
  tr,
}: GlobalBookingBannerProps) {
  const [nowMs, setNowMs] = useState(() => Date.now());
  const hasWarnedOneMinRef = useRef(false);
  const hasTriggeredExpireRef = useRef(false);
  const originalTitleRef = useRef<string | null>(null);

  const sessionKey = `${scheduledSession.chainId}:${scheduledSession.expiresAt.getTime()}`;

  useEffect(() => {
    hasWarnedOneMinRef.current = false;
    hasTriggeredExpireRef.current = false;
    setNowMs(Date.now());
  }, [sessionKey]);

  useEffect(() => {
    const interval = setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => clearInterval(interval);
  }, [sessionKey]);

  const phase = getBookingPhase(scheduledSession.expiresAt, nowMs);
  const remainingSeconds = getBookingRemainingSeconds(
    scheduledSession.expiresAt,
    nowMs,
  );
  const totalScheduledSeconds = Math.round(
    (scheduledSession.expiresAt.getTime() -
      scheduledSession.scheduledAt.getTime()) /
      1000,
  );

  // Sync browser tab title while booking is active
  useEffect(() => {
    if (typeof document === 'undefined') return;
    if (originalTitleRef.current === null) {
      originalTitleRef.current = document.title;
    }

    if (phase === 'countdown') {
      document.title = `[${formatDuration(remainingSeconds)}] ${tr('预约中', 'Booked')}: ${chain.name}`;
    } else if (phase === 'grace') {
      document.title = `[! ${remainingSeconds}s] ${tr('预约时间到', "Time's up")}: ${chain.name}`;
    }
  }, [phase, remainingSeconds, chain.name, tr]);

  useEffect(() => {
    return () => {
      if (
        typeof document !== 'undefined' &&
        originalTitleRef.current !== null
      ) {
        document.title = originalTitleRef.current;
        originalTitleRef.current = null;
      }
    };
  }, []);

  // 1-minute warning chime + system notification
  useEffect(() => {
    if (
      phase === 'countdown' &&
      totalScheduledSeconds > BOOKING_WARNING_SECONDS &&
      remainingSeconds > 0 &&
      remainingSeconds <= BOOKING_WARNING_SECONDS &&
      !hasWarnedOneMinRef.current
    ) {
      hasWarnedOneMinRef.current = true;
      if (soundEnabled) {
        soundManager.playBookingWarning();
      }
      fireAndForget(
        systemNotificationService.notifyScheduleWarning(
          chain.name,
          tr('1 分钟', '1 min'),
        ),
        { label: 'booking-one-minute-warning' },
      );
    }
  }, [
    phase,
    totalScheduledSeconds,
    remainingSeconds,
    soundEnabled,
    chain.name,
    tr,
  ]);

  // Repeating alert chime throughout the 30s grace window
  useEffect(() => {
    if (phase !== 'grace' || !soundEnabled) return;

    soundManager.playBookingGraceAlert();
    const repeatInterval = setInterval(() => {
      soundManager.playBookingGraceAlert();
    }, BOOKING_GRACE_REPEAT_MS);

    return () => clearInterval(repeatInterval);
  }, [phase, soundEnabled, sessionKey]);

  // Trigger hard expiry once when 30s grace runs out
  useEffect(() => {
    if (phase === 'expired' && !hasTriggeredExpireRef.current) {
      hasTriggeredExpireRef.current = true;
      onExpireBooking();
    }
  }, [phase, onExpireBooking]);

  if (phase === 'expired') {
    return null;
  }

  const isGrace = phase === 'grace';
  const copy = getBannerCopy({
    isGrace,
    chainName: chain.name,
    remainingSeconds,
    todayNote,
    tr,
  });

  const handleToggleSoundClick = () => {
    const nextEnabled = !soundEnabled;
    if (nextEnabled) {
      soundManager.unlock();
    }
    onToggleSound?.(nextEnabled);
  };

  const handleTestSoundClick = () => {
    soundManager.unlock();
    soundManager.playBookingGraceAlert();
  };

  const bannerTheme = isGrace
    ? 'border-red-700 bg-gradient-to-r from-red-600 via-rose-600 to-amber-600 text-white'
    : 'border-blue-200 bg-blue-50/95 text-blue-950 backdrop-blur-md dark:border-blue-800/80 dark:bg-slate-900/95 dark:text-blue-100';

  const iconButtonClass = isGrace
    ? 'bg-black/20 text-white hover:bg-black/30'
    : 'text-blue-700 hover:bg-blue-100 dark:text-blue-300 dark:hover:bg-slate-800';

  return (
    <div
      role={isGrace ? 'alert' : 'status'}
      aria-live={isGrace ? 'assertive' : 'polite'}
      data-testid="global-booking-banner"
      data-booking-phase={phase}
      className={`sticky top-0 z-40 w-full border-b px-4 py-3 shadow-md transition-colors ${bannerTheme}`}
    >
      <div className="mx-auto flex max-w-7xl flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 items-center gap-3">
          <div
            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
              isGrace
                ? 'animate-pulse bg-white/20 text-white'
                : 'bg-blue-500/15 text-blue-600 dark:bg-blue-500/25 dark:text-blue-300'
            }`}
          >
            {isGrace ? (
              <AlertTriangle size={20} aria-hidden="true" />
            ) : (
              <CalendarClock size={20} aria-hidden="true" />
            )}
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="truncate font-chinese text-sm font-bold sm:text-base">
                {copy.title}
              </span>
              {!isGrace && globalStreak > 0 && (
                <span className="rounded-full bg-blue-100 px-2 py-0.5 font-mono text-xs font-semibold text-blue-700 dark:bg-blue-900/60 dark:text-blue-300">
                  {tr(`连续守约 #${globalStreak}`, `Streak #${globalStreak}`)}
                </span>
              )}
            </div>
            <p
              className={`truncate font-chinese text-xs sm:text-sm ${
                isGrace
                  ? 'font-medium text-white/95'
                  : 'text-blue-700/80 dark:text-blue-300/80'
              }`}
            >
              {copy.subtitle}
            </p>
          </div>
        </div>

        <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 sm:justify-end">
          <div className="flex items-center gap-1">
            {onToggleSound && (
              <button
                type="button"
                onClick={handleToggleSoundClick}
                aria-pressed={!soundEnabled}
                aria-label={
                  soundEnabled
                    ? tr('关闭预约提醒音', 'Mute booking sounds')
                    : tr('开启预约提醒音', 'Unmute booking sounds')
                }
                title={
                  soundEnabled
                    ? tr('提醒音已开启（点击静音）', 'Sound on (click to mute)')
                    : tr('提醒音已静音（点击开启）', 'Muted (click to unmute)')
                }
                data-testid="booking-banner-sound-toggle"
                className={`focus-ring rounded-xl p-2 transition-colors ${iconButtonClass}`}
              >
                {soundEnabled ? (
                  <Volume2 size={16} aria-hidden="true" />
                ) : (
                  <VolumeX size={16} aria-hidden="true" />
                )}
              </button>
            )}

            <button
              type="button"
              onClick={handleTestSoundClick}
              aria-label={tr('试听提醒音', 'Test reminder sound')}
              title={tr('试听提醒音', 'Test reminder sound')}
              data-testid="booking-banner-sound-test"
              className={`focus-ring rounded-xl p-2 transition-colors ${iconButtonClass}`}
            >
              <BellRing size={16} aria-hidden="true" />
            </button>
          </div>

          <div
            data-testid="global-booking-countdown"
            className={`rounded-xl px-3 py-1.5 font-mono text-lg font-bold tabular-nums sm:text-xl ${
              isGrace
                ? 'bg-black/25 text-white'
                : 'bg-white/80 text-blue-700 dark:bg-slate-800 dark:text-blue-300'
            }`}
          >
            {copy.countdownText}
          </div>

          <button
            type="button"
            onClick={onStartBookedTask}
            className={`focus-ring flex items-center gap-1.5 rounded-xl px-4 py-2.5 font-chinese text-sm font-bold shadow-sm transition-transform active:scale-95 ${
              isGrace
                ? 'bg-white text-red-700 hover:bg-red-50'
                : 'bg-blue-600 text-white hover:bg-blue-700'
            }`}
          >
            <Play size={16} aria-hidden="true" />
            <span>{copy.startLabel}</span>
          </button>

          <button
            type="button"
            onClick={onCancelBooking}
            aria-label={copy.cancelAria}
            className={`focus-ring flex items-center gap-1 rounded-xl px-3 py-2.5 font-chinese text-xs font-medium transition-colors ${iconButtonClass}`}
          >
            <X size={14} aria-hidden="true" />
            <span>{copy.cancelText}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
