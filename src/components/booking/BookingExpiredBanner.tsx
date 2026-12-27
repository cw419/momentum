import { useState } from 'react';
import { AlertOctagon, Check, Play } from 'lucide-react';
import type { PendingExpiredBooking } from '../../utils/local-preferences/bookingPreferences';

interface BookingExpiredBannerProps {
  pendingExpired: PendingExpiredBooking;
  canStartTask: boolean;
  onAcknowledge: (reason?: string) => void;
  onAcknowledgeAndStart: (reason?: string) => void;
  tr: (zh: string, en: string) => string;
}

function formatClockTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
}

export function BookingExpiredBanner({
  pendingExpired,
  canStartTask,
  onAcknowledge,
  onAcknowledgeAndStart,
  tr,
}: BookingExpiredBannerProps) {
  const [reason, setReason] = useState('');

  const scheduledClock = formatClockTime(pendingExpired.scheduledAt);
  const expiredClock = formatClockTime(pendingExpired.expiresAt);
  const timeRange =
    scheduledClock && expiredClock ? `${scheduledClock}–${expiredClock}` : '';

  const penaltyText =
    pendingExpired.previousStreak > 0
      ? tr(
          `未在 30 秒缓冲内开始，预约连击已清零（原连续 #${pendingExpired.previousStreak}），已计入失约记录。`,
          `Missed the 30s grace window. Booking streak reset (was #${pendingExpired.previousStreak}) and logged as a failure.`,
        )
      : tr(
          '未在 30 秒缓冲内开始，本次预约已判定失约并记入记录。',
          'Missed the 30s grace window. This booking has been logged as a failure.',
        );

  return (
    <div
      role="alert"
      aria-live="assertive"
      data-testid="booking-expired-banner"
      className="sticky top-0 z-40 w-full border-b border-rose-300 bg-rose-50/95 px-4 py-3 text-rose-950 shadow-md backdrop-blur-md dark:border-rose-800/80 dark:bg-rose-950/95 dark:text-rose-100"
    >
      <div className="mx-auto flex max-w-7xl flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex min-w-0 items-start gap-3">
          <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-rose-500/15 text-rose-600 dark:bg-rose-500/25 dark:text-rose-300">
            <AlertOctagon size={20} aria-hidden="true" />
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-chinese text-sm font-bold sm:text-base">
                {tr(
                  `预约已超时失约：${pendingExpired.chainName}`,
                  `Booking missed: ${pendingExpired.chainName}`,
                )}
              </span>
              {timeRange && (
                <span className="rounded-md bg-rose-200/70 px-1.5 py-0.5 font-mono text-xs font-medium text-rose-800 dark:bg-rose-900/70 dark:text-rose-200">
                  {timeRange}
                </span>
              )}
            </div>
            <p className="mt-0.5 font-chinese text-xs text-rose-800/90 dark:text-rose-200/90 sm:text-sm">
              {penaltyText}
            </p>
          </div>
        </div>

        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <input
            type="text"
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            maxLength={80}
            aria-label={tr('失约原因备注', 'Missed booking reason')}
            placeholder={tr(
              '可选：记录原因（如和室友说话忘了）',
              'Optional note (e.g. distracted by chat)',
            )}
            className="w-full rounded-xl border border-rose-200 bg-white/90 px-3 py-2 font-chinese text-xs text-gray-900 placeholder:text-gray-400 focus:border-rose-400 focus:outline-none dark:border-rose-800 dark:bg-slate-900/80 dark:text-slate-100 dark:placeholder:text-slate-500 sm:w-56"
          />

          <div className="flex shrink-0 items-center gap-2">
            {canStartTask && (
              <button
                type="button"
                onClick={() => onAcknowledgeAndStart(reason)}
                className="focus-ring flex items-center gap-1.5 rounded-xl bg-rose-600 px-3.5 py-2 font-chinese text-xs font-semibold text-white shadow-sm transition-colors hover:bg-rose-700"
              >
                <Play size={14} aria-hidden="true" />
                <span>{tr('确认并立即开始', 'Confirm & Start Now')}</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => onAcknowledge(reason)}
              data-testid="acknowledge-expired-booking-btn"
              className="focus-ring flex items-center gap-1.5 rounded-xl border border-rose-300 bg-white/90 px-3.5 py-2 font-chinese text-xs font-semibold text-rose-800 transition-colors hover:bg-rose-100 dark:border-rose-700 dark:bg-slate-900/70 dark:text-rose-200 dark:hover:bg-rose-900/60"
            >
              <Check size={14} aria-hidden="true" />
              <span>{tr('确认失约', 'Acknowledge')}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
