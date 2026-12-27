from datetime import date
from typing import Annotated

from fastapi import APIRouter, HTTPException, Query, Response, status
from fastapi.exceptions import RequestValidationError
from sqlmodel import Session, select

from app.clock import Today
from app.models import Entry
from app.routers.goals import find_own_goal
from app.schemas import EntryIn, EntryOut
from app.security import CurrentUser, SessionDep

router = APIRouter(prefix="/api/entries", tags=["entries"])

ENTRY_NOT_FOUND = "Entry not found."
GOAL_DOES_NOT_EXIST = "This goal does not exist."
WRONG_DATES = "Provide either date or both from and to."
WRONG_RANGE = "from cannot be later than to."


def _get_own_entry(session: Session, user_id: int, entry_id: int) -> Entry:
    entry = session.exec(
        select(Entry).where(Entry.id == entry_id, Entry.user_id == user_id)
    ).first()
    if entry is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, ENTRY_NOT_FOUND)
    return entry


def _check_entry(session: Session, user_id: int, data: EntryIn, today: date) -> None:
    if data.entry_date > today:
        # Same 422 shape as schema errors, so the frontend shows it under the field.
        raise RequestValidationError(
            [
                {
                    "type": "date_in_future",
                    "loc": ("body", "entry_date"),
                    "msg": "Date cannot be in the future.",
                    "input": data.entry_date.isoformat(),
                }
            ]
        )
    if find_own_goal(session, user_id, data.goal_id) is None:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, GOAL_DOES_NOT_EXIST)


def _save(session: Session, entry: Entry) -> EntryOut:
    session.add(entry)
    session.commit()
    session.refresh(entry)
    return _entry_out(entry)


def _entry_out(entry: Entry) -> EntryOut:
    return EntryOut(**entry.model_dump(exclude={"user_id"}))


@router.get("", summary="Entries from one day (date) or a range (from, to), oldest first")
def list_entries(
    user: CurrentUser,
    session: SessionDep,
    day: Annotated[date | None, Query(alias="date")] = None,
    date_from: Annotated[date | None, Query(alias="from")] = None,
    date_to: Annotated[date | None, Query(alias="to")] = None,
    goal_id: int | None = None,
) -> list[EntryOut]:
    if day is not None and date_from is None and date_to is None:
        date_from = date_to = day
    elif day is not None or date_from is None or date_to is None:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, WRONG_DATES)
    if date_from > date_to:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, WRONG_RANGE)

    query = select(Entry).where(
        Entry.user_id == user.id, Entry.entry_date >= date_from, Entry.entry_date <= date_to
    )
    if goal_id is not None:
        query = query.where(Entry.goal_id == goal_id)
    entries = session.exec(query.order_by(Entry.entry_date, Entry.id)).all()
    return [_entry_out(entry) for entry in entries]


@router.post("", status_code=status.HTTP_201_CREATED, summary="Create an entry")
def create_entry(data: EntryIn, user: CurrentUser, session: SessionDep, today: Today) -> EntryOut:
    _check_entry(session, user.id, data, today)
    return _save(session, Entry(user_id=user.id, **data.model_dump()))


@router.get("/{entry_id}", summary="Entry details")
def get_entry(entry_id: int, user: CurrentUser, session: SessionDep) -> EntryOut:
    return _entry_out(_get_own_entry(session, user.id, entry_id))


@router.put("/{entry_id}", summary="Replace an entry")
def update_entry(
    entry_id: int, data: EntryIn, user: CurrentUser, session: SessionDep, today: Today
) -> EntryOut:
    entry = _get_own_entry(session, user.id, entry_id)
    _check_entry(session, user.id, data, today)
    for field, value in data.model_dump().items():
        setattr(entry, field, value)
    return _save(session, entry)


@router.delete("/{entry_id}", status_code=status.HTTP_204_NO_CONTENT, summary="Delete an entry")
def delete_entry(entry_id: int, user: CurrentUser, session: SessionDep) -> Response:
    session.delete(_get_own_entry(session, user.id, entry_id))
    session.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)
