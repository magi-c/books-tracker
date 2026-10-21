import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { App } from './App';
import { findA11yViolations } from './test/a11y';
import { dune } from './test/fixtures';

function setup(initialBooks = [dune]) {
  const user = userEvent.setup();
  const view = render(<App initialBooks={initialBooks} />);
  const addForm = () => screen.getByRole('form', { name: 'Add a book' });
  const bookList = () => screen.getByRole('region', { name: /your books/i });
  return { ...view, user, addForm, bookList };
}

describe('App', () => {
  it('adds a book to the list and announces it', async () => {
    const { user, addForm, bookList } = setup([]);

    const form = within(addForm());
    await user.type(form.getByRole('textbox', { name: 'Title' }), 'The Hobbit');
    await user.type(form.getByRole('textbox', { name: 'Author' }), 'J. R. R. Tolkien');
    await user.click(form.getByRole('radio', { name: '4 stars' }));
    await user.click(form.getByRole('button', { name: 'Add book' }));

    const list = within(bookList());
    expect(list.getByRole('heading', { name: 'The Hobbit' })).toBeInTheDocument();
    expect(list.getByText('J. R. R. Tolkien')).toBeInTheDocument();
    expect(list.getByText('Rating: 4 out of 5')).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('Added "The Hobbit" by J. R. R. Tolkien.');
  });

  it('does not add a book when the form is invalid', async () => {
    const { user, addForm, bookList } = setup([]);

    await user.click(within(addForm()).getByRole('button', { name: 'Add book' }));

    expect(within(bookList()).queryByRole('listitem')).not.toBeInTheDocument();
    expect(screen.getByRole('status')).toBeEmptyDOMElement();
  });

  it('updates all fields of a book', async () => {
    const { user, bookList } = setup();

    await user.click(screen.getByRole('button', { name: 'Edit Dune' }));
    const form = within(screen.getByRole('form', { name: 'Edit Dune' }));
    await user.clear(form.getByRole('textbox', { name: 'Title' }));
    await user.type(form.getByRole('textbox', { name: 'Title' }), 'Children of Dune');
    await user.clear(form.getByRole('textbox', { name: 'Author' }));
    await user.type(form.getByRole('textbox', { name: 'Author' }), 'Frank P. Herbert');
    await user.click(form.getByRole('radio', { name: '2 stars' }));
    await user.click(form.getByRole('button', { name: 'Save changes' }));

    const list = within(bookList());
    expect(list.getByRole('heading', { name: 'Children of Dune' })).toBeInTheDocument();
    expect(list.getByText('Frank P. Herbert')).toBeInTheDocument();
    expect(list.getByText('Rating: 2 out of 5')).toBeInTheDocument();
    expect(list.queryByRole('heading', { name: 'Dune' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Edit Children of Dune' })).toHaveFocus();
    expect(screen.getByRole('status')).toHaveTextContent('Updated "Children of Dune".');
  });

  it('removes a book from the list', async () => {
    const { user, bookList } = setup();

    await user.click(screen.getByRole('button', { name: 'Remove Dune' }));

    expect(within(bookList()).queryByRole('listitem')).not.toBeInTheDocument();
    expect(screen.getByText(/no books yet/i)).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Your books (0)' })).toHaveFocus();
    expect(screen.getByRole('status')).toHaveTextContent('Removed "Dune".');
  });

  it('has a single h1 and no detectable accessibility violations', async () => {
    const { container } = setup();

    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(screen.getByRole('main')).toBeInTheDocument();
    expect(await findA11yViolations(container)).toEqual([]);
  });
});
