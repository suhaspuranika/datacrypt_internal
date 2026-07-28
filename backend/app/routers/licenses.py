from datetime import datetime, timezone, date, timedelta
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query
from fastapi.responses import Response
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.dependencies import get_db, get_current_user, require_roles
from app.models.audit_log import AuditAction
from app.models.customer import Customer
from app.models.deployment import Deployment
from app.models.feature_flag import FeatureFlag, DEFAULT_FEATURES, FeatureCode
from app.models.license import License, LicenseStatus, Environment
from app.models.portal_user import PortalUser, UserRole
from app.schemas.license import (
    LicenseCreate, LicenseDetail, LicenseOut, LicenseRenew, LicenseUpdate,
    PaginatedLicenses, PaginatedLicensesDetail,
)
from app.services.audit_service import write_audit
from app.services.license_service import build_license_payload, sign_license

router = APIRouter(prefix="/licenses", tags=["Licenses"])


def _make_license_id(customer_code: str, environment: str, count: int) -> str:
    return f"LIC-{customer_code.upper()}-{environment.upper()}-{count:03d}"


async def _get_license_or_404(db: AsyncSession, license_id: int) -> License:
    result = await db.execute(
        select(License)
        .options(selectinload(License.features), selectinload(License.customer))
        .where(License.id == license_id)
    )
    lic = result.scalar_one_or_none()
    if not lic:
        raise HTTPException(status_code=404, detail="License not found")
    return lic


@router.get("/expiring", response_model=list[LicenseOut])
async def expiring_licenses(
    days: int = Query(30, ge=1),
    db: AsyncSession = Depends(get_db),
    _: PortalUser = Depends(get_current_user),
):
    now = datetime.now(timezone.utc)
    from datetime import timedelta
    threshold = now + timedelta(days=days)
    result = await db.execute(
        select(License).where(
            License.status == LicenseStatus.ACTIVE,
            License.expiry_date <= threshold,
            License.expiry_date >= now,
        )
    )
    return list(result.scalars().all())


@router.get("/", response_model=PaginatedLicensesDetail)
async def list_licenses(
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=500),
    status: Optional[LicenseStatus] = None,
    customer_id: Optional[int] = None,
    environment: Optional[Environment] = None,
    db: AsyncSession = Depends(get_db),
    _: PortalUser = Depends(get_current_user),
):
    # Build base filter conditions
    conditions = []
    if status:
        conditions.append(License.status == status)
    if customer_id:
        conditions.append(License.customer_id == customer_id)
    if environment:
        conditions.append(License.environment == environment)

    # Count
    count_q = select(func.count(License.id))
    for cond in conditions:
        count_q = count_q.where(cond)
    total = (await db.execute(count_q)).scalar_one()

    # Fetch with features eagerly loaded
    q = select(License).options(selectinload(License.features))
    for cond in conditions:
        q = q.where(cond)
    q = q.offset((page - 1) * page_size).limit(page_size).order_by(License.created_at.desc())
    items = (await db.execute(q)).scalars().all()

    return PaginatedLicensesDetail(total=total, page=page, page_size=page_size, items=list(items))


@router.post("/", response_model=LicenseOut, status_code=201)
async def create_license(
    body: LicenseCreate,
    db: AsyncSession = Depends(get_db),
    current_user: PortalUser = Depends(require_roles(UserRole.SUPERADMIN, UserRole.ADMIN)),
):
    # verify customer exists
    cust = (await db.execute(select(Customer).where(Customer.id == body.customer_id))).scalar_one_or_none()
    if not cust:
        raise HTTPException(status_code=404, detail="Customer not found")

    # count existing licenses for this customer+env to generate ID
    count_result = await db.execute(
        select(func.count()).where(
            License.customer_id == body.customer_id,
            License.environment == body.environment,
        )
    )
    count = count_result.scalar_one() + 1
    lic_id = _make_license_id(cust.code, body.environment.value, count)

    license = License(
        license_id=lic_id,
        customer_id=body.customer_id,
        environment=body.environment,
        issued_date=datetime.now(timezone.utc),
        expiry_date=body.expiry_date,
        grace_days=body.grace_days,
        max_users=body.max_users,
        max_storage_accounts=body.max_storage_accounts,
        notes=body.notes,
        created_by=current_user.id,
        status=LicenseStatus.ACTIVE,
    )
    db.add(license)
    await db.flush()

    # create default feature flags
    for code, enabled in DEFAULT_FEATURES.items():
        db.add(FeatureFlag(license_id=license.id, feature_code=code, enabled=enabled))

    await write_audit(db, AuditAction.LICENSE_CREATED, current_user.email, license.id,
                      {"license_id": lic_id, "customer": cust.name})
    await db.commit()
    await db.refresh(license)
    return license


