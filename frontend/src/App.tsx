import { useCallback, useState } from 'react';
import { BookForm } from './components/BookForm';
import { BookList } from './components/BookList';
import { useBooks } from './hooks/useBooks';
import type { Book, BookDraft } from './types';

export interface AppProps {
  initialBooks?: Book[];
}

export function App({ initialBooks }: AppProps) {
  const { books, addBook, updateBook, removeBook } = useBooks(initialBooks);
  // Text for the polite live region, so screen readers hear the result of each action.
  const [announcement, setAnnouncement] = useState('');

  // All handlers are stable (they depend only on stable functions). BookList passes
  // them on to the memoized BookItems, so after an add, edit or remove only the
  // affected book re-renders; the memoized BookForm skips the re-render too.
  const handleAdd = useCallback(
    (draft: BookDraft) => {
      addBook(draft);
      setAnnouncement(`Added "${draft.title}" by ${draft.author}.`);
    },
    [addBook],
  );

  const handleUpdate = useCallback(
    (book: Book) => {
      updateBook(book);
      setAnnouncement(`Updated "${book.title}".`);
    },
    [updateBook],
  );

  const handleRemove = useCallback(
    (book: Book) => {
      removeBook(book.id);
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

        <BookList books={books} onUpdate={handleUpdate} onRemove={handleRemove} />
      </main>

      <p role="status" className="visually-hidden">
        {announcement}
      </p>
    </>
  );
}
