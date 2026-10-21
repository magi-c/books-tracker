import { describe, expect, it } from 'vitest';
import { dune, hobbit } from '../test/fixtures';
import { booksReducer } from './booksReducer';

describe('booksReducer', () => {
  it('replaces the list with the books loaded from the server', () => {
    const loaded = [dune, hobbit];

    expect(booksReducer([], { type: 'loaded', books: loaded })).toBe(loaded);
  });

  it('adds a book to the end of the list', () => {
    const state = booksReducer([dune], { type: 'added', book: hobbit });

    expect(state).toEqual([dune, hobbit]);
  });

  it('updates only the matching book and keeps the other references', () => {
    const updated = { ...dune, rating: 3 as const };
    const state = booksReducer([dune, hobbit], { type: 'updated', book: updated });

    expect(state[0]).toBe(updated);
    expect(state[1]).toBe(hobbit);
  });

  it('returns the same state when updating a book that does not exist', () => {
    const initial = [dune];
    const state = booksReducer(initial, {
      type: 'updated',
      book: { ...hobbit, id: 999 },
    });

    expect(state).toBe(initial);
  });

  it('removes a book by id', () => {
    const state = booksReducer([dune, hobbit], { type: 'removed', id: dune.id });

    expect(state).toEqual([hobbit]);
    expect(state[0]).toBe(hobbit);
  });

  it('returns the same state when removing an unknown id', () => {
    const initial = [dune];

    expect(booksReducer(initial, { type: 'removed', id: 999 })).toBe(initial);
  });

  it('does not mutate the previous state', () => {
    const initial = [dune];
    booksReducer(initial, { type: 'added', book: hobbit });

    expect(initial).toEqual([dune]);
  });
});
