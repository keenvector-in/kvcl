import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const KEY = 'keenplaza.refresh_token';
const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status });
const otherTab = (key: string | null, newValue: string | null) =>
  window.dispatchEvent(new StorageEvent('storage', { key, newValue, storageArea: localStorage }));

// module state (who is logged in, shared or not) is per page load, so load it fresh each time
const load = () => import('./httpClient');

describe('shareLoginAcrossTabs', () => {
  beforeEach(() => {
    vi.resetModules();
    localStorage.clear();
    sessionStorage.clear();
  });
  afterEach(() => vi.unstubAllGlobals());

  it('keeps a login in its own tab until the app asks to share it', async () => {
    const c = await load();
    c.setTokens('a', 'r');
    expect(localStorage.length).toBe(0);
    expect(sessionStorage.getItem(KEY)).toBe('r');
  });

  it('carries an open login over, and a new tab finds it', async () => {
    sessionStorage.setItem(KEY, 'r1');
    const c = await load();
    c.shareLoginAcrossTabs();
    expect(localStorage.getItem(KEY)).toBe('r1');
    expect(sessionStorage.getItem(KEY)).toBeNull();
    expect(c.isLoggedIn()).toBe(true);
  });

  it('a logout in another tab logs this one out; a token refresh there does not', async () => {
    const c = await load();
    c.shareLoginAcrossTabs();
    c.setTokens('a', 'r1');
    const lost = vi.fn();
    c.onSessionLost(lost);
    localStorage.setItem(KEY, 'r2');
    otherTab(KEY, 'r2');
    expect(lost).not.toHaveBeenCalled();
    localStorage.removeItem(KEY);
    otherTab(KEY, null);
    expect(lost).toHaveBeenCalledTimes(1);
    expect(c.isLoggedIn()).toBe(false);
  });

  it('refreshes with the token another tab stored last', async () => {
    const c = await load();
    c.shareLoginAcrossTabs();
    localStorage.setItem(KEY, 'r1');
    localStorage.setItem(KEY, 'r2');
    const sent: string[] = [];
    vi.stubGlobal('fetch', async (url: string, init: RequestInit) => {
      if (!url.endsWith('/refresh')) return json(200, {});
      sent.push(JSON.parse(init.body as string).refresh_token);
      return json(200, { access_token: 'a', refresh_token: 'r3' });
    });
    await c.createHttpClient('http://gw').request('/v1/me');
    expect(sent).toEqual(['r2']);
    expect(localStorage.getItem(KEY)).toBe('r3');
  });

  it('a logout during a refresh is not undone', async () => {
    const c = await load();
    c.shareLoginAcrossTabs();
    localStorage.setItem(KEY, 'r1');
    vi.stubGlobal('fetch', async (url: string) => {
      if (!url.endsWith('/refresh')) return json(401, {});
      localStorage.removeItem(KEY);
      return json(200, { access_token: 'a', refresh_token: 'r2' });
    });
    await expect(c.createHttpClient('http://gw').request('/v1/me')).rejects.toMatchObject({ code: 'session_expired' });
    expect(localStorage.getItem(KEY)).toBeNull();
  });

  it.each([
    ['server trouble keeps the login', 502, 'refresh_unavailable', 'r1'],
    ['a refusal ends it', 401, 'session_expired', null],
  ])('%s', async (_n, status, code, left) => {
    const c = await load();
    c.shareLoginAcrossTabs();
    localStorage.setItem(KEY, 'r1');
    vi.stubGlobal('fetch', async (url: string) => json(url.endsWith('/refresh') ? status : 401, {}));
    await expect(c.createHttpClient('http://gw').request('/v1/me')).rejects.toMatchObject({ code });
    expect(localStorage.getItem(KEY)).toBe(left);
  });
});
