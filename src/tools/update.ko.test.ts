import { afterEach, describe, expect, it, vi } from 'vitest';

const { toast } = vi.hoisted(() => ({ toast: vi.fn() }));
vi.mock('../st/st', () => ({
  APP_NAME: '红鸟工具箱', toast, confirmText: vi.fn(), ctx: vi.fn(), stModule: vi.fn(),
  loaded: { extensions: {
    extensionNames: ['third-party/SillyTavern-RedBird-Tools-KO'],
    getExtensionManifest: () => ({ version: '0.6.94-ko.1', homePage: 'https://github.com/RebBirdTD/SillyTavern-RedBird-Tools' }),
  } },
}));
afterEach(() => { vi.unstubAllGlobals(); vi.clearAllMocks(); });

describe('Korean edition updates', () => {
  it('blocks self updates through the bulk-update primitive before any request', async () => {
    const fetch = vi.fn(); vi.stubGlobal('fetch', fetch);
    const { updateExtension } = await import('./update');
    const result = await updateExtension('SillyTavern-RedBird-Tools-KO');
    expect(result.ok).toBe(false);
    expect(fetch).not.toHaveBeenCalled();
  });
  it('explains manual replacement and skips automatic upstream polling', async () => {
    const fetch = vi.fn(); vi.stubGlobal('fetch', fetch);
    const { checkForUpdate, updateNow, installUpdateCheck } = await import('./update');
    installUpdateCheck();
    await checkForUpdate(false);
    expect(toast).not.toHaveBeenCalled();
    await checkForUpdate(true);
    await updateNow();
    expect(toast).toHaveBeenCalledTimes(2);
    expect(fetch).not.toHaveBeenCalled();
  });
});
