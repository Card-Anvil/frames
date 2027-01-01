"""Keeps what an old copy of MTGJSON recorded as printed, for the builder to fall back on.

Gatherer was rebuilt in 2025, and its record of printed cards lost things on the way: the type
lines of old cards ("Summon Elves", "Enchant Creature", "Mono Artifact", "Interrupt") became
today's, and whole sets were given other cards' text. MTGJSON's files from before then still
have both. This reads one such file and writes each printing's printed type line and printed
text, by Scryfall id and the face's name. Every one is kept, the same as the card's own of that
day or not: a card's own has changed since ("Tribal" is "Kindred" now, "enters the battlefield"
is "enters"), and will again, and what was the card's own text then is a wording of its own now.

Run once for a copy; the result is committed beside the builder, which reads it every week.
The copy used is the Wayback Machine's of 2023-05-30:

  curl -L -o AllPrintings-2023.json.xz \\
    https://web.archive.org/web/20230530051026id_/https://mtgjson.com/api/v5/AllPrintings.json.xz
  python archive.py AllPrintings-2023.json.xz printed-2023.json
"""

from __future__ import annotations

import json
import re
import sys
from pathlib import Path

import build


def archive(rows: list[dict], meta: dict) -> dict:
    printings: dict[str, dict[str, dict[str, str]]] = {}
    for row in rows:
        kept = {}
        line, text = row["originalType"], row["original"]
        if line:
            kept["type"] = re.sub(r"\s+", " ", line).strip()
        if text and not re.fullmatch(r"[WUBRGC]", text):
            kept["text"] = text
        if kept:
            printings.setdefault(row["id"], {})[row["name"]] = kept
    return {
        "source": {"mtgjson": meta.get("version"), "date": meta.get("date")},
        "printings": dict(sorted(printings.items())),
    }


def main(argv: list[str]) -> int:
    if len(argv) != 2:
        print(__doc__)
        return 2
    meta, rows = build.read_source(argv[0])
    found = archive(rows, meta)
    lines = ",\n".join(
        f"{json.dumps(key)}:{json.dumps(faces, ensure_ascii=False, separators=(',', ':'))}"
        for key, faces in found["printings"].items()
    )
    head = json.dumps({"source": found["source"]}, separators=(",", ":"))[:-1]
    Path(argv[1]).write_text(
        head + ',"printings":{\n' + lines + "\n}}\n", encoding="utf-8", newline="\n"
    )
    print(len(found["printings"]), "printings kept")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
