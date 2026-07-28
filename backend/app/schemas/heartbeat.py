from typing import Optional
from pydantic import BaseModel


class HeartbeatRequest(BaseModel):
    deployment_id: str
    license_id: str
    version: str
    status: Optional[str] = "HEALTHY"


class HeartbeatResponse(BaseModel):
    license_status: str
    grace_remaining_days: int
    features: dict[str, bool]
