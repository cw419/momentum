import { describe, expect, it } from 'vitest';
import {
  hasStorageCapability,
  SUPABASE_STORAGE_CAPABILITIES,
  type StorageCapabilityProvider,
} from '../ports';

describe('storage capabilities', () => {
  it('returns explicit capabilities when provided', () => {
    const storage: StorageCapabilityProvider = {
      kind: 'supabase',
      capabilities: {
        ...SUPABASE_STORAGE_CAPABILITIES,
        betting: false,
      },
    };

    expect(hasStorageCapability(storage, 'auth')).toBe(true);
    expect(hasStorageCapability(storage, 'betting')).toBe(false);
    expect(hasStorageCapability(storage, 'checkin')).toBe(true);
    expect(hasStorageCapability(storage, 'cloudSync')).toBe(true);
  });

  it('defaults to full cloud capabilities when capabilities are omitted', () => {
    expect(hasStorageCapability({ kind: 'supabase' }, 'auth')).toBe(true);
    expect(hasStorageCapability({ kind: 'supabase' }, 'checkin')).toBe(true);
    expect(hasStorageCapability({ kind: 'supabase' }, 'cloudSync')).toBe(true);
  });
});
