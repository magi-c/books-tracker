import type { Book, BookDraft } from '../types';

/** What the app needs from the backend. Tests pass an in-memory fake instead. */
export interface BooksApi {
  /** GET /books */
  list(signal?: AbortSignal): Promise<Book[]>;
  /** POST /books */
  create(draft: BookDraft): Promise<Book>;
  /** PUT /books/{id}: replaces all fields */
  replace(book: Book): Promise<Book>;
  /** DELETE /books/{id} */
  remove(id: number): Promise<void>;
}

/** An error with a message that is safe to show to the user. */
export class ApiError extends Error {
  readonly status: number | null;

  constructor(message: string, status: number | null = null) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

export function getErrorMessage(error: unknown): string {
  return error instanceof Error && error.message
    ? error.message
    : 'Something went wrong. Please try again.';
}

const UNREACHABLE = 'Could not reach the server. Check that the backend is running.';

interface FastApiError {
  detail?: string | { msg?: string }[];
}

async function describeFailure(response: Response, notFound: string): Promise<string> {
  if (response.status === 404) return notFound;

  let body: FastApiError | undefined;
  try {
    body = (await response.json()) as FastApiError;
  } catch {
    // Not JSON: e.g. the Vite proxy answering because the backend is down.
    return response.status >= 500 ? UNREACHABLE : `Request failed (${response.status}).`;
  }

  if (typeof body?.detail === 'string') return body.detail;
  if (Array.isArray(body?.detail)) {
    const reasons = body.detail.map((item) => item.msg).filter(Boolean);
    if (reasons.length) return `The server rejected the data: ${reasons.join('; ')}.`;
  }
  return `Request failed (${response.status}).`;
}

async function request<T>(
  url: string,
  init: RequestInit & { body?: string },
  notFound = 'Not found.',
): Promise<T> {
  let response: Response;
  try {
    response = await fetch(url, {
      ...init,
      headers: init.body ? { 'Content-Type': 'application/json' } : undefined,
    });
  } catch (error) {
    // Let cancelled requests through untouched, so callers can ignore them.
    if (error instanceof DOMException && error.name === 'AbortError') throw error;
    throw new ApiError(UNREACHABLE);
  }

  if (!response.ok) {
    throw new ApiError(await describeFailure(response, notFound), response.status);
  }
  if (response.status === 204) return undefined as T;
  return (await response.json()) as T;
}

const BOOK_GONE = 'This book no longer exists on the server. Reload the page to refresh the list.';

/**
 * Real client. The default base URL `/api` goes through the Vite dev server proxy
 * (see vite.config.ts); set VITE_API_URL to call the backend directly.
 */
export function createBooksApi(baseUrl: string = import.meta.env.VITE_API_URL ?? '/api'): BooksApi {
  const base = baseUrl.replace(/\/+$/, '');

  return {
    list: (signal) => request<Book[]>(`${base}/books`, { signal }),

    create: (draft) =>
      request<Book>(`${base}/books`, { method: 'POST', body: JSON.stringify(draft) }),

    replace: ({ id, ...draft }) =>
      request<Book>(
        `${base}/books/${id}`,
        { method: 'PUT', body: JSON.stringify(draft) },
        BOOK_GONE,
      ),

    remove: (id) => request<void>(`${base}/books/${id}`, { method: 'DELETE' }, BOOK_GONE),
  };
}
