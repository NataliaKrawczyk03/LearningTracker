from conftest import login_header


def _create(client, title="C++ programming", description="Course from scratch"):
    response = client.post("/api/lists", json={"title": title, "description": description})
    assert response.status_code == 201, response.text
    return response.json()


def test_create_list_201(auth_client):
    body = _create(auth_client)
    assert body["title"] == "C++ programming"
    assert body["description"] == "Course from scratch"
    assert set(body) == {"id", "title", "description", "created_at"}


def test_description_is_optional(auth_client):
    response = auth_client.post("/api/lists", json={"title": "English"})
    assert response.status_code == 201
    assert response.json()["description"] is None


def test_lists_newest_first(auth_client):
    first = _create(auth_client, "English")
    second = _create(auth_client, "Maths")
    ids = [item["id"] for item in auth_client.get("/api/lists").json()]
    assert ids == [second["id"], first["id"]]


def test_get_list(auth_client):
    task_list = _create(auth_client)
    assert auth_client.get(f"/api/lists/{task_list['id']}").json() == task_list


def test_patch_list_changes_only_sent_fields(auth_client):
    task_list = _create(auth_client)
    url = f"/api/lists/{task_list['id']}"

    renamed = auth_client.patch(url, json={"title": "Advanced C++"}).json()
    assert renamed["title"] == "Advanced C++"
    assert renamed["description"] == "Course from scratch"

    cleared = auth_client.patch(url, json={"description": None}).json()
    assert cleared["description"] is None


def test_delete_list_keeps_its_tasks(auth_client):
    task_list = _create(auth_client)
    task = auth_client.post(
        "/api/tasks", json={"title": "Read chapter 3", "list_id": task_list["id"]}
    ).json()

    assert auth_client.delete(f"/api/lists/{task_list['id']}").status_code == 204
    assert auth_client.get(f"/api/lists/{task_list['id']}").status_code == 404
    kept = auth_client.get(f"/api/tasks/{task['id']}")
    assert kept.status_code == 200
    assert kept.json()["list_id"] is None


def test_missing_list_404(auth_client):
    for response in (
        auth_client.get("/api/lists/999"),
        auth_client.patch("/api/lists/999", json={"title": "X"}),
        auth_client.delete("/api/lists/999"),
    ):
        assert response.status_code == 404
        assert response.json() == {"detail": "List not found."}


def test_invalid_list_422(auth_client):
    task_list = _create(auth_client)
    assert auth_client.post("/api/lists", json={"title": ""}).status_code == 422
    assert auth_client.post("/api/lists", json={}).status_code == 422
    url = f"/api/lists/{task_list['id']}"
    assert auth_client.patch(url, json={"title": None}).status_code == 422
    assert auth_client.patch(url, json={"color": "red"}).status_code == 422


def test_list_of_other_user_is_404(client):
    alice = login_header(client, "alice@example.com")
    bob = login_header(client, "bob@example.com")
    task_list = client.post("/api/lists", json={"title": "English"}, headers=alice).json()
    assert client.get(f"/api/lists/{task_list['id']}", headers=bob).status_code == 404
