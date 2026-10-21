import os
from collections.abc import Iterator

from sqlmodel import Session, SQLModel, create_engine

# SQLite file next to where the server is started. Set DATABASE_URL to use another
# database, e.g. postgresql+psycopg://user:pass@localhost/books.
DATABASE_URL = os.getenv("DATABASE_URL", "sqlite:///./books.db")

# SQLite connections are bound to one thread by default; FastAPI runs sync
# endpoints in a thread pool, so allow sharing (each request still gets its own session).
connect_args = {"check_same_thread": False} if DATABASE_URL.startswith("sqlite") else {}
engine = create_engine(DATABASE_URL, connect_args=connect_args)


def create_db_and_tables() -> None:
    SQLModel.metadata.create_all(engine)


def get_session() -> Iterator[Session]:
    """FastAPI dependency: one database session per request."""
    with Session(engine) as session:
        yield session
