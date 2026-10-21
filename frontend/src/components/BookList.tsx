import { useCallback, useId, useRef } from 'react';
import type { LoadStatus } from '../hooks/useBooks';
import type { Book } from '../types';
import { BookItem } from './BookItem';

export interface BookListProps {
  books: Book[];
  status: LoadStatus;
  loadError: string | null;
  onRetry: () => void;
  onUpdate: (book: Book) => Promise<void>;
  onRemove: (book: Book) => Promise<void>;
}

/**
 * Card with the list of books, including the loading and load-error states.
 *
 * Deliberately not wrapped in `memo`: it only re-renders when App does, and App
 * only re-renders when the books or their load status change, so `memo` would
 * never skip a render. Typing in the forms doesn't reach it, because form state
 * stays inside BookForm.
 */
export function BookList({ books, status, loadError, onRetry, onUpdate, onRemove }: BookListProps) {
  const headingId = useId();
  const headingRef = useRef<HTMLHeadingElement>(null);

  // The removed item's button disappears, so move focus to the list heading
  // instead of letting it fall back to the top of the page. If removing fails,
  // the rejection reaches BookItem, which shows the error.
  const handleRemove = useCallback(
    async (book: Book) => {
      await onRemove(book);
      headingRef.current?.focus();
    },
    [onRemove],
  );

  let content;
  if (status === 'loading') {
    content = <p className="empty-state">Loading books…</p>;
  } else if (status === 'error') {
    content = (
      <div className="load-error" role="alert">
        <p>Could not load your books. {loadError}</p>
        <button type="button" className="button button-secondary" onClick={onRetry}>
          Try again
        </button>
      </div>
    );
  } else if (books.length === 0) {
    content = <p className="empty-state">No books yet. Add your first one with the form.</p>;
  } else {
    content = (
      <ul className="book-list">
        {books.map((book) => (
          <BookItem key={book.id} book={book} onUpdate={onUpdate} onRemove={handleRemove} />
        ))}
      </ul>
    );
  }

  return (
    <section
      className="card"
      aria-labelledby={headingId}
      aria-busy={status === 'loading' || undefined}
    >
      <h2 id={headingId} ref={headingRef} tabIndex={-1} className="card-title">
        Your books {status === 'ready' && <span className="count">({books.length})</span>}
      </h2>
      {content}
    </section>
  );
}
