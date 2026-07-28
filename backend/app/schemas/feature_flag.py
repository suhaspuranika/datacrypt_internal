from pydantic import BaseModel
from app.models.feature_flag import FeatureCode


class FeatureFlagOut(BaseModel):
    id: int
    license_id: int
    feature_code: FeatureCode
    enabled: bool

    model_config = {"from_attributes": True}


class FeatureFlagUpdate(BaseModel):
    feature_code: FeatureCode
    enabled: bool


class FeatureFlagBulkUpdate(BaseModel):
    features: list[FeatureFlagUpdate]


class FeatureFlagToggle(BaseModel):
    enabled: bool
