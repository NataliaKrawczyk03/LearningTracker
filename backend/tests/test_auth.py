import pytest
from sqlmodel import select

from app.models import User

PASSWORD = "TajneHaslo123"


def _register(client, email="anna@example.com", password=PASSWORD, **extra):
    body = {"email": email, "name": "Anna", "last_name": "Kowalska", "password": password}
    return client.post("/api/auth/register", json=body | extra)


def _login(client, email="anna@example.com", password=PASSWORD):
    return client.post("/api/auth/login", json={"email": email, "password": password})


@pytest.fixture
def auth_header(client):
    _register(client)
    return {"Authorization": f"Bearer {_login(client).json()['access_token']}"}


def test_register_201_returns_user_without_password(client):
    response = _register(client)
    assert response.status_code == 201
    body = response.json()
    assert body["email"] == "anna@example.com"
    assert body["name"] == "Anna"
    assert body["active"] is True
    assert body["daily_goal_minutes"] == 60
    assert "password" not in response.text
    assert "argon2" not in response.text


def test_register_duplicate_email_409(client):
    _register(client)
    response = _register(client, email="ANNA@example.com")  # emails are case-insensitive
    assert response.status_code == 409
    assert response.json() == {"detail": "A user with this email already exists."}


@pytest.mark.parametrize(
    "fields", [{"password": "krotkie"}, {"email": "nie-email"}, {"name": ""}, {"last_name": " "}]
)
def test_register_validation_422(client, fields):
    assert _register(client, **fields).status_code == 422


def test_password_is_stored_as_argon2id(client, session):
    _register(client)
    assert session.exec(select(User)).one().password_hash.startswith("$argon2id$")


def test_login_returns_bearer_token(client):
    _register(client)
    response = _login(client)
    assert response.status_code == 200
    assert response.json()["token_type"] == "bearer"


def test_login_wrong_password_401(client):
    _register(client)
    response = _login(client, password="ZleHaslo123")
    assert response.status_code == 401
    assert response.json() == {"detail": "Invalid email or password."}


def test_login_unknown_email_401(client):
    assert _login(client, email="nikt@example.com").status_code == 401


def test_me_without_token_401(client):
    response = client.get("/api/users/me")
    assert response.status_code == 401
    assert response.json() == {"detail": "Login required."}


def test_me_with_bad_token_401(client):
    response = client.get("/api/users/me", headers={"Authorization": "Bearer nie-token"})
    assert response.status_code == 401


def test_me_with_token_200(client, auth_header):
    response = client.get("/api/users/me", headers=auth_header)
    assert response.status_code == 200
    assert response.json()["email"] == "anna@example.com"


def test_patch_me_changes_only_sent_fields(client, auth_header):
    response = client.patch("/api/users/me", json={"name": "Joanna"}, headers=auth_header)
    assert response.status_code == 200
    assert response.json()["name"] == "Joanna"
    assert response.json()["last_name"] == "Kowalska"

    goal = client.patch("/api/users/me", json={"daily_goal_minutes": 145}, headers=auth_header)
    assert goal.json()["daily_goal_minutes"] == 145


@pytest.mark.parametrize(
    "body",
    [{"name": ""}, {"name": None}, {"daily_goal_minutes": 0}, {"email": "x@example.com"}],
)
def test_patch_me_validation_422(client, auth_header, body):
    response = client.patch("/api/users/me", json=body, headers=auth_header)
    assert response.status_code == 422
    assert isinstance(response.json()["detail"], list)  # FastAPI's standard 422 format


def test_inactive_account_cannot_log_in_or_use_token(client, auth_header, session):
    user = session.exec(select(User)).one()
    user.active = False
    session.add(user)
    session.commit()

    assert _login(client).json() == {"detail": "Account is inactive."}
    assert client.get("/api/users/me", headers=auth_header).status_code == 401


def test_delete_me_removes_account(client, auth_header, session):
    assert client.delete("/api/users/me", headers=auth_header).status_code == 204
    assert session.exec(select(User)).all() == []
    assert client.get("/api/users/me", headers=auth_header).status_code == 401
