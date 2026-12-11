from dataclasses import dataclass
from pathlib import Path
import re
import shlex
import shutil
import subprocess

from app.core.config import get_settings

SESSION_RE = re.compile(r"^[a-zA-Z0-9_-]{1,48}$")

ALLOWED_GIT_SUBCOMMANDS = {
    "init",
    "config",
    "status",
    "add",
    "rm",
    "mv",
    "commit",
    "log",
    "show",
    "diff",
    "branch",
    "switch",
    "checkout",
    "merge",
    "merge-base",
    "rebase",
    "reset",
    "restore",
    "revert",
    "cherry-pick",
    "stash",
    "tag",
    "reflog",
    "remote",
    "ls-remote",
    "grep",
    "blame",
    "bisect",
    "shortlog",
    "describe",
    "clean",
    "cat-file",
    "hash-object",
    "ls-tree",
    "ls-files",
    "rev-parse",
    "show-ref",
    "count-objects",
    "fsck",
    "gc",
    "version",
    "--version",
}

FORBIDDEN_TOKEN_PREFIXES = (
    "--exec",
    "--upload-pack",
    "--receive-pack",
    "--git-dir",
    "--work-tree",
    "--exec-path",
    "ext::",
    "http://",
    "https://",
    "ssh://",
    "git://",
    "file://",
)


@dataclass
class SandboxResult:
    ok: bool
    exit_code: int
    stdout: str
    stderr: str
    isolation_mode: str


def _safe_workspace(session_id: str) -> Path:
    if not SESSION_RE.match(session_id):
        raise ValueError("Invalid sandbox session ID")
    settings = get_settings()
    base = Path(settings.sandbox_base_dir).resolve()
    base.mkdir(parents=True, exist_ok=True)
    ws = (base / session_id).resolve()
    if not ws.is_relative_to(base):
        raise ValueError("Workspace path escape rejected")
    ws.mkdir(parents=True, exist_ok=True)
    return ws


def _safe_file_path(ws: Path, rel: str) -> Path:
    if rel.startswith("/") or rel.startswith("~") or ".." in Path(rel).parts:
        raise ValueError(f"Path '{rel}' outside sandbox workspace is blocked")
    candidate = (ws / rel).resolve()
    if not candidate.is_relative_to(ws) or ".git" in candidate.relative_to(ws).parts:
        raise ValueError(f"Access to '{rel}' is blocked")
    return candidate


def _truncate(text: str, max_bytes: int) -> str:
    encoded = text.encode("utf-8", errors="replace")
    if len(encoded) <= max_bytes:
        return text
    return encoded[:max_bytes].decode("utf-8", errors="ignore") + "\n...[output truncated]"


def _docker_available() -> bool:
    if not shutil.which("docker"):
        return False
    try:
        proc = subprocess.run(
            ["docker", "info"],
            capture_output=True,
            timeout=2,
            check=False,
        )
        return proc.returncode == 0
    except Exception:
        return False


def reset_sandbox(session_id: str) -> None:
    ws = _safe_workspace(session_id)
    for child in ws.iterdir():
        if child.is_dir():
            shutil.rmtree(child, ignore_errors=True)
        else:
            child.unlink(missing_ok=True)


def list_sandbox_files(session_id: str) -> list[dict[str, object]]:
    ws = _safe_workspace(session_id)
    items: list[dict[str, object]] = []
    for path in sorted(ws.rglob("*")):
        rel = path.relative_to(ws)
        if ".git" in rel.parts or not path.is_file():
            continue
        items.append({"path": rel.as_posix(), "size": path.stat().st_size})
    return items


def read_sandbox_file(session_id: str, rel_path: str) -> str:
    ws = _safe_workspace(session_id)
    target = _safe_file_path(ws, rel_path)
    if not target.is_file():
        raise FileNotFoundError(f"File '{rel_path}' not found")
    return target.read_text(encoding="utf-8", errors="replace")


def write_sandbox_file(session_id: str, rel_path: str, content: str) -> int:
    if len(content.encode("utf-8")) > 131072:
        raise ValueError("File exceeds 128 KB sandbox limit")
    ws = _safe_workspace(session_id)
    target = _safe_file_path(ws, rel_path)
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_text(content, encoding="utf-8")
    return target.stat().st_size


