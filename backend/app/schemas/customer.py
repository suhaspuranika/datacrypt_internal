from datetime import datetime
from typing import Optional
from pydantic import BaseModel
from app.models.customer import Industry, Tier


class CustomerCreate(BaseModel):
    name: str
    code: str
    industry: Industry = Industry.OTHER
    country: Optional[str] = None
    contact_email: Optional[str] = None
    contact_name: Optional[str] = None
    phone: Optional[str] = None
    tier: Tier = Tier.STARTER


class CustomerUpdate(BaseModel):
    name: Optional[str] = None
    industry: Optional[Industry] = None
    country: Optional[str] = None
    contact_email: Optional[str] = None
    contact_name: Optional[str] = None
    phone: Optional[str] = None
    tier: Optional[Tier] = None
    is_active: Optional[bool] = None


class CustomerOut(BaseModel):
    id: int
    name: str
    code: str
    industry: Industry
    country: Optional[str]
    contact_email: Optional[str]
    contact_name: Optional[str]
    phone: Optional[str]
    tier: Tier
    is_active: bool
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}


class PaginatedCustomers(BaseModel):
    total: int
    page: int
    page_size: int
    items: list[CustomerOut]
