"""Replaces the French labels of data/legal/annex-i.json (initially the English text) by the French
text of Annex I of the consolidated Regulation (EU) 2023/1115 of 18.09.2026
(sources-legales/CELEX_02023R1115-20260918_FR_TXT.pdf). Entries are matched on their CN code.
Entries removed by Regulation 2026/2102 take their French text from the previous consolidated
version (CELEX_02023R1115-20251226_FR_TXT.pdf). The script fails if an entry cannot be matched."""
import json
import re
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "sources-legales"
OUT = ROOT / "data" / "legal" / "annex-i.json"

CODE = re.compile(r"(?:^|\s{2,}|►M\d\s*)(ex\s+)?(\d{4}(?:\s\d{2}){0,3}|47|48)\s+(\S.*)$")
STOP = re.compile(r"^(\(|\[|▼|►M\d\s*_|Produits de base|cause$|\d{4}\b|ex\s+\d{2,4}|02023R1115)")


def clean(s):
    return re.sub(r"\s+", " ", re.sub(r"[►◄]|M\d\b", "", s)).strip()


def parse(pdf):
    text = subprocess.run(
        ["pdftotext", "-enc", "UTF-8", "-layout", str(pdf), "-"],
        check=True, capture_output=True, text=True, encoding="utf-8",
    ).stdout
    text = text.replace("­", "").replace("\x0c", "\n")
    lines = text[text.index("ANNEXE I\n"):text.index("ANNEXE II\n")].split("\n")
    labels = {}
    i = 0
    while i < len(lines):
        raw = lines[i]
        if "ex 9403 30, ex 9403 40" in raw:
            desc = clean(re.sub(r"^.*?et ex 9403 91\s*", "", lines[i + 1]))
            for code in ("9403 30", "9403 40", "9403 50", "9403 60", "9403 91"):
                labels["ex " + code] = desc
            i += 2
            continue
        m = CODE.search(raw)
        if m and not raw.strip().startswith("("):
            key = (("ex " if m.group(1) else "") + m.group(2)).strip()
            desc = clean(m.group(3))
            j = i + 1
            while j < len(lines):
                nxt = lines[j].strip()
                if not nxt:
                    # the PDF sometimes leaves a blank line inside a wrapped label
                    follow = lines[j + 1].strip() if j + 1 < len(lines) else ""
                    if follow and follow[0].islower() and not CODE.search(lines[j + 1]) and desc[-1] not in ".)":
                        j += 1
                        continue
                    break
                c = clean(nxt)
                if STOP.match(c) or CODE.search(lines[j]):
                    break
                desc += " " + c
                j += 1
            labels.setdefault(key, desc.strip())
            i = j
            continue
        i += 1
    return labels


labels = parse(SRC / "CELEX_02023R1115-20260918_FR_TXT.pdf")
fallback = parse(SRC / "CELEX_02023R1115-20251226_FR_TXT.pdf")

data = json.loads(OUT.read_text(encoding="utf-8"))
missing = []
for e in data["entries"]:
    key = re.sub(r"\s+", " ", e["cn"]).strip()
    if key in labels:
        e["label"]["fr"] = labels[key]
    elif (key in fallback or "ex " + key in fallback) and (e["status"] == "removed" or "removed by" in e["label"]["en"]):
        e["label"]["fr"] = fallback.get(key) or fallback["ex " + key]
        e["label"]["fr"] += " (retiré par le règlement délégué (UE) 2026/2102)"
    else:
        missing.append(key)
print(len(labels), "labels found;", len(data["entries"]), "entries; missing:", missing)
if missing:
    sys.exit(1)
OUT.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
