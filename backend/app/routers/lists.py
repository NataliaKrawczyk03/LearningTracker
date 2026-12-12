from fastapi import APIRouter, HTTPException, Response, status
from sqlmodel import Session, select

from app.clock import WARSAW
from app.models import TaskList
from app.schemas import ListIn, ListOut, ListUpdate
from app.security import CurrentUser, SessionDep

router = APIRouter(prefix="/api/lists", tags=["lists"])

LIST_NOT_FOUND = "List not found."


def get_own_list(session: Session, user_id: int, list_id: int) -> TaskList:
    """Someone else's list looks the same as a missing one (404, not 403)."""
    task_list = session.exec(
        select(TaskList).where(TaskList.id == list_id, TaskList.user_id == user_id)
    ).first()
    if task_list is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, LIST_NOT_FOUND)
    return task_list


def list_out(task_list: TaskList) -> ListOut:
    return ListOut(
        id=task_list.id,
        title=task_list.title,
        description=task_list.description,
        created_at=task_list.created_at.astimezone(WARSAW).date(),
    )


@router.post("", status_code=status.HTTP_201_CREATED, summary="Create a list")
def create_list(data: ListIn, user: CurrentUser, session: SessionDep) -> ListOut:
    task_list = TaskList(user_id=user.id, **data.model_dump())
    session.add(task_list)
    session.commit()
    session.refresh(task_list)
    return list_out(task_list)


@router.get("", summary="All lists of the current user, newest first")
def list_lists(user: CurrentUser, session: SessionDep) -> list[ListOut]:
    lists = session.exec(
        select(TaskList)
        .where(TaskList.user_id == user.id)
        .order_by(TaskList.created_at.desc(), TaskList.id.desc())
    ).all()
    return [list_out(task_list) for task_list in lists]


@router.get("/{list_id}", summary="List details")
def get_list(list_id: int, user: CurrentUser, session: SessionDep) -> ListOut:
    return list_out(get_own_list(session, user.id, list_id))


@router.patch("/{list_id}", summary="Edit a list")
def update_list(list_id: int, data: ListUpdate, user: CurrentUser, session: SessionDep) -> ListOut:
    task_list = get_own_list(session, user.id, list_id)
    for field, value in data.model_dump(exclude_unset=True).items():
        setattr(task_list, field, value)
    session.add(task_list)
    session.commit()
    session.refresh(task_list)
    return list_out(task_list)


@router.delete(
    "/{list_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Delete a list (its tasks stay, without a list)",
)
def delete_list(list_id: int, user: CurrentUser, session: SessionDep) -> Response:
    session.delete(get_own_list(session, user.id, list_id))  # tasks: ON DELETE SET NULL
    session.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)
