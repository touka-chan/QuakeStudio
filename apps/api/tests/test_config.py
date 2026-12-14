from __future__ import annotations

import pytest
from fastapi import Response
from pydantic import ValidationError

from app.config import Settings
from app.security import clear_session_cookie, set_session_cookie


def test_plain_postgres_url_is_normalised() -> None:
    settings = Settings(database_url="postgres://user:pass@db.example.com:5432/app")
    assert settings.database_url == "postgresql+psycopg://user:pass@db.example.com:5432/app"


def test_plain_postgresql_url_is_normalised() -> None:
    settings = Settings(database_url="postgresql://user:pass@db.example.com:5432/app")
    assert settings.database_url == "postgresql+psycopg://user:pass@db.example.com:5432/app"


def test_supabase_session_pooler_url_requires_ssl() -> None:
    # The URI Supabase's Connect dialog hands out for a cloud deployment.
    # The app must name the psycopg driver and require TLS on its own, so the
    # operator only has to paste the URI into the host's secret store.
    settings = Settings(
        database_url=(
            "postgres://postgres.abcdefghijklmnopqrst:secret-password"
            "@aws-0-ap-southeast-1.pooler.supabase.com:5432/postgres"
        )
    )
    assert settings.database_url == (
        "postgresql+psycopg://postgres.abcdefghijklmnopqrst:secret-password"
        "@aws-0-ap-southeast-1.pooler.supabase.com:5432/postgres?sslmode=require"
    )


def test_supabase_url_keeps_an_explicit_sslmode() -> None:
    settings = Settings(
        database_url="postgresql://postgres.ref:pass@db.ref.supabase.co:5432/postgres?sslmode=verify-full"
    )
    assert settings.database_url == (
        "postgresql+psycopg://postgres.ref:pass@db.ref.supabase.co:5432/postgres?sslmode=verify-full"
    )


def test_local_postgresql_url_is_left_without_ssl() -> None:
    settings = Settings(
        database_url="postgresql+psycopg://quakestudio:quakestudio@localhost:5432/quakestudio"
    )
    assert settings.database_url == (
        "postgresql+psycopg://quakestudio:quakestudio@localhost:5432/quakestudio"
    )


def test_origins_drop_trailing_slashes() -> None:
    settings = Settings(allowed_origins="https://example.test/, http://localhost:5173/")
    assert settings.origins == ["https://example.test", "http://localhost:5173"]


def test_samesite_none_requires_secure_cookie() -> None:
    with pytest.raises(ValidationError, match="QUAKESTUDIO_COOKIE_SECURE"):
        Settings(cookie_samesite="none", cookie_secure=False)


def test_cross_site_cookie_attributes() -> None:
    response = Response()
    set_session_cookie(
        response,
        name="session",
        token="token",
        ttl_hours=1,
        secure=True,
        samesite="none",
    )
    cookie = response.headers["set-cookie"].lower()
    assert "httponly" in cookie
    assert "secure" in cookie
    assert "samesite=none" in cookie


def test_cleared_cookie_matches_hosted_settings() -> None:
    response = Response()
    clear_session_cookie(response, name="session", secure=True, samesite="none")
    cookie = response.headers["set-cookie"].lower()
    assert "max-age=0" in cookie
    assert "secure" in cookie
    assert "samesite=none" in cookie


def test_default_admin_session_is_four_hours() -> None:
    assert Settings().session_ttl_hours == 4


def test_session_cookie_max_age_matches_four_hours() -> None:
    response = Response()
    set_session_cookie(response, name="session", token="token", ttl_hours=4, secure=False)
    cookie = response.headers["set-cookie"].lower()
    assert "max-age=14400" in cookie
