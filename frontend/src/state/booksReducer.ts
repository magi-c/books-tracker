import type { Book } from '../types';

export type BooksAction =
  | { type: 'added'; book: Book }
  | { type: 'updated'; book: Book }
  | { type: 'removed'; id: string };

/**
 * Pure reducer for the list of books.
 *
 * Books that an action doesn't touch keep the same object reference, and an
 * action that changes nothing returns the same array. That is what lets the
 * memoized list and item components skip re-rendering.
 */
export function booksReducer(state: Book[], action: BooksAction): Book[] {
  switch (action.type) {
    case 'added':
      return [...state, action.book];

    case 'updated': {
      let changed = false;
      const next = state.map((book) => {
        if (book.id !== action.book.id) return book;
        changed = true;
        return action.book;
      });
      return changed ? next : state;
    }

    case 'removed': {
      const next = state.filter((book) => book.id !== action.id);
      return next.length === state.length ? state : next;
    }

    default:
      return state;
  }
}
