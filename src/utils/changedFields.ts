/** JSON is also the persistence representation (including Date and absent values). */
export function changedFields<T extends object>(before: T, after: T) {
  const expected: Partial<T> = {};
  const patch: Partial<T> = {};
  const keys = new Set([...Object.keys(before), ...Object.keys(after)]);
  for (const key of keys as Set<keyof T>) {
    if (JSON.stringify(before[key]) === JSON.stringify(after[key])) continue;
    expected[key] = before[key];
    patch[key] = after[key];
  }
  return { expected, patch };
}
