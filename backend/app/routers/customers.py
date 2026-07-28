from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.dependencies import get_db, get_current_user, require_roles
from app.models.customer import Customer, Industry, Tier
from app.models.portal_user import PortalUser, UserRole
from app.schemas.customer import CustomerCreate, CustomerOut, CustomerUpdate, PaginatedCustomers
from app.schemas.license import LicenseOut
from app.schemas.deployment import DeploymentOut
from app.models.license import License
from app.models.deployment import Deployment

router = APIRouter(prefix="/customers", tags=["Customers"])


@router.get("/", response_model=PaginatedCustomers)
async def list_customers(
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=500),
    tier: Optional[Tier] = None,
    industry: Optional[Industry] = None,
    is_active: Optional[bool] = None,
    db: AsyncSession = Depends(get_db),
    _: PortalUser = Depends(get_current_user),
):
    q = select(Customer)
    if tier:
        q = q.where(Customer.tier == tier)
    if industry:
        q = q.where(Customer.industry == industry)
    if is_active is not None:
        q = q.where(Customer.is_active == is_active)

    total_result = await db.execute(select(func.count()).select_from(q.subquery()))
    total = total_result.scalar_one()

    q = q.offset((page - 1) * page_size).limit(page_size).order_by(Customer.created_at.desc())
    result = await db.execute(q)
    items = result.scalars().all()

    return PaginatedCustomers(total=total, page=page, page_size=page_size, items=list(items))


@router.post("/", response_model=CustomerOut, status_code=201)
async def create_customer(
    body: CustomerCreate,
    db: AsyncSession = Depends(get_db),
    current_user: PortalUser = Depends(require_roles(UserRole.SUPERADMIN, UserRole.ADMIN)),
):
    # check code uniqueness
    existing = await db.execute(select(Customer).where(Customer.code == body.code.upper()))
    if existing.scalar_one_or_none():
        raise HTTPException(status_code=400, detail=f"Customer code '{body.code}' already exists")

    data = body.model_dump()
    data["code"] = data["code"].upper()
    customer = Customer(**data)
    db.add(customer)
    await db.commit()
    await db.refresh(customer)
    return customer


@router.get("/{customer_id}", response_model=CustomerOut)
async def get_customer(
    customer_id: int,
    db: AsyncSession = Depends(get_db),
    _: PortalUser = Depends(get_current_user),
):
    result = await db.execute(select(Customer).where(Customer.id == customer_id))
    customer = result.scalar_one_or_none()
    if not customer:
        raise HTTPException(status_code=404, detail="Customer not found")
    return customer


@router.put("/{customer_id}", response_model=CustomerOut)
async def update_customer(
    customer_id: int,
    body: CustomerUpdate,
    db: AsyncSession = Depends(get_db),
    _: PortalUser = Depends(require_roles(UserRole.SUPERADMIN, UserRole.ADMIN)),
):
    result = await db.execute(select(Customer).where(Customer.id == customer_id))
    customer = result.scalar_one_or_none()
    if not customer:
        raise HTTPException(status_code=404, detail="Customer not found")

    for field, value in body.model_dump(exclude_unset=True).items():
        setattr(customer, field, value)

    db.add(customer)
    await db.commit()
    await db.refresh(customer)
    return customer


@router.delete("/{customer_id}", status_code=204)
async def delete_customer(
    customer_id: int,
    db: AsyncSession = Depends(get_db),
    _: PortalUser = Depends(require_roles(UserRole.SUPERADMIN)),
):
    result = await db.execute(select(Customer).where(Customer.id == customer_id))
    customer = result.scalar_one_or_none()
    if not customer:
        raise HTTPException(status_code=404, detail="Customer not found")
    customer.is_active = False
    db.add(customer)
    await db.commit()


@router.get("/{customer_id}/licenses", response_model=list[LicenseOut])
async def customer_licenses(
    customer_id: int,
    db: AsyncSession = Depends(get_db),
    _: PortalUser = Depends(get_current_user),
):
    result = await db.execute(select(License).where(License.customer_id == customer_id))
    return list(result.scalars().all())


@router.get("/{customer_id}/deployments", response_model=list[DeploymentOut])
async def customer_deployments(
    customer_id: int,
    db: AsyncSession = Depends(get_db),
    _: PortalUser = Depends(get_current_user),
):
    result = await db.execute(select(Deployment).where(Deployment.customer_id == customer_id))
    return list(result.scalars().all())
