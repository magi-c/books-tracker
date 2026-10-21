import { memo, useCallback, useEffect, useId, useReducer, useRef, useState } from 'react';
import type { FormEvent, KeyboardEvent } from 'react';
import { getErrorMessage } from '../../api/books';
import type { BookDraft, Rating } from '../../types';
import { RatingField } from './RatingField';
import { TextField } from './TextField';
import {
  FIELD_ORDER,
  createInitialState,
  formReducer,
  toFormValues,
  validate,
} from './bookFormState';
import type { FieldName } from './bookFormState';

export interface BookFormProps {
  /** Accessible name of the form, used when there is no visible heading to point to. */
  label?: string;
  /** Id of a visible heading that names the form. */
  labelledBy?: string;
  submitLabel: string;
  initialValues?: BookDraft;
  /**
   * Called with valid, trimmed values. May return a promise: while it is pending
   * the form shows "Saving…", and if it rejects the error is shown and the
   * entered values are kept.
   */
  onSubmit: (draft: BookDraft) => void | Promise<void>;
  /** When given, a Cancel button is shown and Escape cancels too. */
  onCancel?: () => void;
  /** Clear the fields and focus the title after a successful submit. */
  resetOnSubmit?: boolean;
  /** Focus the title field when the form appears (used by the edit form). */
  autoFocus?: boolean;
}

/**
 * Form for adding or editing a book. All field state lives here, so typing
 * re-renders only this form, never the book list.
 */
export const BookForm = memo(function BookForm({
  label,
  labelledBy,
  submitLabel,
  initialValues,
  onSubmit,
  onCancel,
  resetOnSubmit = false,
  autoFocus = false,
}: BookFormProps) {
  const [state, dispatch] = useReducer(formReducer, initialValues, (draft) =>
    createInitialState(toFormValues(draft)),
  );
  const { values, errors } = state;

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  // A ref as well as state, so a quick double click can't submit twice.
  const submittingRef = useRef(false);

  const baseId = useId();
  const titleRef = useRef<HTMLInputElement>(null);
  const authorRef = useRef<HTMLInputElement>(null);
  const ratingRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (autoFocus) titleRef.current?.focus();
  }, [autoFocus]);

  // Stable handlers so the memoized fields only re-render when their own value changes.
  const handleTextChange = useCallback((field: 'title' | 'author', value: string) => {
    dispatch({ type: 'changed', field, value });
  }, []);

  const handleRatingChange = useCallback((field: 'rating', value: Rating) => {
    dispatch({ type: 'changed', field, value });
  }, []);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submittingRef.current) return;

    const validationErrors = validate(values);
    const firstInvalid = FIELD_ORDER.find((field) => validationErrors[field]);
    if (firstInvalid || values.rating === null) {
      dispatch({ type: 'invalid', errors: validationErrors });
      const refs: Record<FieldName, typeof titleRef> = {
        title: titleRef,
        author: authorRef,
        rating: ratingRef,
      };
      refs[firstInvalid ?? 'rating'].current?.focus();
      return;
    }

    submittingRef.current = true;
    setIsSubmitting(true);
    setSubmitError(null);
    try {
      await onSubmit({
        title: values.title.trim(),
        author: values.author.trim(),
        rating: values.rating,
      });
    } catch (error) {
      setSubmitError(getErrorMessage(error));
      return;
    } finally {
      submittingRef.current = false;
      setIsSubmitting(false);
    }

    if (resetOnSubmit) {
      dispatch({ type: 'reset', values: toFormValues() });
      titleRef.current?.focus();
    }
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLFormElement>) => {
    if (event.key === 'Escape' && onCancel) {
      event.preventDefault();
      onCancel();
    }
  };

  return (
    <form
      className="book-form"
      aria-label={labelledBy ? undefined : label}
      aria-labelledby={labelledBy}
      aria-busy={isSubmitting || undefined}
      noValidate
      onSubmit={handleSubmit}
      onKeyDown={handleKeyDown}
    >
      <p className="form-hint">All fields are required.</p>

      <TextField
        id={`${baseId}-title`}
        name="title"
        label="Title"
        value={values.title}
        error={errors.title}
        inputRef={titleRef}
        onChange={handleTextChange}
      />

      <TextField
        id={`${baseId}-author`}
        name="author"
        label="Author"
        value={values.author}
        error={errors.author}
        inputRef={authorRef}
        onChange={handleTextChange}
      />

      <RatingField
        id={`${baseId}-rating`}
        value={values.rating}
        error={errors.rating}
        firstInputRef={ratingRef}
        onChange={handleRatingChange}
      />

      {submitError && (
        <p role="alert" className="form-error">
          {submitError}
        </p>
      )}

      <div className="form-actions">
        <button type="submit" className="button button-primary">
          {isSubmitting ? 'Saving…' : submitLabel}
        </button>
        {onCancel && (
          <button type="button" className="button button-secondary" onClick={onCancel}>
            Cancel
          </button>
        )}
      </div>
    </form>
  );
});
