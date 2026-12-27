from datetime import UTC, date, datetime
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from sqlmodel import Session, select

from app.clock import WARSAW, get_today
from app.models import Task, TaskStatus
from app.routers.lists import get_own_list
from app.schemas import TaskIn, TaskOut, TaskUpdate, TimeIn
from app.security import CurrentUser, SessionDep
from app.study import add_study_minutes

router = APIRouter(prefix="/api/tasks", tags=["tasks"])

Today = Annotated[date, Depends(get_today)]

TASK_NOT_FOUND = "Task not found."


def task_out(task: Task) -> TaskOut:
    return TaskOut(
        id=task.id,
        list_id=task.list_id,
        title=task.title,
        planned_minutes=task.planned_minutes,
        spent_minutes=task.spent_minutes,
        # Plain difference, so overtime shows up as a negative number.
        remaining_minutes=task.planned_minutes - task.spent_minutes,
        status=task.status,
        completed_at=(
            task.completed_at.astimezone(WARSAW).replace(microsecond=0)
            if task.completed_at
            else None
        ),
        created_at=task.created_at.astimezone(WARSAW).date(),
    )


def _get_own_task(session: Session, user_id: int, task_id: int) -> Task:
    task = session.exec(select(Task).where(Task.id == task_id, Task.user_id == user_id)).first()
    if task is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, TASK_NOT_FOUND)
    return task


def _save(session: Session, task: Task) -> TaskOut:
    session.add(task)
    session.commit()
    session.refresh(task)
    return task_out(task)


@router.post("", status_code=status.HTTP_201_CREATED, summary="Create a task")
def create_task(data: TaskIn, user: CurrentUser, session: SessionDep) -> TaskOut:
    if data.list_id is not None:
        get_own_list(session, user.id, data.list_id)
    return _save(session, Task(user_id=user.id, **data.model_dump()))


@router.get("", summary="Tasks of the current user (filters: status, list_id, no_list)")
def list_tasks(
    user: CurrentUser,
    session: SessionDep,
    task_status: Annotated[TaskStatus | None, Query(alias="status")] = None,
    list_id: int | None = None,
    no_list: bool = False,
) -> list[TaskOut]:
    if list_id is not None and no_list:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "list_id and no_list cannot be combined.")
    query = select(Task).where(Task.user_id == user.id)
    if task_status is not None:
        query = query.where(Task.status == task_status)
    if list_id is not None:
        query = query.where(Task.list_id == list_id)
    if no_list:
        query = query.where(Task.list_id.is_(None))
    tasks = session.exec(query.order_by(Task.created_at.desc(), Task.id.desc())).all()
    return [task_out(task) for task in tasks]


@router.get("/{task_id}", summary="Task details")
def get_task(task_id: int, user: CurrentUser, session: SessionDep) -> TaskOut:
    return task_out(_get_own_task(session, user.id, task_id))


@router.patch("/{task_id}", summary="Edit a task (title, list, planned minutes, status)")
def update_task(task_id: int, data: TaskUpdate, user: CurrentUser, session: SessionDep) -> TaskOut:
    task = _get_own_task(session, user.id, task_id)
    changes = data.model_dump(exclude_unset=True)
    if changes.get("status") == TaskStatus.done:
        raise HTTPException(
            status.HTTP_400_BAD_REQUEST, "Use the complete endpoint to set status to done."
        )
    if changes.get("list_id") is not None:
        get_own_list(session, user.id, changes["list_id"])
    for field, value in changes.items():
        setattr(task, field, value)
    if "status" in changes:
        # Moving a done task back to todo/in_progress reopens it.
        task.completed_at = None
    return _save(session, task)


@router.post("/{task_id}/time", summary="Add study time (also records today as a study day)")
def add_time(
    task_id: int, data: TimeIn, user: CurrentUser, session: SessionDep, today: Today
) -> TaskOut:
    task = _get_own_task(session, user.id, task_id)
    if task.status == TaskStatus.done:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Cannot add time to a completed task.")
    task.spent_minutes += data.minutes
    if task.status == TaskStatus.todo:
        task.status = TaskStatus.in_progress
    add_study_minutes(session, user.id, today, data.minutes)
    return _save(session, task)


@router.post("/{task_id}/complete", summary="Complete a task")
def complete_task(task_id: int, user: CurrentUser, session: SessionDep) -> TaskOut:
    task = _get_own_task(session, user.id, task_id)
    if task.status == TaskStatus.done:
        raise HTTPException(status.HTTP_409_CONFLICT, "Task is already completed.")
    task.status = TaskStatus.done
    task.completed_at = datetime.now(UTC)
    return _save(session, task)


@router.delete("/{task_id}", status_code=status.HTTP_204_NO_CONTENT, summary="Delete a task")
def delete_task(task_id: int, user: CurrentUser, session: SessionDep) -> Response:
    session.delete(_get_own_task(session, user.id, task_id))
    session.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)
