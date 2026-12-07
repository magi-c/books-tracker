from collections.abc import Callable, Iterator

import pytest
from fastapi.testclient import TestClient
from pwdlib import PasswordHash
from pwdlib.hashers.argon2 import Argon2Hasher
from sqlmodel import Session, SQLModel, create_engine
from sqlmodel.pool import StaticPool

from app import auth
from app.db import get_session
from app.main import app

from .helpers import register


@pytest.fixture(autouse=True)
def fast_password_hashing(monkeypatch: pytest.MonkeyPatch) -> None:
    # The recommended Argon2 settings are slow on purpose, to make guessing passwords
    # expensive. Cheap settings keep the tests fast; hashing works the same way.
    fast = PasswordHash((Argon2Hasher(time_cost=1, memory_cost=8, parallelism=1),))
    monkeypatch.setattr(auth, "password_hasher", fast)


@pytest.fixture
def session() -> Iterator[Session]:
    # Fresh in-memory database per test. StaticPool keeps one connection so the
    # tables created here are visible to the requests made by the client.
    engine = create_engine(
        "sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool
    )
    SQLModel.metadata.create_all(engine)
    with Session(engine) as session:
        yield session


@pytest.fixture
def make_client(session: Session) -> Iterator[Callable[[], TestClient]]:
    """Makes clients that share the test database. Each keeps its own cookies, like
    separate browsers, so each can be logged in as a different user."""
    app.dependency_overrides[get_session] = lambda: session
    # Not used as a context manager, so the app's startup (which creates the
    # books.db file) doesn't run during tests.
    yield lambda: TestClient(app)
    app.dependency_overrides.clear()


@pytest.fixture
def anon_client(make_client: Callable[[], TestClient]) -> TestClient:
    """Not logged in."""
    return make_client()


@pytest.fixture
def client(make_client: Callable[[], TestClient]) -> TestClient:
    """Logged in as reader@example.com."""
    client = make_client()
    register(client)
    return client
