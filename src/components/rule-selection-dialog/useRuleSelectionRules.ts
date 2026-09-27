import { useCallback, useState } from 'react';
import type { ExceptionRule } from '../../types';
import { ExceptionRuleType } from '../../types';
import { exceptionRuleManager } from '../../services/ExceptionRuleManager';
import { getSafeErrorDetailFromUnknown } from '../../utils/errorMessage';
import type { Language } from '../../i18n';

export type RuleActionType = 'pause' | 'early_completion';

export function useRuleSelectionRules(params: {
  chainId: string;
  actionType: RuleActionType;
  language: Language;
  tr: (zh: string, en: string) => string;
}) {
  const { actionType, chainId, language, tr } = params;
  const [rules, setRules] = useState<ExceptionRule[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fetchRules = useCallback(async () => {
    const allRules = await exceptionRuleManager.getAllRules();
    return allRules.filter(
      (rule) =>
        rule.isActive &&
        !rule.isArchived &&
        (rule.scope === 'global' ||
          (rule.scope === 'chain' && rule.chainId === chainId)) &&
        rule.type ===
          (actionType === 'pause'
            ? ExceptionRuleType.PAUSE_ONLY
            : ExceptionRuleType.EARLY_COMPLETION_ONLY),
    );
  }, [actionType, chainId]);

  const loadRules = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setRules(await fetchRules());
    } catch (error) {
      setError(
        getSafeErrorDetailFromUnknown(error, language) ??
          tr('加载规则失败', 'Failed to load rules'),
      );
    } finally {
      setLoading(false);
    }
  }, [fetchRules, language, tr]);

  const addRule = useCallback((rule: ExceptionRule) => {
    setRules((current) => [
      ...current.filter((item) => item.id !== rule.id),
      rule,
    ]);
  }, []);

  return { rules, loading, error, setError, loadRules, addRule };
}
