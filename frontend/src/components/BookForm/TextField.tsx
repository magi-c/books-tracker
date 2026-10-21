import { memo } from 'react';
import type { Ref } from 'react';

export interface TextFieldProps {
  id: string;
  name: 'title' | 'author';
  label: string;
  value: string;
  error?: string;
  autoComplete?: string;
  inputRef?: Ref<HTMLInputElement>;
  onChange: (field: 'title' | 'author', value: string) => void;
}

/**
 * Labelled text input with an inline error message.
 * Memoized: typing in one field doesn't re-render the other fields,
 * because `onChange` is stable and the other props are primitives.
 */
export const TextField = memo(function TextField({
  id,
  name,
  label,
  value,
  error,
  autoComplete = 'off',
  inputRef,
  onChange,
}: TextFieldProps) {
  const errorId = `${id}-error`;

  return (
    <div className="field">
      <label className="field-label" htmlFor={id}>
        {label}
      </label>
      <input
        ref={inputRef}
        id={id}
        name={name}
        type="text"
        className="text-input"
        value={value}
        required
        maxLength={200}
        autoComplete={autoComplete}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? errorId : undefined}
        onChange={(event) => onChange(name, event.target.value)}
      />
      {error && (
        <p id={errorId} className="field-error">
          {error}
        </p>
      )}
    </div>
  );
});
