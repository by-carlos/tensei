#!/usr/bin/env python3
"""Reports a Claude Code session's prompt-cache lifetime and size.

Usage: cache_status.py [session-id]   (default: $CLAUDE_CODE_SESSION_ID)

Prints one JSON object read from the session's transcript:
ttl            "1h", "5m" or "unknown": the lifetime of the latest cache write
context_tokens input, cache read and cache write of the latest request
cache_read     tokens the latest request read from the cache
cache_written  tokens the latest request wrote to the cache

Anything that cannot be read is "unknown" or null, never an error, so the
caller can treat it as "do not ping". Standard library only.
"""

import json
import os
import sys
from pathlib import Path


def requests(transcript):
    """Usage records of the main conversation's requests, oldest first."""
    with transcript.open(encoding="utf-8", errors="replace") as lines:
        for line in lines:
            try:
                row = json.loads(line)
                if row["type"] != "assistant" or row.get("isSidechain"):
                    continue
                usage = row["message"]["usage"]
                sizes = (
                    usage.get("input_tokens") or 0,
                    usage.get("cache_read_input_tokens") or 0,
                    usage.get("cache_creation_input_tokens") or 0,
                )
            except (ValueError, KeyError, TypeError, AttributeError):
                continue
            # An error row (a usage limit, say) carries all-zero usage.
            if any(sizes):
                yield sizes, usage.get("cache_creation")


def status(session):
    report = {"ttl": "unknown", "context_tokens": None, "cache_read": None, "cache_written": None}
    home = Path(os.environ.get("CLAUDE_CONFIG_DIR") or Path.home() / ".claude")
    found = list(home.glob(f"projects/*/{session}.jsonl")) if session else []
    if not found:
        return report
    newest = max(found, key=lambda path: path.stat().st_mtime)
    for (fresh, read, written), split in requests(newest):
        report.update(context_tokens=fresh + read + written, cache_read=read, cache_written=written)
        if written:
            split = split if isinstance(split, dict) else {}
            if split.get("ephemeral_5m_input_tokens"):
                report["ttl"] = "5m"
            elif split.get("ephemeral_1h_input_tokens"):
                report["ttl"] = "1h"
            else:
                report["ttl"] = "unknown"
    return report


if __name__ == "__main__":
    asked = sys.argv[1] if len(sys.argv) > 1 else os.environ.get("CLAUDE_CODE_SESSION_ID", "")
    try:
        print(json.dumps(status(asked)))
    except OSError:
        print(json.dumps(status("")))
