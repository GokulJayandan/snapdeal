"""Vercel Python serverless entrypoint reusing the standalone Store handler."""
import os
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

# Vercel's filesystem is read-only outside /tmp.
os.environ.setdefault("STORE_DB", "/tmp/store.sqlite3")

from server import Store  # noqa: E402


class handler(Store):
    pass
