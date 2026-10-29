from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, status
from sqlmodel import Session, select

from .auth import CurrentUser
from .db import get_session
from .models import Book, BookCreate, BookPatch, BookPublic, User

router = APIRouter(prefix="/books", tags=["books"])

SessionDep = Annotated[Session, Depends(get_session)]


def get_book_or_404(session: Session, book_id: int, user: User) -> Book:
    """The user's own book. Someone else's book gets the same 404 as a missing one,
    so the response doesn't reveal which ids exist."""
    book = session.get(Book, book_id)
    if book is None or book.owner_id != user.id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Book not found")
    return book


@router.get("", response_model=list[BookPublic])
def list_books(session: SessionDep, user: CurrentUser) -> list[Book]:
    """The logged-in user's books, oldest first (the order they were added)."""
    statement = select(Book).where(Book.owner_id == user.id).order_by(Book.id)
    return list(session.exec(statement).all())


@router.get("/{book_id}", response_model=BookPublic)
def read_book(book_id: int, session: SessionDep, user: CurrentUser) -> Book:
    return get_book_or_404(session, book_id, user)


@router.post("", response_model=BookPublic, status_code=status.HTTP_201_CREATED)
def create_book(book: BookCreate, session: SessionDep, user: CurrentUser) -> Book:
    db_book = Book.model_validate(book, update={"owner_id": user.id})
    session.add(db_book)
    session.commit()
    session.refresh(db_book)
    return db_book


@router.put("/{book_id}", response_model=BookPublic)
def replace_book(
    book_id: int, book: BookCreate, session: SessionDep, user: CurrentUser
) -> Book:
    """Replace all fields of a book."""
    db_book = get_book_or_404(session, book_id, user)
    db_book.sqlmodel_update(book.model_dump())
    session.add(db_book)
    session.commit()
    session.refresh(db_book)
    return db_book


@router.patch("/{book_id}", response_model=BookPublic)
def update_book(
    book_id: int, changes: BookPatch, session: SessionDep, user: CurrentUser
) -> Book:
    """Change only the fields sent in the request."""
    db_book = get_book_or_404(session, book_id, user)
    db_book.sqlmodel_update(changes.model_dump(exclude_unset=True))
    session.add(db_book)
    session.commit()
    session.refresh(db_book)
    return db_book


@router.delete("/{book_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_book(book_id: int, session: SessionDep, user: CurrentUser) -> None:
    session.delete(get_book_or_404(session, book_id, user))
    session.commit()
