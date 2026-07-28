# expose all models so Alembic picks them up
from app.models.portal_user import PortalUser
from app.models.customer import Customer
from app.models.license import License
from app.models.deployment import Deployment
from app.models.feature_flag import FeatureFlag
from app.models.audit_log import LicenseAuditLog
