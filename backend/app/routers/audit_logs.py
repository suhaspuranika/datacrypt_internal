from datetime import datetime
from typing import Optional

from fastapi import APIRouter, Depends, Query
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.dependencies import get_db, get_current_user
from app.models.audit_log import AuditAction, LicenseAuditLog
from app.models.portal_user import PortalUser
from app.schemas.audit_log import AuditLogOut, PaginatedAuditLogs

router = APIRouter(prefix="/audit", tags=["Audit Logs"])


@router.get("/", response_model=PaginatedAuditLogs)
async def list_audit_logs(
    page: int = Query(1, ge=1),
    page_size: int = Query(50, ge=1, le=500),
    license_id: Optional[int] = None,
    action: Optional[AuditAction] = None,
    from_date: Optional[datetime] = None,
    to_date: Optional[datetime] = None,
    db: AsyncSession = Depends(get_db),
    _: PortalUser = Depends(get_current_user),
):
    q = select(LicenseAuditLog)

    if license_id is not None:
        q = q.where(LicenseAuditLog.license_id == license_id)
    if action:
        q = q.where(LicenseAuditLog.action == action)
    if from_date:
        q = q.where(LicenseAuditLog.performed_at >= from_date)
    if to_date:
        q = q.where(LicenseAuditLog.performed_at <= to_date)

    total = (await db.execute(select(func.count()).select_from(q.subquery()))).scalar_one()
    q = q.offset((page - 1) * page_size).limit(page_size).order_by(LicenseAuditLog.performed_at.desc())
    items = (await db.execute(q)).scalars().all()

    return PaginatedAuditLogs(total=total, page=page, page_size=page_size, items=list(items))
