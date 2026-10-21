from typing import Any

from pydantic import field_validator
from sqlmodel import Field, SQLModel

TEXT_MAX_LENGTH = 200


def _strip(value: Any) -> Any:
    return value.strip() if isinstance(value, str) else value


class BookBase(SQLModel):
    """Fields shared by every book model. Same rules as the frontend form."""

    title: str = Field(min_length=1, max_length=TEXT_MAX_LENGTH)
    author: str = Field(min_length=1, max_length=TEXT_MAX_LENGTH)
    rating: int = Field(ge=1, le=5)

    # Runs before the length check, so "   " is rejected as empty.
    @field_validator("title", "author", mode="before")
    @classmethod
    def strip_text(cls, value: Any) -> Any:
        return _strip(value)


class Book(BookBase, table=True):
    """Database table."""

    id: int | None = Field(default=None, primary_key=True)


class BookCreate(BookBase):
    """Body of POST /books and PUT /books/{id}: every field is required."""


class BookPublic(BookBase):
    """What the API returns."""

    id: int


class BookPatch(SQLModel):
    """Body of PATCH /books/{id}: send only the fields you want to change."""

    title: str | None = Field(default=None, min_length=1, max_length=TEXT_MAX_LENGTH)
    author: str | None = Field(default=None, min_length=1, max_length=TEXT_MAX_LENGTH)
    rating: int | None = Field(default=None, ge=1, le=5)

    # Only runs for fields present in the request, so an omitted field is fine,
    # but an explicit null would wipe a required column and is rejected.
    @field_validator("title", "author", "rating", mode="before")
    @classmethod
    def reject_null_and_strip(cls, value: Any) -> Any:
        if value is None:
            raise ValueError("may not be null; omit the field to leave it unchanged")
        return _strip(value)
