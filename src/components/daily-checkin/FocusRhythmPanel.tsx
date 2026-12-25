import { useMemo, useState } from 'react';
import { CalendarDays, Clock, Target, TrendingUp } from 'lucide-react';
import type { CompletionHistory, DailyPlan } from '../../types';
import {
  buildFocusHeatmapData,
  formatFocusMinutes,
  type HeatmapCell,
  type HeatmapIntensity,
} from '../../utils/focusHeatmap';
import { getTodayPlan } from '../../utils/dailyPlans';
import {
  getWeeklyFocusGoalMinutes,
  setWeeklyFocusGoalMinutes,
} from '../../utils/local-preferences/weeklyGoal';

type TranslateFn = (zh: string, en: string) => string;

interface FocusRhythmPanelProps {
  history: CompletionHistory[];
  dailyPlans: DailyPlan[];
  selectedDate?: string;
  onSelectDate?: (date: string) => void;
  tr: TranslateFn;
}

const INTENSITY_CLASSES: Record<HeatmapIntensity, string> = {
  0: 'bg-gray-100 dark:bg-slate-700/70',
  1: 'bg-emerald-200 dark:bg-emerald-900/80',
  2: 'bg-emerald-400 dark:bg-emerald-700',
  3: 'bg-emerald-500 dark:bg-emerald-500',
  4: 'bg-emerald-700 dark:bg-emerald-400',
};

const WEEKDAY_LABELS_ZH = ['一', '二', '三', '四', '五', '六', '日'];
const WEEKDAY_LABELS_EN = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

function formatDeltaLabel(deltaMinutes: number, tr: TranslateFn): string {
  if (deltaMinutes === 0) return tr('与上周持平', 'Same as last week');
  const absText = formatFocusMinutes(Math.abs(deltaMinutes));
  return deltaMinutes > 0
    ? tr(`较上周 ↑ ${absText}`, `↑ ${absText} vs last week`)
    : tr(`较上周 ↓ ${absText}`, `↓ ${absText} vs last week`);
}

function buildCellTooltip(cell: HeatmapCell, tr: TranslateFn): string {
  const weekday = tr(
    `周${WEEKDAY_LABELS_ZH[cell.weekday]}`,
    WEEKDAY_LABELS_EN[cell.weekday] ?? '',
  );
  if (cell.minutes === 0) {
    return tr(
      `${cell.date}（${weekday}）· 无专注记录`,
      `${cell.date} (${weekday}) · No focus time`,
    );
  }
  return tr(
    `${cell.date}（${weekday}）· 专注 ${formatFocusMinutes(cell.minutes)} · 完成 ${cell.completedCount} 个单元`,
    `${cell.date} (${weekday}) · Focused ${formatFocusMinutes(cell.minutes)} · ${cell.completedCount} units`,
  );
}

interface WeeklyGoalBarProps {
  thisWeekMinutes: number;
  tr: TranslateFn;
}

