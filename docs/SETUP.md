# GITVERSE Setup & Development Guide

## Prerequisites
- Node.js 22+ and npm 10+
- Python 3.12+
- PostgreSQL 16+ (optional for local development; SQLite works out-of-the-box for dev/tests)
- Git 2.40+
- Docker (optional, for container-isolated Real Git Sandbox and Compose stack)

## 1. Frontend Setup
```bash
cd frontend
npm install
npm run dev
```
The frontend runs at `http://localhost:5173` and proxies `/api/*` requests to `http://localhost:8000`.

## 2. Backend Setup
```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
# Edit .env if connecting to PostgreSQL:
# DATABASE_URL=postgresql+psycopg://postgres:password@localhost:5432/gitverse
alembic upgrade head
uvicorn app.main:app --reload --port 8000
```

## 3. Running Tests
```bash
# Frontend engine & UI unit tests
cd frontend && npm test

# Backend API, auth, security & real-Git parity tests
cd backend && .venv/bin/pytest -v
```
