import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { findA11yViolations } from '../test/a11y';
import { dune } from '../test/fixtures';
import type { Book } from '../types';
import { BookItem } from './BookItem';

type Handler = (book: Book) => Promise<void>;

function renderItem({
  onUpdate = vi.fn<Handler>(async () => {}),
  onRemove = vi.fn<Handler>(async () => {}),
}: { onUpdate?: Handler; onRemove?: Handler } = {}) {
  const user = userEvent.setup();
  // Rendered inside a list under an h2, the way BookList renders it.
  const view = render(
    <section aria-label="Books">
      <h2>Your books</h2>
      <ul>
        <BookItem book={dune} onUpdate={onUpdate} onRemove={onRemove} />
      </ul>
    </section>,
  );
  return { ...view, user, onUpdate, onRemove };
}

const editButton = () => screen.getByRole('button', { name: 'Edit Dune' });

describe('BookItem', () => {
  it('shows the title, author and rating', () => {
    renderItem();

    const item = screen.getByRole('article', { name: 'Dune' });
    expect(within(item).getByRole('heading', { level: 3, name: 'Dune' })).toBeInTheDocument();
    expect(within(item).getByText('Frank Herbert')).toBeInTheDocument();
    expect(within(item).getByText('Rating: 5 out of 5')).toBeInTheDocument();
  });

  it('opens a pre-filled edit form with focus on the title', async () => {
    const { user } = renderItem();

    await user.click(editButton());

    const form = screen.getByRole('form', { name: 'Edit Dune' });
    const title = within(form).getByRole('textbox', { name: 'Title' });
    expect(title).toHaveValue('Dune');
    expect(title).toHaveFocus();
    expect(within(form).getByRole('textbox', { name: 'Author' })).toHaveValue('Frank Herbert');
    expect(within(form).getByRole('radio', { name: '5 stars' })).toBeChecked();
  });

  it('updates every field and returns focus to the Edit button', async () => {
    const { user, onUpdate } = renderItem();

    await user.click(editButton());
    const title = screen.getByRole('textbox', { name: 'Title' });
    const author = screen.getByRole('textbox', { name: 'Author' });
    await user.clear(title);
    await user.type(title, 'Dune Messiah');
    await user.clear(author);
    await user.type(author, 'F. Herbert');
    await user.click(screen.getByRole('radio', { name: '3 stars' }));
    await user.click(screen.getByRole('button', { name: 'Save changes' }));

    expect(onUpdate).toHaveBeenCalledTimes(1);
    expect(onUpdate).toHaveBeenCalledWith({
      id: dune.id,
      title: 'Dune Messiah',
      author: 'F. Herbert',
      rating: 3,
    });
    await waitFor(() => expect(editButton()).toHaveFocus());
    expect(screen.queryByRole('form')).not.toBeInTheDocument();
  });

  it('keeps the form open with the edits and shows the error when saving fails', async () => {
    const { user } = renderItem({
      onUpdate: async () => {
        throw new Error('Could not reach the server.');
      },
    });

    await user.click(editButton());
    await user.type(screen.getByRole('textbox', { name: 'Title' }), ' Messiah');
    await user.click(screen.getByRole('button', { name: 'Save changes' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Could not reach the server.');
    expect(screen.getByRole('form', { name: 'Edit Dune' })).toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: 'Title' })).toHaveValue('Dune Messiah');
  });

  it('does not call onUpdate when nothing changed', async () => {
    const { user, onUpdate } = renderItem();

    await user.click(editButton());
    await user.click(screen.getByRole('button', { name: 'Save changes' }));

    await waitFor(() => expect(screen.queryByRole('form')).not.toBeInTheDocument());
    expect(onUpdate).not.toHaveBeenCalled();
  });

  it('does not save an invalid edit', async () => {
    const { user, onUpdate } = renderItem();

    await user.click(editButton());
    await user.clear(screen.getByRole('textbox', { name: 'Title' }));
    await user.click(screen.getByRole('button', { name: 'Save changes' }));

    expect(onUpdate).not.toHaveBeenCalled();
    expect(screen.getByRole('form', { name: 'Edit Dune' })).toBeInTheDocument();
    expect(screen.getByText("Enter the book's title.")).toBeInTheDocument();
  });

  it('discards changes on Cancel and returns focus to the Edit button', async () => {
    const { user, onUpdate } = renderItem();

    await user.click(editButton());
    await user.type(screen.getByRole('textbox', { name: 'Title' }), ' (draft)');
    await user.click(screen.getByRole('button', { name: 'Cancel' }));

    expect(onUpdate).not.toHaveBeenCalled();
    expect(screen.getByRole('heading', { name: 'Dune' })).toBeInTheDocument();
    expect(editButton()).toHaveFocus();
  });

  it('cancels editing with the Escape key', async () => {
    const { user } = renderItem();

    await user.click(editButton());
    await user.keyboard('{Escape}');

    expect(screen.queryByRole('form')).not.toBeInTheDocument();
    expect(editButton()).toHaveFocus();
  });

  it('calls onRemove with the book', async () => {
    const { user, onRemove } = renderItem();

    await user.click(screen.getByRole('button', { name: 'Remove Dune' }));

    expect(onRemove).toHaveBeenCalledTimes(1);
    expect(onRemove).toHaveBeenCalledWith(dune);
  });

  it('shows "Removing…" and ignores repeat clicks while the removal is pending', async () => {
    const onRemove = vi.fn<Handler>(() => new Promise<void>(() => {}));
    const { user } = renderItem({ onRemove });

    await user.click(screen.getByRole('button', { name: 'Remove Dune' }));
    const button = screen.getByRole('button', { name: 'Remove Dune' });
    await user.click(button);

    expect(button).toHaveTextContent('Removing…');
    expect(button).toHaveAttribute('aria-disabled', 'true');
    expect(onRemove).toHaveBeenCalledTimes(1);
  });

  it('shows an error and keeps the book when removing fails', async () => {
    const { user } = renderItem({
      onRemove: async () => {
        throw new Error('This book no longer exists on the server.');
      },
    });

    await user.click(screen.getByRole('button', { name: 'Remove Dune' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'This book no longer exists on the server.',
    );
    const button = screen.getByRole('button', { name: 'Remove Dune' });
    expect(button).toHaveTextContent('Remove');
    expect(button).not.toHaveAttribute('aria-disabled');
  });

  it('has no detectable accessibility violations in view and edit mode', async () => {
    const { container, user } = renderItem();
    expect(await findA11yViolations(container)).toEqual([]);

    await user.click(editButton());
    expect(await findA11yViolations(container)).toEqual([]);
  });
});