function WeeklyGoalBar({ thisWeekMinutes, tr }: WeeklyGoalBarProps) {
  const [goalMinutes, setGoalMinutes] = useState(() =>
    getWeeklyFocusGoalMinutes(),
  );
  const [isEditing, setIsEditing] = useState(false);
  const [hoursDraft, setHoursDraft] = useState(() =>
    String(Math.round((getWeeklyFocusGoalMinutes() / 60) * 10) / 10),
  );

  const ratio = Math.min(
    100,
    Math.round((thisWeekMinutes / goalMinutes) * 100),
  );
  const isAchieved = thisWeekMinutes >= goalMinutes;

  const commitGoal = () => {
    const parsedHours = Number.parseFloat(hoursDraft);
    if (Number.isFinite(parsedHours) && parsedHours >= 1) {
      const saved = setWeeklyFocusGoalMinutes(parsedHours * 60);
      setGoalMinutes(saved);
      setHoursDraft(String(Math.round((saved / 60) * 10) / 10));
    } else {
      setHoursDraft(String(Math.round((goalMinutes / 60) * 10) / 10));
    }
    setIsEditing(false);
  };

  return (
    <div className="mb-5 rounded-xl border border-gray-100 bg-gray-50/70 p-3.5 dark:border-slate-700/80 dark:bg-slate-900/50">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-1.5 font-medium text-gray-700 dark:text-slate-200">
          <Target className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
          <span>{tr('本周节奏目标', 'Weekly rhythm goal')}</span>
          {isAchieved && (
            <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-semibold text-emerald-700 dark:bg-emerald-900/60 dark:text-emerald-300">
              {tr('已达标', 'Goal met')}
            </span>
          )}
        </div>
        <div className="flex items-center gap-2 text-gray-600 dark:text-slate-300">
          <span>
            {formatFocusMinutes(thisWeekMinutes)} /{' '}
            {formatFocusMinutes(goalMinutes)} ({ratio}%)
          </span>
          {isEditing ? (
            <input
              type="number"
              min={1}
              max={168}
              step={1}
              value={hoursDraft}
              onChange={(event) => setHoursDraft(event.target.value)}
              onBlur={commitGoal}
              onKeyDown={(event) => {
                if (event.key === 'Enter') event.currentTarget.blur();
                if (event.key === 'Escape') setIsEditing(false);
              }}
              aria-label={tr('每周目标小时数', 'Weekly goal hours')}
              className="w-16 rounded-md border border-emerald-400 bg-white px-1.5 py-0.5 text-xs text-gray-900 dark:bg-slate-800 dark:text-slate-100"
            />
          ) : (
            <button
              type="button"
              onClick={() => setIsEditing(true)}
              className="rounded-md px-1.5 py-0.5 text-[11px] font-medium text-primary-600 hover:bg-primary-50 dark:text-primary-400 dark:hover:bg-slate-800"
            >
              {tr('调整目标', 'Edit goal')}
            </button>
          )}
        </div>
      </div>
      <div className="h-2 w-full overflow-hidden rounded-full bg-gray-200 dark:bg-slate-700">
        <div
          className={`h-full rounded-full transition-all duration-300 ${
            isAchieved
              ? 'bg-gradient-to-r from-emerald-500 to-teal-400'
              : 'bg-emerald-500 dark:bg-emerald-400'
          }`}
          style={{ width: `${ratio}%` }}
        />
      </div>
    </div>
  );
}

