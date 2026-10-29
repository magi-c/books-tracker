import { afterEach, describe, expect, it, vi } from 'vitest';
import { dune } from '../test/fixtures';
import { ApiError, createBooksApi, getErrorMessage } from './books';

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function stubFetch(response: Response | Error) {
  const fetchMock = vi.fn(async (_url: string, _init?: RequestInit) => {
    // Check for Response rather than Error: jsdom's DOMException (used for the abort
    // test) doesn't pass `instanceof Error`, so it would be returned instead of thrown.
    if (!(response instanceof Response)) throw response;
    return response;
  });
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

async function rejection(promise: Promise<unknown>): Promise<unknown> {
  try {
    await promise;
  } catch (error) {
    return error;
  }
  throw new Error('Expected the promise to reject');
}

const api = createBooksApi('/api');
const { id, ...draft } = dune;

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('createBooksApi', () => {
  it('lists books with GET /books', async () => {
    const fetchMock = stubFetch(json([dune]));
    const signal = new AbortController().signal;

    expect(await api.list(signal)).toEqual([dune]);
    expect(fetchMock).toHaveBeenCalledWith('/api/books', {
      signal,
      headers: undefined,
      credentials: 'include',
    });
  });

  it('creates a book with POST /books and a JSON body', async () => {
    const fetchMock = stubFetch(json(dune, 201));

    expect(await api.create(draft)).toEqual(dune);
    expect(fetchMock).toHaveBeenCalledWith('/api/books', {
      method: 'POST',
      body: JSON.stringify(draft),
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
    });
  });

  it('replaces a book with PUT /books/{id}, without the id in the body', async () => {
    const fetchMock = stubFetch(json(dune));

    expect(await api.replace(dune)).toEqual(dune);
    expect(fetchMock).toHaveBeenCalledWith(`/api/books/${id}`, {
      method: 'PUT',
      body: JSON.stringify(draft),
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
    });
  });

  it('removes a book with DELETE /books/{id}', async () => {
    const fetchMock = stubFetch(new Response(null, { status: 204 }));

    expect(await api.remove(id)).toBeUndefined();
    expect(fetchMock).toHaveBeenCalledWith(`/api/books/${id}`, {
      method: 'DELETE',
      headers: undefined,
      credentials: 'include',
    });
  });

  it('accepts a base URL with a trailing slash', async () => {
    const fetchMock = stubFetch(json([]));

    await createBooksApi('http://localhost:8000/').list();

    expect(fetchMock.mock.calls[0][0]).toBe('http://localhost:8000/books');
  });
});

describe('errors', () => {
  it('turns FastAPI validation errors into a readable message', async () => {
    stubFetch(
      json(
        {
          detail: [
            { loc: ['body', 'title'], msg: 'String should have at least 1 character' },
            { loc: ['body', 'rating'], msg: 'Input should be less than or equal to 5' },
          ],
        },
        422,
      ),
    );

    const error = await rejection(api.create(draft));

    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).status).toBe(422);
    expect((error as ApiError).message).toBe(
      'The server rejected the data: String should have at least 1 character; Input should be less than or equal to 5.',
    );
  });

  it('explains that a book is gone when PUT or DELETE gets a 404', async () => {
    stubFetch(json({ detail: 'Book not found' }, 404));

    const error = await rejection(api.remove(id));

    expect(getErrorMessage(error)).toMatch(/no longer exists/);
  });

  it('uses the detail text of other errors', async () => {
    stubFetch(json({ detail: 'Database is locked' }, 500));

    expect(getErrorMessage(await rejection(api.list()))).toBe('Database is locked');
  });

  it('says the server is unreachable when fetch itself fails', async () => {
    stubFetch(new TypeError('Failed to fetch'));

    expect(getErrorMessage(await rejection(api.list()))).toMatch(/could not reach the server/i);
  });

  it('says the server is unreachable when the dev proxy answers 5xx without JSON', async () => {
    stubFetch(new Response('Proxy error', { status: 502 }));

    expect(getErrorMessage(await rejection(api.list()))).toMatch(/could not reach the server/i);
  });

  it('passes cancelled requests through unchanged', async () => {
    const abort = new DOMException('The operation was aborted.', 'AbortError');
    stubFetch(abort);

    expect(await rejection(api.list())).toBe(abort);
  });

  it('falls back to a generic message for unknown errors', () => {
    expect(getErrorMessage('oops')).toBe('Something went wrong. Please try again.');
  });
});
