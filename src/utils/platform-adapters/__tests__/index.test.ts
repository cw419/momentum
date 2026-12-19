import { afterEach, describe, expect, it, vi } from 'vitest';

describe('platform adapter selection', () => {
  afterEach(() => {
    vi.resetModules();
  });

  it('selects and caches each web adapter', async () => {
    vi.resetModules();

    const adapters = await import('../index');
    const [web, webWindow, webFile, webHaptics] = await Promise.all([
      import('../web'),
      import('../web-window'),
      import('../web-file'),
      import('../web-haptics'),
    ]);

    const notification = await adapters.getNotificationAdapter();
    const windowAdapter = await adapters.getWindowAdapter();
    const file = await adapters.getFileAdapter();
    const haptics = await adapters.getHapticsAdapter();

    expect(notification).toBe(web.webNotificationAdapter);
    expect(windowAdapter).toBe(webWindow.webWindowAdapter);
    expect(file).toBe(webFile.webFileAdapter);
    expect(haptics).toBe(webHaptics.webHapticsAdapter);
    expect(await adapters.getNotificationAdapter()).toBe(notification);
    expect(await adapters.getWindowAdapter()).toBe(windowAdapter);
    expect(await adapters.getFileAdapter()).toBe(file);
    expect(await adapters.getHapticsAdapter()).toBe(haptics);
  });
});
