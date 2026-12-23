"""Restore the optional, machine-local Folio reference from the supplied CV_NS PDF.

Run with Python and PyMuPDF. The public bundle and the JavaScript tests do not
need either. Bullet positions below belong to this exact seven-page reference.
"""

import hashlib
import json
import os
from pathlib import Path
import re
import sys
import tempfile

import fitz

WORKSPACE = Path(__file__).resolve().parents[1]
REFERENCE_SHA256 = "813c2a9856df5f516cb6b967e4413eaaecffa2c28f8de9b43518b7dab537372f"
# Each group begins with the next bullet after the previous group's last entry.
GROUPS = {
    "usc-developmental-data": 4, "umd-ckan": 3, "michigan-geospatial": 3,
    "jpsm-course-support": 7, "legistify-ml": 4, "accenture-security": 4,
    "ircs-web": 2, "springer-supply-chain": 3, "aapor-sentiment": 3,
    "football-multilevel": 2, "epl-forecasting": 2, "bits-air-pollution-thesis": 2,
    "bits-road-distress-cnn": 2, "bits-lexnet": 2, "western-ghats": 2,
    "forest-cover": 2, "plagiarism": 2, "solar": 2, "acoustics": 2,
    "terrapin-leadership": 2, "nss-service": 2, "bits-peer-mentor": 1,
}


def extract(path):
    data = path.read_bytes()
    if hashlib.sha256(data).hexdigest() != REFERENCE_SHA256:
        raise ValueError("The bullet map only applies to the original CV_NS.pdf.")
    with fitz.open(stream=data, filetype="pdf") as doc:
        text = "".join(page.get_text() for page in doc)
    email = re.search(r"[\w.+-]+@[\w.-]+", text)
    text = re.sub(r"([a-z])-\n([a-z])", r"\1\2", text)
    bullets = []
    # Exclude the four education bullets, which contain grades and course lists.
    for chunk in text.split("• ")[5:]:
        lines = chunk.strip().splitlines()
        while lines and not lines[-1].endswith("."):
            lines.pop()  # remove next role heading and dates
        bullets.append(" ".join(lines))
    if not email or len(bullets) != sum(GROUPS.values()) or not all(bullets):
        raise ValueError("Unexpected text extraction. Existing reference left unchanged.")
    grouped = {}
    start = 0
    for key, count in GROUPS.items():
        grouped[key] = bullets[start:start + count]
        start += count
    return {"email": email.group(), "bullets": grouped}


if __name__ == "__main__":
    path = Path(sys.argv[1]) if len(sys.argv) > 1 else WORKSPACE.parent / "PhD" / "CV_NS.pdf"
    payload = extract(path)
    private = WORKSPACE / "private"
    private.mkdir(mode=0o700, exist_ok=True)
    with tempfile.NamedTemporaryFile("w", dir=private, delete=False, encoding="utf-8") as output:
        json.dump(payload, output, ensure_ascii=False, indent=2)
        output.write("\n")
    os.replace(output.name, private / "cv-reference.json")
    print("Restored the private CV reference for the local workspace.")

