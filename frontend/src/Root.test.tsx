import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { SESSION_EXPIRED } from './api/auth';
import { Root } from './Root';
import { FakeAuthApi } from './test/FakeAuthApi';
import { FakeBooksApi } from './test/FakeBooksApi';
import { findA11yViolations } from './test/a11y';
import { dune } from './test/fixtures';
import type { Book, Credentials } from './types';

const ann: Credentials = { email: 'ann@example.com', password: 'correct horse' };

/** Renders the app against in-memory /auth and /books servers. */
function setup({ loggedIn = false, books = [dune] }: { loggedIn?: boolean; books?: Book[] } = {}) {
  const authApi = new FakeAuthApi({ accounts: [ann], loggedInAs: loggedIn ? ann.email : undefined });
  const booksApi = new FakeBooksApi(books);
  const user = userEvent.setup();
  const view = render(<Root authApi={authApi} booksApi={booksApi} />);
  return { ...view, authApi, booksApi, user };
}

type UserEvent = ReturnType<typeof userEvent.setup>;

async function fillIn(user: UserEvent, form: HTMLElement, { email, password }: Credentials) {
  const fields = within(form);
  if (email) await user.type(fields.getByRole('textbox', { name: 'Email' }), email);
  if (password) await user.type(fields.getByLabelText('Password'), password);
}

