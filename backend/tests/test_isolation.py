"""User B can't see or change user A's data; every /api route except auth needs a token."""

import pytest
from conftest import login_header
from sqlmodel import select

from app.main import app
from app.models import StudyDay

PUBLIC = {"/api/auth/register", "/api/auth/login"}


@pytest.fixture
def a_and_b(client):
    alice = login_header(client, "alice@example.com")
    bob = login_header(client, "bob@example.com")
    task_list = client.post("/api/lists", json={"title": "SQL"}, headers=alice).json()
    task = client.post(
        "/api/tasks", json={"title": "JOIN", "list_id": task_list["id"]}, headers=alice
    ).json()
    client.post(f"/api/tasks/{task['id']}/time", json={"minutes": 50}, headers=alice)
    return alice, bob, task_list, task


def test_b_sees_empty_lists(client, a_and_b):
    _, bob, _, _ = a_and_b
    assert client.get("/api/lists", headers=bob).json() == []
    assert client.get("/api/tasks", headers=bob).json() == []


def test_b_gets_404_for_a_list(client, a_and_b):
    _, bob, task_list, _ = a_and_b
    url = f"/api/lists/{task_list['id']}"
    assert client.get(url, headers=bob).status_code == 404
    assert client.patch(url, json={"title": "X"}, headers=bob).status_code == 404
    assert client.delete(url, headers=bob).status_code == 404


def test_b_gets_404_for_a_task(client, a_and_b):
    _, bob, _, task = a_and_b
    url = f"/api/tasks/{task['id']}"
    assert client.get(url, headers=bob).status_code == 404
    assert client.patch(url, json={"title": "X"}, headers=bob).status_code == 404
    assert client.delete(url, headers=bob).status_code == 404
    assert client.post(f"{url}/time", json={"minutes": 5}, headers=bob).status_code == 404
    assert client.post(f"{url}/complete", headers=bob).status_code == 404


def test_b_cannot_add_task_to_a_list(client, a_and_b):
    _, bob, task_list, _ = a_and_b
    response = client.post(
        "/api/tasks", json={"title": "X", "list_id": task_list["id"]}, headers=bob
    )
    assert response.status_code == 404


def test_b_cannot_filter_into_a_list(client, a_and_b):
    _, bob, task_list, _ = a_and_b
    response = client.get("/api/tasks", params={"list_id": task_list["id"]}, headers=bob)
    assert response.json() == []


def test_a_data_survives_b_attempts(client, a_and_b):
    alice, bob, task_list, task = a_and_b
    client.delete(f"/api/tasks/{task['id']}", headers=bob)
    client.delete(f"/api/lists/{task_list['id']}", headers=bob)
    kept = client.get(f"/api/tasks/{task['id']}", headers=alice).json()
    assert kept["spent_minutes"] == 50
    assert kept["list_id"] == task_list["id"]


def test_study_minutes_belong_only_to_their_owner(client, a_and_b, session):
    _, bob, _, _ = a_and_b
    task = client.post("/api/tasks", json={"title": "Own task"}, headers=bob).json()
    client.post(f"/api/tasks/{task['id']}/time", json={"minutes": 5}, headers=bob)
    minutes = sorted(day.minutes for day in session.exec(select(StudyDay)).all())
    assert minutes == [5, 50]  # one day each, not merged across users


# Taken from OpenAPI so new routes are covered automatically.
PROTECTED = [
    (method.upper(), path)
    for path, operations in app.openapi()["paths"].items()
    if path.startswith("/api") and path not in PUBLIC
    for method in operations
]


def test_route_list_is_complete():
    assert len(PROTECTED) == 15


@pytest.mark.parametrize(("method", "path"), PROTECTED)
def test_every_api_route_requires_token(client, method, path):
    url = path.replace("{list_id}", "1").replace("{task_id}", "1")
    response = client.request(method, url)
    assert response.status_code == 401
    assert response.json() == {"detail": "Login required."}
