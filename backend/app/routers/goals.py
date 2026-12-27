from fastapi import APIRouter, HTTPException, Response, status
from sqlmodel import Session, func, select

from app.models import Entry, Goal
from app.schemas import GoalIn, GoalOut
from app.security import CurrentUser, SessionDep

router = APIRouter(prefix="/api/goals", tags=["goals"])

GOAL_NOT_FOUND = "Goal not found."
GOAL_EXISTS = "A goal with this name already exists."


def find_own_goal(session: Session, user_id: int, goal_id: int) -> Goal | None:
    return session.exec(select(Goal).where(Goal.id == goal_id, Goal.user_id == user_id)).first()


def _get_own_goal(session: Session, user_id: int, goal_id: int) -> Goal:
    """Someone else's goal looks the same as a missing one (404, not 403)."""
    goal = find_own_goal(session, user_id, goal_id)
    if goal is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, GOAL_NOT_FOUND)
    return goal


def _reject_duplicate_name(
    session: Session, user_id: int, name: str, own_id: int | None = None
) -> None:
    query = select(Goal.id).where(Goal.user_id == user_id, Goal.name == name)
    if own_id is not None:
        query = query.where(Goal.id != own_id)
    if session.exec(query).first() is not None:
        raise HTTPException(status.HTTP_409_CONFLICT, GOAL_EXISTS)


def _goal_out(goal: Goal, entry_count: int) -> GoalOut:
    return GoalOut(**goal.model_dump(exclude={"user_id", "created_at"}), entry_count=entry_count)


def _count_entries(session: Session, goal_id: int) -> int:
    return session.exec(select(func.count(Entry.id)).where(Entry.goal_id == goal_id)).one()


@router.get("", summary="Goals of the current user, oldest first")
def list_goals(user: CurrentUser, session: SessionDep) -> list[GoalOut]:
    rows = session.exec(
        select(Goal, func.count(Entry.id))
        .outerjoin(Entry, Entry.goal_id == Goal.id)
        .where(Goal.user_id == user.id)
        .group_by(Goal.id)
        .order_by(Goal.id)
    ).all()
    return [_goal_out(goal, entry_count) for goal, entry_count in rows]


@router.post("", status_code=status.HTTP_201_CREATED, summary="Create a goal")
def create_goal(data: GoalIn, user: CurrentUser, session: SessionDep) -> GoalOut:
    _reject_duplicate_name(session, user.id, data.name)
    goal = Goal(user_id=user.id, **data.model_dump())
    session.add(goal)
    session.commit()
    session.refresh(goal)
    return _goal_out(goal, entry_count=0)


@router.get("/{goal_id}", summary="Goal details")
def get_goal(goal_id: int, user: CurrentUser, session: SessionDep) -> GoalOut:
    goal = _get_own_goal(session, user.id, goal_id)
    return _goal_out(goal, _count_entries(session, goal_id))


@router.put("/{goal_id}", summary="Replace a goal")
def update_goal(goal_id: int, data: GoalIn, user: CurrentUser, session: SessionDep) -> GoalOut:
    goal = _get_own_goal(session, user.id, goal_id)
    _reject_duplicate_name(session, user.id, data.name, own_id=goal_id)
    for field, value in data.model_dump().items():
        setattr(goal, field, value)
    session.add(goal)
    session.commit()
    session.refresh(goal)
    return _goal_out(goal, _count_entries(session, goal_id))


@router.delete(
    "/{goal_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Delete a goal together with its entries",
)
def delete_goal(goal_id: int, user: CurrentUser, session: SessionDep) -> Response:
    session.delete(_get_own_goal(session, user.id, goal_id))  # entries: ON DELETE CASCADE
    session.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)
