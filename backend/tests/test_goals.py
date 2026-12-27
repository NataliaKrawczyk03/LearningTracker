import pytest
from conftest import login_header
from sqlmodel import select

from app.models import Entry

GOAL = {
    "name": "Discrete maths",
    "code": "MD",
    "color": "purple",
    "daily_minutes": 25,
    "weekly_minutes": 180,
    "days": [1, 3, 5],
}


def _create(client, **changes):
    response = client.post("/api/goals", json=GOAL | changes)
    assert response.status_code == 201, response.text
    return response.json()


def _add_entry(client, goal_id):
    body = {"goal_id": goal_id, "entry_date": "2026-11-07", "minutes": 30}
    assert client.post("/api/entries", json=body).status_code == 201


def test_create_goal_201(auth_client):
    body = _create(auth_client)
    assert body == GOAL | {"id": body["id"], "entry_count": 0}


def test_goals_oldest_first_with_entry_count(auth_client):
    first = _create(auth_client, name="English")
    second = _create(auth_client, name="SQL")
    _add_entry(auth_client, second["id"])
    _add_entry(auth_client, second["id"])
    goals = auth_client.get("/api/goals").json()
    assert [(goal["id"], goal["entry_count"]) for goal in goals] == [
        (first["id"], 0),
        (second["id"], 2),
    ]


def test_get_goal(auth_client):
    goal = _create(auth_client)
    _add_entry(auth_client, goal["id"])
    assert auth_client.get(f"/api/goals/{goal['id']}").json() == goal | {"entry_count": 1}


def test_put_replaces_goal(auth_client):
    goal = _create(auth_client)
    _add_entry(auth_client, goal["id"])
    changed = GOAL | {"color": "green", "daily_minutes": 40, "days": [0]}
    response = auth_client.put(f"/api/goals/{goal['id']}", json=changed)
    assert response.status_code == 200
    assert response.json() == changed | {"id": goal["id"], "entry_count": 1}
    assert auth_client.get(f"/api/goals/{goal['id']}").json() == response.json()


def test_days_are_unique_and_sorted(auth_client):
    assert _create(auth_client, days=[6, 5, 5])["days"] == [5, 6]


def test_delete_goal_deletes_its_entries(auth_client, session):
    goal = _create(auth_client)
    other = _create(auth_client, name="English")
    _add_entry(auth_client, goal["id"])
    _add_entry(auth_client, other["id"])
    assert auth_client.delete(f"/api/goals/{goal['id']}").status_code == 204
    assert auth_client.get(f"/api/goals/{goal['id']}").status_code == 404
    assert [entry.goal_id for entry in session.exec(select(Entry)).all()] == [other["id"]]


def test_duplicate_name_409(auth_client):
    _create(auth_client)
    other = _create(auth_client, name="English")
    for response in (
        auth_client.post("/api/goals", json=GOAL | {"name": f" {GOAL['name']} "}),
        auth_client.put(f"/api/goals/{other['id']}", json=GOAL),
    ):
        assert response.status_code == 409
        assert response.json() == {"detail": "A goal with this name already exists."}


def test_two_users_can_use_the_same_name(client):
    for email in ("alice@example.com", "bob@example.com"):
        headers = login_header(client, email)
        assert client.post("/api/goals", json=GOAL, headers=headers).status_code == 201


@pytest.mark.parametrize(
    ("changes", "field"),
    [
        ({"name": "  "}, "name"),
        ({"name": "x" * 61}, "name"),
        ({"code": ""}, "code"),
        ({"code": "ABCD"}, "code"),
        ({"color": "red"}, "color"),
        ({"daily_minutes": 0}, "daily_minutes"),
        ({"weekly_minutes": 0}, "weekly_minutes"),
        ({"daily_minutes": 200, "weekly_minutes": 199}, "weekly_minutes"),
        ({"days": []}, "days"),
        ({"days": [7]}, "days"),
    ],
)
def test_invalid_goal_422(auth_client, changes, field):
    response = auth_client.post("/api/goals", json=GOAL | changes)
    assert response.status_code == 422
    assert response.json()["detail"][0]["loc"][:2] == ["body", field]


def test_missing_goal_404(auth_client):
    for response in (
        auth_client.get("/api/goals/999"),
        auth_client.put("/api/goals/999", json=GOAL),
        auth_client.delete("/api/goals/999"),
    ):
        assert response.status_code == 404
        assert response.json() == {"detail": "Goal not found."}
