import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { httpApi } from './httpClient';
import { getToken, onSessionExpired, setToken } from './token';

const anna = {
  id: 1, email: 'anna@example.com', name: 'Anna', last_name: 'Kowalska',
  active: true, daily_goal_minutes: 60, created_at: '2026-12-06',
};
const registerInput = {
  email: ' anna@example.com ', name: 'Anna', last_name: 'Kowalska',
  password: 'TajneHaslo123', password_repeat: 'TajneHaslo123',
};

const fetchMock = vi.fn<(url: string, init: RequestInit) => Promise<Response>>();
const reply = (status: number, body: unknown) => Promise.resolve(new Response(JSON.stringify(body), { status }));
const call = (index: number) => {
  const [url, init] = fetchMock.mock.calls[index]!;
  return {
    route: `${init.method} ${url.slice(url.indexOf('/api'))}`,
    headers: init.headers as Record<string, string>,
    body: init.body ? JSON.parse(init.body as string) as unknown : undefined,
  };
};

beforeEach(() => {
  const stored = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => stored.get(key) ?? null,
    setItem: (key: string, value: string) => stored.set(key, value),
    removeItem: (key: string) => stored.delete(key),
  });
  vi.stubGlobal('fetch', fetchMock);
  fetchMock.mockReset();
});

afterEach(() => vi.unstubAllGlobals());

describe('http API: login', () => {
  it('logs in with an email, stores the token and sends it with the next request', async () => {
    fetchMock.mockReturnValueOnce(reply(200, { access_token: 'abc', token_type: 'bearer' })).mockReturnValueOnce(reply(200, anna));
    expect(await httpApi.login({ email: 'anna@example.com', password: 'TajneHaslo123' })).toEqual(anna);
    expect(getToken()).toBe('abc');
    expect(call(0)).toMatchObject({ route: 'POST /api/auth/login', body: { email: 'anna@example.com', password: 'TajneHaslo123' } });
    expect(call(0).headers).not.toHaveProperty('Authorization');
    expect(call(1)).toMatchObject({ route: 'GET /api/users/me', headers: { Authorization: 'Bearer abc' } });
  });

  it('registers with the fields from docs/api.md, then logs in', async () => {
    fetchMock
      .mockReturnValueOnce(reply(201, anna))
      .mockReturnValueOnce(reply(200, { access_token: 'abc', token_type: 'bearer' }))
      .mockReturnValueOnce(reply(200, anna));
    await httpApi.register(registerInput);
    expect(call(0)).toMatchObject({ route: 'POST /api/auth/register' });
    expect(call(0).body).toEqual({ email: 'anna@example.com', name: 'Anna', last_name: 'Kowalska', password: 'TajneHaslo123' });
    expect(getToken()).toBe('abc');
  });

  it('rejects different passwords before calling the backend', async () => {
    await expect(httpApi.register({ ...registerInput, password_repeat: 'inne12345' })).rejects.toMatchObject({
      status: 422, fieldErrors: { password_repeat: 'Hasła się różnią' },
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('a wrong password leaves no token', async () => {
    fetchMock.mockReturnValueOnce(reply(401, { detail: 'Invalid email or password.' }));
    await expect(httpApi.login({ email: 'anna@example.com', password: 'zle' })).rejects.toMatchObject({ status: 401 });
    expect(getToken()).toBeNull();
  });
});

describe('http API: session', () => {
  it('without a token there is no user and no request', async () => {
    expect(await httpApi.me()).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('a rejected token is removed and the app is told', async () => {
    const listener = vi.fn();
    const stop = onSessionExpired(listener);
    setToken('broken');
    fetchMock.mockReturnValueOnce(reply(401, { detail: 'Login required.' }));
    expect(await httpApi.me()).toBeNull();
    expect(getToken()).toBeNull();
    expect(listener).toHaveBeenCalledOnce();
    stop();
  });

  it('logout removes the token', async () => {
    setToken('abc');
    await httpApi.logout();
    expect(getToken()).toBeNull();
  });
});
