import pytest
from conftest import TODAY, login_header
from sqlmodel import select

from app.models import StudyDay


def _create(client, title="Read chapter 3", **fields):
    response = client.post("/api/tasks", json={"title": title} | fields)
    assert response.status_code == 201, response.text
    return response.json()


def _list(client, title="C++ programming"):
    return client.post("/api/lists", json={"title": title}).json()


def test_create_task_defaults(auth_client):
    task = _create(auth_client, planned_minutes=45)
    assert task["status"] == "todo"
    assert task["spent_minutes"] == 0
    assert task["remaining_minutes"] == 45
    assert task["list_id"] is None
    assert task["completed_at"] is None


def test_create_task_in_list(auth_client):
    task_list = _list(auth_client)
    assert _create(auth_client, list_id=task_list["id"])["list_id"] == task_list["id"]


def test_create_task_in_missing_list_404(auth_client):
    response = auth_client.post("/api/tasks", json={"title": "X", "list_id": 999})
    assert response.status_code == 404
    assert response.json() == {"detail": "List not found."}


@pytest.mark.parametrize("body", [{}, {"title": ""}, {"title": "X", "planned_minutes": -1}])
def test_create_task_validation_422(auth_client, body):
    assert auth_client.post("/api/tasks", json=body).status_code == 422


def test_filters(auth_client):
    task_list = _list(auth_client)
    in_list = _create(auth_client, "A", list_id=task_list["id"])
    _create(auth_client, "B")
    auth_client.post(f"/api/tasks/{in_list['id']}/complete")

    def titles(**params):
        return {task["title"] for task in auth_client.get("/api/tasks", params=params).json()}

    assert titles() == {"A", "B"}
    assert titles(list_id=task_list["id"]) == {"A"}
    assert titles(no_list=True) == {"B"}
    assert titles(status="done") == {"A"}
    assert titles(status="todo") == {"B"}


def test_list_id_and_no_list_together_400(auth_client):
    response = auth_client.get("/api/tasks", params={"list_id": 1, "no_list": True})
    assert response.status_code == 400
    assert response.json() == {"detail": "list_id and no_list cannot be combined."}


def test_unknown_status_filter_422(auth_client):
    assert auth_client.get("/api/tasks", params={"status": "zle"}).status_code == 422


def test_patch_task(auth_client):
    task_list = _list(auth_client)
    task = _create(auth_client, list_id=task_list["id"], planned_minutes=45)
    url = f"/api/tasks/{task['id']}"

    edited = auth_client.patch(url, json={"title": "Read chapters 3 and 4", "planned_minutes": 90})
    assert edited.json()["title"] == "Read chapters 3 and 4"
    assert edited.json()["list_id"] == task_list["id"]

    detached = auth_client.patch(url, json={"list_id": None}).json()
    assert detached["list_id"] is None


def test_patch_cannot_set_done(auth_client):
    task = _create(auth_client)
    response = auth_client.patch(f"/api/tasks/{task['id']}", json={"status": "done"})
    assert response.status_code == 400
    assert response.json() == {"detail": "Use the complete endpoint to set status to done."}


def test_patch_to_missing_list_404(auth_client):
    task = _create(auth_client)
    response = auth_client.patch(f"/api/tasks/{task['id']}", json={"list_id": 999})
    assert response.status_code == 404


def test_add_time_moves_todo_to_in_progress_and_records_study_day(auth_client, session):
    task = _create(auth_client, planned_minutes=45)
    url = f"/api/tasks/{task['id']}/time"

    first = auth_client.post(url, json={"minutes": 20}).json()
    assert first["status"] == "in_progress"
    assert first["spent_minutes"] == 20
    assert first["remaining_minutes"] == 25

    auth_client.post(url, json={"minutes": 25})
    days = session.exec(select(StudyDay)).all()
    assert [(day.study_date, day.minutes) for day in days] == [(TODAY, 45)]


def test_remaining_can_be_negative(auth_client):
    task = _create(auth_client, planned_minutes=10)
    logged = auth_client.post(f"/api/tasks/{task['id']}/time", json={"minutes": 30}).json()
    assert logged["remaining_minutes"] == -20


@pytest.mark.parametrize("minutes", [0, -5, 1.5])
def test_add_time_validation_422(auth_client, minutes):
    task = _create(auth_client)
    response = auth_client.post(f"/api/tasks/{task['id']}/time", json={"minutes": minutes})
    assert response.status_code == 422


def test_complete_and_reopen(auth_client):
    task = _create(auth_client)
    done = auth_client.post(f"/api/tasks/{task['id']}/complete")
    assert done.status_code == 200
    assert done.json()["status"] == "done"
    completed_at = done.json()["completed_at"]
    assert completed_at.endswith("+01:00")  # Warsaw time in November
    assert "." not in completed_at  # whole seconds, as in docs/api.md

    again = auth_client.post(f"/api/tasks/{task['id']}/complete")
    assert again.status_code == 409
    assert again.json() == {"detail": "Task is already completed."}

    no_time = auth_client.post(f"/api/tasks/{task['id']}/time", json={"minutes": 5})
    assert no_time.status_code == 400
    assert no_time.json() == {"detail": "Cannot add time to a completed task."}

    reopened = auth_client.patch(f"/api/tasks/{task['id']}", json={"status": "in_progress"})
    assert reopened.json()["status"] == "in_progress"
    assert reopened.json()["completed_at"] is None


def test_delete_task(auth_client):
    task = _create(auth_client)
    assert auth_client.delete(f"/api/tasks/{task['id']}").status_code == 204
    response = auth_client.get(f"/api/tasks/{task['id']}")
    assert response.status_code == 404
    assert response.json() == {"detail": "Task not found."}


def test_task_in_other_users_list_404(client):
    alice = login_header(client, "alice@example.com")
    bob = login_header(client, "bob@example.com")
    alices_list = client.post("/api/lists", json={"title": "English"}, headers=alice).json()
    response = client.post(
        "/api/tasks", json={"title": "X", "list_id": alices_list["id"]}, headers=bob
    )
    assert response.status_code == 404
