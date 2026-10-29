"""Accounts and logins.

A login creates a row in the session table and sends its random token back in an
HttpOnly cookie. JavaScript can't read that cookie, so a script injected into the
page can't steal it; the browser simply sends it with every request to the API.
"""

import hashlib
import os
import secrets
from datetime import timedelta
from typing import Annotated

from fastapi import APIRouter, Cookie, Depends, HTTPException, Response, status
from pwdlib import PasswordHash
from sqlalchemy.exc import IntegrityError
from sqlmodel import Session, select

from .db import get_session
from .models import Credentials, User, UserCreate, UserPublic, UserSession, utcnow

router = APIRouter(prefix="/auth", tags=["auth"])

SessionDep = Annotated[Session, Depends(get_session)]

SESSION_COOKIE = "session"
SESSION_LIFETIME = timedelta(days=14)
# Browsers only send a Secure cookie over HTTPS, so this is off for local development
# on http://localhost. Set COOKIE_SECURE=true wherever the app is served over HTTPS.
COOKIE_SECURE = os.getenv("COOKIE_SECURE", "false").lower() in ("1", "true", "yes")

# Argon2 with pwdlib's recommended settings. The tests swap in a faster one.
password_hasher = PasswordHash.recommended()
# Checked when nobody has the email, so a login takes about as long whether or not
# the account exists, and the timing doesn't reveal which emails are registered.
_DUMMY_HASH = password_hasher.hash(secrets.token_urlsafe(16))

SessionCookie = Annotated[str | None, Cookie(alias=SESSION_COOKIE)]

NOT_LOGGED_IN = "Not logged in."
BAD_CREDENTIALS = "Incorrect email or password."


def hash_token(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()


def _find_session(db: Session, token: str | None) -> UserSession | None:
    if not token:
        return None
    return db.exec(select(UserSession).where(UserSession.token_hash == hash_token(token))).first()


def _start_session(db: Session, response: Response, user: User) -> None:
    token = secrets.token_urlsafe(32)
    db.add(
        UserSession(
            token_hash=hash_token(token),
            user_id=user.id,
            expires_at=utcnow() + SESSION_LIFETIME,
        )
    )
    db.commit()
    response.set_cookie(
        SESSION_COOKIE,
        token,
        max_age=int(SESSION_LIFETIME.total_seconds()),
        path="/",
        httponly=True,
        # Not sent with requests that other sites start (form posts, fetch, images),
        # which protects against cross-site request forgery.
        samesite="lax",
        secure=COOKIE_SECURE,
    )


def get_current_user(db: SessionDep, session_token: SessionCookie = None) -> User:
    """FastAPI dependency: the logged-in user, or 401 if the cookie is missing,
    unknown or expired."""
    user_session = _find_session(db, session_token)
    if user_session is not None and user_session.expires_at > utcnow():
        user = db.get(User, user_session.user_id)
        if user is not None:
            return user
    raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail=NOT_LOGGED_IN)


CurrentUser = Annotated[User, Depends(get_current_user)]


@router.post("/register", response_model=UserPublic, status_code=status.HTTP_201_CREATED)
def register(credentials: UserCreate, response: Response, db: SessionDep) -> User:
    """Create an account and log in to it."""
    user = User(
        email=credentials.email,
        password_hash=password_hasher.hash(credentials.password),
    )
    db.add(user)
    try:
        db.commit()
    except IntegrityError:  # the email column is unique
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with this email already exists.",
        ) from None
    db.refresh(user)
    _start_session(db, response, user)
    return user


@router.post("/login", response_model=UserPublic)
def login(credentials: Credentials, response: Response, db: SessionDep) -> User:
    user = db.exec(select(User).where(User.email == credentials.email)).first()
    password_ok = password_hasher.verify(
        credentials.password, user.password_hash if user else _DUMMY_HASH
    )
    # Same answer for an unknown email and a wrong password.
    if user is None or not password_ok:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail=BAD_CREDENTIALS)

    # Housekeeping: forget this user's expired logins.
    expired = db.exec(
        select(UserSession).where(
            UserSession.user_id == user.id, UserSession.expires_at <= utcnow()
        )
    ).all()
    for old_session in expired:
        db.delete(old_session)

    _start_session(db, response, user)
    return user


@router.post("/logout", status_code=status.HTTP_204_NO_CONTENT)
def logout(response: Response, db: SessionDep, session_token: SessionCookie = None) -> None:
    """End this login. Safe to call when not logged in."""
    user_session = _find_session(db, session_token)
    if user_session is not None:
        db.delete(user_session)
        db.commit()
    response.delete_cookie(
        SESSION_COOKIE, path="/", httponly=True, samesite="lax", secure=COOKIE_SECURE
    )


@router.get("/me", response_model=UserPublic)
def read_me(user: CurrentUser) -> User:
    """The logged-in user. The frontend calls this on start to see if it is logged in."""
    return user
