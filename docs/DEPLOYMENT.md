# GITVERSE Deployment Guide

## Frontend (Vercel)
1. Connect repository and set **Root Directory** to `frontend`.
2. Build Command: `npm run build`
3. Output Directory: `dist`
4. `frontend/vercel.json` handles SPA client-side route rewrites.
5. Configure API proxy/rewrites or `VITE_API_BASE_URL` if deploying backend on a separate origin.

## Backend & Database (Container Hosting + Managed PostgreSQL)
1. Provision a Managed PostgreSQL database (e.g., Supabase, Neon, RDS, Cloud SQL).
2. Deploy `backend/Dockerfile` to any container host (Fly.io, Cloud Run, Render, ECS, Kubernetes).
3. Set environment variables:
   - `DATABASE_URL=postgresql+psycopg://user:pass@host:5432/gitverse`
   - `JWT_SECRET_KEY=<64-char random secret>`
   - `CORS_ORIGINS=https://your-vercel-domain.vercel.app`
   - `SANDBOX_TIMEOUT_SECONDS=5`
   - `SANDBOX_MAX_OUTPUT_BYTES=65536`
4. Startup runs `alembic upgrade head` automatically before launching `uvicorn`.
