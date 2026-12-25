"""Build a self-contained HTML file from the three named synthetic fixtures."""
import json
from pathlib import Path

root = Path(__file__).resolve().parent
src = root / "src"
fixtures = [
    {"name": file, "text": (root / "samples" / file).read_text(encoding="utf-8")}
    for file in ("Fern.csv", "Linen.csv", "Deposits.csv")
]
page = (src / "template.html").read_text(encoding="utf-8")
for marker, file in [("CORE", "core.js"), ("STYLE", "style.css"), ("UI", "ui.js")]:
    page = page.replace(f"/*{marker}*/", (src / file).read_text(encoding="utf-8"))
page = page.replace("/*DEMO*/", json.dumps(fixtures).replace("<", r"\u003c"))
(root / "payout-review.html").write_text(page, encoding="utf-8")
