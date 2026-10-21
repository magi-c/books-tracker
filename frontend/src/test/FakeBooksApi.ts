import { ApiError } from '../api/books';
import type { BooksApi } from '../api/books';
import type { Book, BookDraft } from '../types';

type Method = keyof BooksApi;

/**
 * In-memory stand-in for the FastAPI backend, with the same behaviour:
 * ids are assigned by the "server", unknown ids give a 404, and `failNext`
 * makes the next call to a method fail like a server error would.
 */
export class FakeBooksApi implements BooksApi {
  /** What the "server" currently stores. */
  books: Book[];
  private nextId: number;
  private failures = new Map<Method, string>();

  constructor(initialBooks: Book[] = []) {
    this.books = initialBooks.map((book) => ({ ...book }));
    this.nextId = Math.max(0, ...initialBooks.map((book) => book.id)) + 1;
  }

  failNext(method: Method, message = 'The server is having a bad day.') {
    this.failures.set(method, message);
  }

  private throwIfFailing(method: Method) {
    const message = this.failures.get(method);
    if (message === undefined) return;
    this.failures.delete(method);
    throw new ApiError(message, 500);
  }

  async list(): Promise<Book[]> {
    this.throwIfFailing('list');
    return this.books.map((book) => ({ ...book }));
  }

  async create(draft: BookDraft): Promise<Book> {
    this.throwIfFailing('create');
    const book = { ...draft, id: this.nextId++ };
    this.books.push(book);
    return { ...book };
  }

  async replace(book: Book): Promise<Book> {
    this.throwIfFailing('replace');
    const index = this.books.findIndex(({ id }) => id === book.id);
    if (index === -1) throw new ApiError('Book not found', 404);
    this.books[index] = { ...book };
    return { ...book };
  }

  async remove(id: number): Promise<void> {
    this.throwIfFailing('remove');
    const index = this.books.findIndex((book) => book.id === id);
    if (index === -1) throw new ApiError('Book not found', 404);
    this.books.splice(index, 1);
  }
}
