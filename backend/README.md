# Books tracker – backend

FastAPI + SQLModel, storing users and their books in an SQLite file (`books.db`, created on first start). Each user has their own list of books.

Requires Python 3.10+.

```bash
cd backend
python -m venv .venv
.venv\Scripts\activate          # Windows (macOS/Linux: source .venv/bin/activate)
pip install -r requirements-dev.txt

fastapi dev app/main.py          # http://localhost:8000, auto-reload
pytest                           # API tests (in-memory database)
```

Interactive API docs: http://localhost:8000/docs

> **Upgrading from before user accounts:** books now belong to a user, and an old
> `books.db` has no `owner_id` column. The server refuses to start with such a file and
> says so; stop it, delete `books.db` and start again.

## Endpoints

### Accounts

| Method | Path             | Body                  | Success                          | Errors   |
| ------ | ---------------- | --------------------- | -------------------------------- | -------- |
| POST   | `/auth/register` | `email`, `password`   | 201, user; sets session cookie   | 409, 422 |
| POST   | `/auth/login`    | `email`, `password`   | 200, user; sets session cookie   | 401, 422 |
| POST   | `/auth/logout`   |                       | 204; ends session, clears cookie |          |
| GET    | `/auth/me`       |                       | 200, logged-in user              | 401      |

A user is `{"id", "email"}`. Emails are stored in lower case; passwords must be 8–128
characters. A wrong password and an unknown email get the same 401 message.

### Books (login required)

Every books route answers **401** without a valid session. Each user only sees their own
books: someone else's book gets the same 404 as a missing one.

| Method | Path          | Body                          | Success                 | Errors   |
| ------ | ------------- | ----------------------------- | ----------------------- | -------- |
| GET    | `/books`      |                               | 200, your books (oldest first) |   |
| POST   | `/books`      | `title`, `author`, `rating`   | 201, created book       | 422      |
| GET    | `/books/{id}` |                               | 200, book               | 404      |
| PUT    | `/books/{id}` | `title`, `author`, `rating`   | 200, replaced book      | 404, 422 |
| PATCH  | `/books/{id}` | any of `title`, `author`, `rating` | 200, updated book  | 404, 422 |
| DELETE | `/books/{id}` |                               | 204, no body            | 404      |

Validation matches the frontend form: `title` and `author` are trimmed and must be 1–200
characters, `rating` is an integer from 1 to 5. PATCH rejects `null` values; leave a field
out to keep it unchanged.

The frontend uses GET, POST, PUT and DELETE. PATCH is there for partial updates, e.g.
changing only the rating.

## How logins work

- **Passwords** are hashed with Argon2 (`pwdlib`); the plain password is never stored.
- **Sessions**: logging in creates a row in the `usersession` table and sends a random
  token back in a cookie named `session`. Only the token's SHA-256 hash is stored, so a
  copy of the database can't be used to log in. Sessions last 14 days; logout deletes
  the row, so an old copy of the cookie stops working too.
- **The cookie** is `HttpOnly` (JavaScript can't read it, so injected scripts can't
  steal it) and `SameSite=Lax` (not sent with requests other sites start, which
  protects against cross-site request forgery). Set `COOKIE_SECURE=true` when serving
  over HTTPS.
- **Authorization**: the `CurrentUser` dependency (`app/auth.py`) resolves the cookie to a
  user or answers 401. Books routes filter by `owner_id`, and the owner is always taken
  from the session, never from the request body.
- **In `/docs`**: call `POST /auth/register` or `/auth/login` there first; the browser
  keeps the cookie, so the books routes work afterwards.

## Configuration

| Variable       | Default                  | Purpose                                        |
| -------------- | ------------------------ | ---------------------------------------------- |
| `DATABASE_URL` | `sqlite:///./books.db`   | Any SQLAlchemy URL, e.g. PostgreSQL            |
| `CORS_ORIGINS` | `http://localhost:5173`  | Comma-separated origins allowed to call the API |
| `COOKIE_SECURE` | `false`                 | `true` to send the session cookie over HTTPS only |

## Structure

```
app/
  main.py     app, CORS, creates tables on startup
  db.py       engine, per-request session, check for an outdated database
  models.py   SQLModel tables + request/response models with validation
  auth.py     /auth routes, password hashing, sessions, CurrentUser dependency
  books.py    the /books routes, scoped to the logged-in user
tests/
  conftest.py     fresh in-memory database per test, logged-in and anonymous clients
  helpers.py      register / create_book helpers and sample data
  test_auth.py    accounts, cookies, sessions, login required
  test_books.py   books CRUD as a logged-in user
  test_ownership.py  users can't see or change each other's books
```
