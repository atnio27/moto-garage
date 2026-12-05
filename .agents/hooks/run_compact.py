from __future__ import annotations

import datetime
import json
import os
import pathlib
import re
import shutil
import subprocess
import sys
from typing import Any

HOOKS_DIR = pathlib.Path(__file__).resolve().parent
AGENTS_DIR = HOOKS_DIR.parent
REPO_ROOT = AGENTS_DIR.parent
CONFIG_PATH = HOOKS_DIR / "config.json"
TMP_DIR = AGENTS_DIR / "tmp"

ERROR_LINE_RE = re.compile(
    r"(Traceback \(most recent call last\):|\bERROR\b|\bFAILED\b|error TS\d+:|"
    r"\bAssertionError\b|\bSyntaxError\b|\bImportError\b|\bModuleNotFoundError\b|"
    r"\bTypeError\b|\bValueError\b|\bRuntimeError\b|\bKeyError\b|\bFATAL\b)",
    flags=re.IGNORECASE,
)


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
        "max_lines": 40,
        "max_bytes": 3072,
        "tail_lines": 20,
        "error_max_lines": 120,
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


def resolve_command(cmd: list[str]) -> list[str]:
    if not cmd:
        return cmd
    resolved = shutil.which(cmd[0])
    if resolved:
        return [resolved, *cmd[1:]]
    return cmd


def extract_error_blocks(lines: list[str], max_lines: int) -> list[str]:
    selected_indices: set[int] = set()
    i = 0
    total = len(lines)

    while i < total:
        line = lines[i]
        if "Traceback (most recent call last):" in line:
            selected_indices.add(i)
            j = i + 1
            while j < total:
                selected_indices.add(j)
                # End traceback right after the non-indented exception line
                if lines[j] and not lines[j].startswith((" ", "\t")) and not lines[j].startswith("File "):
                    break
                j += 1
            i = j + 1
            continue

        if ERROR_LINE_RE.search(line):
            start = max(0, i - 2)
            end = min(total, i + 4)
            for idx in range(start, end):
                selected_indices.add(idx)
        i += 1

    ordered = [lines[idx] for idx in sorted(selected_indices)]
    if len(ordered) > max_lines:
        return ordered[-max_lines:]

    if not ordered:
        return lines[-min(max_lines, len(lines)) :]

    remaining = max_lines - len(ordered)
    if remaining > 0:
        tail_start = max(0, total - min(20, remaining))
        tail_extra = [lines[idx] for idx in range(tail_start, total) if idx not in selected_indices]
        if tail_extra:
            ordered.append("--- Últimas líneas de salida ---")
            ordered.extend(tail_extra[: max(0, remaining - 1)])

    return ordered


def save_full_log(cmd: list[str], exit_code: int, output: str) -> pathlib.Path:
    TMP_DIR.mkdir(parents=True, exist_ok=True)
    stamp = datetime.datetime.now().strftime("%Y%m%d_%H%M%S_%f")
    log_path = TMP_DIR / f"cmd_{stamp}.log"
    header = f"# command: {' '.join(cmd)}\n# exit_code: {exit_code}\n\n"
    log_path.write_text(header + output, encoding="utf-8", errors="replace")
    return log_path


def main() -> int:
    configure_utf8()
    args = sys.argv[1:]
    if args and args[0] == "--":
        args = args[1:]
    if not args:
        sys.stderr.write("Uso: python .agents/hooks/run_compact.py -- <comando> [argumentos...]\n")
        return 2

    config = load_config()
    env = os.environ.copy()
    env["PYTHONUTF8"] = "1"
    env["PYTHONIOENCODING"] = "utf-8"

    resolved_cmd = resolve_command(args)

    if not config.get("enabled", True):
        completed = subprocess.run(resolved_cmd, env=env)
        return completed.returncode

    completed = subprocess.run(
        resolved_cmd,
        stdout=subprocess.PIPE,
        stderr=subprocess.STDOUT,
        text=True,
        encoding="utf-8",
        errors="replace",
        env=env,
    )

    output = completed.stdout or ""
    lines = output.splitlines()
    byte_size = len(output.encode("utf-8", errors="replace"))
    max_lines = int(config.get("max_lines", 40))
    max_bytes = int(config.get("max_bytes", 3072))
    tail_lines = int(config.get("tail_lines", 20))
    error_max_lines = int(config.get("error_max_lines", 120))

    if len(lines) < max_lines and byte_size < max_bytes:
        sys.stdout.write(output)
        sys.stdout.flush()
        return completed.returncode

    log_path = save_full_log(args, completed.returncode, output)
    try:
        rel_log = log_path.relative_to(REPO_ROOT).as_posix()
    except ValueError:
        rel_log = log_path.as_posix()

    if completed.returncode == 0:
        summary_lines = lines[-tail_lines:]
        sys.stdout.write(
            f"[run_compact] exit_code=0 | líneas={len(lines)} | tamaño={byte_size / 1024:.2f} KB | "
            f"log_completo={rel_log}\n"
        )
        sys.stdout.write(f"--- Resumen final ({len(summary_lines)} líneas) ---\n")
        sys.stdout.write("\n".join(summary_lines) + "\n")
    else:
        preserved = extract_error_blocks(lines, error_max_lines)
        sys.stdout.write(
            f"[run_compact] exit_code={completed.returncode} | líneas={len(lines)} | "
            f"tamaño={byte_size / 1024:.2f} KB | log_completo={rel_log}\n"
        )
        sys.stdout.write(f"--- Diagnóstico preservado ({len(preserved)} líneas) ---\n")
        sys.stdout.write("\n".join(preserved) + "\n")

    sys.stdout.flush()
    return completed.returncode


if __name__ == "__main__":
    raise SystemExit(main())
