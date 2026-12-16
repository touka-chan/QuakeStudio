from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Request, Response, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..config import Settings
from ..db import get_db
from ..dependencies import audit, client_meta, require_session
from ..models import AdminSession, AdminUser, utcnow
from ..schemas import AdminOut, LoginOut, LoginRequest, RegisterRequest, UpdateMeRequest
from ..security import (
    DUMMY_PASSWORD_HASH,
    clear_session_cookie,
    hash_password,
    issue_session,
    resolve_session,
    revoke_session,
    set_session_cookie,
    verify_password,
)

router = APIRouter(tags=["auth"])


def _to_out(user: AdminUser, expires_at) -> LoginOut:
    return LoginOut(
        admin=AdminOut(
            id=user.id,
            email=user.email,
            display_name=user.display_name,
            is_admin=user.is_admin,
        ),
        expires_at=expires_at,
    )


def _issue(
    db: Session,
    request: Request,
    response: Response,
    user: AdminUser,
    action: str,
) -> LoginOut:
    settings: Settings = request.app.state.settings
    user_agent, ip_address = client_meta(request)
    token, session = issue_session(
        db,
        user,
        ttl_hours=settings.session_ttl_hours,
        user_agent=user_agent,
        ip_address=ip_address,
    )
    audit(db, actor=user, action=action, detail={"email": user.email}, request=request)
    db.commit()

    set_session_cookie(
        response,
        name=settings.session_cookie_name,
        token=token,
        ttl_hours=settings.session_ttl_hours,
        secure=settings.cookie_secure,
        samesite=settings.cookie_samesite,
    )
    return _to_out(user, session.expires_at)


@router.post("/login", response_model=LoginOut)
def login(
    payload: LoginRequest,
    request: Request,
    response: Response,
    db: Session = Depends(get_db),
) -> LoginOut:
    user = db.scalar(select(AdminUser).where(AdminUser.email == payload.email))

    password_hash = user.password_hash if user is not None else DUMMY_PASSWORD_HASH
    valid = verify_password(payload.password, password_hash)
    if user is None or not valid or not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Those credentials were not accepted.",
        )
    return _issue(db, request, response, user, "auth.login")


@router.post("/register", response_model=LoginOut, status_code=status.HTTP_201_CREATED)
def register(
    payload: RegisterRequest,
    request: Request,
    response: Response,
    db: Session = Depends(get_db),
) -> LoginOut:
    existing = db.scalar(select(AdminUser).where(AdminUser.email == payload.email))
    if existing is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with that email already exists. Sign in instead.",
        )
    display_name = (payload.display_name or "").strip() or payload.email.split("@")[0]
    user = AdminUser(
        email=payload.email,
        password_hash=hash_password(payload.password),
        display_name=display_name[:120],
        is_admin=False,
        is_active=True,
    )
    db.add(user)
    db.flush()
    return _issue(db, request, response, user, "auth.register")


@router.get("/me", response_model=LoginOut)
def me(
    resolved: tuple[AdminSession, AdminUser] = Depends(require_session),
) -> LoginOut:
    session, user = resolved
    return _to_out(user, session.expires_at)


@router.patch("/me", response_model=LoginOut)
def update_me(
    payload: UpdateMeRequest,
    request: Request,
    db: Session = Depends(get_db),
    resolved: tuple[AdminSession, AdminUser] = Depends(require_session),
) -> LoginOut:
    session, user = resolved
    email_change = payload.email is not None and payload.email != user.email
    password_change = payload.new_password is not None

    if email_change or password_change:
        if not payload.current_password or not verify_password(
            payload.current_password, user.password_hash
        ):
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Your current password is required to change your email or password.",
            )

    if email_change:
        clash = db.scalar(select(AdminUser).where(AdminUser.email == payload.email))
        if clash is not None and clash.id != user.id:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="An account with that email already exists.",
            )
        user.email = payload.email  # type: ignore[assignment]

    if payload.display_name is not None:
        user.display_name = payload.display_name.strip()  # type: ignore[assignment]

    if password_change:
        user.password_hash = hash_password(payload.new_password or "")
        # Every other session stops working with the old password.
        others = db.scalars(
            select(AdminSession).where(
                AdminSession.user_id == user.id,
                AdminSession.id != session.id,
                AdminSession.revoked_at.is_(None),
            )
        ).all()
        for other in others:
            other.revoked_at = utcnow()

    audit(
        db,
        actor=user,
        action="auth.update_profile",
        detail={
            "email": user.email,
            "emailChanged": email_change,
            "passwordChanged": password_change,
        },
        request=request,
    )
    db.commit()
    db.refresh(user)
    return _to_out(user, session.expires_at)


@router.post("/logout", status_code=status.HTTP_204_NO_CONTENT)
def logout(
    request: Request,
    db: Session = Depends(get_db),
) -> Response:
    settings: Settings = request.app.state.settings
    token = request.cookies.get(settings.session_cookie_name, "")
    resolved = resolve_session(db, token)
    if resolved is not None:
        session, user = resolved
        revoke_session(db, session)
        audit(
            db,
            actor=user,
            action="auth.logout",
            detail={"email": user.email},
            request=request,
        )
        db.commit()

    response = Response(status_code=status.HTTP_204_NO_CONTENT)
    clear_session_cookie(
        response,
        name=settings.session_cookie_name,
        secure=settings.cookie_secure,
        samesite=settings.cookie_samesite,
    )
    return response
