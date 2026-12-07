# books-tracker
CRUD app to try FastApi in real project. React + FastApi
User Authentication in progress

Each user logs in to their own account (HttpOnly session cookie) and keeps their own list of books.

## Running it

Two terminals:

```bash
# 1. backend: http://localhost:8000 (API docs at /docs)
cd backend
python -m venv .venv
.venv\Scripts\activate          # macOS/Linux: source .venv/bin/activate
pip install -r requirements-dev.txt
fastapi dev app/main.py

# 2. frontend: http://localhost:5173
cd frontend
npm install
npm run dev
```

Tests: `pytest` in `backend/`, `npm test` in `frontend/`. Details in each folder's README.
