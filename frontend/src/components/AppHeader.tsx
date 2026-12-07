import type { ReactNode } from 'react';

interface AppHeaderProps {
  /** Shown on the right, e.g. the logged-in account. */
  children?: ReactNode;
}

/** Page header with the single h1, used on the login screen and the books screen. */
export function AppHeader({ children }: AppHeaderProps) {
  return (
    <header className="app-header">
      <div className="brand">
        <span className="brand-mark" aria-hidden="true">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20V3H6.5A2.5 2.5 0 0 0 4 5.5v14Z" />
            <path d="M4 19.5A2.5 2.5 0 0 0 6.5 22H20v-5" />
          </svg>
        </span>
        <div>
          <h1>Books tracker</h1>
          <p>Keep track of the books you have read and how you rated them.</p>
        </div>
      </div>
      {children}
    </header>
  );
}
