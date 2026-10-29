from typing import Any

import pytest
from fastapi.testclient import TestClient

from .helpers import DUNE, HOBBIT

# `client` is logged in (see conftest.py). Logins and keeping users' books apart are
# tested in test_auth.py and test_ownership.py.


def create(client: TestClient, book: dict[str, Any]) -> dict[str, Any]:
    response = client.post("/books", json=book)
    assert response.status_code == 201, response.text
    return response.json()


# ---- GET /books


def test_list_is_empty_at_first(client: TestClient) -> None:
    response = client.get("/books")

    assert response.status_code == 200
    assert response.json() == []


def test_list_returns_books_in_the_order_they_were_added(client: TestClient) -> None:
    dune = create(client, DUNE)
    hobbit = create(client, HOBBIT)

    assert client.get("/books").json() == [dune, hobbit]


# ---- POST /books


def test_create_returns_the_book_with_an_id(client: TestClient) -> None:
    book = create(client, DUNE)

    assert book == {**DUNE, "id": book["id"]}
    assert isinstance(book["id"], int)


def test_create_trims_whitespace(client: TestClient) -> None:
    book = create(client, {"title": "  Dune ", "author": " Frank Herbert  ", "rating": 5})

    assert book["title"] == "Dune"
    assert book["author"] == "Frank Herbert"


@pytest.mark.parametrize(
    "body",
    [
        {**DUNE, "title": ""},
        {**DUNE, "title": "   "},
        {**DUNE, "author": ""},
        {**DUNE, "title": "x" * 201},
        {**DUNE, "rating": 0},
        {**DUNE, "rating": 6},
        {**DUNE, "rating": "five"},
        {"title": "Dune", "author": "Frank Herbert"},
        {},
    ],
)
def test_create_rejects_invalid_data(client: TestClient, body: dict[str, Any]) -> None:
    response = client.post("/books", json=body)

    assert response.status_code == 422
    assert client.get("/books").json() == []


# ---- GET /books/{id}


def test_read_one_book(client: TestClient) -> None:
    book = create(client, DUNE)

    response = client.get(f"/books/{book['id']}")

    assert response.status_code == 200
    assert response.json() == book


def test_read_missing_book_returns_404(client: TestClient) -> None:
    response = client.get("/books/999")

    assert response.status_code == 404
    assert response.json() == {"detail": "Book not found"}


# ---- PUT /books/{id}


def test_put_replaces_every_field(client: TestClient) -> None:
    book = create(client, DUNE)

    response = client.put(f"/books/{book['id']}", json=HOBBIT)

    assert response.status_code == 200
    assert response.json() == {**HOBBIT, "id": book["id"]}
    assert client.get(f"/books/{book['id']}").json() == {**HOBBIT, "id": book["id"]}


def test_put_requires_every_field(client: TestClient) -> None:
    book = create(client, DUNE)

    response = client.put(f"/books/{book['id']}", json={"title": "Only a title"})

    assert response.status_code == 422
    assert client.get(f"/books/{book['id']}").json() == book


def test_put_rejects_invalid_data(client: TestClient) -> None:
    book = create(client, DUNE)

    response = client.put(f"/books/{book['id']}", json={**HOBBIT, "rating": 9})

    assert response.status_code == 422
    assert client.get(f"/books/{book['id']}").json() == book


def test_put_missing_book_returns_404(client: TestClient) -> None:
    assert client.put("/books/999", json=HOBBIT).status_code == 404


# ---- PATCH /books/{id}


def test_patch_changes_only_the_fields_sent(client: TestClient) -> None:
    book = create(client, DUNE)

    response = client.patch(f"/books/{book['id']}", json={"rating": 3})

    assert response.status_code == 200
    assert response.json() == {**book, "rating": 3}


def test_patch_can_change_several_fields(client: TestClient) -> None:
    book = create(client, DUNE)

    response = client.patch(
        f"/books/{book['id']}", json={"title": " Dune Messiah ", "author": "F. Herbert"}
    )

    assert response.json() == {**book, "title": "Dune Messiah", "author": "F. Herbert"}


def test_patch_with_empty_body_changes_nothing(client: TestClient) -> None:
    book = create(client, DUNE)

    response = client.patch(f"/books/{book['id']}", json={})

    assert response.status_code == 200
    assert response.json() == book


@pytest.mark.parametrize(
    "body",
    [{"title": ""}, {"title": "  "}, {"rating": 7}, {"title": None}, {"rating": None}],
)
def test_patch_rejects_invalid_data(client: TestClient, body: dict[str, Any]) -> None:
    book = create(client, DUNE)

    response = client.patch(f"/books/{book['id']}", json=body)

    assert response.status_code == 422
    assert client.get(f"/books/{book['id']}").json() == book


def test_patch_missing_book_returns_404(client: TestClient) -> None:
    assert client.patch("/books/999", json={"rating": 3}).status_code == 404


# ---- DELETE /books/{id}


def test_delete_removes_the_book(client: TestClient) -> None:
    dune = create(client, DUNE)
    hobbit = create(client, HOBBIT)

    response = client.delete(f"/books/{dune['id']}")

    assert response.status_code == 204
    assert response.content == b""
    assert client.get("/books").json() == [hobbit]
    assert client.get(f"/books/{dune['id']}").status_code == 404


def test_delete_missing_book_returns_404(client: TestClient) -> None:
    assert client.delete("/books/999").status_code == 404


# ---- CORS


def test_cors_allows_the_vite_dev_server(client: TestClient) -> None:
    response = client.options(
        "/books",
        headers={
            "Origin": "http://localhost:5173",
            "Access-Control-Request-Method": "PUT",
            "Access-Control-Request-Headers": "content-type",
        },
    )

    assert response.status_code == 200
    assert response.headers["access-control-allow-origin"] == "http://localhost:5173"
    # Needed for the browser to send the session cookie on cross-origin requests.
    assert response.headers["access-control-allow-credentials"] == "true"
