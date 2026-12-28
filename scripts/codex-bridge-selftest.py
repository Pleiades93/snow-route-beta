#!/usr/bin/env python3
"""Fixture selftest for scripts/codex-bridge.py decide().

Builds synthetic PR comment sets for every blob shape the bridge can
see and asserts the verdict. Usage:
    codex-bridge-selftest.py [path-to-codex-bridge.py]
Defaults to the codex-bridge.py beside this file. Exit 0 = all shapes
decide as expected; exit 1 prints each mismatch.
"""
import importlib.util
import json
import os
import sys

HEAD = "59e430733eeec289dffa0ab3d72376cd22a63c2c"
OTHER = "c5d3f82fdb00000000000000000000000000beef"
BOT = "chatgpt-codex-connector[bot]"


def blob_comment(sha, status, unresolved, any_findings=False):
    state = {"code_review": {"commit_sha": sha, "status": status,
                             "has_any_findings": any_findings,
                             "has_unresolved_findings": unresolved}}
    return {"user": {"login": BOT},
            "body": "summary\n<!-- codex-review-state:v1 %s -->"
                    % json.dumps(state)}


def receipt_comment(sha, login=BOT):
    return {"user": {"login": login},
            "body": ("Codex Review: Didn't find any major issues. "
                     "Nice work!\n\n**Reviewed commit:** `%s`\n"
                     % sha[:10])}


CASES = [
    ("false passes", [blob_comment(HEAD, "completed", False)], "pass"),
    ("true fails", [blob_comment(HEAD, "completed", True, True)], "fail"),
    ("null + receipt passes",
     [blob_comment(HEAD, "completed", None, None),
      receipt_comment(HEAD)], "pass"),
    ("null without receipt fails",
     [blob_comment(HEAD, "completed", None, None)], "fail"),
    ("null + receipt for other head fails",
     [blob_comment(HEAD, "completed", None, None),
      receipt_comment(OTHER)], "fail"),
    ("null + receipt from non-bot fails",
     [blob_comment(HEAD, "completed", None, None),
      receipt_comment(HEAD, login="some-user")], "fail"),
    ("true + receipt still fails",
     [blob_comment(HEAD, "completed", True, True),
      receipt_comment(HEAD)], "fail"),
    ("no blob waits", [{"user": {"login": BOT}, "body": "hi"}], "wait"),
    ("blob for older sha waits",
     [blob_comment(OTHER, "completed", False)], "wait"),
    ("in-progress waits",
     [blob_comment(HEAD, "in_progress", None, None)], "wait"),
    ("null + receipt but not completed waits",
     [blob_comment(HEAD, "in_progress", None, None),
      receipt_comment(HEAD)], "wait"),
]


def main():
    path = sys.argv[1] if len(sys.argv) > 1 else os.path.join(
        os.path.dirname(os.path.abspath(__file__)), "codex-bridge.py")
    spec = importlib.util.spec_from_file_location("codex_bridge", path)
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    bad = 0
    for name, comments, want in CASES:
        verdict, reason = mod.decide(comments, HEAD)
        ok = verdict == want
        bad += 0 if ok else 1
        print("%s %-38s want=%s got=%s (%s)"
              % ("ok  " if ok else "FAIL", name, want, verdict, reason))
    print("codex-bridge selftest: %d/%d shapes as expected"
          % (len(CASES) - bad, len(CASES)))
    return 1 if bad else 0


if __name__ == "__main__":
    sys.exit(main())
