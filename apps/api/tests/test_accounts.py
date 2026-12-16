from __future__ import annotations

from fastapi.testclient import TestClient

from .conftest import ADMIN_EMAIL, ADMIN_PASSWORD, TEST_ORIGIN


def _record(run_id: str, name: str = "Run") -> dict:
    return {
        "id": run_id,
        "createdAt": "2026-12-16T00:00:00Z",
        "building": {"id": "b1", "name": name},
        "motion": {"preset": "harmonic"},
        "result": {"maxDisp": 0.1},
        "appVersion": "0.2.0",
    }


def test_register_creates_student_session(client: TestClient) -> None:
    response = client.post(
        "/api/v1/auth/register",
        json={
            "email": "Student@Example.com",
            "password": "study-pass-1",
            "displayName": "Sam Student",
        },
        headers={"Origin": TEST_ORIGIN},
    )
    assert response.status_code == 201
    payload = response.json()
    assert payload["admin"]["email"] == "student@example.com"
    assert payload["admin"]["displayName"] == "Sam Student"
    assert payload["admin"]["isAdmin"] is False

    # A student session is not an admin session.
    assert client.get("/api/v1/admin/users").status_code == 403

    # Duplicate registration is a conflict, not a silent login.
    duplicate = client.post(
        "/api/v1/auth/register",
        json={"email": "student@example.com", "password": "study-pass-2"},
        headers={"Origin": TEST_ORIGIN},
    )
    assert duplicate.status_code == 409


def test_update_me_changes_name_and_password(client: TestClient) -> None:
    client.post(
        "/api/v1/auth/register",
        json={"email": "lee@example.com", "password": "first-pass-1", "displayName": "Lee"},
        headers={"Origin": TEST_ORIGIN},
    )

    wrong = client.patch(
        "/api/v1/auth/me",
        json={"newPassword": "second-pass-2", "currentPassword": "nope-nope"},
        headers={"Origin": TEST_ORIGIN},
    )
    assert wrong.status_code == 401

    updated = client.patch(
        "/api/v1/auth/me",
        json={
            "displayName": "Lee Santos",
            "newPassword": "second-pass-2",
            "currentPassword": "first-pass-1",
        },
        headers={"Origin": TEST_ORIGIN},
    )
    assert updated.status_code == 200
    assert updated.json()["admin"]["displayName"] == "Lee Santos"


def test_saved_runs_sync_per_account(client: TestClient) -> None:
    client.post(
        "/api/v1/auth/register",
        json={"email": "ana@example.com", "password": "ana-pass-123"},
        headers={"Origin": TEST_ORIGIN},
    )
    put = client.put(
        "/api/v1/runs/run-1",
        json={"record": _record("run-1")},
        headers={"Origin": TEST_ORIGIN},
    )
    assert put.status_code == 200
    assert put.json()["runId"] == "run-1"

    # Mismatched record id is refused.
    bad = client.put(
        "/api/v1/runs/run-2",
        json={"record": _record("other")},
        headers={"Origin": TEST_ORIGIN},
    )
    assert bad.status_code == 422

    listed = client.get("/api/v1/runs")
    assert listed.status_code == 200
    assert [item["runId"] for item in listed.json()["items"]] == ["run-1"]

    deleted = client.delete("/api/v1/runs/run-1", headers={"Origin": TEST_ORIGIN})
    assert deleted.status_code == 204
    assert client.get("/api/v1/runs").json()["items"] == []

    # Runs need a session.
    client.post("/api/v1/auth/logout", headers={"Origin": TEST_ORIGIN})
    assert client.get("/api/v1/runs").status_code == 401


def test_grant_admin_promotes_and_creates(client: TestClient, signed_in: TestClient) -> None:
    signed_in.post(
        "/api/v1/auth/register",
        json={"email": "new-person@example.com", "password": "person-pass-1"},
        headers={"Origin": TEST_ORIGIN},
    )
    # Registration signed the new student in on this client; sign the admin
    # back in before using admin routes.
    signed_in.post(
        "/api/v1/auth/login",
        json={"email": ADMIN_EMAIL, "password": ADMIN_PASSWORD},
        headers={"Origin": TEST_ORIGIN},
    )

    promoted = signed_in.post(
        "/api/v1/admin/grant",
        json={"email": "new-person@example.com"},
        headers={"Origin": TEST_ORIGIN},
    )
    assert promoted.status_code == 200
    assert promoted.json()["created"] is False
    assert promoted.json()["user"]["isAdmin"] is True
    assert promoted.json()["temporaryPassword"] is None

    created = signed_in.post(
        "/api/v1/admin/grant",
        json={"email": "second-admin@example.com", "displayName": "Second Admin"},
        headers={"Origin": TEST_ORIGIN},
    )
    assert created.status_code == 200
    assert created.json()["created"] is True
    temp_password = created.json()["temporaryPassword"]
    assert temp_password

    login = signed_in.post(
        "/api/v1/auth/login",
        json={"email": "second-admin@example.com", "password": temp_password},
        headers={"Origin": TEST_ORIGIN},
    )
    assert login.status_code == 200
    assert login.json()["admin"]["isAdmin"] is True


def test_last_active_admin_cannot_be_demoted(client: TestClient, signed_in: TestClient) -> None:
    users = signed_in.get("/api/v1/admin/users").json()["items"]
    seeded = next(u for u in users if u["email"] == ADMIN_EMAIL)
    assert seeded["isAdmin"] is True

    response = signed_in.patch(
        f"/api/v1/admin/users/{seeded['id']}",
        json={"isAdmin": False},
        headers={"Origin": TEST_ORIGIN},
    )
    assert response.status_code == 400
    assert "at least one active admin" in response.json()["detail"]
