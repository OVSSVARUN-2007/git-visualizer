# GITVERSE — Interactive Git Learning & Visualization Platform

> **"Understand Git. Visualize Everything. Master Version Control."**

GITVERSE is a full-stack interactive educational platform designed to teach the complete Git ecosystem—from absolute beginner concepts to advanced Git internals, collaborative workflows, conflict resolution, and recovery.

## Core Architecture

- **Frontend (`/frontend`)**: React 19, TypeScript, Vite, Tailwind CSS, Framer Motion, Zustand, React Router, Lucide Icons, D3.js, and `@xterm/xterm`.
- **Deterministic Git State Engine (`/frontend/src/engine`)**: In-browser Git simulation modeling Working Directory, Staging Index, Object Database (blobs, trees, commits, tags), References (`HEAD`, branches, remotes, tags), Reflog, Stash, Bisect, Merge (fast-forward, 3-way, `--no-ff`, `--squash`, conflict markers), Rebase (replay, `-i` reorder/squash/edit/drop, conflicts), Reset (`--soft`, `--mixed`, `--hard`), Revert, and Cherry-pick.
- **Backend (`/backend`)**: Python FastAPI, Pydantic v2, SQLAlchemy 2.0, Alembic migrations, PostgreSQL, JWT authentication, rate limiting, and an isolated Real Git Sandbox (Docker container when available, or strictly allowlisted isolated tempdir `git` execution with `--network=none` / no shell invocation / strict resource & output limits).

## Pages & Capabilities

1. **Home / Dashboard** — Overall progress, continue learning, daily objective, skill breakdown, recently studied commands, achievements.
2. **Learning Roadmap** — 18 structured modules from Version Control basics to Git Internals, Security, and Real-World Mastery.
3. **Git Fundamentals** — Interactive 3-Stage Architecture visualizer & guided lessons.
4. **Git Command Explorer** — Searchable catalog of Porcelain & Plumbing Git commands with syntax, options, examples, expected outputs, internal behavior, safety warnings, and interactive exercises.
5. **Git Visualizer** — Full interactive repository state canvas + Commit Graph + Stage/Index/Repo animation.
6. **Interactive Git Terminal** — `xterm.js` terminal with explicit Simulation Mode vs Real Sandbox Mode toggle.
7. **Branch Playground** — Interactive branch creation, switching, detached HEAD, divergence, and deletion.
8. **Merge Simulator** — Animated fast-forward, 3-way merge, `--no-ff`, `--squash`, and conflict visualization.
9. **Rebase Simulator** — Side-by-side original vs replayed DAG, interactive rebase (`pick`, `reword`, `edit`, `squash`, `drop`), and golden rule demo.
10. **Git Internals Explorer** — `.git/` directory inspector, Blob/Tree/Commit/Tag object DAG, SHA-1 hashing (`git hash-object`, `git cat-file`, `git ls-tree`), loose objects vs packfiles.
11. **GitHub Collaboration** — Visual fork, clone, branch, PR, review, branch protection, and release simulator.
12. **Git Workflow Academy** — Feature Branch, Git Flow, GitHub Flow, Trunk-Based Development, and Conventional Commits.
13. **Conflict Resolution Lab** — Interactive `<<<<<<<` / `=======` / `>>>>>>>` editor with live stage & merge commit completion.
14. **Practice Arena** — Graded hands-on challenges (Beginner to Expert) with live repository state validation and progressive hints.
15. **Real-world Scenarios** — 12 engineering rescue scenarios (lost branch, wrong branch commit, secret leak, broken rebase, bisect regression, etc.) with guided & practice modes.
16. **Git Troubleshooting** — Diagnostic decision tree & error lookup for common Git failures.
17. **Git Glossary** — Searchable definitions grounded in official Git terminology.
18. **Cheat Sheets** — Printable/copyable categorized quick references.
19. **Progress Dashboard** — Separate theory vs practical proficiency analytics, XP, streaks, and module mastery.
20. **User Profile** & **Settings** — Theme (`System`, `Light`, `Dark`), terminal mode preference, account sync, and export/reset controls.

## Quick Start

### 1. Frontend
```bash
cd frontend
npm install
npm run dev
```

### 2. Backend (FastAPI + PostgreSQL)
```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
alembic upgrade head
uvicorn app.main:app --reload --port 8000
```

### 3. Docker Compose (Full Stack)
```bash
docker compose up --build
```

## Documentation

- [Setup & Development Guide](./docs/SETUP.md)
- [Architecture & Security Model](./docs/ARCHITECTURE.md)
- [Deployment Guide](./docs/DEPLOYMENT.md)
