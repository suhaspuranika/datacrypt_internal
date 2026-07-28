import enum
from datetime import datetime, timezone

from sqlalchemy import DateTime, Enum, ForeignKey, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base


class DeploymentStatus(str, enum.Enum):
    HEALTHY = "HEALTHY"
    WARNING = "WARNING"
    EXPIRED = "EXPIRED"
    OFFLINE = "OFFLINE"
    UNKNOWN = "UNKNOWN"


class Deployment(Base):
    __tablename__ = "deployments"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    deployment_id: Mapped[str] = mapped_column(String(100), unique=True, index=True, nullable=False)
    customer_id: Mapped[int] = mapped_column(ForeignKey("customers.id"), nullable=False)
    environment: Mapped[str] = mapped_column(String(20), default="PROD")
    version: Mapped[str | None] = mapped_column(String(50), nullable=True)
    status: Mapped[DeploymentStatus] = mapped_column(Enum(DeploymentStatus), default=DeploymentStatus.UNKNOWN)
    last_seen: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    last_upgrade: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    server_url: Mapped[str | None] = mapped_column(String(500), nullable=True)
    notes: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=lambda: datetime.now(timezone.utc)
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        onupdate=lambda: datetime.now(timezone.utc),
    )

    # relationships
    customer: Mapped["Customer"] = relationship(  # noqa: F821
        "Customer", back_populates="deployments"
    )
    license: Mapped["License | None"] = relationship(  # noqa: F821
        "License", back_populates="deployment", foreign_keys="License.deployment_id"
    )
