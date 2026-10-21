import { describe, expect, it } from 'vitest';
import {
  EMPTY_VALUES,
  ERROR_MESSAGES,
  createInitialState,
  formReducer,
  toFormValues,
  validate,
} from './bookFormState';

describe('validate', () => {
  it('reports every missing field', () => {
    expect(validate(EMPTY_VALUES)).toEqual({
      title: ERROR_MESSAGES.title,
      author: ERROR_MESSAGES.author,
      rating: ERROR_MESSAGES.rating,
    });
  });

  it('treats whitespace-only text as empty', () => {
    const errors = validate({ title: '   ', author: '\t', rating: 3 });

    expect(errors).toEqual({ title: ERROR_MESSAGES.title, author: ERROR_MESSAGES.author });
  });

  it('returns no errors for complete values', () => {
    expect(validate({ title: 'Dune', author: 'Frank Herbert', rating: 5 })).toEqual({});
  });
});

describe('formReducer', () => {
  it('updates a field and clears only that field’s error', () => {
    const invalid = formReducer(createInitialState(EMPTY_VALUES), {
      type: 'invalid',
      errors: validate(EMPTY_VALUES),
    });

    const next = formReducer(invalid, { type: 'changed', field: 'title', value: 'Dune' });

    expect(next.values.title).toBe('Dune');
    expect(next.errors.title).toBeUndefined();
    expect(next.errors.author).toBe(ERROR_MESSAGES.author);
    expect(next.errors.rating).toBe(ERROR_MESSAGES.rating);
  });

  it('resets values and errors', () => {
    const dirty = formReducer(createInitialState(EMPTY_VALUES), {
      type: 'changed',
      field: 'rating',
      value: 4,
    });

    expect(formReducer(dirty, { type: 'reset', values: EMPTY_VALUES })).toEqual({
      values: EMPTY_VALUES,
      errors: {},
    });
  });
});

describe('toFormValues', () => {
  it('copies a draft into form values', () => {
    expect(toFormValues({ title: 'Dune', author: 'Frank Herbert', rating: 5 })).toEqual({
      title: 'Dune',
      author: 'Frank Herbert',
      rating: 5,
    });
  });

  it('returns empty values when there is no draft', () => {
    expect(toFormValues()).toEqual(EMPTY_VALUES);
  });
});
