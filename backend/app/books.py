from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, status
from sqlmodel import Session, select

from .db import get_session
from .models import Book, BookCreate, BookPatch, BookPublic

router = APIRouter(prefix="/books", tags=["books"])

SessionDep = Annotated[Session, Depends(get_session)]


def get_book_or_404(session: Session, book_id: int) -> Book:
    book = session.get(Book, book_id)
    if book is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Book not found")
    return book


@router.get("", response_model=list[BookPublic])
def list_books(session: SessionDep) -> list[Book]:
    """All books, oldest first (the order they were added)."""
    return list(session.exec(select(Book).order_by(Book.id)).all())


@router.get("/{book_id}", response_model=BookPublic)
def read_book(book_id: int, session: SessionDep) -> Book:
    return get_book_or_404(session, book_id)


@router.post("", response_model=BookPublic, status_code=status.HTTP_201_CREATED)
def create_book(book: BookCreate, session: SessionDep) -> Book:
    db_book = Book.model_validate(book)
    session.add(db_book)
    session.commit()
    session.refresh(db_book)
    return db_book


@router.put("/{book_id}", response_model=BookPublic)
def replace_book(book_id: int, book: BookCreate, session: SessionDep) -> Book:
    """Replace all fields of a book."""
    db_book = get_book_or_404(session, book_id)
    db_book.sqlmodel_update(book.model_dump())
    session.add(db_book)
    session.commit()
    session.refresh(db_book)
    return db_book


@router.patch("/{book_id}", response_model=BookPublic)
def update_book(book_id: int, changes: BookPatch, session: SessionDep) -> Book:
    """Change only the fields sent in the request."""
    db_book = get_book_or_404(session, book_id)
    db_book.sqlmodel_update(changes.model_dump(exclude_unset=True))
    session.add(db_book)
    session.commit()
    session.refresh(db_book)
    return db_book


@router.delete("/{book_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_book(book_id: int, session: SessionDep) -> None:
    session.delete(get_book_or_404(session, book_id))
    session.commit()
