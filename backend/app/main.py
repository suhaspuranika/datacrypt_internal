import logging
import logging.config
from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from sqlalchemy import text, select

from app.core.config import settings
from app.database import engine, Base, AsyncSessionLocal
from app.services.license_service import keys_exist

# ── Logging setup ─────────────────────────────────────────────────────────────
logging.basicConfig(
    level=getattr(logging, settings.LOG_LEVEL.upper(), logging.INFO),
    format='{"time":"%(asctime)s","level":"%(levelname)s","name":"%(name)s","msg":"%(message)s"}',
    datefmt="%Y-%m-%dT%H:%M:%S",
)
logger = logging.getLogger("portal")


# ── Lifespan ──────────────────────────────────────────────────────────────────
@asynccontextmanager
async def lifespan(app: FastAPI):
    logger.info("Starting DataCrypta Admin Portal...")

    # 1. Create all tables (Alembic handles migrations in prod; this covers dev)
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    logger.info("Database tables verified/created.")

    # 2. Verify RSA keys exist
    if not keys_exist():
        logger.warning(
            "RSA key files not found at %s / %s — license signing/download will fail. "
            "Run: python generate_keys.py",
            settings.RSA_PRIVATE_KEY_PATH,
            settings.RSA_PUBLIC_KEY_PATH,
        )
    else:
        logger.info("RSA keys loaded from %s", settings.RSA_PRIVATE_KEY_PATH)

    # 3. Seed superadmin if no users exist
    await _seed_superadmin()

    logger.info("Portal ready. CORS origins: %s", settings.cors_origins_list)
    yield

    await engine.dispose()
    logger.info("Portal shutdown complete.")


async def _seed_superadmin():
    """Create first superadmin from env vars if no users exist."""
    from app.models.portal_user import PortalUser, UserRole
    from app.core.security import hash_password

    async with AsyncSessionLocal() as db:
        result = await db.execute(select(PortalUser).limit(1))
        if result.scalar_one_or_none() is not None:
            return  # users already exist

        logger.info("No users found — seeding superadmin: %s", settings.FIRST_SUPERADMIN_EMAIL)
        superadmin = PortalUser(
            email=settings.FIRST_SUPERADMIN_EMAIL,
            name="Super Admin",
            hashed_password=hash_password(settings.FIRST_SUPERADMIN_PASSWORD),
            role=UserRole.SUPERADMIN,
            is_active=True,
        )
        db.add(superadmin)
        await db.commit()
        logger.info("Superadmin created: %s", settings.FIRST_SUPERADMIN_EMAIL)


# ── App factory ───────────────────────────────────────────────────────────────
app = FastAPI(
    title="DataCrypta Admin Portal API",
    version="1.0.0",
    description="Internal Dataprowess portal for managing DataCrypta licenses, customers and deployments.",
    lifespan=lifespan,
    docs_url="/docs",
    redoc_url="/redoc",
)

# ── CORS ──────────────────────────────────────────────────────────────────────
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# ── Global error handlers ─────────────────────────────────────────────────────
@app.exception_handler(Exception)
async def unhandled_exception_handler(request: Request, exc: Exception):
    import uuid
    error_id = str(uuid.uuid4())[:8]
    logger.exception("Unhandled error [%s]: %s", error_id, exc)
    return JSONResponse(
        status_code=500,
        content={"detail": "An internal server error occurred.", "code": "INTERNAL_ERROR", "error_id": error_id},
    )


# ── Routers ───────────────────────────────────────────────────────────────────
from app.routers import (  # noqa: E402 — import after app creation
    auth,
    customers,
    licenses,
    feature_flags,
    deployments,
    heartbeat,
    audit_logs,
    dashboard,
    keys,
)

app.include_router(auth.router)
app.include_router(customers.router)
app.include_router(licenses.router)
app.include_router(feature_flags.router)
app.include_router(deployments.router)
app.include_router(heartbeat.router)
app.include_router(audit_logs.router)
app.include_router(dashboard.router)
app.include_router(keys.router)


# ── Health check ──────────────────────────────────────────────────────────────
@app.get("/health", tags=["Health"])
async def health():
    return {"status": "ok", "version": "1.0.0"}


# ── Run directly ──────────────────────────────────────────────────────────────
if __name__ == "__main__":
    import uvicorn
    uvicorn.run("app.main:app", host="127.0.0.1", port=settings.PORT, reload=True)
