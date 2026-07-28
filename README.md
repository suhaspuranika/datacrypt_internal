# DataCrypta Admin Portal

Internal Dataprowess admin portal for managing DataCrypta licenses, customers, deployments, and feature flags.

## Tech Stack

| Layer    | Technology                          |
| -------- | ----------------------------------- |
| Frontend | React 18, Vite, React Router, Recharts |
| Backend  | FastAPI, SQLAlchemy (async), Alembic |
| Database | SQLite (dev) / PostgreSQL (prod)    |
| Auth     | JWT-based (access + refresh tokens) |

## Project Structure

```
admin-portal/
├── src/                  # React frontend
│   ├── components/       # Reusable UI components
│   ├── context/          # React context providers
│   ├── pages/            # Route pages
│   ├── services/         # API service layer
│   └── App.jsx           # Root component & routing
├── backend/              # FastAPI backend
│   ├── app/
│   │   ├── core/         # Config, security, dependencies
│   │   ├── models/       # SQLAlchemy models
│   │   ├── routers/      # API route handlers
│   │   ├── schemas/      # Pydantic request/response schemas
│   │   ├── services/     # Business logic
│   │   ├── alembic/      # Database migrations
│   │   ├── database.py   # DB engine & session
│   │   └── main.py       # FastAPI app entry point
│   └── alembic.ini       # Alembic config
├── public/               # Static assets
└── package.json          # Frontend dependencies
```

## Getting Started

### Prerequisites

- Node.js 18+
- Python 3.11+
- pip / uv

### Frontend Setup

```bash
npm install
npm run dev
```

The frontend runs at `http://localhost:5173` by default.

### Backend Setup

```bash
cd backend
python -m venv .venv
.venv\Scripts\activate        # Windows
# source .venv/bin/activate   # macOS/Linux

pip install -r requirements.txt
```

Create a `backend/.env` file with the required environment variables (see `backend/app/core/config.py` for reference).

Start the backend server:

```bash
cd backend
uvicorn app.main:app --reload --port 8000
```

The API docs are available at `http://localhost:8000/docs`.

## Environment Variables

Configuration is loaded from `.env` files. Key variables:

- `DATABASE_URL` — Database connection string
- `JWT_SECRET` — Secret for signing JWT tokens
- `FIRST_SUPERADMIN_EMAIL` / `FIRST_SUPERADMIN_PASSWORD` — Seed admin credentials
- `RSA_PRIVATE_KEY_PATH` / `RSA_PUBLIC_KEY_PATH` — License signing keys
- `CORS_ORIGINS` — Allowed frontend origins

## Available Scripts

| Command           | Description               |
| ----------------- | ------------------------- |
| `npm run dev`     | Start frontend dev server |
| `npm run build`   | Build frontend for prod   |
| `npm run lint`    | Run ESLint                |
| `npm run preview` | Preview production build  |

## API Endpoints

- `/health` — Health check
- `/api/auth/` — Authentication (login, refresh, me)
- `/api/customers/` — Customer CRUD
- `/api/licenses/` — License management
- `/api/feature-flags/` — Feature flag management
- `/api/deployments/` — Deployment tracking
- `/api/heartbeat/` — Client heartbeat endpoint
- `/api/audit-logs/` — Audit trail
- `/api/dashboard/` — Dashboard stats
- `/api/keys/` — RSA key management
