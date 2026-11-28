#!/usr/bin/env python3
"""Minify the shipped bundle's inline script with the pinned
esbuild; parts stay the readable source of truth."""
import re
import subprocess
import sys
import tempfile
from pathlib import Path

import csp_stamp

REPO = Path(__file__).resolve().parent.parent
ESBUILD = REPO / "scripts" / "node_modules" / ".bin" / "esbuild"
LATEFN_RE = re.compile(r"lateFn\('([A-Za-z_$][\w$]*)'\)")


def _sentinels(script: str) -> list:
    return sorted(set(LATEFN_RE.findall(script)))


def minify_script(script: str) -> str:
    if not ESBUILD.is_file():
        raise SystemExit(
            "minify FAIL: the pinned esbuild is not installed at "
            f"{ESBUILD} - run `npm ci` inside scripts/ (the build "
            "never ships an unminified page silently)")
    with tempfile.TemporaryDirectory() as td:
        src = Path(td) / "bundle.js"
        out = Path(td) / "bundle.min.js"
        src.write_text(script, encoding="utf-8")
        r = subprocess.run(
            [str(ESBUILD), "--minify", str(src), f"--outfile={out}"],
            capture_output=True, text=True)
        if r.returncode != 0:
            raise SystemExit(
                "minify FAIL: esbuild exited "
                f"{r.returncode}: {r.stderr.strip()[:400]}")
        minified = out.read_text(encoding="utf-8")
    for name in _sentinels(script):
        if not re.search(r"function " + re.escape(name) + r"\b", minified):
            raise SystemExit(
                f"minify FAIL: the global writer {name} (resolved by "
                "name through lateFn) was renamed - the shipped page "
                "would break at flush time")
    if len(minified) >= len(script):
        raise SystemExit(
            "minify FAIL: the output is not smaller than the input "
            "- the tool did not minify")
    return minified


def minify_document(html: str) -> str:
    scripts = csp_stamp.INLINE_SCRIPT_RE.findall(html)
    if len(scripts) != 1:
        raise SystemExit(
            f"minify FAIL: expected exactly 1 inline script, "
            f"found {len(scripts)}")
    m = csp_stamp.INLINE_SCRIPT_RE.search(html)
    assert m is not None  # the findall above proved the one match
    return html[:m.start(1)] + minify_script(scripts[0]) + html[m.end(1):]


if __name__ == "__main__":
    sys.exit(0)
