import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { findA11yViolations } from '../test/a11y';
import { dune, hobbit } from '../test/fixtures';
import type { Book } from '../types';
import { BookList } from './BookList';
import type { BookListProps } from './BookList';

function renderList(props: Partial<BookListProps> = {}) {
  return render(
    <BookList
      books={[dune, hobbit]}
      status="ready"
      loadError={null}
      onRetry={vi.fn()}
      onUpdate={vi.fn(async () => {})}
      onRemove={vi.fn(async () => {})}
      {...props}
    />,
  );
}

/** Small stateful parent, so removing a book actually changes the list. */
function StatefulList({ initialBooks }: { initialBooks: Book[] }) {
  const [books, setBooks] = useState(initialBooks);
  return (
    <BookList
      books={books}
      status="ready"
      loadError={null}
      onRetry={vi.fn()}
      onUpdate={vi.fn(async () => {})}
      onRemove={async (book) =>
        setBooks((current) => current.filter(({ id }) => id !== book.id))
      }
    />
  );
}

describe('BookList', () => {
  it('shows a loading message while the books are loading', () => {
    renderList({ books: [], status: 'loading' });

    expect(screen.getByRole('region', { name: 'Your books' })).toHaveAttribute('aria-busy', 'true');
    expect(screen.getByText('Loading books…')).toBeInTheDocument();
    expect(screen.queryByText(/no books yet/i)).not.toBeInTheDocument();
  });

  it('shows the load error with a retry button', async () => {
    const onRetry = vi.fn();
    const user = userEvent.setup();
    renderList({ books: [], status: 'error', loadError: 'Could not reach the server.', onRetry });

    expect(screen.getByRole('alert')).toHaveTextContent(
      'Could not load your books. Could not reach the server.',
    );
    await user.click(screen.getByRole('button', { name: 'Try again' }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it('shows an empty state when there are no books', () => {
    renderList({ books: [] });

    expect(screen.getByRole('heading', { name: 'Your books (0)' })).toBeInTheDocument();
    expect(screen.getByText(/no books yet/i)).toBeInTheDocument();
    expect(screen.queryByRole('list')).not.toBeInTheDocument();
  });

  it('renders one list item per book, in order', () => {
    renderList();

    const region = screen.getByRole('region', { name: 'Your books (2)' });
    const items = within(region).getAllByRole('listitem');
    expect(items).toHaveLength(2);
    expect(within(items[0]).getByRole('heading', { name: 'Dune' })).toBeInTheDocument();
    expect(within(items[1]).getByRole('heading', { name: 'The Hobbit' })).toBeInTheDocument();
  });

  it('passes the removed book to onRemove', async () => {
    const onRemove = vi.fn(async () => {});
    const user = userEvent.setup();
    renderList({ onRemove });

    await user.click(screen.getByRole('button', { name: 'Remove The Hobbit' }));

    expect(onRemove).toHaveBeenCalledWith(hobbit);
  });

  it('moves focus to the list heading after a book is removed', async () => {
    const user = userEvent.setup();
    render(<StatefulList initialBooks={[dune, hobbit]} />);

    await user.click(screen.getByRole('button', { name: 'Remove Dune' }));

    await waitFor(() =>
      expect(screen.getByRole('heading', { name: 'Your books (1)' })).toHaveFocus(),
    );
    expect(screen.queryByRole('heading', { name: 'Dune' })).not.toBeInTheDocument();
  });

  it('keeps focus on the button when removing fails', async () => {
    const user = userEvent.setup();
    renderList({
      onRemove: async () => {
        throw new Error('Server error');
      },
    });

    await user.click(screen.getByRole('button', { name: 'Remove Dune' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Server error');
    expect(screen.getByRole('button', { name: 'Remove Dune' })).toHaveFocus();
  });

  it('has no detectable accessibility violations', async () => {
    const { container } = renderList();

    expect(await findA11yViolations(container)).toEqual([]);
  });
});
