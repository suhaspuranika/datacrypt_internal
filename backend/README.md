# DataCrypta Admin Portal — Backend

FastAPI backend for the Dataprowess internal admin portal.  
Manages licenses, customers, deployments, and feature flags for DataCrypta.

---

## Quick Start (local dev)

### 1. Create a virtual environment

```bash
cd portal
python -m venv .venv

# Windows
.venv\Scripts\activate

# macOS / Linux
source .venv/bin/activate
```

### 2. Install dependencies

```bash
pip install -r requirements.txt
```

### 3. Configure environment

Copy `.env` and adjust values:

```bash
# .env is already present with SQLite defaults — edit as needed
```

### 4. Generate RSA key pair (one-time)

```bash
python generate_keys.py
```

This creates `keys/private.pem` and `keys/public.pem`.  
**Never commit `keys/private.pem` to version control.**  
Ship `keys/public.pem` inside the DataCrypta Docker image for license verification.

### 5. Run the server

```bash
uvicorn app.main:app --reload --port 8000
```

The server will:
- Create all database tables automatically on first run
- Seed the superadmin from `FIRST_SUPERADMIN_EMAIL` / `FIRST_SUPERADMIN_PASSWORD`
- Warn if RSA keys are missing

### 6. API docs

- Swagger UI: http://localhost:8000/docs
- ReDoc:       http://localhost:8000/redoc

---

## Default credentials

```
Email:    admin@dataprowess.com
Password: Admin@1234
```

Change the password immediately via `POST /auth/change-password`.

---

## Project structure

```
portal/
├── app/
│   ├── main.py              # FastAPI app, lifespan, CORS, router registration
│   ├── database.py          # Async SQLAlchemy engine + session factory
│   ├── models/              # SQLAlchemy ORM models
│   ├── schemas/             # Pydantic v2 request/response schemas
│   ├── routers/             # All API endpoints
│   ├── services/
│   │   ├── license_service.py   # RSA sign/verify, LICENSE_KEY.json generation
│   │   ├── auth_service.py      # JWT + bcrypt helpers
│   │   └── audit_service.py     # Audit log writer
│   ├── core/
│   │   ├── config.py        # pydantic-settings, all env vars
│   │   ├── security.py      # password hash, JWT encode/decode
│   │   └── dependencies.py  # get_db, get_current_user, require_roles
│   └── alembic/             # Alembic migrations
├── generate_keys.py         # RSA key generation utility
├── requirements.txt
├── Dockerfile
├── docker-compose.yml
├── alembic.ini
└── .env
```

---

## API overview

| Method | Path | Description |
|--------|------|-------------|
| POST | /auth/login | Get JWT token |
| GET  | /auth/me | Current user profile |
| POST | /auth/change-password | Change password |
| GET  | /customers/ | List customers (paginated) |
| POST | /customers/ | Create customer |
| GET  | /customers/{id} | Customer detail |
| PUT  | /customers/{id} | Update customer |
| DELETE | /customers/{id} | Soft delete |
| GET  | /customers/{id}/licenses | Customer licenses |
| GET  | /customers/{id}/deployments | Customer deployments |
| GET  | /licenses/ | List licenses (paginated) |
| POST | /licenses/ | Create license (auto-signs) |
| GET  | /licenses/{id} | License + feature flags |
| PUT  | /licenses/{id} | Update license |
| POST | /licenses/{id}/renew | Renew license |
| POST | /licenses/{id}/revoke | Revoke license (SUPERADMIN) |
| GET  | /licenses/{id}/download | Download LICENSE_KEY.json |
| GET  | /licenses/expiring | Expiring within N days |
| GET  | /licenses/{id}/features | List feature flags |
| PUT  | /licenses/{id}/features | Bulk update features |
| PUT  | /licenses/{id}/features/{code} | Toggle single feature |
| GET  | /deployments/ | List deployments |
| POST | /deployments/ | Create deployment |
| GET  | /deployments/{id} | Deployment detail |
| PUT  | /deployments/{id} | Update deployment |
| GET  | /deployments/offline | Deployments offline > N hours |
| POST | /heartbeat/ | Customer app heartbeat (API key) |
| GET  | /audit/ | Audit log (paginated) |
| GET  | /dashboard/stats | Dashboard statistics |
| GET  | /health | Health check |

---

## Auth

All endpoints except `/heartbeat` and `/health` require:
```
Authorization: Bearer <JWT token>
```

Heartbeat uses:
```
X-Api-Key: <HEARTBEAT_API_KEY from .env>
```

### Role permissions

| Role | Create/Update | Revoke/Delete | Read |
|------|--------------|---------------|------|
| SUPERADMIN | ✓ | ✓ | ✓ |
| ADMIN | ✓ | ✗ | ✓ |
| SUPPORT | ✗ | ✗ | ✓ |

---

## Docker

```bash
# Generate keys first
python generate_keys.py

# Build and run
docker compose up --build
```

The SQLite database is persisted in a named Docker volume `portal_data`.

---

## Environment variables

| Variable | Default | Description |
|----------|---------|-------------|
| `DATABASE_URL` | sqlite+aiosqlite:///./datacrypta_portal.db | DB connection string |
| `SECRET_KEY` | changeme | JWT signing secret (change in prod) |
| `ACCESS_TOKEN_EXPIRE_MINUTES` | 480 | Token TTL (8 hours) |
| `RSA_PRIVATE_KEY_PATH` | ./keys/private.pem | RSA private key for signing |
| `RSA_PUBLIC_KEY_PATH` | ./keys/public.pem | RSA public key |
| `HEARTBEAT_API_KEY` | heartbeat-secret-key | API key for /heartbeat |
| `CORS_ORIGINS` | http://localhost:5173 | Comma-separated allowed origins |
| `FIRST_SUPERADMIN_EMAIL` | admin@dataprowess.com | Seeded on first run |
| `FIRST_SUPERADMIN_PASSWORD` | Admin@1234 | Seeded on first run |