describe('Root', () => {
  it('shows the login form when there is no session, without loading books', async () => {
    setup();

    expect(await screen.findByRole('form', { name: 'Log in' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: /your books/i })).not.toBeInTheDocument();
  });

  it('goes straight to the books when the session is still valid', async () => {
    setup({ loggedIn: true });

    expect(await screen.findByRole('heading', { name: 'Your books (1)' })).toBeInTheDocument();
    expect(screen.getByText('ann@example.com')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Log out' })).toBeInTheDocument();
    expect(screen.queryByRole('form', { name: 'Log in' })).not.toBeInTheDocument();
  });

  it('logs in and shows the books', async () => {
    const { authApi, user } = setup();

    const form = await screen.findByRole('form', { name: 'Log in' });
    await fillIn(user, form, ann);
    await user.click(within(form).getByRole('button', { name: 'Log in' }));

    expect(await screen.findByRole('heading', { name: 'Your books (1)' })).toBeInTheDocument();
    expect(authApi.currentUser?.email).toBe('ann@example.com');
  });

  it('shows the server error and keeps the email when the password is wrong', async () => {
    const { authApi, user } = setup();

    const form = await screen.findByRole('form', { name: 'Log in' });
    await fillIn(user, form, { email: ann.email, password: 'wrong password' });
    await user.click(within(form).getByRole('button', { name: 'Log in' }));

    expect(await within(form).findByRole('alert')).toHaveTextContent('Incorrect email or password.');
    expect(within(form).getByRole('textbox', { name: 'Email' })).toHaveValue(ann.email);
    expect(authApi.currentUser).toBeNull();
  });

  it('checks the fields before calling the server', async () => {
    const { authApi, user } = setup();

    const form = await screen.findByRole('form', { name: 'Log in' });
    await user.click(within(form).getByRole('button', { name: 'Log in' }));

    const email = within(form).getByRole('textbox', { name: 'Email' });
    expect(email).toHaveAccessibleDescription('Enter your email address.');
    expect(email).toHaveFocus();
    expect(within(form).getByLabelText('Password')).toHaveAccessibleDescription(
      'Enter your password.',
    );
    expect(authApi.currentUser).toBeNull();
  });

  it('creates an account and logs in to it', async () => {
    const { authApi, user } = setup({ books: [] });

    await user.click(await screen.findByRole('button', { name: 'Create an account' }));
    const form = screen.getByRole('form', { name: 'Create an account' });
    await fillIn(user, form, { email: 'Bob@Example.com', password: 'a long password' });
    await user.click(within(form).getByRole('button', { name: 'Create account' }));

    expect(await screen.findByRole('heading', { name: 'Your books (0)' })).toBeInTheDocument();
    expect(screen.getByText('bob@example.com')).toBeInTheDocument();
    expect(authApi.emails).toContain('bob@example.com');
  });

  it('asks for a longer password when creating an account', async () => {
    const { authApi, user } = setup();

    await user.click(await screen.findByRole('button', { name: 'Create an account' }));
    const form = screen.getByRole('form', { name: 'Create an account' });
    await fillIn(user, form, { email: 'bob@example.com', password: 'short' });
    await user.click(within(form).getByRole('button', { name: 'Create account' }));

    const password = within(form).getByLabelText('Password');
    expect(password).toHaveAccessibleDescription(
      'At least 8 characters. Use at least 8 characters.',
    );
    expect(password).toHaveFocus();
    expect(authApi.emails).not.toContain('bob@example.com');
  });

  it('shows the server error when the email is already registered', async () => {
    const { user } = setup();

    await user.click(await screen.findByRole('button', { name: 'Create an account' }));
    const form = screen.getByRole('form', { name: 'Create an account' });
    await fillIn(user, form, { email: ann.email, password: 'another password' });
    await user.click(within(form).getByRole('button', { name: 'Create account' }));

    expect(await within(form).findByRole('alert')).toHaveTextContent(
      'An account with this email already exists.',
    );
  });

  it('logs out and goes back to the login form', async () => {
    const { authApi, user } = setup({ loggedIn: true });

    await user.click(await screen.findByRole('button', { name: 'Log out' }));

    expect(await screen.findByRole('form', { name: 'Log in' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: /your books/i })).not.toBeInTheDocument();
    expect(authApi.currentUser).toBeNull();
  });

  it('stays logged in and shows an error when logging out fails', async () => {
    const { authApi, user } = setup({ loggedIn: true });
    authApi.failNext('logout', 'Could not reach the server.');

    await user.click(await screen.findByRole('button', { name: 'Log out' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Could not log out. Could not reach the server.',
    );
    expect(screen.getByRole('heading', { name: 'Your books (1)' })).toBeInTheDocument();
  });

  it('goes back to the login form with a notice when the session expires', async () => {
    const { booksApi, user } = setup({ loggedIn: true });
    await screen.findByRole('heading', { name: 'Your books (1)' });
    booksApi.failNext('remove', 'Not logged in.', 401);

    await user.click(screen.getByRole('button', { name: 'Remove Dune' }));

    expect(await screen.findByRole('form', { name: 'Log in' })).toBeInTheDocument();
    expect(screen.getByText(SESSION_EXPIRED)).toBeInTheDocument();
    expect(booksApi.books).toEqual([dune]);
  });

  it('shows an error when the server cannot be reached, and checks again on retry', async () => {
    const authApi = new FakeAuthApi({ accounts: [ann] });
    authApi.failNext('me', 'Could not reach the server.');
    const user = userEvent.setup();
    render(<Root authApi={authApi} booksApi={new FakeBooksApi()} />);

    expect(await screen.findByRole('alert')).toHaveTextContent('Could not reach the server.');
    await user.click(screen.getByRole('button', { name: 'Try again' }));

    expect(await screen.findByRole('form', { name: 'Log in' })).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByRole('alert')).not.toBeInTheDocument());
  });

  it('login screen has a single h1 and no detectable accessibility violations', async () => {
    const { container } = setup();
    await screen.findByRole('form', { name: 'Log in' });

    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(screen.getByRole('main')).toBeInTheDocument();
    expect(await findA11yViolations(container)).toEqual([]);
  });

  it('books screen with the account menu has no detectable accessibility violations', async () => {
    const { container } = setup({ loggedIn: true });
    await screen.findByRole('heading', { name: 'Your books (1)' });

    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(await findA11yViolations(container)).toEqual([]);
  });
});
