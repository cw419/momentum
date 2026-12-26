import { Play } from 'lucide-react';

interface ScheduledActionState {
  signal: string;
  timeRemaining: number;
  completionTrigger?: string;
}

interface ChainExecutionActionsProps {
  scheduled?: ScheduledActionState;
  signalPrefix?: string;
  completionPrefix?: string;
  completeLabel?: string;
  interruptLabel?: string;
  startLabel: string;
  scheduleLabel?: string;
  onComplete?: () => void;
  onInterrupt?: () => void;
  onStart: () => void;
  onSchedule?: () => void;
}

function stopCardClick(callback: () => void) {
  return (event: React.MouseEvent<HTMLButtonElement>) => {
    event.stopPropagation();
    callback();
  };
}

export function ChainExecutionActions({
  startLabel,
  onStart,
}: ChainExecutionActionsProps) {
  return (
    <div className="flex space-x-3">
      <button
        type="button"
        onClick={stopCardClick(onStart)}
        className="gradient-primary focus-ring flex flex-1 items-center justify-center space-x-2 rounded-2xl px-4 py-3 font-medium text-white shadow-lg transition duration-300 hover:scale-105 hover:shadow-xl"
      >
        <Play size={16} aria-hidden="true" />
        <span className="font-chinese font-semibold">{startLabel}</span>
      </button>
    </div>
  );
}
