import type { Book, BookDraft } from '../types';
import { request } from './http';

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

export { ApiError, getErrorMessage } from './http';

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
