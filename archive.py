"""Keeps what an old copy of MTGJSON recorded as printed, for the builder to fall back on.

Gatherer was rebuilt in 2025, and its record of printed cards lost things on the way: the type
lines of old cards ("Summon Elves", "Enchant Creature", "Mono Artifact", "Interrupt") became
today's, and whole sets were given other cards' text. MTGJSON's files from before then still
have both. This reads one such file and writes each printing's printed type line and printed
text, by Scryfall id and the face's name.

Every type line is kept, the same as the card's own of that day or not: a card's own has changed
since ("Tribal" is "Kindred" now), and will again.

A text that differed from the card's own of that day is kept: the record had a reason to hold
it. One that was the card's own is a wording of its own now ("enters the battlefield" is
"enters"), but the record gives some old printings the card's text of 2023 whatever they were
printed with, so it is kept only where something else says the printing read so:

- the printing is of the record's own day, since Strixhaven, after which cards were worded as
  they were in 2023; or
- a later copy of MTGJSON, given as a third argument, recorded the same text for the printing.

Run once for a copy; the result is committed beside the builder, which reads it every week.
The copy used is the Wayback Machine's of 2023-05-30, with the copy of 2026-12-31 as the later
one:

  curl -L -o AllPrintings-2023.json.xz \\
    https://web.archive.org/web/20230530051026id_/https://mtgjson.com/api/v5/AllPrintings.json.xz
  python archive.py AllPrintings-2023.json.xz printed-2023.json AllPrintings.json.xz
"""

from __future__ import annotations

import json
import re
import sys
from pathlib import Path

import build


# Strixhaven, which brought "mana value": the last change to how cards were worded before the
# record was taken.
OWN_TEXT_SINCE = "2021-04-23"


def archive(rows: list[dict], meta: dict, later: list[dict] | None = None) -> dict:
    """The record, from a copy's `rows`; `later` are a later copy's, to bear a text out."""
    recorded_later = {
        (row["id"], row["name"]): build.mend(row["original"]) for row in later or [] if row["original"]
    }
    printings: dict[str, dict[str, dict[str, str]]] = {}
    for row in rows:
        kept = {}
        line, text = row["originalType"], row["original"]
        if line:
            kept["type"] = re.sub(r"\s+", " ", line).strip()
        if text and not re.fullmatch(r"[WUBRGC]", text):
            borne_out = (
                text != row["text"]
                or row["released"] >= OWN_TEXT_SINCE
                or recorded_later.get((row["id"], row["name"])) == build.mend(text)
            )
            if borne_out:
                kept["text"] = text
        if kept:
            printings.setdefault(row["id"], {})[row["name"]] = kept
    return {
        "source": {"mtgjson": meta.get("version"), "date": meta.get("date")},
        "printings": dict(sorted(printings.items())),
    }


def main(argv: list[str]) -> int:
    if len(argv) not in (2, 3):
        print(__doc__)
        return 2
    meta, rows = build.read_source(argv[0])
    found = archive(rows, meta, build.read_source(argv[2])[1] if len(argv) == 3 else None)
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
