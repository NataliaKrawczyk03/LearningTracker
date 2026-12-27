from datetime import date

import pytest
from sqlalchemy.exc import IntegrityError
from sqlmodel import select

from app.models import StudyDay, Task, TaskList, User


@pytest.fixture
def user(session):
    user = User(email="ola@example.com", name="Ola", last_name="Test", password_hash="x")
    session.add(user)
    session.commit()
    return user


def _rejected(session, obj):
    session.add(obj)
    with pytest.raises(IntegrityError):
        session.commit()
    session.rollback()


def test_defaults(session, user):
    task = Task(user_id=user.id, title="Chapter 3")
    session.add(task)
    session.commit()
    session.refresh(user)
    assert user.active is True
    assert user.daily_goal_minutes == 60
    assert (task.status, task.planned_minutes, task.spent_minutes) == ("todo", 0, 0)


def test_deleting_list_keeps_its_tasks(session, user):
    task_list = TaskList(user_id=user.id, title="English")
    session.add(task_list)
    session.commit()
    task = Task(user_id=user.id, list_id=task_list.id, title="Vocabulary")
    session.add(task)
    session.commit()

    session.delete(task_list)
    session.commit()
    session.refresh(task)
    assert task.list_id is None


def test_deleting_user_deletes_everything(session, user):
    task_list = TaskList(user_id=user.id, title="English")
    session.add(task_list)
    session.commit()
    session.add_all(
        [
            Task(user_id=user.id, list_id=task_list.id, title="Vocabulary"),
            StudyDay(user_id=user.id, study_date=date(2026, 11, 7), minutes=30),
        ]
    )
    session.commit()

    session.delete(user)
    session.commit()
    for model in (TaskList, Task, StudyDay):
        assert session.exec(select(model)).all() == []


def test_email_is_unique(session, user):
    _rejected(session, User(email="ola@example.com", name="A", last_name="B", password_hash="y"))


def test_one_study_day_per_user_and_date(session, user):
    session.add(StudyDay(user_id=user.id, study_date=date(2026, 11, 7)))
    session.commit()
    _rejected(session, StudyDay(user_id=user.id, study_date=date(2026, 11, 7)))


@pytest.mark.parametrize(
    "fields",
    [{"status": "zle"}, {"planned_minutes": -1}, {"spent_minutes": -1}],
)
def test_task_checks(session, user, fields):
    _rejected(session, Task(user_id=user.id, title="X", **fields))


def test_study_minutes_and_daily_goal_checks(session, user):
    _rejected(session, StudyDay(user_id=user.id, study_date=date(2026, 11, 7), minutes=-5))
    user.daily_goal_minutes = 0
    _rejected(session, user)


def test_task_needs_existing_user(session):
    _rejected(session, Task(user_id=999, title="X"))
