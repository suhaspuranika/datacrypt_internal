import enum
from datetime import datetime, timezone

from sqlalchemy import Boolean, DateTime, Enum, ForeignKey, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base


class Environment(str, enum.Enum):
    PROD = "PROD"
    UAT = "UAT"
    DEV = "DEV"


class LicenseStatus(str, enum.Enum):
    ACTIVE = "ACTIVE"
    GRACE = "GRACE"
    EXPIRED = "EXPIRED"
    REVOKED = "REVOKED"


class License(Base):
    __tablename__ = "licenses"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    license_id: Mapped[str] = mapped_column(String(100), unique=True, index=True, nullable=False)
    customer_id: Mapped[int] = mapped_column(ForeignKey("customers.id"), nullable=False)
    deployment_id: Mapped[int | None] = mapped_column(ForeignKey("deployments.id"), nullable=True)
    environment: Mapped[Environment] = mapped_column(Enum(Environment), default=Environment.PROD)
    issued_date: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    expiry_date: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    grace_days: Mapped[int] = mapped_column(Integer, default=30)
    status: Mapped[LicenseStatus] = mapped_column(
        Enum(LicenseStatus),
        default=LicenseStatus.ACTIVE,
        server_default=LicenseStatus.ACTIVE.value,
        nullable=False,
    )
    license_hash: Mapped[str | None] = mapped_column(Text, nullable=True)
    license_json: Mapped[str | None] = mapped_column(Text, nullable=True)
    max_users: Mapped[int] = mapped_column(Integer, default=0)
    max_storage_accounts: Mapped[int] = mapped_column(Integer, default=0)
    notes: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_by: Mapped[int | None] = mapped_column(ForeignKey("portal_users.id"), nullable=True)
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
        "Customer", back_populates="licenses"
    )
    deployment: Mapped["Deployment | None"] = relationship(  # noqa: F821
        "Deployment", back_populates="license", foreign_keys=[deployment_id]
    )
    created_by_user: Mapped["PortalUser | None"] = relationship(  # noqa: F821
        "PortalUser", back_populates="licenses_created", foreign_keys=[created_by]
    )
    features: Mapped[list["FeatureFlag"]] = relationship(  # noqa: F821
        "FeatureFlag", back_populates="license", cascade="all, delete-orphan"
    )
    audit_logs: Mapped[list["LicenseAuditLog"]] = relationship(  # noqa: F821
        "LicenseAuditLog", back_populates="license", cascade="all, delete-orphan"
    )
