import { useEffect, useMemo, useReducer, useState } from 'react';
import { getErrorMessage } from '../api/books';
import type { BooksApi } from '../api/books';
import { booksReducer } from '../state/booksReducer';
import type { Book, BookDraft } from '../types';

export type LoadStatus = 'loading' | 'ready' | 'error';

/**
 * Loads the books with GET /books and keeps the list in sync with the server.
 *
 * Changes are pessimistic: the list only changes after the server confirms,
 * so it never shows data the server doesn't have. Failed actions reject, and
 * the component that started them shows the error.
 *
 * The returned action functions only change when `api` does, so components
 * receiving them as props can stay memoized.
 */
export function useBooks(api: BooksApi) {
  const [books, dispatch] = useReducer(booksReducer, []);
  const [status, setStatus] = useState<LoadStatus>('loading');
  const [loadError, setLoadError] = useState<string | null>(null);
  const [loadCount, setLoadCount] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setStatus('loading');
    setLoadError(null);

    api.list(controller.signal).then(
      (loaded) => {
        if (controller.signal.aborted) return;
        dispatch({ type: 'loaded', books: loaded });
        setStatus('ready');
      },
      (error: unknown) => {
        if (controller.signal.aborted) return;
        setLoadError(getErrorMessage(error));
        setStatus('error');
      },
    );

    // Cancels the request on unmount (and on StrictMode's dev-only double run).
    return () => controller.abort();
  }, [api, loadCount]);

  const actions = useMemo(
    () => ({
      reload: () => setLoadCount((count) => count + 1),

      addBook: async (draft: BookDraft): Promise<Book> => {
        const book = await api.create(draft);
        dispatch({ type: 'added', book });
        return book;
      },

      updateBook: async (book: Book): Promise<Book> => {
        const saved = await api.replace(book);
        dispatch({ type: 'updated', book: saved });
        return saved;
      },

      removeBook: async (id: number): Promise<void> => {
        await api.remove(id);
        dispatch({ type: 'removed', id });
      },
    }),
    [api],
  );

  return { books, status, loadError, ...actions };
}
