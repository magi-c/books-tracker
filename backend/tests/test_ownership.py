"""Each user only sees and changes their own books."""

from collections.abc import Callable
from typing import Any

import pytest
from fastapi.testclient import TestClient

from .helpers import DUNE, HOBBIT, create_book, register


@pytest.fixture
def other_client(make_client: Callable[[], TestClient]) -> TestClient:
    """A second user, logged in in their own "browser"."""
    client = make_client()
    register(client, email="other@example.com")
    return client


def test_each_user_lists_only_their_own_books(
    client: TestClient, other_client: TestClient
) -> None:
    mine = create_book(client, DUNE)
    theirs = create_book(other_client, HOBBIT)

    assert client.get("/books").json() == [mine]
    assert other_client.get("/books").json() == [theirs]


@pytest.mark.parametrize(
    "method, body",
    [("GET", None), ("PUT", HOBBIT), ("PATCH", {"rating": 1}), ("DELETE", None)],
)
def test_another_users_book_looks_like_it_does_not_exist(
    client: TestClient, other_client: TestClient, method: str, body: dict[str, Any] | None
) -> None:
    book = create_book(client, DUNE)

    response = other_client.request(method, f"/books/{book['id']}", json=body)

    # 404, not 403: the response doesn't reveal that the id exists.
    assert response.status_code == 404
    assert response.json() == {"detail": "Book not found"}
    assert client.get(f"/books/{book['id']}").json() == book


def test_owner_cannot_be_chosen_in_the_request_body(
    client: TestClient, other_client: TestClient
) -> None:
    other_id = other_client.get("/auth/me").json()["id"]

    book = create_book(client, {**DUNE, "owner_id": other_id})

    assert "owner_id" not in book
    assert client.get("/books").json() == [book]
    assert other_client.get("/books").json() == []
