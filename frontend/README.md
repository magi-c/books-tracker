# Books tracker – frontend

React 19 + TypeScript + Vite. Add books (title, author, rating 1–5), edit every field, and remove them.
The books are stored by the FastAPI backend in `../backend`; start it first (see its README).

```bash
npm install
npm run dev        # http://localhost:5173, proxies /api to the backend on :8000
npm test           # unit tests in watch mode (Vitest + Testing Library)
npm run test:run   # unit tests once, e.g. in CI
npm run build      # type-check (app + tests) and build
```

## Structure

```
src/
  App.tsx                     page layout, live region for announcements
  api/books.ts                fetch client for the backend + readable error messages
  hooks/useBooks.ts           loads with GET /books, syncs changes with the server
  state/booksReducer.ts       pure add / update / remove reducer
  components/
    BookForm/                 form used for both adding and editing
      BookForm.tsx            owns all field state and validation
      TextField.tsx           labelled text input + inline error (memoized)
      RatingField.tsx         1–5 star radio group (memoized)
      bookFormState.ts        form reducer and validation rules
    BookList.tsx              card with the list (not memoized, see below)
    BookItem.tsx              one book: view / edit / remove (memoized)
    RatingStars.tsx           read-only rating
  test/FakeBooksApi.ts        in-memory backend used by the tests
```

## Talking to the backend

- On start the list is loaded with `GET /books`. While loading the list shows "Loading books…";
  if it fails, an error with a **Try again** button appears.
- Add, save and remove call `POST /books`, `PUT /books/{id}` and `DELETE /books/{id}`. The list
  only changes after the server confirms, so it never shows data the server doesn't have.
- While a request is running the button shows "Saving…" / "Removing…" and repeat clicks are
  ignored. If it fails, the error is shown next to the form or book, and what you typed is kept.
- In development, Vite forwards `/api/*` to `http://localhost:8000` (see `vite.config.ts`).
  To call the backend directly instead, set `VITE_API_URL=http://localhost:8000` in `.env.local`.

## Keeping re-renders down

- Field values live inside `BookForm`, so typing never re-renders `App` or the list.
- `TextField` and `RatingField` are memoized with stable `onChange` handlers, so typing in one field doesn't re-render the others.
- `useBooks` returns action functions created once, and `App` wraps them in `useCallback`, so `BookForm` and `BookItem` (both `memo`) receive stable props.
- `BookList` is not memoized on purpose: `App` only re-renders when the books change, so `memo` would never skip a render there (measured: identical render counts with and without it).
- The reducer keeps untouched book objects by reference, so editing or removing one book doesn't re-render the others. Edit mode is local state in `BookItem`.
- The handlers inside `BookItem` are plain functions, not `useCallback`: they go to plain buttons or to the edit form, which never re-renders because of `BookItem`, so a stable identity would skip nothing (measured: identical render counts).

`src/App.rerenders.test.tsx` checks these guarantees and fails if a callback becomes unstable.

## Accessibility

- Every input has a visible `<label>`; the rating is a native radio group (`fieldset` + `legend`), so arrow keys work.
- Validation errors are linked with `aria-describedby`, fields get `aria-invalid`, and focus moves to the first invalid field.
- Buttons have unique names ("Edit Dune", "Remove Dune").
- Focus is managed: edit form → title field; Save / Cancel / Escape → back to the Edit button; Remove → list heading.
- Adds, updates and removals are announced through a `role="status"` live region.
- 44 px touch targets, visible focus rings, dark mode, forced-colors and reduced-motion support.
- Tests run axe-core against each component.
