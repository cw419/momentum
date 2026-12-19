export function createCompletionHistoryId(): string {
  if (
    typeof crypto !== 'undefined' &&
    typeof crypto.randomUUID === 'function'
  ) {
    return crypto.randomUUID();
  }
  return `completion-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}
