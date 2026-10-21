# Books tracker – backend

FastAPI + SQLModel, storing books in an SQLite file (`books.db`, created on first start).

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

## Endpoints

| Method | Path          | Body                          | Success                 | Errors   |
| ------ | ------------- | ----------------------------- | ----------------------- | -------- |
| GET    | `/books`      |                               | 200, list (oldest first) |          |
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

## Configuration

| Variable       | Default                  | Purpose                                        |
| -------------- | ------------------------ | ---------------------------------------------- |
| `DATABASE_URL` | `sqlite:///./books.db`   | Any SQLAlchemy URL, e.g. PostgreSQL            |
| `CORS_ORIGINS` | `http://localhost:5173`  | Comma-separated origins allowed to call the API |

## Structure

```
app/
  main.py     app, CORS, creates tables on startup
  db.py       engine and per-request session
  models.py   SQLModel table + request/response models with validation
  books.py    the /books routes
tests/
  conftest.py fresh in-memory database per test
  test_books.py
```
