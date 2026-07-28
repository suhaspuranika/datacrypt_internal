from datetime import datetime
from typing import Optional
from pydantic import BaseModel
from app.models.audit_log import AuditAction


class AuditLogOut(BaseModel):
    id: int
    license_id: Optional[int]
    action: AuditAction
    performed_by: str
    performed_at: datetime
    details: Optional[str]

    model_config = {"from_attributes": True}


class PaginatedAuditLogs(BaseModel):
    total: int
    page: int
    page_size: int
    items: list[AuditLogOut]
