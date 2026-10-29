import { useState } from 'react';
import { getErrorMessage } from '../api/http';
import type { User } from '../types';

interface AccountMenuProps {
  user: User;
  /** Resolves once the server has ended the session; rejects with a readable error. */
  onLogout: () => Promise<void>;
}

/** Who is logged in, and the Log out button. */
export function AccountMenu({ user, onLogout }: AccountMenuProps) {
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleLogout = async () => {
    if (isLoggingOut) return;
    setIsLoggingOut(true);
    setError(null);
    try {
      await onLogout(); // on success the whole books screen unmounts
    } catch (logoutError) {
      setError(getErrorMessage(logoutError));
      setIsLoggingOut(false);
    }
  };

  return (
    <div className="account">
      <p className="account-email">
        Logged in as <strong>{user.email}</strong>
      </p>
      <button
        type="button"
        className="button button-secondary"
        aria-disabled={isLoggingOut || undefined}
        onClick={handleLogout}
      >
        {isLoggingOut ? 'Logging out…' : 'Log out'}
      </button>
      {error && (
        <p role="alert" className="form-error">
          Could not log out. {error}
        </p>
      )}
    </div>
  );
}