@router.get("/{license_id}", response_model=LicenseDetail)
async def get_license(
    license_id: int,
    db: AsyncSession = Depends(get_db),
    _: PortalUser = Depends(get_current_user),
):
    return await _get_license_or_404(db, license_id)


@router.put("/{license_id}", response_model=LicenseOut)
async def update_license(
    license_id: int,
    body: LicenseUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: PortalUser = Depends(require_roles(UserRole.SUPERADMIN, UserRole.ADMIN)),
):
    lic = await _get_license_or_404(db, license_id)
    for field, value in body.model_dump(exclude_unset=True).items():
        setattr(lic, field, value)
    # clear cached license JSON so it gets re-signed on next download
    lic.license_json = None
    lic.license_hash = None
    db.add(lic)
    await write_audit(db, AuditAction.STATUS_CHANGED, current_user.email, lic.id,
                      {"updated_fields": list(body.model_dump(exclude_unset=True).keys())})
    await db.commit()
    await db.refresh(lic)
    return lic


@router.post("/{license_id}/renew", response_model=LicenseOut)
async def renew_license(
    license_id: int,
    body: LicenseRenew,
    db: AsyncSession = Depends(get_db),
    current_user: PortalUser = Depends(require_roles(UserRole.SUPERADMIN, UserRole.ADMIN)),
):
    lic = await _get_license_or_404(db, license_id)
    old_expiry = lic.expiry_date
    lic.expiry_date = body.new_expiry_date
    lic.status = LicenseStatus.ACTIVE
    lic.license_json = None
    lic.license_hash = None
    db.add(lic)
    await write_audit(db, AuditAction.LICENSE_RENEWED, current_user.email, lic.id,
                      {"old_expiry": str(old_expiry), "new_expiry": str(body.new_expiry_date)})
    await db.commit()
    await db.refresh(lic)
    return lic


@router.post("/{license_id}/revoke")
async def revoke_license(
    license_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: PortalUser = Depends(require_roles(UserRole.SUPERADMIN)),
):
    """
    Revoke a license early.

    Because the client server is fully offline (no external API calls), revoking
    in the admin portal DB alone does nothing to their running instance.

    This endpoint therefore does two things:
      1. Marks the license REVOKED in the portal DB.
      2. Generates and returns a signed revocation file — a valid LICENSE_KEY.json
         with expiry set to yesterday and all features disabled. You deliver this
         file to the client manually. Once they replace their LICENSE_KEY.json and
         reload (POST /api/licensing/reload/ or container restart), their instance
         will read status EXPIRED and block all features immediately.

    The revocation file is also stored in lic.license_json so it can be
    re-downloaded any time via GET /{license_id}/revocation-file.
    """
    lic = await _get_license_or_404(db, license_id)

    if lic.status == LicenseStatus.REVOKED:
        raise HTTPException(status_code=400, detail="License is already revoked.")

    # ── Build a revocation payload ────────────────────────────────────────────
    # Expiry = yesterday so the client backend immediately reads EXPIRED status.
    # grace_days = 0 so there is no grace period.
    # All features set to False so even if somehow loaded it blocks everything.
    yesterday = datetime.now(timezone.utc) - timedelta(days=1)

    # All features off
    feature_map = {ff.feature_code: False for ff in lic.features}

    # Resolve deployment_id for the payload
    deployment_id_str = "REVOKED"
    if lic.deployment_id:
        dep_result = await db.execute(
            select(Deployment).where(Deployment.id == lic.deployment_id)
        )
        dep = dep_result.scalar_one_or_none()
        if dep:
            deployment_id_str = dep.deployment_id

    revocation_payload = build_license_payload(
        license_id=lic.license_id,
        customer_name=lic.customer.name,
        customer_code=lic.customer.code,
        deployment_id=deployment_id_str,
        environment=lic.environment.value,
        issued=lic.issued_date,
        expiry=yesterday,           # expired yesterday
        grace_days=0,               # no grace period
        max_users=0,
        max_storage_accounts=0,
        features=feature_map,       # all False
    )

    signature, revocation_json = sign_license(revocation_payload)

    # ── Persist ───────────────────────────────────────────────────────────────
    lic.status = LicenseStatus.REVOKED
    # Store the revocation file so it can be re-downloaded later
    lic.license_json = revocation_json
    lic.license_hash = signature
    db.add(lic)

    await write_audit(
        db, AuditAction.LICENSE_REVOKED, current_user.email, lic.id,
        {
            "license_id": lic.license_id,
            "note": (
                "Revocation file generated. Deliver to client and ask them to replace "
                "LICENSE_KEY.json and reload (POST /api/licensing/reload/)."
            ),
        }
    )
    await db.commit()
    await db.refresh(lic)

    # ── Return the revocation file directly so the admin can download it now ──
    return Response(
        content=revocation_json,
        media_type="application/json",
        headers={
            "Content-Disposition": (
                f'attachment; filename="REVOCATION_{lic.license_id}.json"'
            ),
            # Also include a plain JSON summary header for the UI
            "X-Revocation-Note": (
                "Deliver this file to the client. They must replace their "
                "LICENSE_KEY.json and restart or call /api/licensing/reload/."
            ),
        },
    )


