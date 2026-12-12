from fastapi import APIRouter, HTTPException, Response, status
from sqlalchemy.exc import IntegrityError
from sqlmodel import select

from app.clock import WARSAW
from app.models import User
from app.schemas import LoginIn, RegisterIn, TokenOut, UserOut, UserUpdate
from app.security import (
    CurrentUser,
    SessionDep,
    create_access_token,
    hash_password,
    verify_password,
)

auth_router = APIRouter(prefix="/api/auth", tags=["auth"])
users_router = APIRouter(prefix="/api/users", tags=["users"])

EMAIL_TAKEN = "A user with this email already exists."


def user_out(user: User) -> UserOut:
    return UserOut(
        id=user.id,
        email=user.email,
        name=user.name,
        last_name=user.last_name,
        active=user.active,
        daily_goal_minutes=user.daily_goal_minutes,
        created_at=user.created_at.astimezone(WARSAW).date(),
    )


@auth_router.post("/register", status_code=status.HTTP_201_CREATED, summary="Register")
def register(data: RegisterIn, session: SessionDep) -> UserOut:
    email = data.email.lower()
    if session.exec(select(User).where(User.email == email)).first():
        raise HTTPException(status.HTTP_409_CONFLICT, EMAIL_TAKEN)
    user = User(
        email=email,
        name=data.name,
        last_name=data.last_name,
        password_hash=hash_password(data.password),
    )
    session.add(user)
    try:
        session.commit()
    except IntegrityError:  # concurrent registration with the same email
        session.rollback()
        raise HTTPException(status.HTTP_409_CONFLICT, EMAIL_TAKEN) from None
    session.refresh(user)
    return user_out(user)


@auth_router.post("/login", summary="Log in")
def login(data: LoginIn, session: SessionDep) -> TokenOut:
    user = session.exec(select(User).where(User.email == data.email.lower())).first()
    if user is None or not verify_password(data.password, user.password_hash):
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Invalid email or password.")
    if not user.active:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Account is inactive.")
    return TokenOut(access_token=create_access_token(user.id))


@users_router.get("/me", summary="Current user")
def get_me(user: CurrentUser) -> UserOut:
    return user_out(user)


@users_router.patch("/me", summary="Update name or daily goal")
def update_me(data: UserUpdate, user: CurrentUser, session: SessionDep) -> UserOut:
    for field, value in data.model_dump(exclude_unset=True).items():
        setattr(user, field, value)
    session.add(user)
    session.commit()
    session.refresh(user)
    return user_out(user)


@users_router.delete(
    "/me", status_code=status.HTTP_204_NO_CONTENT, summary="Delete account and all its data"
)
def delete_me(user: CurrentUser, session: SessionDep) -> Response:
    session.delete(user)  # lists, tasks and study days go with it (ON DELETE CASCADE)
    session.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)
