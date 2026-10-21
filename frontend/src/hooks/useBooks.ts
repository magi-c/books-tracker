import { useMemo, useReducer } from 'react';
import { booksReducer } from '../state/booksReducer';
import type { Book, BookDraft } from '../types';
import { createId } from '../utils/createId';

/**
 * Holds the list of books. The returned action functions are created once and
 * never change identity, so components receiving them as props can stay memoized.
 */
export function useBooks(initialBooks: Book[] = []) {
  const [books, dispatch] = useReducer(booksReducer, initialBooks);

  const actions = useMemo(
    () => ({
      addBook: (draft: BookDraft): Book => {
        // The id is created here, not in the reducer, so the reducer stays pure.
        const book: Book = { ...draft, id: createId() };
        dispatch({ type: 'added', book });
        return book;
      },
      updateBook: (book: Book) => dispatch({ type: 'updated', book }),
      removeBook: (id: string) => dispatch({ type: 'removed', id }),
    }),
    [],
  );

  return { books, ...actions };
}
