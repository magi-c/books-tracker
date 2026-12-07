from datetime import datetime, timezone
from typing import Any

from pydantic import EmailStr, field_validator
from sqlmodel import Field, SQLModel

TEXT_MAX_LENGTH = 200
PASSWORD_MIN_LENGTH = 8
PASSWORD_MAX_LENGTH = 128


def utcnow() -> datetime:
    """Current time in UTC. SQLModel stores datetime fields as UTC and only accepts
    timezone-aware values, and gives them back aware, so comparisons just work."""
    return datetime.now(timezone.utc)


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
    """Database table. Every book belongs to the user who added it."""

    id: int | None = Field(default=None, primary_key=True)
    # Set by the server from the logged-in user, never taken from the request body.
    owner_id: int = Field(foreign_key="user.id", index=True)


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


# ---- Users and sessions


class User(SQLModel, table=True):
    """Database table. Only a hash of the password is stored."""

    id: int | None = Field(default=None, primary_key=True)
    email: str = Field(unique=True, index=True)
    password_hash: str
    created_at: datetime = Field(default_factory=utcnow)


class UserSession(SQLModel, table=True):
    """Database table: one row per login. The cookie holds a random token; only its
    SHA-256 hash is stored, so a leaked database can't be used to log in."""

    id: int | None = Field(default=None, primary_key=True)
    token_hash: str = Field(unique=True, index=True)
    user_id: int = Field(foreign_key="user.id", index=True)
    expires_at: datetime


class Credentials(SQLModel):
    """Body of POST /auth/login."""

    email: EmailStr
    password: str = Field(min_length=1, max_length=PASSWORD_MAX_LENGTH)

    # Emails are compared in lower case, so "Ann@Example.com" and "ann@example.com"
    # are the same account.
    @field_validator("email", mode="before")
    @classmethod
    def normalize_email(cls, value: Any) -> Any:
        return value.strip().lower() if isinstance(value, str) else value


class UserCreate(Credentials):
    """Body of POST /auth/register: same as login, with a minimum password length."""

    password: str = Field(min_length=PASSWORD_MIN_LENGTH, max_length=PASSWORD_MAX_LENGTH)


class UserPublic(SQLModel):
    """What the API returns about a user (never the password hash)."""

    id: int
    email: str
