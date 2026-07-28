import json
from typing import Any

from sqlalchemy.ext.asyncio import AsyncSession

from app.models.audit_log import LicenseAuditLog, AuditAction


async def write_audit(
    db: AsyncSession,
    action: AuditAction,
    performed_by: str,
    license_id: int | None = None,
    details: dict[str, Any] | None = None,
) -> LicenseAuditLog:
    entry = LicenseAuditLog(
        license_id=license_id,
        action=action,
        performed_by=performed_by,
        details=json.dumps(details) if details else None,
    )
    db.add(entry)
    await db.flush()  # get id without committing — caller commits
    return entry
