import { useCallback, useEffect, useMemo, useState } from 'react';
import { App } from './App';
import { createAuthApi, SESSION_EXPIRED, withSessionExpiry } from './api/auth';
import type { AuthApi } from './api/auth';
import { createBooksApi } from './api/books';
import type { BooksApi } from './api/books';
import { getErrorMessage } from './api/http';
import { AppHeader } from './components/AppHeader';
import { AuthForm } from './components/AuthForm';
import type { AuthMode } from './components/AuthForm';
import type { Credentials, User } from './types';

const defaultAuthApi = createAuthApi();
const defaultBooksApi = createBooksApi();

export interface RootProps {
  /** Backend clients. Tests pass in-memory fakes. */
  authApi?: AuthApi;
  booksApi?: BooksApi;
}

type AuthState =
  | { status: 'checking' }
  | { status: 'error'; message: string }
  | { status: 'signed-out'; notice?: string }
  | { status: 'signed-in'; user: User };

/**
 * Decides what to show: asks the server who is logged in (GET /auth/me), then
 * shows either the login form or the books. The session cookie is HttpOnly, so
 * the server is the only one who knows whether it is still valid.
 */
export function Root({ authApi = defaultAuthApi, booksApi = defaultBooksApi }: RootProps) {
  const [state, setState] = useState<AuthState>({ status: 'checking' });
  const [checkCount, setCheckCount] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setState({ status: 'checking' });

    authApi.me(controller.signal).then(
      (user) => {
        if (controller.signal.aborted) return;
        setState(user ? { status: 'signed-in', user } : { status: 'signed-out' });
      },
      (error: unknown) => {
        if (controller.signal.aborted) return;
        setState({ status: 'error', message: getErrorMessage(error) });
      },
    );

    return () => controller.abort();
  }, [authApi, checkCount]);

  const handleExpired = useCallback(() => {
    setState({ status: 'signed-out', notice: SESSION_EXPIRED });
  }, []);

  // Stable, so App and its memoized children don't re-render because of it.
  const guardedBooksApi = useMemo(
    () => withSessionExpiry(booksApi, handleExpired),
    [booksApi, handleExpired],
  );

  const handleAuth = useCallback(
    async (mode: AuthMode, credentials: Credentials) => {
      const user =
        mode === 'login' ? await authApi.login(credentials) : await authApi.register(credentials);
      setState({ status: 'signed-in', user });
    },
    [authApi],
  );

  const handleLogout = useCallback(async () => {
    await authApi.logout();
    setState({ status: 'signed-out' });
  }, [authApi]);

  if (state.status === 'signed-in') {
    // Keyed by user, so nothing from one account's list survives into the next.
    return (
      <App
        key={state.user.id}
        api={guardedBooksApi}
        user={state.user}
        onLogout={handleLogout}
      />
    );
  }

  let content;
  if (state.status === 'checking') {
    content = <p className="empty-state">Loading…</p>;
  } else if (state.status === 'error') {
    content = (
      <div className="card load-error" role="alert">
        <p>Could not reach the books tracker. {state.message}</p>
        <button
          type="button"
          className="button button-secondary"
          onClick={() => setCheckCount((count) => count + 1)}
        >
          Try again
        </button>
      </div>
    );
  } else {
    content = <AuthForm onSubmit={handleAuth} notice={state.notice} />;
  }

  return (
    <>
      <AppHeader />
      <main className="auth-layout" aria-busy={state.status === 'checking' || undefined}>
        {content}
      </main>
    </>
  );
}
