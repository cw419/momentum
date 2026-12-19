import { act, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { StorageProvider } from '../StorageContext';
import { useStorage } from '../useStorage';

const configured = vi.hoisted(() => ({ value: true }));
const cloudStorage = vi.hoisted(() => ({ kind: 'supabase' as const }));
const realTimeSync = vi.hoisted(() => ({ setStorage: vi.fn() }));
const recycleBin = vi.hoisted(() => ({ setStorage: vi.fn() }));
const migration = vi.hoisted(() => ({ setStorage: vi.fn() }));

vi.mock('../../utils/supabaseConfig', () => ({
  get isSupabaseConfigured() {
    return configured.value;
  },
}));
vi.mock('../../utils/supabaseStorage', () => ({
  supabaseStorage: cloudStorage,
}));
vi.mock('../../services/RealTimeSyncService', () => ({
  realTimeSyncService: realTimeSync,
}));
vi.mock('../../services/RecycleBinService', () => ({
  RecycleBinService: recycleBin,
}));
vi.mock('../../services/migration', () => ({
  migrationCoordinator: migration,
}));
vi.mock('../../i18n', () => ({
  useI18n: () => ({ tr: (_zh: string, en: string) => en }),
}));

function Consumer() {
  const storage = useStorage();
  return <span data-testid="kind">{storage.kind}</span>;
}

describe('StorageProvider', () => {
  beforeEach(() => {
    configured.value = true;
    vi.clearAllMocks();
  });

  it('provides an explicit storage instance and wires services', () => {
    const storage = { kind: 'supabase' as const };
    const { unmount } = render(
      <StorageProvider storage={storage as never}>
        <Consumer />
      </StorageProvider>,
    );
    expect(screen.getByTestId('kind')).toHaveTextContent('supabase');
    expect(realTimeSync.setStorage).toHaveBeenCalledWith(storage);
    unmount();
    expect(realTimeSync.setStorage).toHaveBeenCalledWith(null);
  });

  it('loads cloud storage by default', async () => {
    render(
      <StorageProvider>
        <Consumer />
      </StorageProvider>,
    );
    await act(async () => vi.dynamicImportSettled());
    expect(screen.getByTestId('kind')).toHaveTextContent('supabase');
  });

  it('fails closed when cloud configuration is unavailable', () => {
    configured.value = false;
    render(
      <StorageProvider>
        <div>protected</div>
      </StorageProvider>,
    );
    expect(
      screen.getByText(
        'Cloud configuration is missing. Check your Supabase environment settings.',
      ),
    ).toBeInTheDocument();
    expect(screen.queryByText('protected')).not.toBeInTheDocument();
  });
});
