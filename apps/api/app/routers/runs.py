from __future__ import annotations

import json

from fastapi import APIRouter, Depends, HTTPException, Response, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..db import get_db
from ..dependencies import current_user
from ..models import AdminUser, SavedRun
from ..schemas import SavedRunList, SavedRunOut, SavedRunUpsert

router = APIRouter(tags=["runs"])

# A run carries a full time history; cap the stored JSON well above a
# 20-floor × 60 s record so a malformed client cannot fill the database.
MAX_RECORD_BYTES = 8_000_000


def _out(run: SavedRun) -> SavedRunOut:
    return SavedRunOut(run_id=run.run_id, record=run.record, updated_at=run.updated_at)


@router.get("/runs", response_model=SavedRunList)
def list_runs(
    db: Session = Depends(get_db),
    user: AdminUser = Depends(current_user),
) -> SavedRunList:
    runs = db.scalars(
        select(SavedRun)
        .where(SavedRun.user_id == user.id)
        .order_by(SavedRun.updated_at.desc())
    ).all()
    return SavedRunList(items=[_out(run) for run in runs])


@router.put("/runs/{run_id}", response_model=SavedRunOut)
def put_run(
    run_id: str,
    payload: SavedRunUpsert,
    db: Session = Depends(get_db),
    user: AdminUser = Depends(current_user),
) -> SavedRunOut:
    record = payload.record
    if not isinstance(record, dict) or record.get("id") != run_id:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="The run record id must match the run being saved.",
        )
    if len(json.dumps(record)) > MAX_RECORD_BYTES:
        raise HTTPException(
            status_code=status.HTTP_413_CONTENT_TOO_LARGE,
            detail="That run is too large to sync.",
        )

    run = db.scalar(
        select(SavedRun).where(SavedRun.user_id == user.id, SavedRun.run_id == run_id)
    )
    if run is None:
        run = SavedRun(user_id=user.id, run_id=run_id, record=record)
        db.add(run)
    else:
        run.record = record
    db.commit()
    db.refresh(run)
    return _out(run)


@router.delete("/runs/{run_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_run(
    run_id: str,
    db: Session = Depends(get_db),
    user: AdminUser = Depends(current_user),
) -> Response:
    run = db.scalar(
        select(SavedRun).where(SavedRun.user_id == user.id, SavedRun.run_id == run_id)
    )
    if run is not None:
        db.delete(run)
        db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)
