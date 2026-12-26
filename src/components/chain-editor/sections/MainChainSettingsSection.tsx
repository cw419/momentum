import { Clock } from 'lucide-react';
import { useI18n } from '../../../i18n';
import { SettingSection } from '../../SettingSection';
import type { ChainEditorFormModel } from '../hooks/useChainEditorForm';
import { TaskDurationSettings } from './main-chain-settings/TaskDurationSettings';

export function MainChainSettingsSection({
  form,
  isActiveSession = false,
}: {
  form: ChainEditorFormModel;
  isActiveSession?: boolean;
}) {
  const { tr } = useI18n();

  return (
    <SettingSection
      title={tr('计时设置', 'Timing settings')}
      icon={<Clock className="text-primary-500" size={20} />}
      description={tr(
        '配置任务的专注时长或无固定时长模式',
        'Configure focus duration or durationless mode',
      )}
    >
      <div className="overflow-hidden rounded-2xl border border-gray-200 bg-white/90 shadow-sm dark:border-slate-700 dark:bg-slate-800/80">
        <TaskDurationSettings
          form={form}
          tr={tr}
          isActiveSession={isActiveSession}
        />
      </div>
    </SettingSection>
  );
}
