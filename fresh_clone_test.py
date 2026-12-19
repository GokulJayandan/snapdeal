"""Verify REA digests from a fresh Git checkout with autocrlf enabled."""
import os
import subprocess
import sys
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent
with tempfile.TemporaryDirectory(prefix='snapdeal-fresh-') as directory:
    clone = Path(directory) / 'checkout'
    subprocess.run(
        ['git', 'clone', '--quiet', '--no-local', '--config', 'core.autocrlf=true', str(ROOT), str(clone)],
        check=True,
    )
    result = subprocess.run(
        [sys.executable, 'verify_routes.py'], cwd=clone, check=True,
        capture_output=True, text=True,
    )
    print(result.stdout, end='')
    data = (clone / 'app.js').read_bytes()
    assert b'\r\n' not in data, 'app.js checkout is not LF normalized'
print('PASS fresh autocrlf-enabled clone preserves the source digest')
