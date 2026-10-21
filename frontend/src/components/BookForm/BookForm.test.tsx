import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { findA11yViolations } from '../../test/a11y';
import { BookForm } from './BookForm';
import type { BookFormProps } from './BookForm';
import { ERROR_MESSAGES } from './bookFormState';

function renderForm(props: Partial<BookFormProps> = {}) {
  const onSubmit = vi.fn();
  const user = userEvent.setup();
  const view = render(
    <BookForm label="Add a book" submitLabel="Add book" onSubmit={onSubmit} {...props} />,
  );
  return { ...view, user, onSubmit };
}

const titleInput = () => screen.getByRole('textbox', { name: 'Title' });
const authorInput = () => screen.getByRole('textbox', { name: 'Author' });
const ratingRadio = (stars: number) =>
  screen.getByRole('radio', { name: `${stars} ${stars === 1 ? 'star' : 'stars'}` });

describe('BookForm', () => {
  it('renders a named form with labelled fields', () => {
    renderForm();

    expect(screen.getByRole('form', { name: 'Add a book' })).toBeInTheDocument();
    expect(titleInput()).toBeRequired();
    expect(authorInput()).toBeRequired();
    expect(screen.getByRole('radiogroup', { name: 'Rating' })).toBeInTheDocument();
    expect(screen.getAllByRole('radio')).toHaveLength(5);
    expect(screen.getByRole('button', { name: 'Add book' })).toBeInTheDocument();
  });

  it('shows accessible errors and focuses the first invalid field', async () => {
    const { user, onSubmit } = renderForm();

    await user.click(screen.getByRole('button', { name: 'Add book' }));

    expect(onSubmit).not.toHaveBeenCalled();
    expect(titleInput()).toHaveFocus();
    expect(titleInput()).toHaveAttribute('aria-invalid', 'true');
    expect(titleInput()).toHaveAccessibleDescription(ERROR_MESSAGES.title);
    expect(authorInput()).toHaveAccessibleDescription(ERROR_MESSAGES.author);
    expect(screen.getByRole('radiogroup', { name: 'Rating' })).toHaveAccessibleDescription(
      ERROR_MESSAGES.rating,
    );
  });

  it('moves focus to the rating when only the rating is missing', async () => {
    const { user, onSubmit } = renderForm();

    await user.type(titleInput(), 'Dune');
    await user.type(authorInput(), 'Frank Herbert');
    await user.click(screen.getByRole('button', { name: 'Add book' }));

    expect(onSubmit).not.toHaveBeenCalled();
    expect(ratingRadio(1)).toHaveFocus();
    expect(screen.queryByText(ERROR_MESSAGES.title)).not.toBeInTheDocument();
    expect(screen.getByText(ERROR_MESSAGES.rating)).toBeInTheDocument();
  });

  it('clears a field error as soon as that field is edited', async () => {
    const { user } = renderForm();

    await user.click(screen.getByRole('button', { name: 'Add book' }));
    await user.type(titleInput(), 'D');

    expect(titleInput()).not.toHaveAttribute('aria-invalid');
    expect(screen.queryByText(ERROR_MESSAGES.title)).not.toBeInTheDocument();
    expect(screen.getByText(ERROR_MESSAGES.author)).toBeInTheDocument();
  });

  it('submits trimmed values with a numeric rating', async () => {
    const { user, onSubmit } = renderForm();

    await user.type(titleInput(), '  Dune ');
    await user.type(authorInput(), ' Frank Herbert  ');
    await user.click(ratingRadio(4));
    await user.click(screen.getByRole('button', { name: 'Add book' }));

    expect(onSubmit).toHaveBeenCalledTimes(1);
    expect(onSubmit).toHaveBeenCalledWith({ title: 'Dune', author: 'Frank Herbert', rating: 4 });
  });

  it('can be submitted with the Enter key', async () => {
    const { user, onSubmit } = renderForm({
      initialValues: { title: 'Dune', author: 'F. H.', rating: 5 },
    });

    await user.click(titleInput());
    await user.keyboard('{Enter}');

    expect(onSubmit).toHaveBeenCalledWith({ title: 'Dune', author: 'F. H.', rating: 5 });
  });

  it('clears the fields and focuses the title after submit when resetOnSubmit is set', async () => {
    const { user } = renderForm({ resetOnSubmit: true });

    await user.type(titleInput(), 'Dune');
    await user.type(authorInput(), 'Frank Herbert');
    await user.click(ratingRadio(5));
    await user.click(screen.getByRole('button', { name: 'Add book' }));

    expect(titleInput()).toHaveValue('');
    expect(authorInput()).toHaveValue('');
    for (const radio of screen.getAllByRole('radio')) expect(radio).not.toBeChecked();
    expect(titleInput()).toHaveFocus();
  });

  it('keeps the values after submit when resetOnSubmit is not set', async () => {
    const { user } = renderForm({ initialValues: { title: 'Dune', author: 'F. H.', rating: 2 } });

    await user.click(screen.getByRole('button', { name: 'Add book' }));

    expect(titleInput()).toHaveValue('Dune');
    expect(ratingRadio(2)).toBeChecked();
  });

  it('pre-fills the fields from initialValues', () => {
    renderForm({ initialValues: { title: 'Dune', author: 'Frank Herbert', rating: 3 } });

    expect(titleInput()).toHaveValue('Dune');
    expect(authorInput()).toHaveValue('Frank Herbert');
    expect(ratingRadio(3)).toBeChecked();
  });

  it('focuses the title on mount when autoFocus is set', () => {
    renderForm({ autoFocus: true });

    expect(titleInput()).toHaveFocus();
  });

  it('shows no Cancel button without onCancel', () => {
    renderForm();

    expect(screen.queryByRole('button', { name: 'Cancel' })).not.toBeInTheDocument();
  });

  it('calls onCancel from the Cancel button and the Escape key', async () => {
    const onCancel = vi.fn();
    const { user } = renderForm({ onCancel });

    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    await user.click(titleInput());
    await user.keyboard('{Escape}');

    expect(onCancel).toHaveBeenCalledTimes(2);
  });

  it('can be named by a visible heading', () => {
    render(
      <>
        <h2 id="heading">New book</h2>
        <BookForm labelledBy="heading" submitLabel="Add" onSubmit={vi.fn()} />
      </>,
    );

    expect(screen.getByRole('form', { name: 'New book' })).toBeInTheDocument();
  });

  it('shows "Saving…" and ignores repeat clicks while an async submit is pending', async () => {
    let finishSaving!: () => void;
    const onSubmit = vi.fn(
      () =>
        new Promise<void>((resolve) => {
          finishSaving = resolve;
        }),
    );
    const { user } = renderForm({
      onSubmit,
      resetOnSubmit: true,
      initialValues: { title: 'Dune', author: 'Frank Herbert', rating: 5 },
    });

    await user.click(screen.getByRole('button', { name: 'Add book' }));
    expect(screen.getByRole('form')).toHaveAttribute('aria-busy', 'true');
    await user.click(screen.getByRole('button', { name: 'Saving…' }));
    expect(onSubmit).toHaveBeenCalledTimes(1);

    await act(async () => finishSaving());

    await waitFor(() => expect(titleInput()).toHaveValue(''));
    expect(screen.getByRole('button', { name: 'Add book' })).toBeInTheDocument();
    expect(screen.getByRole('form')).not.toHaveAttribute('aria-busy');
  });

  it('shows the server error and keeps the entered values when submit fails', async () => {
    const onSubmit = vi.fn(async () => {
      throw new Error('The server is down.');
    });
    const { user } = renderForm({
      onSubmit,
      resetOnSubmit: true,
      initialValues: { title: 'Dune', author: 'Frank Herbert', rating: 5 },
    });

    await user.click(screen.getByRole('button', { name: 'Add book' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('The server is down.');
    expect(titleInput()).toHaveValue('Dune');
    expect(ratingRadio(5)).toBeChecked();
    expect(screen.getByRole('button', { name: 'Add book' })).toBeInTheDocument();
  });

  it('removes the server error when the next submit succeeds', async () => {
    const onSubmit = vi
      .fn()
      .mockRejectedValueOnce(new Error('The server is down.'))
      .mockResolvedValueOnce(undefined);
    const { user } = renderForm({
      onSubmit,
      initialValues: { title: 'Dune', author: 'Frank Herbert', rating: 5 },
    });

    await user.click(screen.getByRole('button', { name: 'Add book' }));
    expect(await screen.findByRole('alert')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Add book' }));

    await waitFor(() => expect(screen.queryByRole('alert')).not.toBeInTheDocument());
    expect(onSubmit).toHaveBeenCalledTimes(2);
  });

  it('has no detectable accessibility violations, with or without errors', async () => {
    const { container, user } = renderForm();
    expect(await findA11yViolations(container)).toEqual([]);

    await user.click(screen.getByRole('button', { name: 'Add book' }));
    expect(await findA11yViolations(container)).toEqual([]);
  });
});
