import {
  getCurrentUser as supabaseGetCurrentUser,
  isUserAuthenticated as supabaseIsUserAuthenticated,
  supabase,
  waitForAuthentication as supabaseWaitForAuthentication,
} from '../../../lib/supabase';
import {
  SUPABASE_STORAGE_CAPABILITIES,
  type StorageCapabilityProvider,
} from '../../../storage/ports';
import { retryOperation, retryWithAuth } from './retry';
import type { SchemaCapabilityState, SupabaseStorageContext } from './types';

export abstract class SupabaseStorageCore implements StorageCapabilityProvider {
  readonly kind = 'supabase' as const;
  readonly capabilities = SUPABASE_STORAGE_CAPABILITIES;
  private schemaCapabilityCache = new Map<string, SchemaCapabilityState>();
  private pendingRequests = new Map<string, Promise<unknown>>();

  protected async deduplicatedRequest<T>(
    key: string,
    request: () => Promise<T>,
  ): Promise<T> {
    const user = await this.ctx.getCurrentUser();
    if (!user) throw new Error('User not authenticated');
    key = `${user.id}:${key}`;
    const existing = this.pendingRequests.get(key);
    if (existing) return existing as Promise<T>;

    const promise = request().finally(() => {
      this.pendingRequests.delete(key);
    });
    this.pendingRequests.set(key, promise);
    return promise;
  }

  private getClient(): NonNullable<typeof supabase> {
    if (!supabase) throw new Error('Supabase not configured');
    return supabase;
  }

  private changeListeners = new Map<
    (table?: string) => void,
    readonly string[] | undefined
  >();
  private changeChannel:
    | ReturnType<NonNullable<typeof supabase>['channel']>
    | undefined;

  subscribeToChanges(
    callback: (table?: string) => void,
    tables?: readonly string[],
  ): () => void {
    this.changeListeners.set(callback, tables);
    if (!this.changeChannel) {
      this.changeChannel = this.getClient()
        .channel(`account-sync-${crypto.randomUUID()}`)
        .on('postgres_changes', { event: '*', schema: 'public' }, (payload) => {
          for (const [listener, watched] of this.changeListeners) {
            if (!watched || watched.includes(payload.table))
              listener(payload.table);
          }
        })
        .subscribe((status) => {
          if (status === 'SUBSCRIBED') {
            for (const listener of this.changeListeners.keys()) listener();
          }
        });
    }
    return () => {
      this.changeListeners.delete(callback);
      if (!this.changeListeners.size && this.changeChannel) {
        void this.getClient().removeChannel(this.changeChannel);
        this.changeChannel = undefined;
      }
    };
  }

  clearSchemaCache(): void {
    this.schemaCapabilityCache.clear();
  }

  clearCache(): void {
    this.clearSchemaCache();
  }

  private getSchemaCapabilityKey(
    tableName: string,
    capabilityName: string,
  ): string {
    return `${tableName}:${capabilityName}`;
  }

  isSchemaCapabilityMissing(
    tableName: string,
    capabilityName: string,
  ): boolean {
    return (
      this.schemaCapabilityCache.get(
        this.getSchemaCapabilityKey(tableName, capabilityName),
      ) === 'missing'
    );
  }

  markSchemaCapabilityMissing(tableName: string, capabilityName: string): void {
    this.schemaCapabilityCache.set(
      this.getSchemaCapabilityKey(tableName, capabilityName),
      'missing',
    );
  }

  markSchemaCapabilityAvailable(
    tableName: string,
    capabilityName: string,
  ): void {
    this.schemaCapabilityCache.set(
      this.getSchemaCapabilityKey(tableName, capabilityName),
      'available',
    );
  }

  protected readonly ctx: SupabaseStorageContext = {
    getClient: () => this.getClient(),
    getCurrentUser: () => supabaseGetCurrentUser(),
    waitForAuthentication: (maxWaitTime) =>
      supabaseWaitForAuthentication(maxWaitTime),
    isUserAuthenticated: () => supabaseIsUserAuthenticated(),
    retryOperation: (operation, maxRetries, baseDelay) =>
      retryOperation(operation, maxRetries, baseDelay),
    retryWithAuth: (operation, maxRetries, baseDelay) =>
      retryWithAuth(
        {
          isUserAuthenticated: () => supabaseIsUserAuthenticated(),
          waitForAuthentication: (maxWaitTime) =>
            supabaseWaitForAuthentication(maxWaitTime),
        },
        operation,
        maxRetries,
        baseDelay,
      ),
    isSchemaCapabilityMissing: (tableName, capabilityName) =>
      this.isSchemaCapabilityMissing(tableName, capabilityName),
    markSchemaCapabilityMissing: (tableName, capabilityName) =>
      this.markSchemaCapabilityMissing(tableName, capabilityName),
    markSchemaCapabilityAvailable: (tableName, capabilityName) =>
      this.markSchemaCapabilityAvailable(tableName, capabilityName),
    clearSchemaCache: () => this.clearSchemaCache(),
  };
}
