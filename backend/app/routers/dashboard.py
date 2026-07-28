from datetime import datetime, timezone, timedelta

from fastapi import APIRouter, Depends
from pydantic import BaseModel
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.dependencies import get_db, get_current_user
from app.models.customer import Customer, Tier
from app.models.deployment import Deployment, DeploymentStatus
from app.models.license import License, LicenseStatus
from app.models.portal_user import PortalUser

router = APIRouter(prefix="/dashboard", tags=["Dashboard"])


class TierBreakdown(BaseModel):
    STARTER: int = 0
    PROFESSIONAL: int = 0
    ENTERPRISE: int = 0


class DashboardStats(BaseModel):
    total_customers: int
    active_licenses: int
    expiring_soon: int
    expired_count: int
    grace_count: int
    revoked_count: int
    offline_deployments: int
    revenue_tier_breakdown: TierBreakdown


@router.get("/stats", response_model=DashboardStats)
async def dashboard_stats(
    db: AsyncSession = Depends(get_db),
    _: PortalUser = Depends(get_current_user),
):
    now = datetime.now(timezone.utc)
    soon = now + timedelta(days=30)

    total_customers = (await db.execute(
        select(func.count()).select_from(Customer).where(Customer.is_active == True)  # noqa: E712
    )).scalar_one()

    active_licenses = (await db.execute(
        select(func.count()).select_from(License).where(License.status == LicenseStatus.ACTIVE)
    )).scalar_one()

    expiring_soon = (await db.execute(
        select(func.count()).select_from(License).where(
            License.status == LicenseStatus.ACTIVE,
            License.expiry_date <= soon,
            License.expiry_date >= now,
        )
    )).scalar_one()

    expired_count = (await db.execute(
        select(func.count()).select_from(License).where(License.status == LicenseStatus.EXPIRED)
    )).scalar_one()

    grace_count = (await db.execute(
        select(func.count()).select_from(License).where(License.status == LicenseStatus.GRACE)
    )).scalar_one()

    revoked_count = (await db.execute(
        select(func.count()).select_from(License).where(License.status == LicenseStatus.REVOKED)
    )).scalar_one()

    offline_threshold = now - timedelta(hours=24)
    offline_deployments = (await db.execute(
        select(func.count()).select_from(Deployment).where(
            Deployment.last_seen < offline_threshold
        )
    )).scalar_one()

    # tier breakdown — count active customers per tier
    tier_rows = (await db.execute(
        select(Customer.tier, func.count(Customer.id))
        .where(Customer.is_active == True)  # noqa: E712
        .group_by(Customer.tier)
    )).all()

    tier_map = {row[0]: row[1] for row in tier_rows}
    breakdown = TierBreakdown(
        STARTER=tier_map.get(Tier.STARTER, 0),
        PROFESSIONAL=tier_map.get(Tier.PROFESSIONAL, 0),
        ENTERPRISE=tier_map.get(Tier.ENTERPRISE, 0),
    )

    return DashboardStats(
        total_customers=total_customers,
        active_licenses=active_licenses,
        expiring_soon=expiring_soon,
        expired_count=expired_count,
        grace_count=grace_count,
        revoked_count=revoked_count,
        offline_deployments=offline_deployments,
        revenue_tier_breakdown=breakdown,
    )
