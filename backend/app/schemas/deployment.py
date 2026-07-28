from datetime import datetime
from typing import Optional
from pydantic import BaseModel
from app.models.deployment import DeploymentStatus


class DeploymentCreate(BaseModel):
    deployment_id: str
    customer_id: int
    environment: str = "PROD"
    server_url: Optional[str] = None
    notes: Optional[str] = None


class DeploymentUpdate(BaseModel):
    environment: Optional[str] = None
    version: Optional[str] = None
    status: Optional[DeploymentStatus] = None
    server_url: Optional[str] = None
    notes: Optional[str] = None


class DeploymentOut(BaseModel):
    id: int
    deployment_id: str
    customer_id: int
    environment: str
    version: Optional[str]
    status: DeploymentStatus
    last_seen: Optional[datetime]
    last_upgrade: Optional[datetime]
    server_url: Optional[str]
    notes: Optional[str]
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}


class PaginatedDeployments(BaseModel):
    total: int
    page: int
    page_size: int
    items: list[DeploymentOut]
