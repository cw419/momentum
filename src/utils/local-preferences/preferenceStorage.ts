import { isTest } from '../env';
import { toast } from '../toast';

export interface PreferenceBackend {
  read(): Promise<Record<string, string>>;
  write(
    key: string,
    value: string | null,
    previous: string | null,
  ): Promise<void>;
}
let backend: PreferenceBackend | null = null;
let values = new Map<string, string>();
let queue: Promise<void> = Promise.resolve();
let generation = 0;
let pending = 0;
export const PREFERENCES_CHANGED = 'momentum-preferences-changed';

export async function connectPreferences(
  next: PreferenceBackend,
): Promise<() => void> {
  const epoch = ++generation;
  backend = null;
  values = new Map();
  queue = Promise.resolve();
  pending = 0;
  const data = await next.read();
  if (epoch !== generation) return () => {};
  backend = next;
  values = new Map(Object.entries(data));
  window.dispatchEvent(new Event(PREFERENCES_CHANGED));
  return () => {
    if (epoch !== generation) return;
    generation++;
    backend = null;
    values.clear();
  };
}

export async function refreshPreferences(): Promise<void> {
  const epoch = generation;
  const current = backend;
  if (!current || pending) return;
  const data = await current.read();
  if (epoch !== generation || pending) return;
  const entries = Object.entries(data);
  if (
    entries.length === values.size &&
    entries.every(([key, value]) => values.get(key) === value)
  )
    return;
  values = new Map(entries);
  window.dispatchEvent(new Event(PREFERENCES_CHANGED));
}

export function flushPreferences(): Promise<void> {
  return queue;
}

function write(key: string, value: string | null): void {
  if (isTest && !backend) {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
    return;
  }
  const current = backend;
  if (!current) return;
  const previous = values.get(key) ?? null;
  if (previous === value) return;
  const epoch = generation;
  if (value === null) values.delete(key);
  else values.set(key, value);
  pending++;
  queue = queue
    .catch(() => {})
    .then(async () => {
      if (epoch !== generation) return;
      try {
        await current.write(key, value, previous);
      } catch (error) {
        if (epoch === generation) {
          if (previous === null) values.delete(key);
          else values.set(key, previous);
          window.dispatchEvent(new Event(PREFERENCES_CHANGED));
          toast.error(
            '云端保存失败，请刷新后重试 / Cloud save failed. Refresh and retry.',
          );
        }
        throw error;
      } finally {
        if (epoch === generation) pending--;
      }
    });
  void queue.catch(() => {});
}

// Compatibility facade for existing synchronous preference readers. In the app
// it holds only a hydrated cloud snapshot; it never reads device business data.
export const preferenceStorage = {
  getItem(key: string): string | null {
    return isTest && !backend
      ? localStorage.getItem(key)
      : (values.get(key) ?? null);
  },
  setItem(key: string, value: string): void {
    write(key, value);
  },
  removeItem(key: string): void {
    write(key, null);
  },
  get length(): number {
    return isTest && !backend ? localStorage.length : values.size;
  },
  key(index: number): string | null {
    return isTest && !backend
      ? localStorage.key(index)
      : ([...values.keys()][index] ?? null);
  },
};
