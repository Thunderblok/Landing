#!/usr/bin/env python3
"""Fill the static page receipt without requesting external data.

If index.html has no receipt fields, the script does nothing and exits 0.
If it has only some of them, the script fails.

The page hash is SHA-256 of index.html with the three receipt fields reset to
their placeholders. This avoids a self-referential hash and makes reruns safe.
"""

from datetime import datetime, timezone
from hashlib import sha256
from pathlib import Path
import os
import re
import subprocess


ROOT = Path(__file__).resolve().parents[2]
PAGE = ROOT / "index.html"
FIELDS = {
    "page-build-id": "BUILD_ID",
    "page-build-date": "BUILD_DATE",
    "page-hash": "PAGE_HASH",
}


def replace_field(document: str, field_id: str, value: str) -> str:
    pattern = rf'(<(?:code|time) id="{field_id}"[^>]*>)(.*?)(</(?:code|time)>)'
    document, count = re.subn(pattern, lambda match: match[1] + value + match[3], document, count=1)
    if count != 1:
        raise ValueError(f"Expected one {field_id} field")
    return document


def receipt_fields_present(document: str) -> int:
    return sum(
        1 for field_id in FIELDS if re.search(rf'<(?:code|time) id="{field_id}"', document)
    )


def main() -> None:
    document = PAGE.read_text()
    present = receipt_fields_present(document)
    if present == 0:
        print("Page receipt: no receipt fields in index.html; skip")
        return
    if present != len(FIELDS):
        raise ValueError(f"Expected all {len(FIELDS)} receipt fields, found {present}")
    canonical = document
    for field_id, placeholder in FIELDS.items():
        canonical = replace_field(canonical, field_id, placeholder)
    canonical, count = re.subn(
        r'(<time id="page-build-date" datetime=")[^"]*(")',
        r'\g<1>BUILD_DATE\2',
        canonical,
        count=1,
    )
    if count != 1:
        raise ValueError("Expected one page-build-date datetime")

    page_hash = sha256(canonical.encode()).hexdigest()
    build_date = datetime.now(timezone.utc).date().isoformat()
    commit = os.environ.get("GITHUB_SHA")
    if not commit:
        commit = subprocess.check_output(
            ["git", "rev-parse", "--short=12", "HEAD"], cwd=ROOT, text=True
        ).strip()
    build_id = os.environ.get("GITHUB_RUN_ID", f"local-{commit[:12]}")

    rendered = canonical
    rendered = replace_field(rendered, "page-build-id", build_id)
    rendered = replace_field(rendered, "page-build-date", build_date)
    rendered = rendered.replace('datetime="BUILD_DATE"', f'datetime="{build_date}"', 1)
    rendered = replace_field(rendered, "page-hash", page_hash)
    PAGE.write_text(rendered)
    print(f"Page receipt: {build_id} {build_date} sha256:{page_hash}")


if __name__ == "__main__":
    main()