def execute_sandbox_command(session_id: str, raw_command: str) -> SandboxResult:
    settings = get_settings()
    ws = _safe_workspace(session_id)

    try:
        tokens = shlex.split(raw_command.strip())
    except ValueError as exc:
        return SandboxResult(False, 2, "", f"Parse error: {exc}", "none")

    if not tokens:
        return SandboxResult(True, 0, "", "", "none")

    # Safe python-emulated workspace helpers (never spawned in a shell)
    if tokens[0] == "pwd":
        return SandboxResult(True, 0, "/workspace", "", "python-safe-fs")

    if tokens[0] == "ls":
        items = sorted(p.name for p in ws.iterdir() if tokens[1:] == ["-a"] or p.name != ".git")
        return SandboxResult(True, 0, "  ".join(items), "", "python-safe-fs")

    if tokens[0] == "touch" and len(tokens) == 2:
        try:
            target = _safe_file_path(ws, tokens[1])
            target.parent.mkdir(parents=True, exist_ok=True)
            target.touch(exist_ok=True)
            return SandboxResult(True, 0, "", "", "python-safe-fs")
        except ValueError as exc:
            return SandboxResult(False, 1, "", str(exc), "python-safe-fs")

    if tokens[0] == "cat" and len(tokens) == 2:
        try:
            target = _safe_file_path(ws, tokens[1])
            if not target.is_file():
                return SandboxResult(False, 1, "", f"cat: {tokens[1]}: No such file", "python-safe-fs")
            return SandboxResult(True, 0, target.read_text(encoding="utf-8", errors="replace"), "", "python-safe-fs")
        except ValueError as exc:
            return SandboxResult(False, 1, "", str(exc), "python-safe-fs")

    if tokens[0] == "echo" and (">" in tokens or ">>" in tokens):
        redir = ">>" if ">>" in tokens else ">"
        idx = tokens.index(redir)
        if idx == len(tokens) - 2:
            try:
                target = _safe_file_path(ws, tokens[idx + 1])
                target.parent.mkdir(parents=True, exist_ok=True)
                content = " ".join(tokens[1:idx]) + "\n"
                if redir == ">>" and target.exists():
                    target.write_text(target.read_text(encoding="utf-8") + content, encoding="utf-8")
                else:
                    target.write_text(content, encoding="utf-8")
                return SandboxResult(True, 0, "", "", "python-safe-fs")
            except ValueError as exc:
                return SandboxResult(False, 1, "", str(exc), "python-safe-fs")

    if tokens[0] != "git" or len(tokens) < 2:
        return SandboxResult(
            False,
            126,
            "",
            "Sandbox only permits allowlisted `git` commands and safe workspace helpers (`ls`, `cat`, `touch`, `echo ... > file`, `pwd`).",
            "rejected",
        )

    subcmd = tokens[1]
    if subcmd not in ALLOWED_GIT_SUBCOMMANDS:
        return SandboxResult(
            False,
            126,
            "",
            f"Git subcommand '{subcmd}' is not permitted in the sandbox.",
            "rejected",
        )

    # Reject dangerous flags or absolute/parent paths in subcommand arguments
    for tok in tokens[2:]:
        low = tok.lower()
        if any(low.startswith(p) for p in FORBIDDEN_TOKEN_PREFIXES):
            return SandboxResult(
                False,
                126,
                "",
                f"Blocked unsafe flag/argument '{tok}' in sandbox.",
                "rejected",
            )
        if tok.startswith("/") or ".." in Path(tok).parts:
            return SandboxResult(
                False,
                126,
                "",
                f"Blocked out-of-workspace path '{tok}'.",
                "rejected",
            )

    git_args = ["git", "-c", "core.hooksPath=/dev/null", "-c", "user.name=GitVerse Learner", "-c", "user.email=learner@gitverse.dev", *tokens[1:]]

    if _docker_available():
        cmd = [
            "docker",
            "run",
            "--rm",
            "--network=none",
            "--cap-drop=ALL",
            "--security-opt=no-new-privileges",
            "--memory=128m",
            "--cpus=0.5",
            "--pids-limit=32",
            "-v",
            f"{ws}:/repo",
            "-w",
            "/repo",
            settings.sandbox_docker_image,
            *git_args[1:],
        ]
        isolation = "docker-container-network-none"
    else:
        cmd = git_args
        isolation = "host-sandboxed-allowlisted-git"

    env = {
        "PATH": "/usr/local/bin:/usr/bin:/bin",
        "GIT_CONFIG_NOSYSTEM": "1",
        "GIT_CONFIG_GLOBAL": "/dev/null",
        "GIT_TERMINAL_PROMPT": "0",
        "HOME": str(ws),
        "LC_ALL": "C.UTF-8",
    }

    try:
        proc = subprocess.run(
            cmd,
            cwd=str(ws),
            env=env,
            capture_output=True,
            text=True,
            timeout=settings.sandbox_timeout_seconds,
            shell=False,
            check=False,
        )
        return SandboxResult(
            ok=proc.returncode == 0,
            exit_code=proc.returncode,
            stdout=_truncate(proc.stdout, settings.sandbox_max_output_bytes),
            stderr=_truncate(proc.stderr, settings.sandbox_max_output_bytes),
            isolation_mode=isolation,
        )
    except subprocess.TimeoutExpired:
        return SandboxResult(False, 124, "", "Command timed out in sandbox.", isolation)
