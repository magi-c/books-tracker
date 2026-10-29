import os
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from . import auth, books
from .db import create_db_and_tables


@asynccontextmanager
async def lifespan(_app: FastAPI) -> AsyncIterator[None]:
    create_db_and_tables()
    yield


app = FastAPI(title="Books tracker API", lifespan=lifespan)

# The Vite dev server proxies /api to this server, so CORS isn't needed in
# development. It is enabled for setups that call the API directly
# (VITE_API_URL=http://localhost:8000). Comma-separated list of origins.
# allow_credentials lets those origins send the session cookie; it only works with
# an explicit origin list like this one, never with "*".
cors_origins = os.getenv("CORS_ORIGINS", "http://localhost:5173").split(",")
app.add_middleware(
    CORSMiddleware,
    allow_origins=[origin.strip() for origin in cors_origins if origin.strip()],
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE"],
    allow_headers=["Content-Type"],
)

app.include_router(auth.router)
app.include_router(books.router)
