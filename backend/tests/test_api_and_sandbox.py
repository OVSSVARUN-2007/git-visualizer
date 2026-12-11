from fastapi.testclient import TestClient

from app.main import app


def test_health_endpoint():
    with TestClient(app) as client:
        resp = client.get("/health")
        assert resp.status_code == 200
        assert resp.json()["status"] == "ok"


def test_seeded_catalog_endpoints():
    with TestClient(app) as client:
        mods = client.get("/api/v1/catalog/modules")
        assert mods.status_code == 200
        assert len(mods.json()) == 18

        cmds = client.get("/api/v1/catalog/commands?kind=plumbing")
        assert cmds.status_code == 200
        assert any(c["name"] == "git cat-file" for c in cmds.json())

        challenges = client.get("/api/v1/catalog/challenges")
        assert challenges.status_code == 200
        assert len(challenges.json()) == 10


def test_auth_and_progress_sync():
    with TestClient(app) as client:
        # Register
        reg = client.post(
            "/api/v1/auth/register",
            json={
                "username": "linus_test",
                "email": "linus@gitverse.dev",
                "password": "strongpassword123",
            },
        )
        assert reg.status_code in (201, 409)

        # Login
        login = client.post(
            "/api/v1/auth/login",
            json={"email": "linus@gitverse.dev", "password": "strongpassword123"},
        )
        assert login.status_code == 200
        token = login.json()["access_token"]

        # Protected me endpoint
        me = client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {token}"})
        assert me.status_code == 200
        assert me.json()["username"] == "linus_test"

        # Sync progress
        sync = client.post(
            "/api/v1/progress/sync",
            headers={"Authorization": f"Bearer {token}"},
            json={
                "completed_lessons": ["mod-01-l1", "mod-02-l1"],
                "studied_commands": ["git-init", "git-add"],
                "xp": 165,
            },
        )
        assert sync.status_code == 200
        assert sync.json()["xp"] >= 165

        sub = client.post(
            "/api/v1/progress/challenges/ch-init-commit/submit",
            headers={"Authorization": f"Bearer {token}"},
            json={"passed": True, "commands": ["git init", "git add README.md"]},
        )
        assert sub.status_code == 200

        quiz = client.post(
            "/api/v1/progress/quizzes/mod-01-l1/attempt",
            headers={"Authorization": f"Bearer {token}"},
            json={"score": 1, "total": 1},
        )
        assert quiz.status_code == 200

        prog = client.get("/api/v1/progress/me", headers={"Authorization": f"Bearer {token}"})
        assert prog.status_code == 200
        assert "mod-01-l1" in prog.json()["completed_lessons"]
        assert "ch-init-commit" in prog.json()["completed_challenges"]


def test_real_git_sandbox_lifecycle_and_hash_parity():
    with TestClient(app) as client:
        sid = "pytest-parity-repo"
        client.post(f"/api/v1/sandbox/reset?session_id={sid}")

        r_init = client.post("/api/v1/sandbox/exec", json={"session_id": sid, "command": "git init -b main"})
        assert r_init.status_code == 200
        assert r_init.json()["ok"] is True

        r_echo = client.post("/api/v1/sandbox/exec", json={"session_id": sid, "command": 'echo "hello" > hello.txt'})
        assert r_echo.status_code == 200

        # Real git hash-object parity with simulator ("hello\n" -> ce013625030ba8dba906f756967f9e9ca394464a)
        r_hash = client.post("/api/v1/sandbox/exec", json={"session_id": sid, "command": "git hash-object hello.txt"})
        assert r_hash.status_code == 200
        assert r_hash.json()["stdout"].strip() == "ce013625030ba8dba906f756967f9e9ca394464a"

        r_add = client.post("/api/v1/sandbox/exec", json={"session_id": sid, "command": "git add hello.txt"})
        assert r_add.json()["ok"] is True

        r_commit = client.post(
            "/api/v1/sandbox/exec",
            json={"session_id": sid, "command": 'git commit -m "first commit"'},
        )
        assert r_commit.json()["ok"] is True

        r_branch = client.post("/api/v1/sandbox/exec", json={"session_id": sid, "command": "git switch -c feat/test"})
        assert r_branch.json()["ok"] is True


def test_sandbox_security_blocks():
    with TestClient(app) as client:
        # Block non-git arbitrary shell commands
        r1 = client.post("/api/v1/sandbox/exec", json={"session_id": "sec-test", "command": "bash -c id"})
        assert r1.json()["ok"] is False

        # Block -c config injection
        r2 = client.post(
            "/api/v1/sandbox/exec",
            json={"session_id": "sec-test", "command": "git -c core.fsmonitor=id status"},
        )
        assert r2.json()["ok"] is False

        # Block path traversal
        r3 = client.post(
            "/api/v1/sandbox/exec",
            json={"session_id": "sec-test", "command": "cat ../../etc/passwd"},
        )
        assert r3.json()["ok"] is False

        # Block invalid session_id
        r4 = client.post(
            "/api/v1/sandbox/exec",
            json={"session_id": "../escape", "command": "git status"},
        )
        assert r4.status_code == 422


def test_sandbox_file_crud_and_path_confinement():
    with TestClient(app) as client:
        sid = "file-crud-test"
        client.post(f"/api/v1/sandbox/reset?session_id={sid}")

        w = client.post(
            "/api/v1/sandbox/file",
            json={"session_id": sid, "path": "src/demo.ts", "content": "export const x = 42;\n"},
        )
        assert w.status_code == 200
        assert w.json()["size"] > 0

        ls = client.get(f"/api/v1/sandbox/files?session_id={sid}")
        assert ls.status_code == 200
        assert any(f["path"] == "src/demo.ts" for f in ls.json()["files"])

        rd = client.get(f"/api/v1/sandbox/file?session_id={sid}&path=src/demo.ts")
        assert rd.status_code == 200
        assert "42" in rd.json()["content"]

        # Reject path traversal and .git tampering
        bad1 = client.post(
            "/api/v1/sandbox/file",
            json={"session_id": sid, "path": "../outside.txt", "content": "nope"},
        )
        assert bad1.status_code == 400
        bad2 = client.post(
            "/api/v1/sandbox/file",
            json={"session_id": sid, "path": ".git/hooks/pre-commit", "content": "nope"},
        )
        assert bad2.status_code == 400
