let fallbackCounter = 0;

/**
 * Returns a unique id. `crypto.randomUUID` only exists in secure contexts
 * (https or localhost), so there is a fallback for plain-http dev servers.
 */
export function createId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  fallbackCounter += 1;
  return `book-${Date.now().toString(36)}-${fallbackCounter}`;
}
