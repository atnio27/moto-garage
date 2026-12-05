from __future__ import annotations

import json
import pathlib
import re
import shlex
import sys
from typing import Any

HOOKS_DIR = pathlib.Path(__file__).resolve().parent
REPO_ROOT = HOOKS_DIR.parent.parent
CONFIG_PATH = HOOKS_DIR / "config.json"

LIGHT_GIT_DIFF_FLAGS = {
    "--stat",
    "--numstat",
    "--shortstat",
    "--name-only",
    "--name-status",
    "--summary",
    "--check",
    "--dirstat",
}


def configure_utf8() -> None:
    for stream in (sys.stdin, sys.stdout, sys.stderr):
        if hasattr(stream, "reconfigure"):
            try:
                stream.reconfigure(encoding="utf-8", errors="replace")
            except Exception:
                pass


def load_config() -> dict[str, Any]:
    defaults: dict[str, Any] = {
        "enabled": True,
        "max_read_lines": 600,
        "max_read_span": 600,
        "blocked_filenames": ["package-lock.json", "yarn.lock", "pnpm-lock.yaml"],
        "blocked_extensions": [
            ".png",
            ".jpg",
            ".jpeg",
            ".webp",
            ".gif",
            ".ico",
            ".pdf",
            ".pyc",
            ".pyo",
            ".tsbuildinfo",
        ],
        "blocked_path_segments": [
            "node_modules",
            ".venv",
            "__pycache__",
            "frontend/dist",
            "backend/uploads",
        ],
    }
    if not CONFIG_PATH.exists():
        return defaults
    try:
        loaded = json.loads(CONFIG_PATH.read_text(encoding="utf-8"))
        if isinstance(loaded, dict):
            defaults.update(loaded)
    except Exception:
        return defaults
    return defaults


def emit(payload: dict[str, Any]) -> None:
    sys.stdout.write(json.dumps(payload, ensure_ascii=False) + "\n")
    sys.stdout.flush()


def allow() -> None:
    emit({"decision": "allow"})


def deny(reason: str) -> None:
    emit({"decision": "deny", "reason": reason})


def normalize_args(args: Any) -> dict[str, Any]:
    if not isinstance(args, dict):
        return {}
    return {str(k).lower(): v for k, v in args.items()}


def parse_positive_int(value: Any) -> int | None:
    if value is None or isinstance(value, bool):
        return None
    try:
        parsed = int(value)
        return parsed if parsed > 0 else None
    except (TypeError, ValueError):
        return None


def resolve_target_path(raw_path: str, cwd: str | None) -> pathlib.Path:
    candidate = pathlib.Path(raw_path)
    if candidate.is_absolute():
        return candidate
    base = pathlib.Path(cwd) if cwd else REPO_ROOT
    return (base / candidate).resolve()


def check_read_file(args: dict[str, Any], cwd: str | None, config: dict[str, Any]) -> tuple[bool, str]:
    raw_path = (
        args.get("path")
        or args.get("absolutepath")
        or args.get("file_path")
        or args.get("filepath")
    )
    if not isinstance(raw_path, str) or not raw_path.strip():
        return True, ""

    target = resolve_target_path(raw_path.strip(), cwd)
    normalized = target.as_posix().lower()
    name_lower = target.name.lower()
    ext_lower = target.suffix.lower()

    blocked_names = {str(x).lower() for x in config.get("blocked_filenames", [])}
    if name_lower in blocked_names:
        return (
            False,
            f"Lectura bloqueada sobre lockfile '{target.name}'. "
            "Usa búsquedas específicas o consulta package.json en lugar de cargar el lockfile completo.",
        )

    blocked_exts = {str(x).lower() for x in config.get("blocked_extensions", [])}
    if ext_lower in blocked_exts:
        return (
            False,
            f"Lectura bloqueada sobre archivo binario o caché '{target.name}' ({ext_lower}).",
        )

    for seg in config.get("blocked_path_segments", []):
        seg_norm = str(seg).replace("\\", "/").strip("/").lower()
        if seg_norm and f"/{seg_norm}/" in f"/{normalized}/":
            return (
                False,
                f"Lectura bloqueada dentro de ruta excluida '{seg_norm}' ({target.name}).",
            )

    if not target.exists() or not target.is_file():
        return True, ""

    start_line = parse_positive_int(args.get("startline") or args.get("start_line"))
    end_line = parse_positive_int(args.get("endline") or args.get("end_line"))
    max_read_lines = int(config.get("max_read_lines", 600))
    max_read_span = int(config.get("max_read_span", 600))

    if start_line is not None and end_line is not None:
        span = end_line - start_line + 1
        if span <= max_read_span:
            return True, ""
        return (
            False,
            f"El rango solicitado ({start_line}-{end_line}, {span} líneas) supera el límite de "
            f"{max_read_span} líneas por lectura para '{target.name}'.",
        )

    try:
        data = target.read_bytes()
    except OSError:
        return True, ""

    line_count = data.count(b"\n") + (1 if data and not data.endswith(b"\n") else 0)
    if line_count > max_read_lines:
        return (
            False,
            f"El archivo '{target.name}' tiene {line_count} líneas (> {max_read_lines}). "
            f"Especifica StartLine y EndLine (máximo {max_read_span} líneas) para evitar saturar el contexto.",
        )

    return True, ""


