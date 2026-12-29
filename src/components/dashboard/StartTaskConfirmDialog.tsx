import { useEffect, useState } from 'react';
import { Clock, Infinity as InfinityIcon } from 'lucide-react';
import type { Chain, StartSessionOptions } from '../../types';
import {
  clampTaskDuration,
  isValidTaskDuration,
  MAX_TASK_DURATION_MINUTES,
  MIN_TASK_DURATION_MINUTES,
} from '../../utils/taskDuration';
import { DialogShell } from '../shared/DialogShell';

interface StartTaskConfirmDialogProps {
  chain: Chain;
  initialNote: string;
  lastProgress?: string;
  onCancel: () => void;
  onConfirm: (note: string, options: StartSessionOptions) => void;
  tr: (zh: string, en: string) => string;
}

function getInitialDurationInput(chain: Chain): string {
  return String(clampTaskDuration(chain.duration));
}

function parseDurationInput(raw: string): number | null {
  const trimmed = raw.trim();
  if (!/^\d+$/.test(trimmed)) return null;
  const parsed = Number(trimmed);
  return isValidTaskDuration(parsed) ? parsed : null;
}

export function StartTaskConfirmDialog({
  chain,
  initialNote,
  lastProgress,
  onCancel,
  onConfirm,
  tr,
}: StartTaskConfirmDialogProps) {
  const [focusNote, setFocusNote] = useState(initialNote);
  const [isDurationless, setIsDurationless] = useState(
    Boolean(chain.isDurationless),
  );
  const [durationInput, setDurationInput] = useState(() =>
    getInitialDurationInput(chain),
  );

  useEffect(() => {
    setFocusNote(initialNote);
    setIsDurationless(Boolean(chain.isDurationless));
    setDurationInput(getInitialDurationInput(chain));
  }, [chain, initialNote]);

  const parsedDuration = isDurationless ? 0 : parseDurationInput(durationInput);
  const isDurationInvalid = !isDurationless && parsedDuration === null;

  const handleConfirm = () => {
    if (isDurationInvalid) return;
    onConfirm(focusNote.trim(), {
      isDurationless,
      duration: isDurationless ? 0 : (parsedDuration ?? undefined),
    });
  };

  return (
    <DialogShell
      titleId="start-task-confirm-title"
      descriptionId="start-task-confirm-description"
      role="alertdialog"
      onClose={onCancel}
      className="w-full max-w-md rounded-3xl border border-gray-200 bg-white p-6 shadow-2xl dark:border-slate-600 dark:bg-slate-800"
    >
      <h2
        id="start-task-confirm-title"
        className="font-chinese text-xl font-bold text-gray-950 dark:text-slate-100"
      >
        {tr('确认开启任务？', 'Start this task?')}
      </h2>
      <p
        id="start-task-confirm-description"
        className="mt-3 font-chinese text-gray-600 dark:text-slate-300"
      >
        {tr('即将开启：', 'About to start: ')}
        <span className="font-semibold text-gray-950 dark:text-white">
          {chain.name}
        </span>
      </p>
      {lastProgress && (
        <p className="mt-3 rounded-xl border border-[#E5E2DA] bg-[#F3F1EC] px-3 py-2 text-xs text-stone-600 dark:border-[#33312D] dark:bg-[#22211E] dark:text-stone-300">
          <span className="font-semibold text-stone-700 dark:text-stone-200">
            {tr('上次推进：', 'Last progress: ')}
          </span>
          {lastProgress}
        </p>
      )}

      <div className="mt-4 rounded-2xl border border-[#E5E2DA] bg-[#F8F7F4] p-3.5 dark:border-[#33312D] dark:bg-[#22211E]">
        <div className="flex items-center justify-between gap-3">
          <span className="inline-flex items-center gap-1.5 font-chinese text-sm font-semibold text-stone-800 dark:text-stone-100">
            <Clock
              size={15}
              className="text-indigo-500 dark:text-indigo-400"
              aria-hidden="true"
            />
            {tr('本轮时长', 'Session duration')}
          </span>
          <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-stone-600 dark:text-stone-300">
            <input
              type="checkbox"
              checked={isDurationless}
              onChange={(event) => setIsDurationless(event.target.checked)}
              className="h-4 w-4 rounded border-stone-300 text-indigo-600 focus:ring-indigo-500 dark:border-slate-500 dark:bg-slate-800"
            />
            <InfinityIcon
              size={14}
              className="text-purple-500"
              aria-hidden="true"
            />
            <span>{tr('无时长模式', 'No timer')}</span>
          </label>
        </div>

        {isDurationless ? (
          <p className="mt-2.5 text-xs text-stone-500 dark:text-stone-400">
            {tr(
              '正向计时模式，不设倒计时上限（仅影响本轮）。',
              'Forward timer with no countdown limit (this session only).',
            )}
          </p>
        ) : (
          <div className="mt-2.5">
            <div className="flex items-center gap-2">
              <input
                type="number"
                inputMode="numeric"
                min={MIN_TASK_DURATION_MINUTES}
                max={MAX_TASK_DURATION_MINUTES}
                step={1}
                value={durationInput}
                onChange={(event) => setDurationInput(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') {
                    event.preventDefault();
                    handleConfirm();
                  }
                }}
                aria-label={tr(
                  '本轮时长（分钟）',
                  'Session duration (minutes)',
                )}
                aria-invalid={isDurationInvalid}
                className={`w-24 rounded-xl border bg-[#FDFCFA] px-3 py-2 font-mono text-sm font-semibold text-stone-900 focus:outline-none dark:bg-slate-900 dark:text-slate-100 ${
                  isDurationInvalid
                    ? 'border-red-400 focus:border-red-500 dark:border-red-500'
                    : 'border-[#DCD8CF] focus:border-indigo-400 dark:border-slate-600'
                }`}
              />
              <span className="text-sm text-stone-600 dark:text-stone-300">
                {tr('分钟', 'min')}
              </span>
              <span className="ml-auto text-xs text-stone-400 dark:text-stone-500">
                {tr(
                  `范围 ${MIN_TASK_DURATION_MINUTES}–${MAX_TASK_DURATION_MINUTES} 分钟`,
                  `${MIN_TASK_DURATION_MINUTES}–${MAX_TASK_DURATION_MINUTES} min`,
                )}
              </span>
            </div>
            {isDurationInvalid && (
              <p
                role="alert"
                className="mt-1.5 text-xs text-red-600 dark:text-red-400"
              >
                {tr(
                  `请输入 ${MIN_TASK_DURATION_MINUTES} 到 ${MAX_TASK_DURATION_MINUTES} 之间的整数分钟`,
                  `Enter a whole number between ${MIN_TASK_DURATION_MINUTES} and ${MAX_TASK_DURATION_MINUTES} minutes`,
                )}
              </p>
            )}
          </div>
        )}
      </div>

      <div className="mt-3">
        <input
          type="text"
          value={focusNote}
          onChange={(event) => setFocusNote(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter') {
              event.preventDefault();
              handleConfirm();
            }
          }}
          aria-label={tr('本轮具体目标（可选）', 'Session focus (optional)')}
          placeholder={tr(
            '本轮具体推进什么？（可选，直接回车开始）',
            'What will you focus on? (optional, Enter to start)',
          )}
          className="w-full rounded-xl border border-[#DCD8CF] bg-[#FDFCFA] px-3.5 py-2.5 text-sm text-stone-800 placeholder:text-stone-400 focus:border-indigo-400 focus:outline-none dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100 dark:placeholder:text-slate-500"
        />
      </div>
      <p className="mt-2.5 text-xs text-gray-500 dark:text-slate-400">
        {tr(
          '写下的目标会在专注中显示，并在完成时自动预填，也可在专注过程中随时补充。',
          'Shown during focus and pre-filled on completion. You can also edit it anytime while focusing.',
        )}
      </p>
      <div className="mt-6 flex justify-end gap-3">
        <button
          type="button"
          data-dialog-initial-focus
          onClick={onCancel}
          className="rounded-xl bg-gray-100 px-4 py-2.5 font-chinese font-medium text-gray-700 transition hover:bg-gray-200 dark:bg-slate-700 dark:text-slate-100 dark:hover:bg-slate-600"
        >
          {tr('取消', 'Cancel')}
        </button>
        <button
          type="button"
          disabled={isDurationInvalid}
          onClick={handleConfirm}
          className="rounded-xl bg-primary-600 px-4 py-2.5 font-chinese font-medium text-white transition hover:bg-primary-700 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {tr('确认开启', 'Start task')}
        </button>
      </div>
    </DialogShell>
  );
}
