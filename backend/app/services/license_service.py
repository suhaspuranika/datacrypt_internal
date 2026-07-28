import base64
import json
from datetime import date, datetime, timezone
from pathlib import Path

from cryptography.hazmat.primitives import hashes, serialization
from cryptography.hazmat.primitives.asymmetric import padding

from app.core.config import settings
from app.models.feature_flag import FeatureCode


def _load_private_key():
    path = Path(settings.RSA_PRIVATE_KEY_PATH)
    if not path.exists():
        raise FileNotFoundError(f"RSA private key not found: {path}")
    with open(path, "rb") as f:
        return serialization.load_pem_private_key(f.read(), password=None)


def _load_public_key():
    path = Path(settings.RSA_PUBLIC_KEY_PATH)
    if not path.exists():
        raise FileNotFoundError(f"RSA public key not found: {path}")
    with open(path, "rb") as f:
        return serialization.load_pem_public_key(f.read())


def _serialize_value(v):
    """Make datetime/date JSON-serializable."""
    if isinstance(v, (datetime, date)):
        return v.isoformat()[:10]  # YYYY-MM-DD
    return v


def build_license_payload(
    license_id: str,
    customer_name: str,
    customer_code: str,
    deployment_id: str,
    environment: str,
    issued: datetime,
    expiry: datetime,
    grace_days: int,
    max_users: int,
    max_storage_accounts: int,
    features: dict[FeatureCode, bool],
) -> dict:
    return {
        "license_id": license_id,
        "customer": customer_name,
        "customer_code": customer_code,
        "deployment_id": deployment_id,
        "environment": environment,
        "issued": issued.isoformat()[:10],
        "expiry": expiry.isoformat()[:10],
        "grace_days": grace_days,
        "max_users": max_users,
        "max_storage_accounts": max_storage_accounts,
        "features": {
            code.value.lower(): enabled
            for code, enabled in features.items()
        },
    }


def sign_license(payload: dict) -> tuple[str, str]:
    """
    Returns (signature_b64, full_license_json_string).
    Canonical form: sorted keys, no spaces.
    """
    canonical = json.dumps(payload, sort_keys=True, separators=(",", ":"))
    private_key = _load_private_key()

    signature_bytes = private_key.sign(
        canonical.encode("utf-8"),
        padding.PKCS1v15(),
        hashes.SHA256(),
    )
    signature_b64 = base64.b64encode(signature_bytes).decode("utf-8")

    full_payload = {**payload, "signature": signature_b64}
    full_json = json.dumps(full_payload, indent=2)
    return signature_b64, full_json


def verify_license(full_license_json: str) -> bool:
    """Verify a LICENSE_KEY.json string. Returns True if valid."""
    try:
        data = json.loads(full_license_json)
        signature_b64 = data.pop("signature")
        canonical = json.dumps(data, sort_keys=True, separators=(",", ":"))
        signature_bytes = base64.b64decode(signature_b64)
        public_key = _load_public_key()
        public_key.verify(
            signature_bytes,
            canonical.encode("utf-8"),
            padding.PKCS1v15(),
            hashes.SHA256(),
        )
        return True
    except Exception:
        return False


def keys_exist() -> bool:
    return (
        Path(settings.RSA_PRIVATE_KEY_PATH).exists()
        and Path(settings.RSA_PUBLIC_KEY_PATH).exists()
    )
