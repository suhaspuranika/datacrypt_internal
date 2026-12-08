import enum

from sqlalchemy import Boolean, Enum, ForeignKey, Integer
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base


class FeatureCode(str, enum.Enum):
    AZURE_STORAGE = "AZURE_STORAGE"
    AZURE_FILE_SHARE = "AZURE_FILE_SHARE"
    S3_STORAGE = "S3_STORAGE"
    GCP_STORAGE = "GCP_STORAGE"
    MASKING = "MASKING"
    DELETION = "DELETION"
    AUDIT = "AUDIT"
    AI_CLASSIFICATION = "AI_CLASSIFICATION"
    DB_MASKING = "DB_MASKING"
    # Legacy — kept for backward compatibility with existing DB rows
    BULK_UPLOAD = "BULK_UPLOAD"
    REPORTING = "REPORTING"


ALL_FEATURES = list(FeatureCode)

DEFAULT_FEATURES: dict[FeatureCode, bool] = {
    FeatureCode.AZURE_STORAGE: True,
    FeatureCode.AZURE_FILE_SHARE: False,
    FeatureCode.S3_STORAGE: False,
    FeatureCode.GCP_STORAGE: False,
    FeatureCode.MASKING: True,
    FeatureCode.DELETION: False,
    FeatureCode.AUDIT: True,
    FeatureCode.AI_CLASSIFICATION: False,
    FeatureCode.DB_MASKING: False,
    FeatureCode.BULK_UPLOAD: False,
    FeatureCode.REPORTING: False,
}


class FeatureFlag(Base):
    __tablename__ = "feature_flags"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    license_id: Mapped[int] = mapped_column(ForeignKey("licenses.id"), nullable=False)
    feature_code: Mapped[FeatureCode] = mapped_column(Enum(FeatureCode), nullable=False)
    enabled: Mapped[bool] = mapped_column(Boolean, default=False)

    # relationship
    license: Mapped["License"] = relationship("License", back_populates="features")  # noqa: F821
