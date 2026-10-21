import { memo, useCallback, useId, useRef } from 'react';
import type { Book } from '../types';
import { BookItem } from './BookItem';

export interface BookListProps {
  books: Book[];
  onUpdate: (book: Book) => void;
  onRemove: (book: Book) => void;
}

/**
 * Card with the list of books. Memoized, so typing in the add form (whose
 * state is local to the form) never re-renders it.
 */
export const BookList = memo(function BookList({ books, onUpdate, onRemove }: BookListProps) {
  const headingId = useId();
  const headingRef = useRef<HTMLHeadingElement>(null);

  // The removed item's button disappears, so move focus to the list heading
  // instead of letting it fall back to the top of the page.
  const handleRemove = useCallback(
    (book: Book) => {
      onRemove(book);
      headingRef.current?.focus();
    },
    [onRemove],
  );

  return (
    <section className="card" aria-labelledby={headingId}>
      <h2 id={headingId} ref={headingRef} tabIndex={-1} className="card-title">
        Your books <span className="count">({books.length})</span>
      </h2>

      {books.length === 0 ? (
        <p className="empty-state">No books yet. Add your first one with the form.</p>
      ) : (
        <ul className="book-list">
          {books.map((book) => (
            <BookItem key={book.id} book={book} onUpdate={onUpdate} onRemove={handleRemove} />
          ))}
        </ul>
      )}
    </section>
  );
});
