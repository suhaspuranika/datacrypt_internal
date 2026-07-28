from datetime import datetime
from typing import Optional
from pydantic import BaseModel, field_validator
from app.models.license import Environment, LicenseStatus
from app.schemas.feature_flag import FeatureFlagOut


class LicenseCreate(BaseModel):
    customer_id: int
    environment: Environment = Environment.PROD
    expiry_date: datetime
    grace_days: int = 30
    max_users: int = 0
    max_storage_accounts: int = 0
    notes: Optional[str] = None


class LicenseUpdate(BaseModel):
    expiry_date: Optional[datetime] = None
    grace_days: Optional[int] = None
    max_users: Optional[int] = None
    max_storage_accounts: Optional[int] = None
    notes: Optional[str] = None
    deployment_id: Optional[int] = None


class LicenseRenew(BaseModel):
    new_expiry_date: datetime


class LicenseOut(BaseModel):
    id: int
    license_id: str
    customer_id: int
    deployment_id: Optional[int]
    environment: Environment
    issued_date: datetime
    expiry_date: datetime
    grace_days: int
    status: LicenseStatus = LicenseStatus.ACTIVE   # default guards against NULL rows in DB
    max_users: int
    max_storage_accounts: int
    notes: Optional[str]
    created_by: Optional[int]
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}

    @field_validator("status", mode="before")
    @classmethod
    def coerce_status(cls, v):
        """Coerce NULL / unknown DB values to ACTIVE so the frontend never receives None."""
        if v is None:
            return LicenseStatus.ACTIVE
        if isinstance(v, LicenseStatus):
            return v
        try:
            return LicenseStatus(str(v).upper())
        except ValueError:
            return LicenseStatus.ACTIVE


class LicenseDetail(LicenseOut):
    features: list[FeatureFlagOut] = []


class PaginatedLicenses(BaseModel):
    total: int
    page: int
    page_size: int
    items: list[LicenseOut]


class PaginatedLicensesDetail(BaseModel):
    total: int
    page: int
    page_size: int
    items: list[LicenseDetail]
