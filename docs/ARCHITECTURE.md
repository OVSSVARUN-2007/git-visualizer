# GITVERSE Architecture & Security Model

## System Layers
1. **Frontend SPA (`/frontend`)**:
   - **Deterministic Git Simulation Engine (`src/engine/`)**: Pure TypeScript repository model covering Working Directory, Staging Index (`.git/index`), Content-Addressable Objects (Blobs, Trees, Commits, Annotated Tags with real Git SHA-1 header hashing), References (`HEAD`, branches, remotes, tags), Reflog, Stashes, 3-way Merge & Conflict markers, Interactive Rebase, Reset (`--soft`/`--mixed`/`--hard`), Revert, Cherry-pick, Bisect, and Plumbing commands.
   - **Visualization Layer (`src/components/visualizer/`)**: Interactive Commit DAG SVG (`d3.linkHorizontal` + lane assignment), Three-Stage Architecture animator, and `.git/` Internals Object Explorer.
   - **Terminal (`src/components/terminal/GitTerminal.tsx`)**: Powered by `@xterm/xterm`, explicitly separating **Simulation Mode** (in-browser) from **Real Sandbox Mode** (backend isolated `git`).

2. **Backend API (`/backend`)**:
   - **FastAPI + Pydantic v2 + SQLAlchemy 2.0 + Alembic**: 18 normalized relational tables (`users`, `profiles`, `learning_modules`, `lessons`, `commands`, `command_options`, `command_examples`, `visualization_scenarios`, `practice_challenges`, `challenge_submissions`, `quiz_questions`, `quiz_attempts`, `learning_progress`, `command_progress`, `achievements`, `user_achievements`, `bookmarks`, `learning_sessions`).
   - **Auth & Rate Limiting**: `bcrypt` password hashing, HS256 JWT tokens, `slowapi` rate limiting, and security headers (`X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`).

3. **Sandboxed Real Git Execution (`app/services/git_sandbox.py`)**:
   - Never invokes a shell (`shell=False`) and never executes arbitrary shell commands.
   - Enforces strict `session_id` regex (`^[a-zA-Z0-9_-]{1,48}$`) and workspace path confinement (`Path.is_relative_to`).
   - Allowlists safe Git subcommands only; blocks `-c`, `--exec`, `--upload-pack`, `--receive-pack`, `ext::`, remote URL protocols, and disables Git hooks (`core.hooksPath=/dev/null`).
   - Uses Docker (`--network=none --cap-drop=ALL --security-opt=no-new-privileges --memory=128m --cpus=0.5 --pids-limit=32`) when Docker daemon is running, otherwise falls back to strict host-sandboxed allowlisted execution and transparently reports the active `isolation_mode` in every response.
