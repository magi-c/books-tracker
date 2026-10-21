# Books tracker – frontend

React 19 + TypeScript + Vite. Add books (title, author, rating 1–5), edit every field, and remove them.

```bash
npm install
npm run dev        # start the dev server
npm test           # unit tests in watch mode (Vitest + Testing Library)
npm run test:run   # unit tests once, e.g. in CI
npm run build      # type-check (app + tests) and build
```

## Structure

```
src/
  App.tsx                     page layout, live region for announcements
  hooks/useBooks.ts           list state (useReducer) with stable action functions
  state/booksReducer.ts       pure add / update / remove reducer
  components/
    BookForm/                 form used for both adding and editing
      BookForm.tsx            owns all field state and validation
      TextField.tsx           labelled text input + inline error (memoized)
      RatingField.tsx         1–5 star radio group (memoized)
      bookFormState.ts        form reducer and validation rules
    BookList.tsx              card with the list (memoized)
    BookItem.tsx              one book: view / edit / remove (memoized)
    RatingStars.tsx           read-only rating
```

## Keeping re-renders down

- Field values live inside `BookForm`, so typing never re-renders `App` or the list.
- `TextField` and `RatingField` are memoized with stable `onChange` handlers, so typing in one field doesn't re-render the others.
- `useBooks` returns action functions created once, and `App` wraps them in `useCallback`, so `BookForm`, `BookList` and `BookItem` (all `memo`) receive stable props.
- The reducer keeps untouched book objects by reference, so editing or removing one book doesn't re-render the others. Edit mode is local state in `BookItem`.

`src/App.rerenders.test.tsx` checks these guarantees and fails if a callback becomes unstable.

## Accessibility

- Every input has a visible `<label>`; the rating is a native radio group (`fieldset` + `legend`), so arrow keys work.
- Validation errors are linked with `aria-describedby`, fields get `aria-invalid`, and focus moves to the first invalid field.
- Buttons have unique names ("Edit Dune", "Remove Dune").
- Focus is managed: edit form → title field; Save / Cancel / Escape → back to the Edit button; Remove → list heading.
- Adds, updates and removals are announced through a `role="status"` live region.
- 44 px touch targets, visible focus rings, dark mode, forced-colors and reduced-motion support.
- Tests run axe-core against each component.
