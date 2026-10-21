import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { App } from './App';
import { FakeBooksApi } from './test/FakeBooksApi';
import { findA11yViolations } from './test/a11y';
import { dune } from './test/fixtures';

/** Renders the app against an in-memory server and waits for the first load. */
async function setup(initialBooks = [dune]) {
  const api = new FakeBooksApi(initialBooks);
  const user = userEvent.setup();
  const view = render(<App api={api} />);
  await screen.findByRole('heading', { name: `Your books (${initialBooks.length})` });
  const addForm = () => screen.getByRole('form', { name: 'Add a book' });
  const bookList = () => screen.getByRole('region', { name: /your books/i });
  return { ...view, api, user, addForm, bookList };
}

describe('App', () => {
  it('loads the books from the server on start', async () => {
    const { bookList } = await setup();

    const list = within(bookList());
    expect(list.getByRole('heading', { name: 'Dune' })).toBeInTheDocument();
    expect(list.getByText('Frank Herbert')).toBeInTheDocument();
  });

  it('shows a load error and loads again on retry', async () => {
    const api = new FakeBooksApi([dune]);
    api.failNext('list', 'Could not reach the server.');
    const user = userEvent.setup();
    render(<App api={api} />);

    expect(await screen.findByRole('alert')).toHaveTextContent('Could not reach the server.');
    await user.click(screen.getByRole('button', { name: 'Try again' }));

    expect(await screen.findByRole('heading', { name: 'Dune' })).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('adds a book on the server and in the list, and announces it', async () => {
    const { api, user, addForm, bookList } = await setup([]);

    const form = within(addForm());
    await user.type(form.getByRole('textbox', { name: 'Title' }), 'The Hobbit');
    await user.type(form.getByRole('textbox', { name: 'Author' }), 'J. R. R. Tolkien');
    await user.click(form.getByRole('radio', { name: '4 stars' }));
    await user.click(form.getByRole('button', { name: 'Add book' }));

    const list = within(bookList());
    expect(await list.findByRole('heading', { name: 'The Hobbit' })).toBeInTheDocument();
    expect(list.getByText('Rating: 4 out of 5')).toBeInTheDocument();
    expect(api.books).toEqual([
      { id: 1, title: 'The Hobbit', author: 'J. R. R. Tolkien', rating: 4 },
    ]);
    expect(screen.getByRole('status')).toHaveTextContent('Added "The Hobbit" by J. R. R. Tolkien.');
    await waitFor(() => expect(form.getByRole('textbox', { name: 'Title' })).toHaveValue(''));
  });

  it('keeps the form filled in and shows the error when adding fails', async () => {
    const { api, user, addForm, bookList } = await setup([]);
    api.failNext('create', 'Could not reach the server.');

    const form = within(addForm());
    await user.type(form.getByRole('textbox', { name: 'Title' }), 'Emma');
    await user.type(form.getByRole('textbox', { name: 'Author' }), 'Jane Austen');
    await user.click(form.getByRole('radio', { name: '3 stars' }));
    await user.click(form.getByRole('button', { name: 'Add book' }));

    expect(await form.findByRole('alert')).toHaveTextContent('Could not reach the server.');
    expect(form.getByRole('textbox', { name: 'Title' })).toHaveValue('Emma');
    expect(within(bookList()).queryByRole('listitem')).not.toBeInTheDocument();
    expect(api.books).toEqual([]);
  });

  it('does not call the server when the form is invalid', async () => {
    const { api, user, addForm, bookList } = await setup([]);

    await user.click(within(addForm()).getByRole('button', { name: 'Add book' }));

    expect(within(bookList()).queryByRole('listitem')).not.toBeInTheDocument();
    expect(api.books).toEqual([]);
    expect(screen.getByRole('status')).toBeEmptyDOMElement();
  });

  it('updates all fields of a book on the server', async () => {
    const { api, user, bookList } = await setup();

    await user.click(screen.getByRole('button', { name: 'Edit Dune' }));
    const form = within(screen.getByRole('form', { name: 'Edit Dune' }));
    await user.clear(form.getByRole('textbox', { name: 'Title' }));
    await user.type(form.getByRole('textbox', { name: 'Title' }), 'Children of Dune');
    await user.clear(form.getByRole('textbox', { name: 'Author' }));
    await user.type(form.getByRole('textbox', { name: 'Author' }), 'Frank P. Herbert');
    await user.click(form.getByRole('radio', { name: '2 stars' }));
    await user.click(form.getByRole('button', { name: 'Save changes' }));

    const list = within(bookList());
    expect(await list.findByRole('heading', { name: 'Children of Dune' })).toBeInTheDocument();
    expect(list.getByText('Frank P. Herbert')).toBeInTheDocument();
    expect(list.getByText('Rating: 2 out of 5')).toBeInTheDocument();
    expect(api.books).toEqual([
      { id: dune.id, title: 'Children of Dune', author: 'Frank P. Herbert', rating: 2 },
    ]);
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Edit Children of Dune' })).toHaveFocus(),
    );
    expect(screen.getByRole('status')).toHaveTextContent('Updated "Children of Dune".');
  });

  it('keeps the edit open and the list unchanged when saving fails', async () => {
    const { api, user, bookList } = await setup();
    api.failNext('replace', 'Could not reach the server.');

    await user.click(screen.getByRole('button', { name: 'Edit Dune' }));
    const form = within(screen.getByRole('form', { name: 'Edit Dune' }));
    await user.click(form.getByRole('radio', { name: '1 star' }));
    await user.click(form.getByRole('button', { name: 'Save changes' }));

    expect(await form.findByRole('alert')).toHaveTextContent('Could not reach the server.');
    expect(form.getByRole('radio', { name: '1 star' })).toBeChecked();
    expect(api.books).toEqual([dune]);
    await user.click(form.getByRole('button', { name: 'Cancel' }));
    expect(within(bookList()).getByText('Rating: 5 out of 5')).toBeInTheDocument();
  });

  it('removes a book on the server and from the list', async () => {
    const { api, user, bookList } = await setup();

    await user.click(screen.getByRole('button', { name: 'Remove Dune' }));

    expect(await screen.findByText(/no books yet/i)).toBeInTheDocument();
    expect(within(bookList()).queryByRole('listitem')).not.toBeInTheDocument();
    expect(api.books).toEqual([]);
    await waitFor(() =>
      expect(screen.getByRole('heading', { name: 'Your books (0)' })).toHaveFocus(),
    );
    expect(screen.getByRole('status')).toHaveTextContent('Removed "Dune".');
  });

  it('keeps the book and shows an error when removing fails', async () => {
    const { api, user, bookList } = await setup();
    api.failNext('remove', 'Could not reach the server.');

    await user.click(screen.getByRole('button', { name: 'Remove Dune' }));

    const list = within(bookList());
    expect(await list.findByRole('alert')).toHaveTextContent('Could not reach the server.');
    expect(list.getByRole('heading', { name: 'Dune' })).toBeInTheDocument();
    expect(api.books).toEqual([dune]);
  });

  it('has a single h1 and no detectable accessibility violations', async () => {
    const { container } = await setup();

    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(screen.getByRole('main')).toBeInTheDocument();
    expect(await findA11yViolations(container)).toEqual([]);
  });
});
