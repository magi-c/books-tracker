import { afterEach, describe, expect, it, vi } from 'vitest';
import { dune } from '../test/fixtures';
import { FakeBooksApi } from '../test/FakeBooksApi';
import { createAuthApi, SESSION_EXPIRED, withSessionExpiry } from './auth';
import { ApiError } from './http';

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function stubFetch(response: Response) {
  const fetchMock = vi.fn(async (_url: string, _init?: RequestInit) => response);
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

const api = createAuthApi('/api');
const ann = { id: 1, email: 'ann@example.com' };
const credentials = { email: 'ann@example.com', password: 'correct horse' };

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('createAuthApi', () => {
  it('gets the logged-in user with GET /auth/me, sending the cookie', async () => {
    const fetchMock = stubFetch(json(ann));

    expect(await api.me()).toEqual(ann);
    expect(fetchMock).toHaveBeenCalledWith('/api/auth/me', {
      signal: undefined,
      headers: undefined,
      credentials: 'include',
    });
  });

  it('turns a 401 from /auth/me into null: nobody is logged in', async () => {
    stubFetch(json({ detail: 'Not logged in.' }, 401));

    expect(await api.me()).toBeNull();
  });

  it('still rejects on other /auth/me failures', async () => {
    stubFetch(json({ detail: 'Database is locked' }, 500));

    await expect(api.me()).rejects.toThrow('Database is locked');
  });

  it.each([
    ['login', '/api/auth/login'],
    ['register', '/api/auth/register'],
  ] as const)('%s posts the credentials as JSON', async (method, url) => {
    const fetchMock = stubFetch(json(ann, method === 'register' ? 201 : 200));

    expect(await api[method](credentials)).toEqual(ann);
    expect(fetchMock).toHaveBeenCalledWith(url, {
      method: 'POST',
      body: JSON.stringify(credentials),
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
    });
  });

  it('shows the server message for a failed login', async () => {
    stubFetch(json({ detail: 'Incorrect email or password.' }, 401));

    await expect(api.login(credentials)).rejects.toThrow('Incorrect email or password.');
  });

  it('logs out with POST /auth/logout and no body', async () => {
    const fetchMock = stubFetch(new Response(null, { status: 204 }));

    expect(await api.logout()).toBeUndefined();
    expect(fetchMock).toHaveBeenCalledWith('/api/auth/logout', {
      method: 'POST',
      body: undefined,
      headers: undefined,
      credentials: 'include',
    });
  });
});

describe('withSessionExpiry', () => {
  it('passes results and other errors through unchanged', async () => {
    const books = new FakeBooksApi([dune]);
    const onExpired = vi.fn();
    const guarded = withSessionExpiry(books, onExpired);

    expect(await guarded.list()).toEqual([dune]);
    books.failNext('remove', 'Database is locked', 500);
    await expect(guarded.remove(dune.id)).rejects.toThrow('Database is locked');
    expect(onExpired).not.toHaveBeenCalled();
  });

  it('reports a 401 as an expired session', async () => {
    const books = new FakeBooksApi([dune]);
    const onExpired = vi.fn();
    const guarded = withSessionExpiry(books, onExpired);
    books.failNext('create', 'Not logged in.', 401);

    const error = await guarded.create({ title: 'Emma', author: 'Jane Austen', rating: 4 }).catch(
      (rejection: unknown) => rejection,
    );

    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).message).toBe(SESSION_EXPIRED);
    expect(onExpired).toHaveBeenCalledOnce();
  });
});
