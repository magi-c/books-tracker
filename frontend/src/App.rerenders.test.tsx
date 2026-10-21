/**
 * Checks that the component split actually prevents unnecessary re-renders.
 *
 * BookList and BookItem are wrapped in render counters. The BookList counter is a
 * plain component, like BookList itself, so it counts every time App renders it.
 * The BookItem counter is memoized with React's default shallow prop comparison
 * (exactly what BookItem uses), so it only goes up when BookList passes new props:
 * a changed book object or an unstable callback.
 */
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ComponentProps } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from './App';
import { dune, hobbit } from './test/fixtures';

const renders = vi.hoisted(() => ({ list: 0, items: new Map<string, number>() }));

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

const itemRenders = (id: string) => renders.items.get(id) ?? 0;

describe('re-renders', () => {
  beforeEach(() => {
    renders.list = 0;
    renders.items.clear();
  });

  it('typing in the add form does not re-render the book list', async () => {
    const user = userEvent.setup();
    render(<App initialBooks={[dune]} />);
    expect(renders.list).toBe(1);

    const addForm = within(screen.getByRole('form', { name: 'Add a book' }));
    await user.type(addForm.getByRole('textbox', { name: 'Title' }), 'Some long title');
    await user.type(addForm.getByRole('textbox', { name: 'Author' }), 'Someone');
    await user.click(addForm.getByRole('radio', { name: '3 stars' }));

    expect(renders.list).toBe(1);
    expect(itemRenders(dune.id)).toBe(1);
  });

  it('adding a book re-renders the list but not the existing books', async () => {
    const user = userEvent.setup();
    render(<App initialBooks={[dune]} />);

    const addForm = within(screen.getByRole('form', { name: 'Add a book' }));
    await user.type(addForm.getByRole('textbox', { name: 'Title' }), 'Emma');
    await user.type(addForm.getByRole('textbox', { name: 'Author' }), 'Jane Austen');
    await user.click(addForm.getByRole('radio', { name: '4 stars' }));
    await user.click(addForm.getByRole('button', { name: 'Add book' }));

    expect(screen.getByRole('heading', { name: 'Emma' })).toBeInTheDocument();
    expect(renders.list).toBe(2);
    expect(itemRenders(dune.id)).toBe(1);
  });

  it('editing one book re-renders only that book', async () => {
    const user = userEvent.setup();
    render(<App initialBooks={[dune, hobbit]} />);

    await user.click(screen.getByRole('button', { name: 'Edit The Hobbit' }));
    const editForm = within(screen.getByRole('form', { name: 'Edit The Hobbit' }));
    await user.type(editForm.getByRole('textbox', { name: 'Title' }), ' (reread)');
    await user.click(editForm.getByRole('button', { name: 'Save changes' }));

    expect(screen.getByRole('heading', { name: 'The Hobbit (reread)' })).toBeInTheDocument();
    expect(itemRenders(hobbit.id)).toBe(2);
    expect(itemRenders(dune.id)).toBe(1);
  });

  it('removing a book does not re-render the remaining books', async () => {
    const user = userEvent.setup();
    render(<App initialBooks={[dune, hobbit]} />);

    await user.click(screen.getByRole('button', { name: 'Remove Dune' }));

    expect(screen.queryByRole('heading', { name: 'Dune' })).not.toBeInTheDocument();
    expect(renders.list).toBe(2);
    expect(itemRenders(hobbit.id)).toBe(1);
  });
});
