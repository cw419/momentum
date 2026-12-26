import FullCalendar from '@fullcalendar/react';
import type {
  EventClickArg,
  EventContentArg,
  EventMountArg,
} from '@fullcalendar/core';
import timeGridPlugin from '@fullcalendar/timegrid';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useState } from 'react';
import type { Chain, CompletionHistory, DailyPlanItem } from '../../types';
import { completedHistoryToEvents } from '../../utils/completedPlanTimeline';
import '../../styles/timeline.css';

interface Props {
  history: CompletionHistory[];
  completedPlanItems: DailyPlanItem[];
  chainById: Map<string, Chain>;
  selectedDate?: string;
  onSelectDate?: (date: string) => void;
  tr: (zh: string, en: string) => string;
}

function formatTime(time: Date | null) {
  return time
    ? time.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    : '--';
}

function localDate(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function shiftDate(date: string, days: number) {
  const shifted = new Date(`${date}T12:00:00`);
  shifted.setDate(shifted.getDate() + days);
  return localDate(shifted);
}

interface ExpandedEvent {
  id: string;
  title: string;
  description?: string;
  notes?: string;
}

function getEventTooltip(eventInfo: Pick<EventContentArg, 'event'>) {
  const durationMinutes =
    (eventInfo.event.extendedProps.durationMinutes as number | undefined) ?? 0;
  const description = eventInfo.event.extendedProps.description as
    | string
    | undefined;
  const notes = eventInfo.event.extendedProps.notes as string | undefined;
  return [
    `${eventInfo.event.title} · ${formatTime(eventInfo.event.start)}–${formatTime(eventInfo.event.end)} · ${durationMinutes} min`,
    description,
    notes,
  ]
    .filter(Boolean)
    .join('\n');
}

function renderEventContent(eventInfo: EventContentArg) {
  const durationMinutes =
    (eventInfo.event.extendedProps.durationMinutes as number | undefined) ?? 0;
  const description = eventInfo.event.extendedProps.description as
    | string
    | undefined;
  const notes = eventInfo.event.extendedProps.notes as string | undefined;

  return (
    <div className="h-full min-w-0 overflow-hidden px-1 py-0.5 text-left text-xs leading-tight">
      <div className="truncate font-semibold">{eventInfo.event.title}</div>
      <div className="truncate opacity-90">
        {eventInfo.timeText}
        {durationMinutes > 0 ? ` · ${durationMinutes} min` : ''}
        {description ? ` · ${description}` : ''}
        {notes ? ` · ${notes}` : ''}
      </div>
    </div>
  );
}

function setEventTooltip(eventInfo: EventMountArg) {
  eventInfo.el.title = getEventTooltip(eventInfo);
}

export function CompletedPlanTimeline({
  history,
  completedPlanItems,
  chainById,
  selectedDate: controlledDate,
  onSelectDate,
  tr,
}: Props) {
  const [internalDate, setInternalDate] = useState(() => localDate(new Date()));
  const selectedDate = controlledDate ?? internalDate;
  const [expandedEvent, setExpandedEvent] = useState<ExpandedEvent | null>(
    null,
  );
  const events = completedHistoryToEvents(
    history,
    completedPlanItems,
    chainById,
    tr,
    selectedDate,
  );

  const handleEventClick = (eventInfo: EventClickArg) => {
    const description = eventInfo.event.extendedProps.description as
      | string
      | undefined;
    const notes = eventInfo.event.extendedProps.notes as string | undefined;
    setExpandedEvent({
      id: eventInfo.event.id,
      title: eventInfo.event.title,
      description,
      notes,
    });
  };

  const selectDate = (date: string) => {
    if (onSelectDate) {
      onSelectDate(date);
    } else {
      setInternalDate(date);
    }
    setExpandedEvent(null);
  };

  const todayKey = localDate(new Date());
  const isToday = selectedDate === todayKey;

  return (
    <div
      className="momentum-timeline overflow-hidden rounded-2xl border border-gray-200/80 bg-white dark:border-slate-700/80 dark:bg-slate-900/90"
      aria-label={tr('完成时间表', 'Completed timeline')}
    >
      <div className="flex items-center justify-between gap-2 border-b border-gray-100 bg-gray-50/70 px-3 py-2 dark:border-slate-800 dark:bg-slate-900">
        <button
          type="button"
          aria-label={tr('前一天', 'Previous day')}
          onClick={() => selectDate(shiftDate(selectedDate, -1))}
          className="rounded-lg p-1.5 text-gray-500 transition-colors hover:bg-gray-200/70 hover:text-gray-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
        >
          <ChevronLeft size={16} />
        </button>
        <div className="flex items-center gap-2">
          <input
            type="date"
            aria-label={tr('选择完成记录日期', 'Choose completion date')}
            value={selectedDate}
            onChange={(event) => selectDate(event.target.value)}
            className="rounded-lg border border-gray-200 bg-white px-2.5 py-1 font-mono text-xs font-semibold text-gray-800 transition-colors focus:border-indigo-400 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
          />
          {!isToday && (
            <button
              type="button"
              onClick={() => selectDate(todayKey)}
              className="rounded-lg bg-indigo-50 px-2 py-1 font-chinese text-xs font-medium text-indigo-600 transition-colors hover:bg-indigo-100 dark:bg-indigo-950/60 dark:text-indigo-300 dark:hover:bg-indigo-900/60"
            >
              {tr('今天', 'Today')}
            </button>
          )}
        </div>
        <button
          type="button"
          aria-label={tr('后一天', 'Next day')}
          onClick={() => selectDate(shiftDate(selectedDate, 1))}
          className="rounded-lg p-1.5 text-gray-500 transition-colors hover:bg-gray-200/70 hover:text-gray-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
        >
          <ChevronRight size={16} />
        </button>
      </div>
      <FullCalendar
        key={selectedDate}
        plugins={[timeGridPlugin]}
        initialView="timeGridDay"
        initialDate={selectedDate}
        events={events}
        headerToolbar={false}
        allDaySlot={false}
        nowIndicator={isToday}
        editable={false}
        eventStartEditable={false}
        eventDurationEditable={false}
        eventOverlap={false}
        slotMinTime="00:00:00"
        slotMaxTime="24:00:00"
        scrollTime="06:00:00"
        slotDuration="00:30:00"
        slotLabelInterval="01:00:00"
        height={480}
        eventMinHeight={42}
        eventShortHeight={42}
        eventContent={renderEventContent}
        eventDidMount={setEventTooltip}
        eventClick={handleEventClick}
      />
      {events.length === 0 && (
        <p className="border-t border-dashed border-gray-200 px-4 py-3.5 text-center font-chinese text-xs text-gray-500 dark:border-slate-800 dark:text-slate-400">
          {tr(
            '这一天还没有完成记录。',
            'There are no completion records for this day yet.',
          )}
        </p>
      )}
      {expandedEvent && (expandedEvent.description || expandedEvent.notes) && (
        <div className="border-t border-gray-100 bg-gray-50/60 px-4 py-3 text-sm text-gray-800 dark:border-slate-800 dark:bg-slate-800/40 dark:text-slate-100">
          <p className="font-semibold">{expandedEvent.title}</p>
          {expandedEvent.description && (
            <p className="mt-1 whitespace-pre-wrap text-gray-600 dark:text-slate-300">
              {expandedEvent.description}
            </p>
          )}
          {expandedEvent.notes && (
            <p className="mt-1 whitespace-pre-wrap text-gray-500 dark:text-slate-400">
              {expandedEvent.notes}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