def looks_like_repo_path(token: str, base_dir: pathlib.Path) -> bool:
    cleaned = token.strip("\"'")
    if not cleaned or cleaned == ".":
        return False
    if cleaned.startswith("origin/") or ".." in cleaned:
        return False
    if (base_dir / cleaned).exists():
        return True
    lowered = cleaned.replace("\\", "/").lower()
    if lowered.startswith(("backend/", "frontend/", "docs/", ".agents/")):
        return True
    if "/" in lowered and "." in lowered.rsplit("/", 1)[-1]:
        return True
    return False


def check_single_git_diff(segment: str, cwd: str | None) -> tuple[bool, str]:
    try:
        tokens = shlex.split(segment, posix=False)
    except ValueError:
        tokens = segment.split()

    if not tokens:
        return True, ""

    git_idx = None
    for idx, tok in enumerate(tokens):
        if tok.strip("\"'").lower() in ("git", "git.exe"):
            git_idx = idx
            break
    if git_idx is None:
        return True, ""

    sub_tokens = tokens[git_idx + 1 :]
    diff_idx = None
    for idx, tok in enumerate(sub_tokens):
        if tok.strip("\"'").lower() == "diff":
            diff_idx = idx
            break
    if diff_idx is None:
        return True, ""

    diff_args = [t.strip("\"'") for t in sub_tokens[diff_idx + 1 :]]
    raw_lower = segment.lower()

    if "package-lock.json" in raw_lower and (":(exclude)" in raw_lower or ":!" in raw_lower):
        return True, ""

    for arg in diff_args:
        if arg in LIGHT_GIT_DIFF_FLAGS or arg.startswith("--stat=") or arg.startswith("--dirstat="):
            return True, ""

    base_dir = pathlib.Path(cwd) if cwd else REPO_ROOT

    if "--" in diff_args:
        sep_idx = diff_args.index("--")
        pathspecs = diff_args[sep_idx + 1 :]
        if any(p != "." and not p.startswith(":(exclude)") and not p.startswith(":!") for p in pathspecs):
            return True, ""
    else:
        positionals = [a for a in diff_args if not a.startswith("-")]
        if any(looks_like_repo_path(p, base_dir) for p in positionals):
            return True, ""

    return (
        False,
        "git diff genérico bloqueado porque puede incluir frontend/package-lock.json. "
        "Usa una variante ligera (git diff --stat, git diff --name-only), acota a una ruta concreta "
        "o excluye el lockfile: git diff -- . \":(exclude)frontend/package-lock.json\".",
    )


def check_run_command(args: dict[str, Any], cwd: str | None) -> tuple[bool, str]:
    cmd = args.get("commandline") or args.get("command_line") or args.get("command")
    if not isinstance(cmd, str) or not cmd.strip():
        return True, ""

    if not re.search(r"\bgit(?:\.exe)?\b.*\bdiff\b", cmd, flags=re.IGNORECASE):
        return True, ""

    segments = re.split(r"(?:&&|\|\||;|\||\r?\n)", cmd)
    for segment in segments:
        if re.search(r"\bgit(?:\.exe)?\b.*\bdiff\b", segment, flags=re.IGNORECASE):
            ok, reason = check_single_git_diff(segment, cwd)
            if not ok:
                return False, reason
    return True, ""


def main() -> int:
    configure_utf8()
    config = load_config()
    if not config.get("enabled", True):
        allow()
        return 0

    raw_input = sys.stdin.read().strip()
    if not raw_input:
        allow()
        return 0

    try:
        payload = json.loads(raw_input)
    except json.JSONDecodeError:
        allow()
        return 0

    if not isinstance(payload, dict):
        allow()
        return 0

    tool_call = payload.get("toolCall") or payload.get("tool_call") or {}
    if not isinstance(tool_call, dict):
        allow()
        return 0

    tool_name = str(tool_call.get("name", "")).strip().lower()
    args = normalize_args(tool_call.get("args"))
    cwd = payload.get("cwd") if isinstance(payload.get("cwd"), str) else None

    if tool_name in ("read_file", "view_file"):
        ok, reason = check_read_file(args, cwd, config)
        if not ok:
            deny(reason)
            return 0
    elif tool_name == "run_command":
        ok, reason = check_run_command(args, cwd)
        if not ok:
            deny(reason)
            return 0

    allow()
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
