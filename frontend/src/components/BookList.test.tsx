import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { findA11yViolations } from '../test/a11y';
import { dune, hobbit } from '../test/fixtures';
import type { Book } from '../types';
import { BookList } from './BookList';

/** Small stateful parent, so removing a book actually changes the list. */
function StatefulList({ initialBooks }: { initialBooks: Book[] }) {
  const [books, setBooks] = useState(initialBooks);
  return (
    <BookList
      books={books}
      onUpdate={vi.fn()}
      onRemove={(book) => setBooks((current) => current.filter(({ id }) => id !== book.id))}
    />
  );
}

describe('BookList', () => {
  it('shows an empty state when there are no books', () => {
    render(<BookList books={[]} onUpdate={vi.fn()} onRemove={vi.fn()} />);

    expect(screen.getByRole('heading', { name: 'Your books (0)' })).toBeInTheDocument();
    expect(screen.getByText(/no books yet/i)).toBeInTheDocument();
    expect(screen.queryByRole('list')).not.toBeInTheDocument();
  });

  it('renders one list item per book, in order', () => {
    render(<BookList books={[dune, hobbit]} onUpdate={vi.fn()} onRemove={vi.fn()} />);

    const region = screen.getByRole('region', { name: 'Your books (2)' });
    const items = within(region).getAllByRole('listitem');
    expect(items).toHaveLength(2);
    expect(within(items[0]).getByRole('heading', { name: 'Dune' })).toBeInTheDocument();
    expect(within(items[1]).getByRole('heading', { name: 'The Hobbit' })).toBeInTheDocument();
  });

  it('passes the removed book to onRemove', async () => {
    const onRemove = vi.fn();
    const user = userEvent.setup();
    render(<BookList books={[dune, hobbit]} onUpdate={vi.fn()} onRemove={onRemove} />);

    await user.click(screen.getByRole('button', { name: 'Remove The Hobbit' }));

    expect(onRemove).toHaveBeenCalledWith(hobbit);
  });

  it('moves focus to the list heading after a book is removed', async () => {
    const user = userEvent.setup();
    render(<StatefulList initialBooks={[dune, hobbit]} />);

    await user.click(screen.getByRole('button', { name: 'Remove Dune' }));

    expect(screen.queryByRole('heading', { name: 'Dune' })).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Your books (1)' })).toHaveFocus();
  });

  it('has no detectable accessibility violations', async () => {
    const { container } = render(
      <BookList books={[dune, hobbit]} onUpdate={vi.fn()} onRemove={vi.fn()} />,
    );

    expect(await findA11yViolations(container)).toEqual([]);
  });
});
