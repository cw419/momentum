import React from 'react';
import { Flame } from 'lucide-react';
import { MainStatsProps, StatRowProps } from './types';
import { formatTime } from '../../utils/time';
import { getTriggerLabel } from '../chain-editor/constants';

const StatRow: React.FC<StatRowProps> = ({
  label,
  value,
  mono,
  success,
  danger,
  blue,
}) => {
  let valueClass = 'text-[#161615] dark:text-slate-100 font-medium';
  if (success) valueClass = 'text-green-500 font-bold';
  if (danger) valueClass = 'text-red-500 font-bold';
  if (blue) valueClass = 'text-blue-500 font-medium';
  if (mono) valueClass += ' font-mono';
  if (!mono && !success && !danger && !blue) valueClass += ' font-chinese';

  return (
    <div className="flex items-center justify-between">
      <span className="font-chinese text-gray-500 dark:text-slate-400">
        {label}
      </span>
      <span className={valueClass}>{value}</span>
    </div>
  );
};

export const ChainDetailStats: React.FC<MainStatsProps> = ({
  chain,
  successRate,
  language,
  tr,
}) => (
  <div className="bento-card animate-scale-in">
    <div className="mb-8 border-b border-gray-200 pb-8 text-center dark:border-slate-700">
      <div className="mb-4 flex items-center justify-center space-x-3 text-primary-500">
        <div className="flex h-16 w-16 items-center justify-center rounded-3xl bg-primary-500/10">
          <Flame size={32} />
        </div>
        <div className="text-left">
          <span className="font-mono text-5xl font-bold">
            #{chain.currentStreak}
          </span>
          <p className="font-chinese text-sm text-gray-500">
            {tr('主链当前记录', 'Main streak')}
          </p>
        </div>
      </div>
    </div>

    <div className="space-y-4">
      <StatRow
        label={tr('触发动作', 'Trigger')}
        value={getTriggerLabel(chain.trigger, language)}
      />
      <StatRow
        label={tr('任务时长', 'Duration')}
        value={formatTime(chain.duration, language)}
        mono
      />
      <StatRow
        label={tr('总完成次数', 'Total completions')}
        value={chain.totalCompletions}
        mono
        success
      />
      <StatRow
        label={tr('失败次数', 'Failures')}
        value={chain.totalFailures}
        mono
        danger
      />
      <div className="flex items-center justify-between border-t border-gray-200 pt-4">
        <span className="font-chinese text-gray-500 dark:text-slate-400">
          {tr('成功率', 'Success rate')}
        </span>
        <span className="font-mono text-xl font-bold text-primary-500">
          {successRate}%
        </span>
      </div>
    </div>
  </div>
);
