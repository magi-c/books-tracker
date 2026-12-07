import { useId, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { getErrorMessage } from '../api/http';
import type { Credentials } from '../types';

export type AuthMode = 'login' | 'register';

export const PASSWORD_MIN_LENGTH = 8;

interface AuthFormProps {
  /** Logs in or registers. Rejects with a readable error, which the form shows. */
  onSubmit: (mode: AuthMode, credentials: Credentials) => Promise<void>;
  /** A message to show above the form, e.g. that the session expired. */
  notice?: string;
}

interface FieldErrors {
  email?: string;
  password?: string;
}

const COPY = {
  login: {
    heading: 'Log in',
    submit: 'Log in',
    submitting: 'Logging in…',
    switchPrompt: 'New here?',
    switchLabel: 'Create an account',
  },
  register: {
    heading: 'Create an account',
    submit: 'Create account',
    submitting: 'Creating account…',
    switchPrompt: 'Already have an account?',
    switchLabel: 'Log in instead',
  },
} as const;

function validate(mode: AuthMode, { email, password }: Credentials): FieldErrors {
  const errors: FieldErrors = {};
  if (!email.trim()) errors.email = 'Enter your email address.';
  else if (!/^\S+@\S+\.\S+$/.test(email.trim()))
    errors.email = 'Enter an email address like name@example.com.';

  if (!password) errors.password = 'Enter your password.';
  else if (mode === 'register' && password.length < PASSWORD_MIN_LENGTH)
    errors.password = `Use at least ${PASSWORD_MIN_LENGTH} characters.`;
  return errors;
}

/** Log in, or create an account; one form with a switch between the two. */
export function AuthForm({ onSubmit, notice }: AuthFormProps) {
  const [mode, setMode] = useState<AuthMode>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<FieldErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  // A ref as well as state, so a quick double click can't submit twice.
  const submittingRef = useRef(false);

  const id = useId();
  const headingId = `${id}-heading`;
  const emailRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);
  const copy = COPY[mode];

  const switchMode = () => {
    setMode(mode === 'login' ? 'register' : 'login');
    setErrors({});
    setSubmitError(null);
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submittingRef.current) return;

    const fieldErrors = validate(mode, { email, password });
    setErrors(fieldErrors);
    if (fieldErrors.email || fieldErrors.password) {
      (fieldErrors.email ? emailRef : passwordRef).current?.focus();
      return;
    }

    submittingRef.current = true;
    setIsSubmitting(true);
    setSubmitError(null);
    try {
      await onSubmit(mode, { email: email.trim(), password });
      // On success this form unmounts, so there is nothing left to update.
    } catch (error) {
      setSubmitError(getErrorMessage(error));
      submittingRef.current = false;
      setIsSubmitting(false);
    }
  };

  const describedBy = (...ids: (string | false | undefined)[]) =>
    ids.filter(Boolean).join(' ') || undefined;

  return (
    <section className="card" aria-labelledby={headingId}>
      <h2 id={headingId} className="card-title">
        {copy.heading}
      </h2>

      {notice && <p className="auth-notice">{notice}</p>}

      <form
        className="book-form"
        aria-labelledby={headingId}
        aria-busy={isSubmitting || undefined}
        noValidate
        onSubmit={handleSubmit}
      >
        <div className="field">
          <label className="field-label" htmlFor={`${id}-email`}>
            Email
          </label>
          <input
            ref={emailRef}
            id={`${id}-email`}
            name="email"
            type="email"
            className="text-input"
            value={email}
            required
            autoComplete="email"
            aria-invalid={errors.email ? true : undefined}
            aria-describedby={describedBy(errors.email && `${id}-email-error`)}
            onChange={(event) => setEmail(event.target.value)}
          />
          {errors.email && (
            <p id={`${id}-email-error`} className="field-error">
              {errors.email}
            </p>
          )}
        </div>

        <div className="field">
          <label className="field-label" htmlFor={`${id}-password`}>
            Password
          </label>
          <input
            ref={passwordRef}
            id={`${id}-password`}
            name="password"
            type="password"
            className="text-input"
            value={password}
            required
            maxLength={128}
            // Lets password managers fill in a saved password, or suggest a new one.
            autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
            aria-invalid={errors.password ? true : undefined}
            aria-describedby={describedBy(
              mode === 'register' && `${id}-password-hint`,
              errors.password && `${id}-password-error`,
            )}
            onChange={(event) => setPassword(event.target.value)}
          />
          {mode === 'register' && (
            <p id={`${id}-password-hint`} className="form-hint">
              At least {PASSWORD_MIN_LENGTH} characters.
            </p>
          )}
          {errors.password && (
            <p id={`${id}-password-error`} className="field-error">
              {errors.password}
            </p>
          )}
        </div>

        {submitError && (
          <p role="alert" className="form-error">
            {submitError}
          </p>
        )}

        <div className="form-actions">
          <button type="submit" className="button button-primary">
            {isSubmitting ? copy.submitting : copy.submit}
          </button>
        </div>
      </form>

      <p className="auth-switch">
        {copy.switchPrompt}{' '}
        <button type="button" className="link-button" onClick={switchMode}>
          {copy.switchLabel}
        </button>
      </p>
    </section>
  );
}
