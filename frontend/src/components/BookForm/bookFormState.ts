import type { BookDraft, Rating } from '../../types';

export interface FormValues {
  title: string;
  author: string;
  rating: Rating | null;
}

export type FieldName = keyof FormValues;
export type FormErrors = Partial<Record<FieldName, string>>;

export interface FormState {
  values: FormValues;
  errors: FormErrors;
}

export type FormAction =
  | { type: 'changed'; field: 'title' | 'author'; value: string }
  | { type: 'changed'; field: 'rating'; value: Rating }
  | { type: 'invalid'; errors: FormErrors }
  | { type: 'reset'; values: FormValues };

export const EMPTY_VALUES: FormValues = { title: '', author: '', rating: null };

export const ERROR_MESSAGES = {
  title: "Enter the book's title.",
  author: "Enter the author's name.",
  rating: 'Choose a rating from 1 to 5.',
} as const satisfies Record<FieldName, string>;

/** Field order, used to move focus to the first field with an error. */
export const FIELD_ORDER: readonly FieldName[] = ['title', 'author', 'rating'];

export function toFormValues(draft?: BookDraft): FormValues {
  return draft ? { title: draft.title, author: draft.author, rating: draft.rating } : EMPTY_VALUES;
}

export function createInitialState(values: FormValues): FormState {
  return { values, errors: {} };
}

export function validate(values: FormValues): FormErrors {
  const errors: FormErrors = {};
  if (!values.title.trim()) errors.title = ERROR_MESSAGES.title;
  if (!values.author.trim()) errors.author = ERROR_MESSAGES.author;
  if (values.rating === null) errors.rating = ERROR_MESSAGES.rating;
  return errors;
}

export function formReducer(state: FormState, action: FormAction): FormState {
  switch (action.type) {
    case 'changed': {
      // Editing a field clears its error, but leaves errors on other fields in place.
      const { [action.field]: _cleared, ...otherErrors } = state.errors;
      return {
        values: { ...state.values, [action.field]: action.value },
        errors: otherErrors,
      };
    }
    case 'invalid':
      return { ...state, errors: action.errors };
    case 'reset':
      return createInitialState(action.values);
    default:
      return state;
  }
}
