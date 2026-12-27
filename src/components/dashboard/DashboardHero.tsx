import React from 'react';
import { ArrowRight } from 'lucide-react';

interface DashboardHeroProps {
  language: 'zh' | 'en';
  nextStepLabel: string;
  tr: (zh: string, en: string) => string;
}

const DashboardHeroComponent: React.FC<DashboardHeroProps> = ({
  language,
  nextStepLabel,
  tr: _tr,
}) => (
  <header
    data-testid="dashboard-hero"
    className="mb-6 flex flex-col gap-2 border-b border-[#DCD8CF] pb-5 text-left dark:border-[#33312D] sm:flex-row sm:items-end sm:justify-between"
  >
    <div>
      <h1 className="font-chinese text-3xl font-bold tracking-tight text-stone-900 dark:text-stone-50 sm:text-4xl">
        Momentum
      </h1>
      <p className="mt-1.5 font-chinese text-sm text-stone-600 dark:text-stone-400">
        {language === 'zh'
          ? '专注当下 · 清晰安排今日计划与任务链'
          : 'Stay focused · organize your daily plan and task chains'}
      </p>
    </div>
    <div className="flex items-center gap-1.5 text-sm font-medium text-stone-500 dark:text-stone-400">
      <ArrowRight size={15} aria-hidden="true" />
      <span>{nextStepLabel}</span>
    </div>
  </header>
);

export const DashboardHero = React.memo(DashboardHeroComponent);

DashboardHero.displayName = 'DashboardHero';
