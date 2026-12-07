import type { Book, BookDraft, Credentials, User } from '../types';
import type { BooksApi } from './books';
import { ApiError, request } from './http';

/** Accounts and logins. The session itself is an HttpOnly cookie that this code never sees. */
export interface AuthApi {
  /** GET /auth/me: the logged-in user, or null when there is no valid session. */
  me(signal?: AbortSignal): Promise<User | null>;
  /** POST /auth/register: creates the account and logs in to it. */
  register(credentials: Credentials): Promise<User>;
  /** POST /auth/login */
  login(credentials: Credentials): Promise<User>;
  /** POST /auth/logout */
  logout(): Promise<void>;
}

const isUnauthorized = (error: unknown) => error instanceof ApiError && error.status === 401;

/** Real client; same base URL rules as createBooksApi. */
export function createAuthApi(baseUrl: string = import.meta.env.VITE_API_URL ?? '/api'): AuthApi {
  const base = `${baseUrl.replace(/\/+$/, '')}/auth`;
  const post = <T>(path: string, body?: Credentials) =>
    request<T>(`${base}/${path}`, {
      method: 'POST',
      body: body === undefined ? undefined : JSON.stringify(body),
    });

  return {
    me: async (signal) => {
      try {
        return await request<User>(`${base}/me`, { signal });
      } catch (error) {
        if (isUnauthorized(error)) return null;
        throw error;
      }
    },
    register: (credentials) => post<User>('register', credentials),
    login: (credentials) => post<User>('login', credentials),
    logout: () => post<void>('logout'),
  };
}

export const SESSION_EXPIRED = 'Your session has expired. Please log in again.';

/**
 * Wraps a BooksApi so that a 401 from any call (the session expired, or the user
 * logged out in another tab) calls `onExpired`. The call still rejects, with a
 * clearer message, so the component that started it stops waiting.
 */
export function withSessionExpiry(api: BooksApi, onExpired: () => void): BooksApi {
  const guard =
    <Args extends unknown[], Result>(call: (...args: Args) => Promise<Result>) =>
    async (...args: Args): Promise<Result> => {
      try {
        return await call(...args);
      } catch (error) {
        if (!isUnauthorized(error)) throw error;
        onExpired();
        throw new ApiError(SESSION_EXPIRED, 401);
      }
    };

  return {
    list: guard((signal?: AbortSignal) => api.list(signal)),
    create: guard((draft: BookDraft) => api.create(draft)),
    replace: guard((book: Book) => api.replace(book)),
    remove: guard((id: number) => api.remove(id)),
  };
}
