from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.dependencies import get_db, get_current_user, require_roles
from app.models.audit_log import AuditAction
from app.models.feature_flag import FeatureFlag, FeatureCode
from app.models.license import License
from app.models.portal_user import PortalUser, UserRole
from app.schemas.feature_flag import FeatureFlagOut, FeatureFlagBulkUpdate, FeatureFlagToggle
from app.services.audit_service import write_audit

router = APIRouter(prefix="/licenses", tags=["Feature Flags"])


async def _get_license_or_404(db: AsyncSession, license_id: int) -> License:
    result = await db.execute(
        select(License).options(selectinload(License.features)).where(License.id == license_id)
    )
    lic = result.scalar_one_or_none()
    if not lic:
        raise HTTPException(status_code=404, detail="License not found")
    return lic


@router.get("/{license_id}/features", response_model=list[FeatureFlagOut])
async def get_features(
    license_id: int,
    db: AsyncSession = Depends(get_db),
    _: PortalUser = Depends(get_current_user),
):
    lic = await _get_license_or_404(db, license_id)
    return lic.features


@router.put("/{license_id}/features", response_model=list[FeatureFlagOut])
async def bulk_update_features(
    license_id: int,
    body: FeatureFlagBulkUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: PortalUser = Depends(require_roles(UserRole.SUPERADMIN, UserRole.ADMIN)),
):
    lic = await _get_license_or_404(db, license_id)
    flag_map = {ff.feature_code: ff for ff in lic.features}
    changed = []

    for update in body.features:
        ff = flag_map.get(update.feature_code)
        if ff and ff.enabled != update.enabled:
            ff.enabled = update.enabled
            db.add(ff)
            changed.append({"feature": update.feature_code.value, "enabled": update.enabled})

    if changed:
        # invalidate cached license
        lic.license_json = None
        lic.license_hash = None
        db.add(lic)
        await write_audit(db, AuditAction.FEATURE_CHANGED, current_user.email, lic.id,
                          {"changes": changed})

    await db.commit()
    await db.refresh(lic)
    return lic.features


@router.put("/{license_id}/features/{code}", response_model=FeatureFlagOut)
async def toggle_feature(
    license_id: int,
    code: FeatureCode,
    body: FeatureFlagToggle,
    db: AsyncSession = Depends(get_db),
    current_user: PortalUser = Depends(require_roles(UserRole.SUPERADMIN, UserRole.ADMIN)),
):
    result = await db.execute(
        select(FeatureFlag).where(
            FeatureFlag.license_id == license_id,
            FeatureFlag.feature_code == code,
        )
    )
    ff = result.scalar_one_or_none()
    if not ff:
        raise HTTPException(status_code=404, detail="Feature flag not found")

    ff.enabled = body.enabled
    db.add(ff)

    # invalidate cached license
    lic_result = await db.execute(select(License).where(License.id == license_id))
    lic = lic_result.scalar_one_or_none()
    if lic:
        lic.license_json = None
        lic.license_hash = None
        db.add(lic)

    await write_audit(db, AuditAction.FEATURE_CHANGED, current_user.email, license_id,
                      {"feature": code.value, "enabled": body.enabled})
    await db.commit()
    await db.refresh(ff)
    return ff
