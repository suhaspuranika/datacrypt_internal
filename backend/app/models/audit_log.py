import enum
from datetime import datetime, timezone

from sqlalchemy import DateTime, Enum, ForeignKey, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base


class AuditAction(str, enum.Enum):
    LICENSE_CREATED = "LICENSE_CREATED"
    LICENSE_RENEWED = "LICENSE_RENEWED"
    LICENSE_REVOKED = "LICENSE_REVOKED"
    FEATURE_CHANGED = "FEATURE_CHANGED"
    LICENSE_DOWNLOADED = "LICENSE_DOWNLOADED"
    HEARTBEAT_RECEIVED = "HEARTBEAT_RECEIVED"
    STATUS_CHANGED = "STATUS_CHANGED"
    DEPLOYMENT_REGISTERED = "DEPLOYMENT_REGISTERED"
    CUSTOMER_CREATED = "CUSTOMER_CREATED"
    CUSTOMER_UPDATED = "CUSTOMER_UPDATED"


class LicenseAuditLog(Base):
    __tablename__ = "license_audit_logs"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    license_id: Mapped[int | None] = mapped_column(ForeignKey("licenses.id"), nullable=True)
    action: Mapped[AuditAction] = mapped_column(Enum(AuditAction), nullable=False)
    performed_by: Mapped[str] = mapped_column(String(255), nullable=False, default="system")
    performed_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=lambda: datetime.now(timezone.utc)
    )
    details: Mapped[str | None] = mapped_column(Text, nullable=True)  # JSON string

    # relationship
    license: Mapped["License | None"] = relationship(  # noqa: F821
        "License", back_populates="audit_logs"
    )
