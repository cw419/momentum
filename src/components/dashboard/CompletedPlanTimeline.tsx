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
import { decodeLegacyHtmlEntities } from '../../utils/decodeLegacyHtmlEntities';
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
  const rawDescription = eventInfo.event.extendedProps.description as
    | string
    | undefined;
  const rawNotes = eventInfo.event.extendedProps.notes as string | undefined;
  const description = rawDescription
    ? decodeLegacyHtmlEntities(rawDescription)
    : undefined;
  const notes = rawNotes ? decodeLegacyHtmlEntities(rawNotes) : undefined;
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
  const rawDescription = eventInfo.event.extendedProps.description as
    | string
    | undefined;
  const rawNotes = eventInfo.event.extendedProps.notes as string | undefined;
  const description = rawDescription
    ? decodeLegacyHtmlEntities(rawDescription)
    : undefined;
  const notes = rawNotes ? decodeLegacyHtmlEntities(rawNotes) : undefined;

  const progressSummary = [description, notes].filter(Boolean).join(' · ');

  return (
    <div className="h-full min-w-0 overflow-hidden px-1 py-0.5 text-left leading-snug">
      <div className="truncate text-sm font-semibold">
        {progressSummary
          ? `${eventInfo.event.title} — ${progressSummary}`
          : eventInfo.event.title}
      </div>
      <div className="truncate text-xs opacity-90">
        {eventInfo.timeText}
        {durationMinutes > 0 ? ` · ${durationMinutes} min` : ''}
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
    const rawDescription = eventInfo.event.extendedProps.description as
      | string
      | undefined;
    const rawNotes = eventInfo.event.extendedProps.notes as string | undefined;
    setExpandedEvent({
      id: eventInfo.event.id,
      title: eventInfo.event.title,
      description: rawDescription
        ? decodeLegacyHtmlEntities(rawDescription)
        : undefined,
      notes: rawNotes ? decodeLegacyHtmlEntities(rawNotes) : undefined,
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
      className="momentum-timeline overflow-hidden rounded-2xl border border-[#DCD8CF] bg-[#FDFCFA] dark:border-[#33312D] dark:bg-[#181715]"
      aria-label={tr('完成时间表', 'Completed timeline')}
    >
      <div className="flex items-center justify-between gap-2 border-b border-[#E5E2DA] bg-[#F3F1EC] px-3 py-2.5 dark:border-[#33312D] dark:bg-[#22211E]">
        <button
          type="button"
          aria-label={tr('前一天', 'Previous day')}
          onClick={() => selectDate(shiftDate(selectedDate, -1))}
          className="rounded-lg p-1.5 text-stone-600 transition-colors hover:bg-[#E7E4DD] hover:text-stone-900 dark:text-stone-400 dark:hover:bg-[#33312D] dark:hover:text-stone-100"
        >
          <ChevronLeft size={18} />
        </button>
        <div className="flex items-center gap-2">
          <input
            type="date"
            aria-label={tr('选择完成记录日期', 'Choose completion date')}
            value={selectedDate}
            onChange={(event) => selectDate(event.target.value)}
            className="rounded-lg border border-[#DCD8CF] bg-[#FDFCFA] px-3 py-1 font-mono text-sm font-semibold text-stone-800 transition-colors focus:border-indigo-400 focus:outline-none dark:border-[#3A3833] dark:bg-[#262522] dark:text-stone-100"
          />
          {!isToday && (
            <button
              type="button"
              onClick={() => selectDate(todayKey)}
              className="rounded-lg bg-indigo-100/80 px-2.5 py-1 font-chinese text-sm font-medium text-indigo-700 transition-colors hover:bg-indigo-200/70 dark:bg-indigo-950/60 dark:text-indigo-300 dark:hover:bg-indigo-900/60"
            >
              {tr('今天', 'Today')}
            </button>
          )}
        </div>
        <button
          type="button"
          aria-label={tr('后一天', 'Next day')}
          onClick={() => selectDate(shiftDate(selectedDate, 1))}
          className="rounded-lg p-1.5 text-stone-600 transition-colors hover:bg-[#E7E4DD] hover:text-stone-900 dark:text-stone-400 dark:hover:bg-[#33312D] dark:hover:text-stone-100"
        >
          <ChevronRight size={18} />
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
        height={520}
        eventMinHeight={46}
        eventShortHeight={46}
        eventContent={renderEventContent}
        eventDidMount={setEventTooltip}
        eventClick={handleEventClick}
      />
      {events.length === 0 && (
        <p className="border-t border-dashed border-[#DCD8CF] px-4 py-4 text-center font-chinese text-sm text-stone-500 dark:border-[#33312D] dark:text-stone-400">
          {tr(
            '这一天还没有完成记录。',
            'There are no completion records for this day yet.',
          )}
        </p>
      )}
      {expandedEvent && (expandedEvent.description || expandedEvent.notes) && (
        <div className="border-t border-[#E5E2DA] bg-[#F3F1EC] px-4 py-3 text-sm text-stone-800 dark:border-[#33312D] dark:bg-[#22211E] dark:text-stone-100">
          <p className="font-semibold">{expandedEvent.title}</p>
          {expandedEvent.description && (
            <p className="mt-1 whitespace-pre-wrap text-stone-600 dark:text-stone-300">
              {expandedEvent.description}
            </p>
          )}
          {expandedEvent.notes && (
            <p className="mt-1 whitespace-pre-wrap text-stone-500 dark:text-stone-400">
              {expandedEvent.notes}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
