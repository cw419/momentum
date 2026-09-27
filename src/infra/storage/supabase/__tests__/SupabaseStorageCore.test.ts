import { beforeEach, describe, expect, it, vi } from 'vitest';

const transport = vi.hoisted(() => {
  const channel = { on: vi.fn(), subscribe: vi.fn() };
  return { channel, createChannel: vi.fn(), removeChannel: vi.fn() };
});
vi.mock('../../../../lib/supabase', () => ({
  supabase: {
    channel: transport.createChannel,
    removeChannel: transport.removeChannel,
  },
  getCurrentUser: vi.fn(),
  isUserAuthenticated: vi.fn(),
  waitForAuthentication: vi.fn(),
}));
import { SupabaseStorageCore } from '../SupabaseStorageCore';
class Storage extends SupabaseStorageCore {}

describe('shared cloud subscription', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    transport.createChannel.mockReturnValue(transport.channel);
    transport.channel.on.mockReturnValue(transport.channel);
    transport.channel.subscribe.mockReturnValue(transport.channel);
  });

  it('routes tables to their listeners, refreshes on reconnect, and releases the last subscription', () => {
    const storage = new Storage();
    const tasks = vi.fn();
    const preferences = vi.fn();
    const stopTasks = storage.subscribeToChanges(tasks, ['chains']);
    const stopPreferences = storage.subscribeToChanges(preferences, [
      'account_preferences',
    ]);
    expect(transport.createChannel).toHaveBeenCalledTimes(1);
    const onChange = transport.channel.on.mock.calls[0][2];
    const onStatus = transport.channel.subscribe.mock.calls[0][0];
    onChange({ table: 'account_preferences' });
    expect(preferences).toHaveBeenCalledWith('account_preferences');
    expect(tasks).not.toHaveBeenCalled();
    onStatus('SUBSCRIBED');
    expect(tasks).toHaveBeenCalledWith();
    expect(preferences).toHaveBeenLastCalledWith();
    tasks.mockClear();
    stopTasks();
    onChange({ table: 'chains' });
    expect(tasks).not.toHaveBeenCalled();
    expect(transport.removeChannel).not.toHaveBeenCalled();
    stopPreferences();
    expect(transport.removeChannel).toHaveBeenCalledWith(transport.channel);
    const stopAgain = storage.subscribeToChanges(tasks);
    expect(transport.createChannel).toHaveBeenCalledTimes(2);
    stopAgain();
  });
});
