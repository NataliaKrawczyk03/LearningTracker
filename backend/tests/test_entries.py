import pytest


@pytest.fixture
def goal_id(auth_client):
    return _create_goal(auth_client, "SQL")


def _create_goal(client, name):
    body = {
        "name": name,
        "code": "X",
        "color": "blue",
        "daily_minutes": 20,
        "weekly_minutes": 120,
        "days": [0, 2, 4],
    }
    return client.post("/api/goals", json=body).json()["id"]


def _body(goal_id, **changes):
    # conftest.TODAY is 2026-11-07
    return {
        "goal_id": goal_id,
        "entry_date": "2026-11-07",
        "minutes": 45,
        "note": "chapter 3",
    } | changes


def _create(client, goal_id, **changes):
    response = client.post("/api/entries", json=_body(goal_id, **changes))
    assert response.status_code == 201, response.text
    return response.json()


def test_create_entry_201(auth_client, goal_id):
    entry = _create(auth_client, goal_id)
    assert entry == _body(goal_id) | {"id": entry["id"]}
    assert auth_client.get(f"/api/entries/{entry['id']}").json() == entry


def test_note_is_optional(auth_client, goal_id):
    body = _body(goal_id)
    del body["note"]
    response = auth_client.post("/api/entries", json=body)
    assert response.status_code == 201
    assert response.json()["note"] == ""


def test_filter_by_date_and_range(auth_client, goal_id):
    late = _create(auth_client, goal_id, entry_date="2026-11-05")
    early = _create(auth_client, goal_id, entry_date="2026-11-01")
    late_second = _create(auth_client, goal_id, entry_date="2026-11-05")
    _create(auth_client, goal_id, entry_date="2026-11-06")

    def ids(**params):
        return [entry["id"] for entry in auth_client.get("/api/entries", params=params).json()]

    assert ids(date="2026-11-05") == [late["id"], late_second["id"]]
    assert ids(**{"from": "2026-11-01", "to": "2026-11-05"}) == [
        early["id"],
        late["id"],
        late_second["id"],
    ]
    assert ids(date="2026-10-01") == []


def test_filter_by_goal(auth_client, goal_id):
    other = _create_goal(auth_client, "English")
    _create(auth_client, goal_id)
    entry = _create(auth_client, other)
    params = {"date": "2026-11-07", "goal_id": other}
    assert auth_client.get("/api/entries", params=params).json() == [entry]


@pytest.mark.parametrize(
    ("params", "detail"),
    [
        ({}, "Provide either date or both from and to."),
        ({"from": "2026-11-01"}, "Provide either date or both from and to."),
        ({"date": "2026-11-01", "to": "2026-11-05"}, "Provide either date or both from and to."),
        ({"from": "2026-11-05", "to": "2026-11-01"}, "from cannot be later than to."),
    ],
)
def test_wrong_filters_400(auth_client, params, detail):
    response = auth_client.get("/api/entries", params=params)
    assert response.status_code == 400
    assert response.json() == {"detail": detail}


def test_put_replaces_entry(auth_client, goal_id):
    entry = _create(auth_client, goal_id)
    other = _create_goal(auth_client, "English")
    changed = {"goal_id": other, "entry_date": "2026-11-06", "minutes": 60, "note": ""}
    response = auth_client.put(f"/api/entries/{entry['id']}", json=changed)
    assert response.status_code == 200
    assert response.json() == changed | {"id": entry["id"]}
    assert auth_client.get(f"/api/entries/{entry['id']}").json() == response.json()


def test_delete_entry(auth_client, goal_id):
    entry = _create(auth_client, goal_id)
    assert auth_client.delete(f"/api/entries/{entry['id']}").status_code == 204
    assert auth_client.get(f"/api/entries/{entry['id']}").status_code == 404


def test_limits_are_accepted(auth_client, goal_id):
    _create(auth_client, goal_id, minutes=1)
    _create(auth_client, goal_id, minutes=600, note="x" * 500)


@pytest.mark.parametrize(
    ("changes", "field"),
    [
        ({"minutes": 0}, "minutes"),
        ({"minutes": 601}, "minutes"),
        ({"note": "x" * 501}, "note"),
        ({"entry_date": ""}, "entry_date"),
        ({"entry_date": "2026-11-08"}, "entry_date"),  # tomorrow
    ],
)
def test_invalid_entry_422(auth_client, goal_id, changes, field):
    entry = _create(auth_client, goal_id)
    body = _body(goal_id, **changes)
    for response in (
        auth_client.post("/api/entries", json=body),
        auth_client.put(f"/api/entries/{entry['id']}", json=body),
    ):
        assert response.status_code == 422
        assert response.json()["detail"][0]["loc"] == ["body", field]


def test_missing_goal_400(auth_client):
    response = auth_client.post("/api/entries", json=_body(999))
    assert response.status_code == 400
    assert response.json() == {"detail": "This goal does not exist."}


def test_missing_entry_404(auth_client, goal_id):
    for response in (
        auth_client.get("/api/entries/999"),
        auth_client.put("/api/entries/999", json=_body(goal_id)),
        auth_client.delete("/api/entries/999"),
    ):
        assert response.status_code == 404
        assert response.json() == {"detail": "Entry not found."}
