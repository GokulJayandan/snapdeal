"""Build a portable demo from an explicit file list. No local state is included."""
from pathlib import Path
import os
import tempfile
from zipfile import ZipFile, ZIP_DEFLATED

ROOT = Path(__file__).resolve().parent
FILES = """.gitattributes README.md index.html app.js server.py package_demo.py catalog.json routes.json
directory.html analysis.json web-bundle.json REA_ANALYSIS.md verify_routes.py desktop.cjs home_test.cjs
multi.cjs routes_test.cjs experience.cjs api_test.py menu_test.cjs test_browser.cjs
catalog_integrity_test.py fresh_clone_test.py
menu_relevance_test.cjs
HANDOFF.md FEATURE_MATRIX.md KNOWN_LIMITATIONS.md TEST_REPORT.md
package.json package-lock.json""".split()


def build():
    with tempfile.NamedTemporaryFile(dir=ROOT, delete=False) as tmp:
        path = Path(tmp.name)
    try:
        with ZipFile(path, 'w', compression=ZIP_DEFLATED) as archive:
            for name in FILES:
                archive.write(ROOT / name, name)
            for asset in sorted((ROOT / 'assets').iterdir()):
                if asset.is_file() and not asset.is_symlink() and asset.name.isalnum():
                    archive.write(asset, 'assets/' + asset.name)
            for report in sorted((ROOT / 'reports').iterdir()):
                if report.is_file() and report.suffix in {'.json', '.csv'}:
                    archive.write(report, 'reports/' + report.name)
        os.replace(path, ROOT / 'competition.zip')
    finally:
        path.unlink(missing_ok=True)


if __name__ == '__main__':
    build()
