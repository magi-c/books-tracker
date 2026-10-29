import type { ReactNode } from 'react';

interface AppHeaderProps {
  /** Shown on the right, e.g. the logged-in account. */
  children?: ReactNode;
}

/** Page header with the single h1, used on the login screen and the books screen. */
export function AppHeader({ children }: AppHeaderProps) {
  return (
    <header className="app-header">
      <div>
        <h1>Books tracker</h1>
        <p>Keep track of the books you have read and how you rated them.</p>
      </div>
      {children}
    </header>
  );
}
