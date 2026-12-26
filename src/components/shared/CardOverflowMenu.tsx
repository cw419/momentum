import { Archive, MoreHorizontal, Trash2 } from 'lucide-react';

interface CardOverflowMenuProps {
  isOpen: boolean;
  moreLabel: string;
  archiveLabel?: string;
  deleteLabel: string;
  onToggle: () => void;
  onArchive?: () => void;
  onDelete: () => void;
}

export function CardOverflowMenu({
  isOpen,
  moreLabel,
  archiveLabel,
  deleteLabel,
  onToggle,
  onArchive,
  onDelete,
}: CardOverflowMenuProps) {
  return (
    <div className="absolute right-3 top-3">
      <button
        type="button"
        onClick={(event) => {
          event.stopPropagation();
          onToggle();
        }}
        aria-label={moreLabel}
        aria-expanded={isOpen}
        aria-haspopup="menu"
        className="focus-ring flex h-8 w-8 items-center justify-center rounded-lg text-gray-400 transition-colors hover:bg-gray-100 hover:text-gray-700 dark:text-slate-500 dark:hover:bg-slate-700 dark:hover:text-slate-200"
      >
        <MoreHorizontal size={17} aria-hidden="true" />
      </button>

      {isOpen && (
        <div
          role="menu"
          aria-orientation="vertical"
          className="absolute right-0 top-9 z-20 min-w-36 rounded-xl border border-gray-200 bg-white py-1.5 shadow-lg dark:border-slate-700 dark:bg-slate-800 dark:shadow-2xl"
        >
          {onArchive && archiveLabel && (
            <button
              type="button"
              role="menuitem"
              onClick={(event) => {
                event.stopPropagation();
                onArchive();
              }}
              className="flex w-full items-center gap-2.5 px-3.5 py-2 text-left text-xs font-medium text-gray-700 transition-colors hover:bg-gray-50 dark:text-slate-200 dark:hover:bg-slate-700/70"
            >
              <Archive size={13} aria-hidden="true" />
              <span className="font-chinese">{archiveLabel}</span>
            </button>
          )}
          <button
            type="button"
            role="menuitem"
            onClick={(event) => {
              event.stopPropagation();
              onDelete();
            }}
            className="flex w-full items-center gap-2.5 px-3.5 py-2 text-left text-xs font-medium text-red-600 transition-colors hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-900/20"
          >
            <Trash2 size={13} aria-hidden="true" />
            <span className="font-chinese">{deleteLabel}</span>
          </button>
        </div>
      )}
    </div>
  );
}
