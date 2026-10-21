/**
 * Checks that the component split actually prevents unnecessary re-renders.
 *
 * BookList and BookItem are wrapped in render counters. The BookList counter is a
 * plain component, like BookList itself, so it counts every time App renders it.
 * The BookItem counter is memoized with React's default shallow prop comparison
 * (exactly what BookItem uses), so it only goes up when BookList passes new props:
 * a changed book object or an unstable callback.
 */
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ComponentProps } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from './App';
import { FakeBooksApi } from './test/FakeBooksApi';
import { dune, hobbit } from './test/fixtures';
import type { Book } from './types';

const renders = vi.hoisted(() => ({ list: 0, items: new Map<number, number>() }));

vi.mock('./components/BookList', async (importOriginal) => {
  const actual = await importOriginal<typeof import('./components/BookList')>();
  const { createElement } = await import('react');
  function CountedBookList(props: ComponentProps<typeof actual.BookList>) {
    renders.list += 1;
    return createElement(actual.BookList, props);
  }
  return { ...actual, BookList: CountedBookList };
});

vi.mock('./components/BookItem', async (importOriginal) => {
  const actual = await importOriginal<typeof import('./components/BookItem')>();
  const { createElement, memo } = await import('react');
  const CountedBookItem = memo(function CountedBookItem(
    props: ComponentProps<typeof actual.BookItem>,
  ) {
    renders.items.set(props.book.id, (renders.items.get(props.book.id) ?? 0) + 1);
    return createElement(actual.BookItem, props);
  });
  return { ...actual, BookItem: CountedBookItem };
});

const itemRenders = (id: number) => renders.items.get(id) ?? 0;

/** Renders the app, waits for the books to load, then zeroes the counters. */
async function renderLoaded(books: Book[]) {
  const user = userEvent.setup();
  render(<App api={new FakeBooksApi(books)} />);
  await screen.findByRole('heading', { name: `Your books (${books.length})` });
  renders.list = 0;
  renders.items.clear();
  return user;
}

describe('re-renders', () => {
  beforeEach(() => {
    renders.list = 0;
    renders.items.clear();
  });

  it('loading renders the list once while loading and once with the books', async () => {
    render(<App api={new FakeBooksApi([dune, hobbit])} />);
    await screen.findByRole('heading', { name: 'Your books (2)' });

    expect(renders.list).toBe(2);
    expect(itemRenders(dune.id)).toBe(1);
    expect(itemRenders(hobbit.id)).toBe(1);
  });

  it('typing in the add form does not re-render the book list', async () => {
    const user = await renderLoaded([dune]);

    const addForm = within(screen.getByRole('form', { name: 'Add a book' }));
    await user.type(addForm.getByRole('textbox', { name: 'Title' }), 'Some long title');
    await user.type(addForm.getByRole('textbox', { name: 'Author' }), 'Someone');
    await user.click(addForm.getByRole('radio', { name: '3 stars' }));

    expect(renders.list).toBe(0);
    expect(itemRenders(dune.id)).toBe(0);
  });

  it('adding a book renders the list once and does not re-render existing books', async () => {
    const user = await renderLoaded([dune]);

    const addForm = within(screen.getByRole('form', { name: 'Add a book' }));
    await user.type(addForm.getByRole('textbox', { name: 'Title' }), 'Emma');
    await user.type(addForm.getByRole('textbox', { name: 'Author' }), 'Jane Austen');
    await user.click(addForm.getByRole('radio', { name: '4 stars' }));
    await user.click(addForm.getByRole('button', { name: 'Add book' }));

    expect(await screen.findByRole('heading', { name: 'Emma' })).toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('Added'));
    expect(renders.list).toBe(1);
    expect(itemRenders(dune.id)).toBe(0);
  });

  it('editing one book re-renders only that book', async () => {
    const user = await renderLoaded([dune, hobbit]);

    await user.click(screen.getByRole('button', { name: 'Edit The Hobbit' }));
    const editForm = within(screen.getByRole('form', { name: 'Edit The Hobbit' }));
    await user.type(editForm.getByRole('textbox', { name: 'Title' }), ' (reread)');
    await user.click(editForm.getByRole('button', { name: 'Save changes' }));

    expect(
      await screen.findByRole('heading', { name: 'The Hobbit (reread)' }),
    ).toBeInTheDocument();
    expect(itemRenders(hobbit.id)).toBe(1);
    expect(itemRenders(dune.id)).toBe(0);
  });

  it('removing a book does not re-render the remaining books', async () => {
    const user = await renderLoaded([dune, hobbit]);

    await user.click(screen.getByRole('button', { name: 'Remove Dune' }));

    await waitFor(() =>
      expect(screen.queryByRole('heading', { name: 'Dune' })).not.toBeInTheDocument(),
    );
    expect(renders.list).toBe(1);
    expect(itemRenders(hobbit.id)).toBe(0);
  });
});
