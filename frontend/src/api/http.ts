/**
 * fetch wrapper shared by the API clients: sends the session cookie, turns
 * failures into an ApiError with a message that is safe to show to the user.
 */

/** An error with a message that is safe to show to the user. */
export class ApiError extends Error {
  readonly status: number | null;

  constructor(message: string, status: number | null = null) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

export function getErrorMessage(error: unknown): string {
  return error instanceof Error && error.message
    ? error.message
    : 'Something went wrong. Please try again.';
}

const UNREACHABLE = 'Could not reach the server. Check that the backend is running.';

interface FastApiError {
  detail?: string | { msg?: string }[];
}

async function describeFailure(response: Response, notFound: string): Promise<string> {
  if (response.status === 404) return notFound;

  let body: FastApiError | undefined;
  try {
    body = (await response.json()) as FastApiError;
  } catch {
    // Not JSON: e.g. the Vite proxy answering because the backend is down.
    return response.status >= 500 ? UNREACHABLE : `Request failed (${response.status}).`;
  }

  if (typeof body?.detail === 'string') return body.detail;
  if (Array.isArray(body?.detail)) {
    const reasons = body.detail.map((item) => item.msg).filter(Boolean);
    if (reasons.length) return `The server rejected the data: ${reasons.join('; ')}.`;
  }
  return `Request failed (${response.status}).`;
}

export async function request<T>(
  url: string,
  init: RequestInit & { body?: string },
  notFound = 'Not found.',
): Promise<T> {
  let response: Response;
  try {
    response = await fetch(url, {
      ...init,
      headers: init.body ? { 'Content-Type': 'application/json' } : undefined,
      // Send the HttpOnly session cookie. Through the Vite proxy the API is on the
      // same origin anyway; 'include' also covers calling it directly (VITE_API_URL).
      credentials: 'include',
    });
  } catch (error) {
    // Let cancelled requests through untouched, so callers can ignore them.
    if (error instanceof DOMException && error.name === 'AbortError') throw error;
    throw new ApiError(UNREACHABLE);
  }

  if (!response.ok) {
    throw new ApiError(await describeFailure(response, notFound), response.status);
  }
  if (response.status === 204) return undefined as T;
  return (await response.json()) as T;
}
