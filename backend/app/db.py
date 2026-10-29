import os
from collections.abc import Iterator

from sqlalchemy import inspect
from sqlmodel import Session, SQLModel, create_engine

# SQLite file next to where the server is started. Set DATABASE_URL to use another
# database, e.g. postgresql+psycopg://user:pass@localhost/books.
DATABASE_URL = os.getenv("DATABASE_URL", "sqlite:///./books.db")

# SQLite connections are bound to one thread by default; FastAPI runs sync
# endpoints in a thread pool, so allow sharing (each request still gets its own session).
connect_args = {"check_same_thread": False} if DATABASE_URL.startswith("sqlite") else {}
engine = create_engine(DATABASE_URL, connect_args=connect_args)


def create_db_and_tables() -> None:
    _check_schema_is_current()
    SQLModel.metadata.create_all(engine)


def _check_schema_is_current() -> None:
    """create_all only creates missing tables; it never adds columns to existing ones.
    A database from before user accounts has a book table without owner_id, and every
    request would fail with a confusing SQL error, so stop with a clear one instead."""
    inspector = inspect(engine)
    if not inspector.has_table("book"):
        return
    columns = {column["name"] for column in inspector.get_columns("book")}
    if "owner_id" not in columns:
        raise RuntimeError(
            "This database was created before user accounts existed: the book table "
            "has no owner_id column. Stop the server, delete books.db (or point "
            "DATABASE_URL at a new database) and start it again."
        )


def get_session() -> Iterator[Session]:
    """FastAPI dependency: one database session per request."""
    with Session(engine) as session:
        yield session
