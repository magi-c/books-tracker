import { memo } from 'react';
import type { Ref } from 'react';
import { RATINGS } from '../../types';
import type { Rating } from '../../types';

export interface RatingFieldProps {
  id: string;
  value: Rating | null;
  error?: string;
  firstInputRef?: Ref<HTMLInputElement>;
  onChange: (field: 'rating', value: Rating) => void;
}

/**
 * Rating 1–5 as a native radio group, so arrow keys, screen readers and
 * form semantics work without extra scripting. The star look is pure CSS.
 */
export const RatingField = memo(function RatingField({
  id,
  value,
  error,
  firstInputRef,
  onChange,
}: RatingFieldProps) {
  const legendId = `${id}-legend`;
  const errorId = `${id}-error`;

  return (
    <fieldset
      className="field rating-field"
      role="radiogroup"
      aria-labelledby={legendId}
      aria-required="true"
      aria-invalid={error ? true : undefined}
      aria-describedby={error ? errorId : undefined}
    >
      <legend id={legendId} className="field-label">
        Rating
      </legend>

      <div className="rating-options">
        {RATINGS.map((rating) => (
          <label
            key={rating}
            className={`rating-option${value !== null && rating <= value ? ' is-active' : ''}`}
          >
            <input
              ref={rating === RATINGS[0] ? firstInputRef : undefined}
              type="radio"
              className="visually-hidden"
              name={id}
              value={rating}
              checked={value === rating}
              onChange={() => onChange('rating', rating)}
            />
            <span className="visually-hidden">
              {rating} {rating === 1 ? 'star' : 'stars'}
            </span>
          </label>
        ))}
        <span className="rating-value" aria-hidden="true">
          {value === null ? 'Not rated' : `${value} / 5`}
        </span>
      </div>

      {error && (
        <p id={errorId} className="field-error">
          {error}
        </p>
      )}
    </fieldset>
  );
});
