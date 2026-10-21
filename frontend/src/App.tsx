import { useCallback, useState } from 'react';
import { createBooksApi } from './api/books';
import type { BooksApi } from './api/books';
import { BookForm } from './components/BookForm';
import { BookList } from './components/BookList';
import { useBooks } from './hooks/useBooks';
import type { Book, BookDraft } from './types';

const defaultApi = createBooksApi();

export interface AppProps {
  /** The backend client. Tests pass an in-memory fake. */
  api?: BooksApi;
}

export function App({ api = defaultApi }: AppProps) {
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
      <header className="app-header">
        <h1>Books tracker</h1>
        <p>Keep track of the books you have read and how you rated them.</p>
      </header>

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
