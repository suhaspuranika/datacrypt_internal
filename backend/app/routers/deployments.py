from datetime import datetime, timezone, timedelta
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.dependencies import get_db, get_current_user, require_roles
from app.models.audit_log import AuditAction
from app.models.customer import Customer
from app.models.deployment import Deployment, DeploymentStatus
from app.models.portal_user import PortalUser, UserRole
from app.schemas.deployment import (
    DeploymentCreate, DeploymentOut, DeploymentUpdate, PaginatedDeployments
)
from app.services.audit_service import write_audit

router = APIRouter(prefix="/deployments", tags=["Deployments"])


@router.get("/offline", response_model=list[DeploymentOut])
async def offline_deployments(
    hours: int = Query(24, ge=1),
    db: AsyncSession = Depends(get_db),
    _: PortalUser = Depends(get_current_user),
):
    threshold = datetime.now(timezone.utc) - timedelta(hours=hours)
    result = await db.execute(
        select(Deployment).where(
            Deployment.last_seen < threshold,
            Deployment.status != DeploymentStatus.OFFLINE,
        )
    )
    return list(result.scalars().all())


@router.get("/", response_model=PaginatedDeployments)
async def list_deployments(
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=500),
    status: Optional[DeploymentStatus] = None,
    customer_id: Optional[int] = None,
    environment: Optional[str] = None,
    db: AsyncSession = Depends(get_db),
    _: PortalUser = Depends(get_current_user),
):
    q = select(Deployment)
    if status:
        q = q.where(Deployment.status == status)
    if customer_id:
        q = q.where(Deployment.customer_id == customer_id)
    if environment:
        q = q.where(Deployment.environment == environment)

    total = (await db.execute(select(func.count()).select_from(q.subquery()))).scalar_one()
    q = q.offset((page - 1) * page_size).limit(page_size).order_by(Deployment.created_at.desc())
    items = (await db.execute(q)).scalars().all()
    return PaginatedDeployments(total=total, page=page, page_size=page_size, items=list(items))


@router.post("/", response_model=DeploymentOut, status_code=201)
async def create_deployment(
    body: DeploymentCreate,
    db: AsyncSession = Depends(get_db),
    current_user: PortalUser = Depends(require_roles(UserRole.SUPERADMIN, UserRole.ADMIN)),
):
    # verify customer
    cust = (await db.execute(select(Customer).where(Customer.id == body.customer_id))).scalar_one_or_none()
    if not cust:
        raise HTTPException(status_code=404, detail="Customer not found")

    # check deployment_id uniqueness
    existing = (await db.execute(
        select(Deployment).where(Deployment.deployment_id == body.deployment_id)
    )).scalar_one_or_none()
    if existing:
        raise HTTPException(status_code=400, detail="Deployment ID already exists")

    dep = Deployment(**body.model_dump())
    db.add(dep)
    await db.flush()
    await write_audit(db, AuditAction.DEPLOYMENT_REGISTERED, current_user.email,
                      details={"deployment_id": body.deployment_id, "customer": cust.name})
    await db.commit()
    await db.refresh(dep)
    return dep


@router.get("/{deployment_id}", response_model=DeploymentOut)
async def get_deployment(
    deployment_id: int,
    db: AsyncSession = Depends(get_db),
    _: PortalUser = Depends(get_current_user),
):
    result = await db.execute(select(Deployment).where(Deployment.id == deployment_id))
    dep = result.scalar_one_or_none()
    if not dep:
        raise HTTPException(status_code=404, detail="Deployment not found")
    return dep


@router.put("/{deployment_id}", response_model=DeploymentOut)
async def update_deployment(
    deployment_id: int,
    body: DeploymentUpdate,
    db: AsyncSession = Depends(get_db),
    _: PortalUser = Depends(require_roles(UserRole.SUPERADMIN, UserRole.ADMIN)),
):
    result = await db.execute(select(Deployment).where(Deployment.id == deployment_id))
    dep = result.scalar_one_or_none()
    if not dep:
        raise HTTPException(status_code=404, detail="Deployment not found")

    for field, value in body.model_dump(exclude_unset=True).items():
        setattr(dep, field, value)
    db.add(dep)
    await db.commit()
    await db.refresh(dep)
    return dep
