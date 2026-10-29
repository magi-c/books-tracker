import { useCallback, useState } from 'react';
import { createBooksApi } from './api/books';
import type { BooksApi } from './api/books';
import { AccountMenu } from './components/AccountMenu';
import { AppHeader } from './components/AppHeader';
import { BookForm } from './components/BookForm';
import { BookList } from './components/BookList';
import { useBooks } from './hooks/useBooks';
import type { Book, BookDraft, User } from './types';

const defaultApi = createBooksApi();

export interface AppProps {
  /** The backend client. Tests pass an in-memory fake. */
  api?: BooksApi;
  /** The logged-in user; with `onLogout`, shows the account and a Log out button. */
  user?: User;
  onLogout?: () => Promise<void>;
}

/** The books screen of the logged-in user (Root decides when to show it). */
export function App({ api = defaultApi, user, onLogout }: AppProps) {
  const { books, status, loadError, reload, addBook, updateBook, removeBook } = useBooks(api);
  // Text for the polite live region, so screen readers hear the result of each action.
  const [announcement, setAnnouncement] = useState('');

  // All handlers are stable (they depend only on stable functions). BookList passes
  // them on to the memoized BookItems, so after an add, edit or remove only the
  // affected book re-renders; the memoized BookForm skips the re-render too.
  // If the server call fails, the promise rejects and the form or item that
  // started the action shows the error.
  const handleAdd = useCallback(
    async (draft: BookDraft) => {
      const book = await addBook(draft);
      setAnnouncement(`Added "${book.title}" by ${book.author}.`);
    },
    [addBook],
  );

  const handleUpdate = useCallback(
    async (book: Book) => {
      const saved = await updateBook(book);
      setAnnouncement(`Updated "${saved.title}".`);
    },
    [updateBook],
  );

  const handleRemove = useCallback(
    async (book: Book) => {
      await removeBook(book.id);
      setAnnouncement(`Removed "${book.title}".`);
    },
    [removeBook],
  );

  return (
    <>
      <AppHeader>{user && onLogout && <AccountMenu user={user} onLogout={onLogout} />}</AppHeader>

      <main className="layout">
        <section className="card" aria-labelledby="add-book-heading">
          <h2 id="add-book-heading" className="card-title">
            Add a book
          </h2>
          <BookForm
            labelledBy="add-book-heading"
            submitLabel="Add book"
            onSubmit={handleAdd}
            resetOnSubmit
          />
        </section>

        <BookList
          books={books}
          status={status}
          loadError={loadError}
          onRetry={reload}
          onUpdate={handleUpdate}
          onRemove={handleRemove}
        />
      </main>

      <p role="status" className="visually-hidden">
        {announcement}
      </p>
    </>
  );
}
