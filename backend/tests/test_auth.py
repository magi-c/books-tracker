from collections.abc import Callable
from datetime import timedelta
from typing import Any

import pytest
from fastapi.testclient import TestClient
from sqlmodel import Session, select

from app.auth import hash_token
from app.models import User, UserSession, utcnow

from .helpers import DUNE, PASSWORD, READER, register


def login(client: TestClient, email: str = READER, password: str = PASSWORD):
    return client.post("/auth/login", json={"email": email, "password": password})


def session_cookie(client: TestClient) -> str:
    token = client.cookies.get("session")
    assert token, "the client has no session cookie"
    return token


# ---- POST /auth/register


def test_register_returns_the_user_and_logs_in(anon_client: TestClient) -> None:
    user = register(anon_client)

    assert user == {"id": user["id"], "email": READER}
    assert anon_client.get("/auth/me").json() == user


def test_register_sets_an_httponly_samesite_cookie(anon_client: TestClient) -> None:
    response = anon_client.post("/auth/register", json={"email": READER, "password": PASSWORD})

    cookie = response.headers["set-cookie"].lower()
    assert cookie.startswith("session=")
    assert "httponly" in cookie
    assert "samesite=lax" in cookie
    assert "path=/" in cookie


def test_register_stores_the_email_in_lower_case(anon_client: TestClient) -> None:
    user = register(anon_client, email="  Ann.Reader@Example.COM ")

    assert user["email"] == "ann.reader@example.com"


def test_register_rejects_an_email_that_is_taken(
    client: TestClient, anon_client: TestClient
) -> None:
    response = anon_client.post(
        "/auth/register", json={"email": "READER@example.com", "password": "another password"}
    )

    assert response.status_code == 409
    assert response.json() == {"detail": "An account with this email already exists."}
    assert "set-cookie" not in response.headers


@pytest.mark.parametrize(
    "body",
    [
        {"email": "not-an-email", "password": PASSWORD},
        {"email": "", "password": PASSWORD},
        {"email": READER, "password": "7 chars"},
        {"email": READER, "password": "x" * 129},
        {"email": READER},
        {"password": PASSWORD},
    ],
)
def test_register_rejects_invalid_data(anon_client: TestClient, body: dict[str, Any]) -> None:
    response = anon_client.post("/auth/register", json=body)

    assert response.status_code == 422
    assert anon_client.get("/auth/me").status_code == 401


def test_passwords_are_stored_hashed(client: TestClient, session: Session) -> None:
    user = session.exec(select(User)).one()

    assert user.password_hash != PASSWORD
    assert user.password_hash.startswith("$argon2id$")


# ---- POST /auth/login


def test_login_sets_a_session_cookie(
    client: TestClient, make_client: Callable[[], TestClient]
) -> None:
    other_browser = make_client()

    response = login(other_browser)

    assert response.status_code == 200
    assert response.json() == client.get("/auth/me").json()
    assert other_browser.get("/auth/me").status_code == 200
    # Logging in somewhere else doesn't log out the first browser.
    assert client.get("/auth/me").status_code == 200


def test_login_ignores_email_case(client: TestClient, anon_client: TestClient) -> None:
    assert login(anon_client, email="Reader@EXAMPLE.com").status_code == 200


@pytest.mark.parametrize(
    "email, password",
    [(READER, "wrong password"), ("nobody@example.com", PASSWORD)],
    ids=["wrong password", "unknown email"],
)
def test_login_gives_the_same_error_for_wrong_password_and_unknown_email(
    client: TestClient, anon_client: TestClient, email: str, password: str
) -> None:
    response = login(anon_client, email, password)

    assert response.status_code == 401
    assert response.json() == {"detail": "Incorrect email or password."}
    assert "set-cookie" not in response.headers
    assert anon_client.get("/auth/me").status_code == 401


def test_login_forgets_the_users_expired_sessions(
    client: TestClient, anon_client: TestClient, session: Session
) -> None:
    old = session.exec(select(UserSession)).one()
    old.expires_at = utcnow() - timedelta(days=1)
    session.add(old)
    session.commit()

    login(anon_client)

    sessions = session.exec(select(UserSession)).all()
    assert len(sessions) == 1
    assert sessions[0].token_hash == hash_token(session_cookie(anon_client))


# ---- GET /auth/me


def test_me_requires_a_session(anon_client: TestClient) -> None:
    response = anon_client.get("/auth/me")

    assert response.status_code == 401
    assert response.json() == {"detail": "Not logged in."}


def test_me_rejects_an_unknown_token(anon_client: TestClient) -> None:
    response = anon_client.get("/auth/me", headers={"Cookie": "session=made-up-token"})

    assert response.status_code == 401


def test_me_rejects_an_expired_session(client: TestClient, session: Session) -> None:
    user_session = session.exec(select(UserSession)).one()
    user_session.expires_at = utcnow() - timedelta(seconds=1)
    session.add(user_session)
    session.commit()

    assert client.get("/auth/me").status_code == 401


def test_only_a_hash_of_the_session_token_is_stored(client: TestClient, session: Session) -> None:
    token = session_cookie(client)

    stored = session.exec(select(UserSession)).one()
    assert stored.token_hash == hash_token(token)
    assert stored.token_hash != token


# ---- POST /auth/logout


def test_logout_ends_the_session(client: TestClient, anon_client: TestClient) -> None:
    token = session_cookie(client)

    response = client.post("/auth/logout")

    assert response.status_code == 204
    assert "max-age=0" in response.headers["set-cookie"].lower()
    assert client.get("/auth/me").status_code == 401
    # A copy of the old cookie doesn't work either: the session is gone on the server.
    assert anon_client.get("/auth/me", headers={"Cookie": f"session={token}"}).status_code == 401


def test_logout_when_not_logged_in_is_fine(anon_client: TestClient) -> None:
    assert anon_client.post("/auth/logout").status_code == 204


# ---- the books routes need a login


@pytest.mark.parametrize(
    "method, path, body",
    [
        ("GET", "/books", None),
        ("POST", "/books", DUNE),
        ("GET", "/books/1", None),
        ("PUT", "/books/1", DUNE),
        ("PATCH", "/books/1", {"rating": 3}),
        ("DELETE", "/books/1", None),
    ],
)
def test_books_routes_require_login(
    anon_client: TestClient, method: str, path: str, body: dict[str, Any] | None
) -> None:
    response = anon_client.request(method, path, json=body)

    assert response.status_code == 401
    assert response.json() == {"detail": "Not logged in."}
