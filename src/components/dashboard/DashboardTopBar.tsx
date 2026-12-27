import React from 'react';
import { CalendarClock, Settings } from 'lucide-react';

import { NotificationToggle } from '../NotificationToggle';
import { ThemeToggle } from '../ThemeToggle';

interface DashboardTopBarProps {
  settingsTitle: string;
  settingsButtonText: string;
  onShowAccountModal: () => void;
  canBook?: boolean;
  hasActiveBooking?: boolean;
  bookingStreak?: number;
  onOpenBooking?: () => void;
  tr?: (zh: string, en: string) => string;
}

const DashboardTopBarComponent: React.FC<DashboardTopBarProps> = ({
  settingsTitle,
  settingsButtonText,
  onShowAccountModal,
  canBook = false,
  hasActiveBooking = false,
  bookingStreak = 0,
  onOpenBooking,
  tr = (zh) => zh,
}) => (
  <div
    data-testid="dashboard-topbar"
    className="mb-6 flex flex-wrap items-center justify-end gap-2.5"
  >
    {canBook && onOpenBooking && (
      <button
        type="button"
        onClick={onOpenBooking}
        data-testid="global-booking-trigger"
        className="focus-ring flex min-h-11 items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 font-chinese text-sm font-semibold text-white shadow-sm transition-colors hover:bg-indigo-700"
      >
        <CalendarClock size={17} aria-hidden="true" />
        <span>
          {hasActiveBooking
            ? tr('更换预约任务', 'Change Booked Task')
            : tr('预约任务', 'Book a Task')}
        </span>
        {bookingStreak > 0 && (
          <span className="rounded-md bg-white/20 px-1.5 py-0.5 font-mono text-xs font-bold text-white">
            #{bookingStreak}
          </span>
        )}
      </button>
    )}
    <button
      type="button"
      onClick={onShowAccountModal}
      aria-label={settingsTitle}
      className="focus-ring flex min-h-11 items-center gap-2 rounded-xl border border-[#DCD8CF] bg-[#F8F7F4] px-3.5 py-2 text-stone-700 transition-colors hover:border-stone-400 hover:bg-white dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:border-slate-600"
    >
      <Settings size={18} aria-hidden="true" />
      <span className="hidden font-chinese text-sm font-medium sm:inline">
        {settingsButtonText}
      </span>
    </button>
    <NotificationToggle placement="topbar" />
    <ThemeToggle />
  </div>
);

export const DashboardTopBar = React.memo(DashboardTopBarComponent);

DashboardTopBar.displayName = 'DashboardTopBar';
