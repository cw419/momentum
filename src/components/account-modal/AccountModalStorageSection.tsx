import type { StorageMode } from '../../storage/storageModeContextValue';

interface AccountModalStorageSectionProps {
  mode: StorageMode;
  canUseSupabase: boolean;
  tr: (zh: string, en: string) => string;
  onSwitchToLocal: () => void;
  onSwitchToSupabase: () => void;
}

export function AccountModalStorageSection({
  tr,
}: AccountModalStorageSectionProps) {
  return (
    <div className="rounded-2xl bg-gray-50 p-4 dark:bg-slate-700">
      <h3>{tr('云端同步', 'Cloud sync')}</h3>
      <p>
        {tr(
          '桌面端和网页端使用同一云端账号的数据。宠物保存在当前设备。',
          'Desktop and web use the same cloud account. Your pet stays on this device.',
        )}
      </p>
    </div>
  );
}