export function FocusRhythmPanel({
  history,
  dailyPlans,
  selectedDate,
  onSelectDate,
  tr,
}: FocusRhythmPanelProps) {
  const heatmap = useMemo(
    () => buildFocusHeatmapData(history, { weeks: 16 }),
    [history],
  );
  const [hoveredCell, setHoveredCell] = useState<HeatmapCell | null>(null);

  const todayPlan = getTodayPlan(dailyPlans);
  const totalTodayUnits = todayPlan?.items.length ?? 0;
  const completedTodayUnits =
    todayPlan?.items.filter((item) => item.status === 'completed').length ?? 0;

  return (
    <div className="mb-6">
      <div className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="rounded-xl bg-emerald-50/80 p-3.5 dark:bg-emerald-950/30">
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium text-emerald-700 dark:text-emerald-300">
              {tr('今日专注', 'Focused today')}
            </p>
            <Clock className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
          </div>
          <p className="mt-1 text-2xl font-bold text-emerald-900 dark:text-emerald-100">
            {formatFocusMinutes(heatmap.summary.todayMinutes)}
          </p>
          <p className="mt-0.5 text-xs text-emerald-700/80 dark:text-emerald-300/80">
            {totalTodayUnits > 0
              ? tr(
                  `今日计划 ${completedTodayUnits} / ${totalTodayUnits} 单元`,
                  `Plan ${completedTodayUnits} / ${totalTodayUnits} units`,
                )
              : tr('暂未安排今日计划', 'No plan units yet')}
          </p>
        </div>

        <div className="rounded-xl bg-sky-50/80 p-3.5 dark:bg-sky-950/30">
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium text-sky-700 dark:text-sky-300">
              {tr('本周专注', 'This week')}
            </p>
            <TrendingUp className="h-4 w-4 text-sky-600 dark:text-sky-400" />
          </div>
          <p className="mt-1 text-2xl font-bold text-sky-900 dark:text-sky-100">
            {formatFocusMinutes(heatmap.summary.thisWeekMinutes)}
          </p>
          <p className="mt-0.5 text-xs text-sky-700/80 dark:text-sky-300/80">
            {formatDeltaLabel(heatmap.summary.weekDeltaMinutes, tr)}
          </p>
        </div>

        <div className="rounded-xl bg-amber-50/80 p-3.5 dark:bg-amber-950/30">
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium text-amber-700 dark:text-amber-300">
              {tr('近 30 天活跃', 'Active (30d)')}
            </p>
            <CalendarDays className="h-4 w-4 text-amber-600 dark:text-amber-400" />
          </div>
          <p className="mt-1 text-2xl font-bold text-amber-900 dark:text-amber-100">
            {heatmap.summary.activeDaysLast30} / 30
          </p>
          <p className="mt-0.5 text-xs text-amber-700/80 dark:text-amber-300/80">
            {tr('天保持专注节奏', 'days on rhythm')}
          </p>
        </div>
      </div>

      <WeeklyGoalBar
        thisWeekMinutes={heatmap.summary.thisWeekMinutes}
        tr={tr}
      />

      <div className="rounded-xl border border-gray-100 bg-white p-3.5 dark:border-slate-700/80 dark:bg-slate-900/40">
        <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-gray-500 dark:text-slate-400">
          <span className="font-medium text-gray-700 dark:text-slate-200">
            {tr(
              '过去 16 周每日专注时长热力图（点击格子查看当日时间表）',
              '16-week focus duration heatmap (click a day to view timeline)',
            )}
          </span>
          <span className="text-[11px] text-emerald-700 dark:text-emerald-300">
            {hoveredCell ? buildCellTooltip(hoveredCell, tr) : ''}
          </span>
        </div>

        <div className="overflow-x-auto pb-1">
          <div className="inline-flex items-start gap-1.5">
            <div className="grid grid-rows-7 gap-1 pr-1 text-[10px] leading-3 text-gray-400 dark:text-slate-500">
              {[0, 1, 2, 3, 4, 5, 6].map((dayIndex) => (
                <span key={dayIndex} className="flex h-3.5 items-center">
                  {dayIndex % 2 === 0
                    ? tr(
                        WEEKDAY_LABELS_ZH[dayIndex] ?? '',
                        WEEKDAY_LABELS_EN[dayIndex] ?? '',
                      )
                    : ''}
                </span>
              ))}
            </div>
            <div
              className="flex gap-1"
              role="grid"
              aria-label={tr('专注时长热力图', 'Focus duration heatmap')}
            >
              {heatmap.weeks.map((week, weekIdx) => (
                <div key={weekIdx} className="grid grid-rows-7 gap-1">
                  {week.map((cell) => {
                    const tooltip = buildCellTooltip(cell, tr);
                    const isSelected = selectedDate === cell.date;
                    return (
                      <button
                        key={cell.date}
                        type="button"
                        disabled={cell.isFuture}
                        title={tooltip}
                        aria-label={tooltip}
                        onMouseEnter={() => setHoveredCell(cell)}
                        onMouseLeave={() => setHoveredCell(null)}
                        onFocus={() => setHoveredCell(cell)}
                        onClick={() => {
                          if (!cell.isFuture) onSelectDate?.(cell.date);
                        }}
                        className={`h-3.5 w-3.5 rounded-[3px] transition-transform ${
                          cell.isFuture
                            ? 'cursor-default bg-transparent'
                            : `${INTENSITY_CLASSES[cell.intensity]} hover:scale-110`
                        } ${
                          isSelected
                            ? 'ring-2 ring-primary-500 ring-offset-1 dark:ring-offset-slate-900'
                            : cell.isToday
                              ? 'ring-1 ring-emerald-600 dark:ring-emerald-300'
                              : ''
                        }`}
                      />
                    );
                  })}
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="mt-2.5 flex items-center justify-end gap-1.5 text-[11px] text-gray-400 dark:text-slate-500">
          <span>{tr('少', 'Less')}</span>
          {([0, 1, 2, 3, 4] as const).map((level) => (
            <span
              key={level}
              className={`inline-block h-3 w-3 rounded-[2px] ${INTENSITY_CLASSES[level]}`}
            />
          ))}
          <span>{tr('多', 'More')}</span>
        </div>
      </div>
    </div>
  );
}
