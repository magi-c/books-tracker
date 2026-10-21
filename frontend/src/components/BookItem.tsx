import { memo, useEffect, useId, useRef, useState } from 'react';
import { getErrorMessage } from '../api/books';
import type { Book, BookDraft } from '../types';
import { BookForm } from './BookForm';
import { RatingStars } from './RatingStars';

export interface BookItemProps {
  book: Book;
  /** Resolves once the server has saved the book; rejects with a readable error. */
  onUpdate: (book: Book) => Promise<void>;
  /** Resolves once the server has deleted the book; rejects with a readable error. */
  onRemove: (book: Book) => Promise<void>;
}

function isUnchanged(book: Book, draft: BookDraft) {
  return book.title === draft.title && book.author === draft.author && book.rating === draft.rating;
}

/**
 * One book in the list. Memoized, so it re-renders only when its own book
 * object changes; editing and removing state is local.
 */
export const BookItem = memo(function BookItem({ book, onUpdate, onRemove }: BookItemProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [isRemoving, setIsRemoving] = useState(false);
  const [removeError, setRemoveError] = useState<string | null>(null);
  const titleId = useId();
  const editButtonRef = useRef<HTMLButtonElement>(null);
  const restoreFocus = useRef(false);

  // After saving or cancelling, put focus back on the Edit button so keyboard
  // and screen-reader users don't lose their place.
  useEffect(() => {
    if (!isEditing && restoreFocus.current) {
      restoreFocus.current = false;
      editButtonRef.current?.focus();
    }
  }, [isEditing]);

  // Plain functions on purpose, no useCallback. They go either to plain <button>s
  // (which aren't memoized) or to the edit form, which only exists while this item
  // isn't re-rendering: typing re-renders just the form, and saving or cancelling
  // unmounts it. So a stable identity would never skip a render (measured).
  const startEditing = () => {
    setRemoveError(null);
    setIsEditing(true);
  };

  const stopEditing = () => {
    restoreFocus.current = true;
    setIsEditing(false);
  };

  // If the server rejects the change, the promise rejects: BookForm shows the
  // error and keeps the form open with the user's edits.
  const handleSave = async (draft: BookDraft) => {
    if (!isUnchanged(book, draft)) await onUpdate({ ...draft, id: book.id });
    stopEditing();
  };

  const handleRemove = async () => {
    if (isRemoving) return;
    setIsRemoving(true);
    setRemoveError(null);
    try {
      await onRemove(book); // on success this item unmounts
    } catch (error) {
      setRemoveError(getErrorMessage(error));
      setIsRemoving(false);
    }
  };

  if (isEditing) {
    return (
      <li className="book-item is-editing">
        <BookForm
          label={`Edit ${book.title}`}
          submitLabel="Save changes"
          initialValues={book}
          onSubmit={handleSave}
          onCancel={stopEditing}
          autoFocus
        />
      </li>
    );
  }

  return (
    <li className="book-item">
      <article className="book" aria-labelledby={titleId}>
        <div className="book-details">
          <h3 id={titleId} className="book-title">
            {book.title}
          </h3>
          <p className="book-author">
            <span className="visually-hidden">Author: </span>
            {book.author}
          </p>
          <RatingStars rating={book.rating} />
        </div>
        <div className="book-actions">
          <button
            ref={editButtonRef}
            type="button"
            className="button button-secondary"
            aria-label={`Edit ${book.title}`}
            onClick={startEditing}
          >
            Edit
          </button>
          <button
            type="button"
            className="button button-danger"
            aria-label={`Remove ${book.title}`}
            aria-disabled={isRemoving || undefined}
            onClick={handleRemove}
          >
            {isRemoving ? 'Removing…' : 'Remove'}
          </button>
        </div>
      </article>
      {removeError && (
        <p role="alert" className="form-error item-error">
          {removeError}
        </p>
      )}
    </li>
  );
});
