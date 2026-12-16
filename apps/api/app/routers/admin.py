from __future__ import annotations

import json
import secrets
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, Request, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from ..db import get_db
from ..dependencies import audit, current_admin
from ..models import AdminAuditLog, AdminUser, ContentVersion, FeedbackResponse
from ..schemas import (
    ActivityList,
    ActivityOut,
    AdminStats,
    AdminUserList,
    AdminUserOut,
    GrantAdminOut,
    GrantAdminRequest,
    PatchUserRequest,
)
from ..security import hash_password

router = APIRouter(tags=["admin"])


def _user_out(user: AdminUser) -> AdminUserOut:
    return AdminUserOut(
        id=user.id,
        email=user.email,
        display_name=user.display_name,
        is_admin=user.is_admin,
        is_active=user.is_active,
        created_at=user.created_at,
        last_login_at=user.last_login_at,
    )


def _active_admin_count(db: Session) -> int:
    return int(
        db.scalar(
            select(func.count(AdminUser.id)).where(
                AdminUser.is_admin.is_(True), AdminUser.is_active.is_(True)
            )
        )
        or 0
    )


@router.get("/admin/stats", response_model=AdminStats)
def stats(
    db: Session = Depends(get_db),
    _: AdminUser = Depends(current_admin),
) -> AdminStats:
    published = db.scalar(
        select(ContentVersion)
        .where(ContentVersion.status == "published")
        .order_by(ContentVersion.version.desc())
        .limit(1)
    )
    draft = db.scalar(select(ContentVersion).where(ContentVersion.status == "draft"))
    version_count = int(db.scalar(select(func.count(ContentVersion.id))) or 0)
    feedback_count = int(db.scalar(select(func.count(FeedbackResponse.id))) or 0)
    feedback_mean = db.scalar(select(func.avg(FeedbackResponse.score)))
    last_activity = db.scalar(select(func.max(AdminAuditLog.at)))

    return AdminStats(
        published_version=published.version if published else None,
        published_at=published.published_at if published else None,
        has_draft=draft is not None,
        draft_version=draft.version if draft else None,
        content_versions=version_count,
        feedback_count=feedback_count,
        feedback_mean=round(float(feedback_mean), 2) if feedback_mean is not None else None,
        last_activity_at=last_activity,
    )


@router.get("/admin/activity", response_model=ActivityList)
def activity(
    limit: int = Query(default=20, ge=1, le=100),
    db: Session = Depends(get_db),
    _: AdminUser = Depends(current_admin),
) -> ActivityList:
    rows = db.execute(
        select(AdminAuditLog, AdminUser.email)
        .outerjoin(AdminUser, AdminUser.id == AdminAuditLog.actor_id)
        .order_by(AdminAuditLog.at.desc())
        .limit(limit)
    ).all()
    return ActivityList(
        items=[
            ActivityOut(
                id=entry.id,
                at=entry.at,
                action=entry.action,
                detail=entry.detail,
                actor=email,
            )
            for entry, email in rows
        ]
    )


@router.get("/admin/users", response_model=AdminUserList)
def list_users(
    db: Session = Depends(get_db),
    _: AdminUser = Depends(current_admin),
) -> AdminUserList:
    users = db.scalars(
        select(AdminUser).order_by(AdminUser.is_admin.desc(), AdminUser.email)
    ).all()
    return AdminUserList(items=[_user_out(user) for user in users])


@router.post("/admin/grant", response_model=GrantAdminOut)
def grant_admin(
    payload: GrantAdminRequest,
    request: Request,
    db: Session = Depends(get_db),
    actor: AdminUser = Depends(current_admin),
) -> GrantAdminOut:
    user = db.scalar(select(AdminUser).where(AdminUser.email == payload.email))
    temporary_password: str | None = None
    created = False

    if user is None:
        # No account yet: create one as an admin with a one-time password the
        # granting admin hands over. There is no email service, so the
        # password is shown once here and never returned again.
        created = True
        temporary_password = secrets.token_urlsafe(12)
        display_name = (payload.display_name or "").strip() or payload.email.split("@")[0]
        user = AdminUser(
            email=payload.email,
            password_hash=hash_password(temporary_password),
            display_name=display_name[:120],
            is_admin=True,
            is_active=True,
        )
        db.add(user)
    else:
        user.is_admin = True  # type: ignore[assignment]
        user.is_active = True  # type: ignore[assignment]
        if payload.display_name:
            user.display_name = payload.display_name.strip()  # type: ignore[assignment]

    db.flush()
    audit(
        db,
        actor=actor,
        action="admin.grant",
        detail={"email": user.email, "created": created},
        request=request,
    )
    db.commit()
    db.refresh(user)
    return GrantAdminOut(
        user=_user_out(user), created=created, temporary_password=temporary_password
    )


@router.patch("/admin/users/{user_id}", response_model=AdminUserOut)
def patch_user(
    user_id: UUID,
    payload: PatchUserRequest,
    request: Request,
    db: Session = Depends(get_db),
    actor: AdminUser = Depends(current_admin),
) -> AdminUserOut:
    user = db.get(AdminUser, user_id)
    if user is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="No such account.")

    new_is_admin = user.is_admin if payload.is_admin is None else payload.is_admin
    new_is_active = user.is_active if payload.is_active is None else payload.is_active
    was_active_admin = bool(user.is_admin and user.is_active)
    stays_active_admin = bool(new_is_admin and new_is_active)
    if was_active_admin and not stays_active_admin and _active_admin_count(db) <= 1:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Keep at least one active admin. Grant admin to someone else first.",
        )

    if payload.display_name is not None:
        user.display_name = payload.display_name.strip()  # type: ignore[assignment]
    if payload.is_admin is not None:
        user.is_admin = payload.is_admin  # type: ignore[assignment]
    if payload.is_active is not None:
        user.is_active = payload.is_active  # type: ignore[assignment]

    audit(
        db,
        actor=actor,
        action="admin.update_user",
        detail={
            "email": user.email,
            "isAdmin": bool(user.is_admin),
            "isActive": bool(user.is_active),
        },
        request=request,
    )
    db.commit()
    db.refresh(user)
    return _user_out(user)
