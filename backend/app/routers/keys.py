"""
Key management endpoints — internal use only (SUPERADMIN only).

GET  /keys/status         — check if keys exist + show public key (safe to display)
GET  /keys/public-key     — download public.pem as a file (to embed in client Docker image)
POST /keys/generate       — generate a brand-new RSA-2048 key pair
                            WARNING: regenerating invalidates ALL existing signed licenses.
                            Only use on first setup or after a private key breach.
"""

import logging
from pathlib import Path

from cryptography.hazmat.primitives import serialization
from cryptography.hazmat.primitives.asymmetric import rsa
from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import PlainTextResponse, Response

from app.core.config import settings
from app.core.dependencies import get_current_user, require_roles
from app.models.portal_user import PortalUser, UserRole

logger = logging.getLogger("portal.keys")

router = APIRouter(prefix="/keys", tags=["Key Management"])

# ─────────────────────────────────────────────────────────────────────────────
# Helpers
# ─────────────────────────────────────────────────────────────────────────────

def _private_key_path() -> Path:
    return Path(settings.RSA_PRIVATE_KEY_PATH)


def _public_key_path() -> Path:
    return Path(settings.RSA_PUBLIC_KEY_PATH)


def _keys_exist() -> bool:
    return _private_key_path().exists() and _public_key_path().exists()


def _read_public_pem() -> str:
    path = _public_key_path()
    if not path.exists():
        raise HTTPException(status_code=404, detail="Public key not found. Run key generation first.")
    return path.read_text().strip()


# ─────────────────────────────────────────────────────────────────────────────
# Endpoints
# ─────────────────────────────────────────────────────────────────────────────

@router.get("/status")
async def key_status(
    _: PortalUser = Depends(get_current_user),
):
    """
    Returns whether the RSA key pair exists and shows the public key content.
    Safe to call — private key is never returned.
    """
    exist = _keys_exist()
    result = {
        "private_key_exists": _private_key_path().exists(),
        "public_key_exists": _public_key_path().exists(),
        "keys_ready": exist,
        "private_key_path": str(_private_key_path()),
        "public_key_path": str(_public_key_path()),
        "public_key_pem": None,
    }
    if exist:
        result["public_key_pem"] = _read_public_pem()

    return result


@router.get("/public-key", response_class=PlainTextResponse)
async def download_public_key(
    _: PortalUser = Depends(get_current_user),
):
    """
    Returns the public key PEM as plain text.

    Use this to:
    - Copy the value into DATAPROWESS_PUBLIC_KEY_PEM in the client's .env
    - Embed it in the DataCrypta Docker image as dataprowess_public.pem
    """
    pem = _read_public_pem()
    return PlainTextResponse(
        content=pem,
        headers={
            "Content-Disposition": 'attachment; filename="dataprowess_public.pem"',
        },
    )


@router.post("/generate")
async def generate_key_pair(
    current_user: PortalUser = Depends(require_roles(UserRole.SUPERADMIN)),
):
    """
    Generates a new RSA-2048 key pair and saves to disk.

    ⚠️  WARNING — DESTRUCTIVE OPERATION:
    This overwrites the existing private.pem and public.pem.
    All previously signed LICENSE_KEY.json files become INVALID immediately
    because they were signed with the old private key.
    You must:
      1. Re-download all active licenses from the portal (they will be re-signed)
      2. Deliver new LICENSE_KEY.json to every client
      3. Update DATAPROWESS_PUBLIC_KEY_PEM in every client's environment

    Only use this on:
      - First-time setup (no keys exist yet)
      - Emergency key rotation after a private key breach
    """
    keys_dir = _private_key_path().parent
    keys_dir.mkdir(parents=True, exist_ok=True)

    already_existed = _keys_exist()

    try:
        # Generate RSA-2048 key pair
        private_key = rsa.generate_private_key(
            public_exponent=65537,
            key_size=2048,
        )

        # Serialize private key (no encryption — protected by server filesystem permissions)
        private_pem = private_key.private_bytes(
            encoding=serialization.Encoding.PEM,
            format=serialization.PrivateFormat.TraditionalOpenSSL,
            encryption_algorithm=serialization.NoEncryption(),
        )

        # Serialize public key
        public_pem = private_key.public_key().public_bytes(
            encoding=serialization.Encoding.PEM,
            format=serialization.PublicFormat.SubjectPublicKeyInfo,
        )

        # Write to disk (atomic-ish: write private first, then public)
        _private_key_path().write_bytes(private_pem)
        _public_key_path().write_bytes(public_pem)

        public_pem_str = public_pem.decode("utf-8").strip()

        action = "rotated (existing keys overwritten)" if already_existed else "generated (first time setup)"
        logger.warning(
            "RSA key pair %s by %s. "
            "All previously signed licenses are now INVALID.",
            action,
            current_user.email,
        )

        return {
            "message": f"RSA-2048 key pair {action} successfully.",
            "warning": (
                "All previously signed LICENSE_KEY.json files are now INVALID. "
                "Re-download and redistribute all active licenses."
            ) if already_existed else (
                "Keys generated for the first time. "
                "Copy the public_key_pem value into your client deployments as "
                "DATAPROWESS_PUBLIC_KEY_PEM environment variable."
            ),
            "public_key_pem": public_pem_str,
            "next_steps": [
                "1. Copy 'public_key_pem' above into DATAPROWESS_PUBLIC_KEY_PEM env var for all client deployments",
                "2. Re-download all active licenses via GET /licenses/{id}/download",
                "3. Deliver new LICENSE_KEY.json files to all clients",
                "4. Clients restart their Docker containers (or call POST /api/licensing/reload/)",
            ] if already_existed else [
                "1. Copy 'public_key_pem' above into DATAPROWESS_PUBLIC_KEY_PEM env var for all client deployments",
                "2. Generate your first license via POST /licenses/",
                "3. Download via GET /licenses/{id}/download and deliver to client",
            ],
        }

    except Exception as exc:
        logger.error("Key generation failed: %s", exc, exc_info=True)
        raise HTTPException(status_code=500, detail=f"Key generation failed: {str(exc)}")
