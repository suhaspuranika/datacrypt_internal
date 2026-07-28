from datetime import datetime, timezone, timedelta

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.dependencies import get_db, verify_heartbeat_key
from app.models.audit_log import AuditAction
from app.models.deployment import Deployment, DeploymentStatus
from app.models.license import License, LicenseStatus
from app.schemas.heartbeat import HeartbeatRequest, HeartbeatResponse
from app.services.audit_service import write_audit

router = APIRouter(prefix="/heartbeat", tags=["Heartbeat"])


@router.post("/", response_model=HeartbeatResponse)
async def heartbeat(
    body: HeartbeatRequest,
    db: AsyncSession = Depends(get_db),
    _: None = Depends(verify_heartbeat_key),
):
    now = datetime.now(timezone.utc)

    # look up deployment by string deployment_id
    dep_result = await db.execute(
        select(Deployment).where(Deployment.deployment_id == body.deployment_id)
    )
    dep = dep_result.scalar_one_or_none()
    if not dep:
        raise HTTPException(status_code=404, detail=f"Deployment '{body.deployment_id}' not found")

    # look up license by string license_id
    lic_result = await db.execute(
        select(License)
        .options(selectinload(License.features))
        .where(License.license_id == body.license_id)
    )
    lic = lic_result.scalar_one_or_none()
    if not lic:
        raise HTTPException(status_code=404, detail=f"License '{body.license_id}' not found")

    # update deployment
    dep.last_seen = now
    dep.version = body.version

    # determine license status & grace days remaining
    grace_remaining = 0
    if lic.status == LicenseStatus.REVOKED:
        dep.status = DeploymentStatus.OFFLINE
    elif lic.expiry_date.replace(tzinfo=timezone.utc) < now:
        grace_deadline = lic.expiry_date.replace(tzinfo=timezone.utc) + timedelta(days=lic.grace_days)
        if now <= grace_deadline:
            lic.status = LicenseStatus.GRACE
            remaining = grace_deadline - now
            grace_remaining = max(0, remaining.days)
            dep.status = DeploymentStatus.WARNING
        else:
            lic.status = LicenseStatus.EXPIRED
            dep.status = DeploymentStatus.EXPIRED
    else:
        lic.status = LicenseStatus.ACTIVE
        dep.status = DeploymentStatus.HEALTHY

    db.add(dep)
    db.add(lic)

    features = {ff.feature_code.value.lower(): ff.enabled for ff in lic.features}

    await write_audit(
        db, AuditAction.HEARTBEAT_RECEIVED, "system", lic.id,
        {"deployment_id": body.deployment_id, "version": body.version, "status": dep.status.value},
    )
    await db.commit()

    return HeartbeatResponse(
        license_status=lic.status.value,
        grace_remaining_days=grace_remaining,
        features=features,
    )
