from typing import Any

from fastapi.testclient import TestClient

PASSWORD = "correct horse battery"
READER = "reader@example.com"

DUNE = {"title": "Dune", "author": "Frank Herbert", "rating": 5}
HOBBIT = {"title": "The Hobbit", "author": "J. R. R. Tolkien", "rating": 4}


def register(client: TestClient, email: str = READER, password: str = PASSWORD) -> dict[str, Any]:
    """Creates an account; the client is then logged in to it (it keeps the cookie)."""
    response = client.post("/auth/register", json={"email": email, "password": password})
    assert response.status_code == 201, response.text
    return response.json()


def create_book(client: TestClient, book: dict[str, Any]) -> dict[str, Any]:
    response = client.post("/books", json=book)
    assert response.status_code == 201, response.text
    return response.json()