@router.get("/{license_id}/revocation-file")
async def download_revocation_file(
    license_id: int,
    db: AsyncSession = Depends(get_db),
    _: PortalUser = Depends(require_roles(UserRole.SUPERADMIN)),
):
    """
    Re-download the revocation file for a previously revoked license.
    Useful if the original revoke response was missed.
    """
    lic = await _get_license_or_404(db, license_id)

    if lic.status != LicenseStatus.REVOKED:
        raise HTTPException(
            status_code=400,
            detail="License is not revoked. Use /revoke first."
        )

    if not lic.license_json:
        raise HTTPException(
            status_code=404,
            detail="No revocation file found. Re-revoke the license to generate one."
        )

    return Response(
        content=lic.license_json,
        media_type="application/json",
        headers={
            "Content-Disposition": (
                f'attachment; filename="REVOCATION_{lic.license_id}.json"'
            ),
        },
    )


@router.get("/{license_id}/download")
async def download_license(
    license_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: PortalUser = Depends(get_current_user),
):
    lic = await _get_license_or_404(db, license_id)

    # Revoked licenses redirect to the revocation file endpoint
    if lic.status == LicenseStatus.REVOKED:
        raise HTTPException(
            status_code=400,
            detail=(
                "This license is revoked. Use GET /licenses/{id}/revocation-file "
                "to download the revocation file to deliver to the client."
            )
        )

    # resolve deployment_id string
    deployment_id_str = "UNASSIGNED"
    if lic.deployment_id:
        dep_result = await db.execute(select(Deployment).where(Deployment.id == lic.deployment_id))
        dep = dep_result.scalar_one_or_none()
        if dep:
            deployment_id_str = dep.deployment_id

    # build feature map
    feature_map = {ff.feature_code: ff.enabled for ff in lic.features}

    payload = build_license_payload(
        license_id=lic.license_id,
        customer_name=lic.customer.name,
        customer_code=lic.customer.code,
        deployment_id=deployment_id_str,
        environment=lic.environment.value,
        issued=lic.issued_date,
        expiry=lic.expiry_date,
        grace_days=lic.grace_days,
        max_users=lic.max_users,
        max_storage_accounts=lic.max_storage_accounts,
        features=feature_map,
    )

    signature, full_json = sign_license(payload)
    lic.license_hash = signature
    lic.license_json = full_json
    db.add(lic)
    await write_audit(db, AuditAction.LICENSE_DOWNLOADED, current_user.email, lic.id)
    await db.commit()

    return Response(
        content=full_json,
        media_type="application/json",
        headers={
            "Content-Disposition": f'attachment; filename="LICENSE_KEY_{lic.license_id}.json"'
        },
    )
