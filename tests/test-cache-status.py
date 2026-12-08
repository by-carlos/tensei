#!/usr/bin/env python3
"""Tests for the keep-alive skill's cache_status.py, run as the skill runs it:
a subprocess reading a session transcript under CLAUDE_CONFIG_DIR.

Standard library only. Run in CI (ci.yml, `validate` job) and by hand.
"""

import json
import os
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SCRIPT = ROOT / "skills" / "keep-alive" / "scripts" / "cache_status.py"
SESSION = "11111111-2222-3333-4444-555555555555"


def request(read=0, written=0, fresh=2, one_hour=None, five_min=0, **extra):
    """One assistant transcript row. one_hour=None means all writes were 1h."""
    if one_hour is None:
        one_hour = written - five_min
    usage = {
        "input_tokens": fresh,
        "cache_read_input_tokens": read,
        "cache_creation_input_tokens": written,
        "cache_creation": {
            "ephemeral_1h_input_tokens": one_hour,
            "ephemeral_5m_input_tokens": five_min,
        },
    }
    return {"type": "assistant", "message": {"usage": usage}, **extra}


class CacheStatus(unittest.TestCase):
    def run_script(self, rows, args=(SESSION,), env_session=None):
        with tempfile.TemporaryDirectory() as home:
            if rows is not None:
                folder = Path(home) / "projects" / "-some-project"
                folder.mkdir(parents=True)
                lines = [r if isinstance(r, str) else json.dumps(r) for r in rows]
                (folder / f"{SESSION}.jsonl").write_text("\n".join(lines) + "\n", encoding="utf-8")
            env = {k: v for k, v in os.environ.items() if k != "CLAUDE_CODE_SESSION_ID"}
            env["CLAUDE_CONFIG_DIR"] = home
            if env_session:
                env["CLAUDE_CODE_SESSION_ID"] = env_session
            done = subprocess.run(
                [sys.executable, str(SCRIPT), *args],
                env=env,
                capture_output=True,
                text=True,
                check=False,
            )
            self.assertEqual(done.returncode, 0, done.stderr)
            return json.loads(done.stdout)

    def test_reports_a_one_hour_cache_and_the_latest_request(self):
        got = self.run_script([request(written=5000), request(read=5000, written=300)])
        self.assertEqual(
            got, {"ttl": "1h", "context_tokens": 5302, "cache_read": 5000, "cache_written": 300}
        )

    def test_the_latest_write_decides_the_lifetime(self):
        got = self.run_script([request(written=5000), request(read=5000, written=300, five_min=300)])
        self.assertEqual(got["ttl"], "5m")

    def test_a_request_that_wrote_nothing_keeps_the_earlier_lifetime(self):
        got = self.run_script([request(written=5000), request(read=5000)])
        self.assertEqual(got["ttl"], "1h")
        self.assertEqual(got["cache_written"], 0)

    def test_subagent_rows_and_empty_error_rows_are_ignored(self):
        got = self.run_script(
            [
                request(read=9000, written=100),
                request(written=40, five_min=40, isSidechain=True),
                request(fresh=0),
            ]
        )
        self.assertEqual(got["ttl"], "1h")
        self.assertEqual(got["context_tokens"], 9102)

    def test_a_write_with_no_lifetime_breakdown_is_unknown(self):
        bare = request(read=5000, written=300)
        del bare["message"]["usage"]["cache_creation"]
        got = self.run_script([request(written=5000), bare])
        self.assertEqual(got["ttl"], "unknown")

    def test_unreadable_lines_are_skipped(self):
        got = self.run_script(["not json", "[1]", request(written=5000), '{"type": "assist'])
        self.assertEqual(got["ttl"], "1h")

    def test_no_transcript_is_unknown_not_an_error(self):
        got = self.run_script(None)
        self.assertEqual(
            got, {"ttl": "unknown", "context_tokens": None, "cache_read": None, "cache_written": None}
        )

    def test_the_session_id_defaults_to_the_environment(self):
        got = self.run_script([request(written=5000)], args=(), env_session=SESSION)
        self.assertEqual(got["ttl"], "1h")


if __name__ == "__main__":
    unittest.main()
