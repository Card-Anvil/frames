"""Builds the table of original wordings: what each printing of a card said when it was printed.

Scryfall gives an English printing the card's current rules text and type line. MTGJSON keeps
what Gatherer recorded as printed (`originalText`, `originalType`). This reads MTGJSON's
AllPrintings and writes, for each card, the wordings that differ from today's and the printings
that carried each, so Card Anvil can offer them. Mostly that is rules text: MTGJSON's
`originalType` is today's type line in nearly every printing, and tells only of a subtype a
card gained since (Book, Sorcerer), not of "Summon Elves".

Gatherer's record is not clean, so each printing's text is mended where a rule can mend it
(symbols, dashes, lost line breaks), matched to its own face, and left out where it cannot be
trusted: another card's text, wording younger than the printing, a symbol that is still broken.
`corrections.json` beside this file drops or replaces what the rules get wrong.

Gatherer was rebuilt in 2025 and lost some of its record. `printed-2023.json` beside this file
keeps what MTGJSON had before (see `archive.py`): the type lines of old cards, which the
builder takes from it, and each printing's text, which it falls back on where today's is
missing or was left out.

Usage:
  python build.py <AllPrintings.json.xz | rows.jsonl> <original-wordings.json> [--report <file>]
  python build.py --rows <AllPrintings.json.xz> <rows.jsonl>     (a smaller file to work from)
"""

from __future__ import annotations

import json
import lzma
import re
import sys
from collections import Counter, defaultdict
from difflib import SequenceMatcher
from itertools import permutations
from pathlib import Path

# The table's shape. The app refuses a table of a version it does not know.
VERSION = 1
# Characters of a printing's Scryfall id kept, lengthened if two of one card's printings share it.
ID_LENGTH = 8
# Bloomburrow, the first set printed with "enters" for "enters the battlefield".
ENTERS_SINCE = "2024-08-02"
# Magic 2010, the first set printed with "the battlefield" and "exile".
BATTLEFIELD_SINCE = "2009-07-17"
# Eighth Edition, the first printed with the modern frame. Older printings were worded so
# differently from today's text that likeness to it says little.
MODERN_SINCE = "2003-07-28"

HERE = Path(__file__).parent


# ---------------------------------------------------------------------------------------------
# Reading MTGJSON
# ---------------------------------------------------------------------------------------------


def rows_of(all_printings: dict) -> list[dict]:
    """Each English printing of a card (not a token) that Scryfall also has."""
    rows = []
    for code, card_set in all_printings["data"].items():
        released = card_set.get("releaseDate") or ""
        for card in card_set.get("cards", []):
            ids = card.get("identifiers") or {}
            if card.get("language", "English") != "English":
                continue
            if not ids.get("scryfallId") or not ids.get("scryfallOracleId"):
                continue
            rows.append(
                {
                    "id": ids["scryfallId"],
                    "oracle": ids["scryfallOracleId"],
                    "set": code,
                    "released": released,
                    "number": card.get("number"),
                    "name": card.get("faceName") or card.get("name") or "",
                    "side": card.get("side"),
                    "text": card.get("text") or "",
                    "original": card.get("originalText"),
                    "type": card.get("type") or "",
                    "originalType": card.get("originalType"),
                }
            )
    return rows


def read_source(path: str) -> tuple[dict, list[dict]]:
    """MTGJSON's `meta` and the rows, from AllPrintings or from a rows file written earlier."""
    if path.endswith(".jsonl"):
        with open(path, encoding="utf-8") as source:
            meta = json.loads(source.readline())["meta"]
            return meta, [json.loads(line) for line in source]
    opener = lzma.open if path.endswith(".xz") else open
    with opener(path, "rt", encoding="utf-8") as source:
        all_printings = json.load(source)
    return all_printings.get("meta") or {}, rows_of(all_printings)


# ---------------------------------------------------------------------------------------------
# Mending a printed text
# ---------------------------------------------------------------------------------------------

SYMBOL = re.compile(r"\{[^{}]*\}")
# Gatherer's oldest way of writing a symbol: "oC", "o2", a run of them such as "o1oG", and
# "oc\nT" in the record of 2023.
OLD_SYMBOL = re.compile(r"\b(?:o+c?\n?[TWUBRGXCSYZ0-9]+)+\b")
# "{(}g/w)", Gatherer's broken hybrid symbol; a run of them ends in one more "}".
HYBRID = r"[a-zA-Z0-9](?:/[a-zA-Z]){1,2}"
BROKEN_HYBRID_RUN = re.compile(r"((?:\{\(\}" + HYBRID + r"\))+)\}?")
BROKEN_HYBRID = re.compile(r"\{\(\}(" + HYBRID + r")\)")
# "{2WW}", "{EE}", "{X3R}", "{5(r/g)(r/g)}": several symbols in one pair of braces.
JOINED = re.compile(r"\{((?:\(" + HYBRID + r"\)|\d+|Si|[WUBRGCXYZSE])+)\}")
JOINED_PART = re.compile(r"\((" + HYBRID + r")\)|(\d+)|(Si|[WUBRGCXYZSE])")
# "{1}0}" for {10}: a number's second digit left outside its braces.
SPLIT_NUMBER = re.compile(r"\{(\d)\}(\d)\}")
# "{S}i}", Gatherer's broken snow symbol; a run of them ends in one more "}".
BROKEN_SNOW_RUN = re.compile(r"((?:\{S\}i)+)\}")
LOYALTY = re.compile(r"^\[?([+\-\u2212\u2013]?)(\d+|X)\]?:", re.MULTILINE)


def split_joined(match: re.Match) -> str:
    symbols = []
    for hybrid, number, letter in JOINED_PART.findall(match.group(1)):
        symbols.append("{%s}" % (hybrid.upper() or number or letter[0]))
    return "".join(symbols)


def loyalty_cost(match: re.Match) -> str:
    sign = match.group(1)
    return ("\u2212" if sign in ("-", "\u2212", "\u2013") else sign) + match.group(2) + ":"


def mend_symbols(text: str) -> str:
    """Gatherer's broken ways of writing a symbol, written as Scryfall writes them."""
    text = re.sub(r"\bocT\b|\boT\b|\{cT\}", "{T}", text)
    text = text.replace("{1/2}", "{\u00bd}")
    text = BROKEN_SNOW_RUN.sub(lambda run: "{S}" * run.group(1).count("{S}"), text)
    text = BROKEN_HYBRID_RUN.sub(
        lambda run: BROKEN_HYBRID.sub(lambda m: "{%s}" % m.group(1).upper(), run.group(1)),
        text,
    )
    text = SPLIT_NUMBER.sub(r"{\1\2}", text)
    return JOINED.sub(split_joined, text)


def mend_line_breaks(text: str, today: str, name: str = "") -> str:
    """Puts back a line break Gatherer lost: "FlyingVigilance", "library.-3: Target".

    Only where today's text does not run the same letters together, so a name such as
    "McCoy" is left alone, and never inside the card's own name: today's text of "Henry Wu,
    InGen Geneticist" no longer names him, and "S.N.E.A.K." is no five sentences.
    """

    def mended(pattern: str, text: str) -> str:
        # In full, and a legend's short name: "McCoy" of "McCoy, Ship's Doctor".
        named = [
            found.span()
            for own in {name, name.split(",")[0]}
            if own
            for found in re.finditer(re.escape(own), text)
        ]

        def split(match: re.Match) -> str:
            if match.group(0) in today:
                return match.group(0)
            if any(start <= match.start() and match.end() <= end for start, end in named):
                return match.group(0)
            return match.group(1) + "\n" + match.group(2)

        return re.sub(pattern, split, text)

    text = mended(r"([a-z)])([A-Z][a-z])", text)
    return mended(r"([.)])([A-Z+\-\u2212{])", text)


def mend_wrapped_lines(lines: list[str], today: str) -> list[str]:
    """Puts back together a sentence Gatherer broke where the card's own lines ended: "When
    this creature enters the battlefield," and then "you may draw a card." A line that ends
    in a small letter or a comma and is followed by one that starts with a small letter."""
    joined: list[str] = []
    for line in lines:
        before = joined[-1] if joined else ""
        if (
            re.search(r"[a-z,]$", before)
            and re.match(r"[a-z]", line)
            and f"{before}\n{line}" not in today
        ):
            joined[-1] = f"{before} {line}"
        else:
            joined.append(line)
    return joined


def mend(original: str, today: str = "", name: str = "") -> str:
    """A printed text as Gatherer has it, written as Scryfall would write it."""
    text = original.replace("\\r", "").replace("\r\n", "\n").replace("\r", "\n")
    text = text.replace("\u00a0", " ").replace("\u2028", "\n")
    text = re.sub(r"</?i>|#_|_#", "", text)
    text = text.replace("\u2018", "'").replace("\u2019", "'")
    text = text.replace("\u201c", '"').replace("\u201d", '"')
    text = mend_symbols(text)
    # A spaced hyphen or en dash stands for the long dash of an ability word or a list of modes.
    text = re.sub(r" [-\u2013] ", " \u2014 ", text)
    text = mend_line_breaks(text, today, name)
    text = LOYALTY.sub(loyalty_cost, text)
    lines = [re.sub(r" {2,}", " ", line).strip() for line in text.split("\n")]
    return "\n".join(mend_wrapped_lines([line for line in lines if line], today))


def broken(text: str, symbols: set[str], today: str = "") -> str | None:
    """Why a mended text still cannot be used, or None if it can."""
    if text.count("{") != text.count("}"):
        return "unbalanced braces"
    for symbol in SYMBOL.findall(text):
        if symbol not in symbols:
            return "a symbol nothing draws"
    # "{o{\u00bd}}", one symbol inside another, and "oC", Gatherer's oldest form.
    if re.search(r"[{}]", SYMBOL.sub("", text)) or OLD_SYMBOL.search(text):
        return "a symbol nothing draws"
    # Square brackets are a cleave card's own; nothing else prints them.
    if re.search(r"[\u00a3<>#_]|//", text) or ("[" in text and "[" not in today):
        return "markup left in the text"
    if re.fullmatch(r"[WUBRGC]", text):
        return "a basic land's letter"
    return None


# ---------------------------------------------------------------------------------------------
# Telling a card's own text from another's
# ---------------------------------------------------------------------------------------------

# Old and new ways of saying one thing, brought together before two texts are compared.
TEMPLATING = [
    (r"comes into play|come into play|enters the battlefield|enter the battlefield", "enters"),
    (r"in play|on the battlefield", "onbf"),
    (r"into play|onto the battlefield", "onbf"),
    (r"his or her|their", "their"),
    (r"he or she|they", "they"),
    (r" to your mana pool", ""),
    (r"removed? from the game", "exile"),
    (
        r"\bthis (creature|artifact|enchantment|land|permanent|spell|card|aura|equipment"
        r"|vehicle|saga|class|case|room|token)\b",
        "~",
    ),
    (r"[^\w{}/~+\-' ]", " "),
]
SELF = re.compile(
    r"~|\bthis (creature|artifact|enchantment|land|permanent|spell|card|aura|equipment|vehicle)\b",
    re.IGNORECASE,
)
TYPE_WORDS = {
    "legendary", "creature", "artifact", "enchantment", "land", "instant", "sorcery",
    "planeswalker", "battle",
}  # fmt: skip


def own_names(name: str) -> list[str]:
    """The ways a card's text names it: in full, and a legend's short name."""
    return [name, name.split(",")[0]]


def words(text: str, name: str, reminder: bool) -> list[str]:
    if not reminder:
        text = re.sub(r"\([^)]*\)", " ", text)
    for own in own_names(name):
        text = text.replace(own, "~")
    text = text.lower()
    for pattern, to in TEMPLATING:
        text = re.sub(pattern, to, text)
    return text.split()


def alike(printed: str, today: str, name: str) -> float:
    """How alike two texts of one card are, 0 to 1, old templating and reminder text aside."""
    best = 0.0
    for reminder in (True, False):
        a, b = words(printed, name, reminder), words(today, name, reminder)
        if not a and not b:
            return 1.0
        best = max(best, SequenceMatcher(None, a, b, autojunk=False).ratio())
    return best


def key_of(text: str) -> str:
    """A text as the index of every card's text holds it."""
    return re.sub(r"\s+", " ", re.sub(r"\([^)]*\)", " ", text)).strip().lower()


def names_itself(printed: str, name: str) -> bool:
    return any(own and own in printed for own in own_names(name))


def younger_than_its_printing(printed: str, released: str) -> bool:
    """Whether the text says "enters" alone in a printing from before cards did."""
    if released >= ENTERS_SINCE:
        return False
    # Reminder text said it earlier: a Saga's since 2018, "enters with" of a compleated card.
    # "It enters with" after "enters the battlefield" is old wording too, so only the start of a
    # clause is read.
    rules = re.sub(r"\([^)]*\)", " ", printed)
    return bool(
        re.search(r"\b(?:When|Whenever|As) [^.,\n]*?\benters?\b(?! the battlefield)", rules)
        or re.search(r"\b[Tt]his [A-Za-z]+ enters?\b(?! the battlefield)", rules)
    )


def of_a_later_day(printed: str, released: str) -> bool:
    """Whether a text of the record of 2023 is worded as no card of its printing's day was:
    "the battlefield" and "exile" came with Magic 2010. That record gives many an old
    printing the card's own text of 2023, which is no wording of the printing's. Asked only
    of that record: today's is told apart from the card's own text by other means."""
    if released >= BATTLEFIELD_SINCE:
        return False
    rules = re.sub(r"\([^)]*\)", " ", printed)
    return bool(re.search(r"\bbattlefield\b|\bexile[sd]?\b", rules))


def type_words(line: str) -> set[str]:
    return {word for word in re.split(r"[^a-z]+", line.lower()) if word}


def type_fits(face: dict, printing: list[dict]) -> bool:
    """Whether the type line recorded with a face's printed text can be this card's.

    Gatherer's is today's type line or close to it, so one with little in common came with
    another card's text. A face may have been given another of its card's faces' line.
    """
    today = type_words(face["type"])
    recorded = [
        type_words(piece)
        for other in printing
        for piece in (other["originalType"] or "").split(" // ")
        if piece.strip()
    ]
    if not today or not recorded:
        return True
    return max(len(today & words_) / len(today | words_) for words_ in recorded) >= 0.5


# ---------------------------------------------------------------------------------------------
# One printing's wording
# ---------------------------------------------------------------------------------------------


def pieces_of(printing: list[dict]) -> list[str]:
    """The texts a printing's faces' printed texts may be.

    A card with one face has its own. Gatherer gives each half of a split or adventure card both
    halves joined by " // ", a flip card both under a rule of dashes, and some transforming
    cards each other's text, so a face of a card with more than one may take any piece of any
    of its faces' texts.
    """
    if len(printing) < 2:
        return [face["original"] for face in printing if face["original"]]
    names = {face["name"] for face in printing}
    today = "\n".join(face["text"] for face in printing)
    found = []
    for face in printing:
        for piece in re.split(r"\s*//\s*|\n-{3,}\n", face["original"] or ""):
            piece = without_heading(piece.strip(), names, today)
            if piece and piece not in found:
                found.append(piece)
    return found


# A line that is only a person's name: "Dan Scott", "Franz Vohwinkel".
ARTIST = re.compile(r"[A-Z][a-z]+(?: (?:[A-Z]\.|[A-Z][a-z]+|van|de|von)){1,3}")


def is_heading(line: str, names: set[str]) -> bool:
    """Whether a line is a half's name, mana cost, type line or power and toughness."""
    return (
        line in names
        or bool(re.fullmatch(r"(\{[^{}]*\})+|[\d*]+/[\d*]+", line))
        or (not re.search(r"[.:,(]", line) and bool(type_words(line) & TYPE_WORDS))
    )


def without_heading(piece: str, names: set[str], today: str) -> str:
    """A half's text without what Gatherer set around some: the half's name, cost, type line
    and size above it, the artist's name under it."""
    lines = piece.split("\n")
    if len(lines) > 1 and ARTIST.fullmatch(lines[-1]) and lines[-1] not in today:
        lines = lines[:-1]
    while len(lines) > 1 and is_heading(lines[0], names) and lines[0] not in today.split("\n"):
        lines = lines[1:]
    return "\n".join(lines)


def texts_of(printing: list[dict]) -> dict[str, tuple[str, float]]:
    """Each face's printed text, mended, and how alike it and today's are, by the face's name.

    The pieces are shared out so that the faces together are as close to today's as they can
    be: two halves that read nearly alike ("Destroy target artifact", "Destroy target
    enchantment") then each keep their own.
    """
    faces = [face for face in printing if face["text"]]
    pieces = pieces_of(printing)
    if not faces or not pieces:
        return {}
    scores = [
        [(alike(text, face["text"], face["name"]), text) for text in
         (mend(piece, face["text"], face["name"]) for piece in pieces)]
        for face in faces
    ]
    if len(pieces) < len(faces) or len(faces) > 5:
        picks = [max(range(len(pieces)), key=lambda p: scores[f][p][0]) for f in range(len(faces))]
    else:
        picks = max(
            permutations(range(len(pieces)), len(faces)),
            key=lambda order: sum(scores[f][p][0] for f, p in enumerate(order)),
        )
    return {
        face["name"]: (scores[f][p][1], scores[f][p][0])
        for f, (face, p) in enumerate(zip(faces, picks))
    }


def printed_text(
    face: dict, printing: list[dict], index: Index
) -> tuple[str | None, str, float]:
    """A face's printed text if it differs from today's and can be trusted, what was decided,
    and how alike the two are."""
    text, decision, likeness = choose_text(face, printing, index)
    return (text if decision == "kept" else None), decision, likeness


def choose_text(face: dict, printing: list[dict], index: Index) -> tuple[str | None, str, float]:
    today, name, released = face["text"], face["name"], face["released"]
    if not today:
        return None, "no text today", 1.0
    best, likeness = texts_of(printing).get(name, (None, 1.0))
    if best is None:
        return None, "no printed text", 1.0
    if best == mend(today, today):
        return None, "same as today's", 1.0
    problem = broken(best, index.symbols, today)
    if problem:
        return None, problem, likeness
    # A half cut from its card's joined text can come out short: "Draw a card." for Ice,
    # Wear without the fuse line the two halves share.
    if len(printing) > 1 and set(best.split("\n")) < set(mend(today, today).split("\n")):
        return None, "lines missing", likeness
    if younger_than_its_printing(best, released):
        return None, "worded younger than its printing", likeness
    elsewhere = index.owners.get(key_of(best), set())
    another_cards = len(best) > 25 and bool(elsewhere) and face["oracle"] not in elsewhere
    if released < MODERN_SINCE:
        if another_cards and likeness < 0.3:
            return None, "another card's text", likeness
        return best, "kept", likeness
    if likeness >= 0.6:
        return best, "kept", likeness
    if another_cards:
        return None, "another card's text", likeness
    if not type_fits(face, printing):
        return None, "another card's text", likeness
    if likeness >= 0.5:
        return best, "kept", likeness
    refers = bool(SELF.search(today)) or names_itself(today, name)
    if likeness >= 0.2 and (names_itself(best, name) or not refers):
        return best, "kept", likeness
    return None, "too unlike the card", likeness


def mend_type(line: str) -> str:
    """A type line as it is printed: a long dash, a straight apostrophe, and "Summon Elves",
    which Gatherer wrote with a dash the cards never had."""
    line = line.replace("\u00a0", " ").replace("\u2019", "'")
    line = re.sub(r" [-\u2013\u2014] ", " \u2014 ", line, count=1)
    line = re.sub(r"^Summon \u2014 ", "Summon ", line)
    return re.sub(r"\s+", " ", line).strip()


def side_of(face: dict, printing: list[dict], joined: str) -> str | None:
    """A face's part of a line that joins its card's faces' with " // ", or the whole of one
    that doesn't."""
    parts = joined.split(" // ")
    if len(parts) == 1:
        return joined
    sides = sorted(other["side"] or "" for other in printing)
    if len(parts) != len(sides) or (face["side"] or "") not in sides:
        return None
    return parts[sides.index(face["side"] or "")]


def archived_type(face: dict, printing: list[dict], archived: dict) -> str | None:
    """A face's printed type line from the record of before Gatherer was rebuilt, where it is
    not today's: "Summon Elves", "Enchant Creature", "Tribal Enchantment \u2014 Faerie"."""
    recorded = archived.get(face["name"], {}).get("type")
    line = side_of(face, printing, recorded) if recorded else None
    if not line or not face["type"]:
        return None
    line = mend_type(line)
    # Gatherer has rules text, a mana cost or "(none)" in the place of a few.
    if not re.fullmatch(r"[A-Z][A-Za-z\u00c0-\u00ff' ,\u2014-]*", line):
        return None
    return None if line == mend_type(face["type"]) else line


def printed_type(face: dict, printing: list[dict]) -> str | None:
    """A face's printed type line where it is today's short of subtypes the card gained since.

    That is all Gatherer's record tells: it has "Creature - Elf" for a card printed "Summon
    Elves". Where its line differs in another way it is another face's, or another card's.
    """
    today = face["type"]
    lines = [
        mend_type(piece)
        for other in printing
        for piece in (other["originalType"] or "").split(" // ")
        if piece.strip()
    ]
    if not today or not lines:
        return None
    wanted = type_words(today)
    line = max(lines, key=lambda found: len(type_words(found) & wanted) / len(type_words(found) | wanted))
    types, _, subtypes = line.partition(" \u2014 ")
    types_today, _, subtypes_today = today.partition(" \u2014 ")
    if types != types_today or not set(subtypes.split()) < set(subtypes_today.split()):
        return None
    return line


class Index:
    """What is known across the catalogue: the symbols in use, and whose each text is."""

    def __init__(self, rows: list[dict]):
        self.symbols: set[str] = set()
        self.owners: dict[str, set[str]] = defaultdict(set)
        for row in rows:
            self.symbols.update(SYMBOL.findall(row["text"]))
            if row["text"]:
                self.owners[key_of(row["text"])].add(row["oracle"])
        # A printed text close to its own card's is that card's, wherever else it turns up.
        for row in rows:
            if row["original"] and row["text"] and "//" not in row["original"]:
                text = mend(row["original"], row["text"], row["name"])
                if alike(text, row["text"], row["name"]) >= 0.8:
                    self.owners[key_of(text)].add(row["oracle"])


# ---------------------------------------------------------------------------------------------
# The table
# ---------------------------------------------------------------------------------------------



def with_archived_text(printing: list[dict], archived: dict) -> list[dict]:
    """A printing's faces with the printed text of the older record in place of today's."""
    return [
        {**face, "original": archived.get(face["name"], {}).get("text")} for face in printing
    ]


def read_archive(path: Path) -> dict:
    """The older record's printings, by Scryfall id; none if the file is not there."""
    if not path.exists():
        return {}
    return json.loads(path.read_text(encoding="utf-8"))["printings"]


def read_corrections(path: Path) -> dict:
    if not path.exists():
        return {"drop": [], "replace": {}}
    found = json.loads(path.read_text(encoding="utf-8"))
    return {"drop": found.get("drop", []), "replace": found.get("replace", {})}


def build(
    rows: list[dict], meta: dict, corrections: dict, archive: dict | None = None
) -> tuple[dict, list[str]]:
    """The table, and a line for each printing left out or mended, for the report."""
    archive = archive or {}
    index = Index(rows)
    printings: dict[str, list[dict]] = defaultdict(list)
    for row in rows:
        printings[row["id"]].append(row)
    dropped = set(corrections["drop"])
    replaced = corrections["replace"]

    FOREIGN = ("another card's text", "too unlike the card", "worded younger than its printing")
    found = [(row, *printed_text(row, printings[row["id"]], index)) for row in rows]
    # A set where much of the text is another card's is trusted less: there a text has to be
    # close to its card's to be kept.
    wrong: Counter = Counter()
    recorded: Counter = Counter()
    for row, _, decision, _ in found:
        if row["original"]:
            recorded[row["set"]] += 1
            wrong[row["set"]] += decision in FOREIGN
    doubted = {code for code in recorded if wrong[code] >= 5 and wrong[code] >= 0.05 * recorded[code]}

    # card -> face -> (text, type line) -> the printings that read so
    cards: dict[str, dict[str, dict[tuple, list[dict]]]] = defaultdict(lambda: defaultdict(dict))
    report: list[str] = [
        f"# doubted set: {code}, {wrong[code]} of {recorded[code]} texts another card's"
        for code in sorted(doubted)
    ]
    decisions: Counter = Counter()
    for row, text, decision, likeness in found:
        place = f"{row['set']} {row['number']}"
        key = f"{row['set']}/{row['number']}/{row['name']}"
        if key in dropped or f"{row['set']}/*" in dropped:
            decisions["dropped by hand"] += 1
            continue
        if decision == "kept" and row["set"] in doubted and likeness < 0.75:
            text, decision = None, "too unlike the card"
        archived = archive.get(row["id"], {})
        if decision not in ("kept", "same as today's", "no text today") and archived:
            # Today's record has nothing usable: the one of before Gatherer was rebuilt may.
            older = with_archived_text(printings[row["id"]], archived)
            face = next(other for other in older if other["name"] == row["name"])
            older_text, older_decision, older_likeness = printed_text(face, older, index)
            if older_decision == "same as today's":
                text, decision, likeness = None, older_decision, 1.0
            elif older_decision == "kept" and not of_a_later_day(older_text, row["released"]):
                text, decision, likeness = older_text, "kept", older_likeness
                decisions["kept, from the 2023 record"] += 1
        if key in replaced:
            text, decision = replaced[key], "kept"
        decisions[decision] += 1
        if decision not in ("kept", "same as today's", "no printed text", "no text today"):
            report.append(
                f"- {decision}: [{place}] {row['name']}: {(row['original'] or '')[:160]!r}"
            )
        elif decision == "kept" and likeness < 0.6 and row["released"] >= MODERN_SINCE:
            report.append(
                f"? kept though only {likeness:.2f} alike: [{place}] {row['name']}: "
                f"{text[:150]!r} || {row['text'][:110]!r}"
            )
        elif decision == "kept" and text != row["original"]:
            decisions["kept, mended"] += 1
        line = archived_type(row, printings[row["id"]], archived)
        # Today's record tells only of a subtype gained since, and a printing whose text is
        # another card's has that card's type line too.
        if line is None and not archived.get(row["name"], {}).get("type"):
            line = None if decision in FOREIGN else printed_type(row, printings[row["id"]])
        if line is not None:
            decisions["type line kept"] += 1
        if text is not None or line is not None:
            cards[row["oracle"]][row["name"]].setdefault((text, line), []).append(row)

    length = ID_LENGTH
    # Two printings of one card must not share the start of an id, kept or not: the app finds a
    # printing's wording by it.
    by_card: dict[str, set[str]] = defaultdict(set)
    for row in rows:
        by_card[row["oracle"]].add(row["id"])
    while any(len({i[:length] for i in ids}) != len(ids) for ids in by_card.values()):
        length += 2

    table: dict = {}
    wordings = 0
    for oracle in sorted(cards):
        table[oracle] = {}
        for name in sorted(cards[oracle]):
            listed = []
            for (text, line), readers in cards[oracle][name].items():
                readers.sort(key=lambda row: (row["released"], row["set"], row["id"]))
                wording = {
                    **({} if text is None else {"text": text}),
                    **({} if line is None else {"type": line}),
                    "year": int(readers[0]["released"][:4] or 0),
                    "sets": list(dict.fromkeys(row["set"] for row in readers)),
                    "ids": sorted({row["id"][:length] for row in readers}),
                }
                listed.append((readers[0]["released"], readers[0]["set"], wording))
            listed.sort(key=lambda item: item[:2])
            table[oracle][name] = [wording for _, _, wording in listed]
            wordings += len(listed)

    summary = [
        f"{len(rows)} printings read, {len(table)} cards and {wordings} wordings written",
        *(f"  {count:7d}  {decision}" for decision, count in decisions.most_common()),
    ]
    result = {
        "version": VERSION,
        "source": {"mtgjson": meta.get("version"), "date": meta.get("date")},
        "idLength": length,
        "cards": table,
    }
    return result, summary + [""] + sorted(report)


def as_text(table: dict) -> str:
    """The table as JSON with a card to a line, so one card's change is one line's."""

    def packed(value) -> str:
        return json.dumps(value, ensure_ascii=False, separators=(",", ":"))

    head = {key: value for key, value in table.items() if key != "cards"}
    cards = ",\n".join(f"{packed(oracle)}:{packed(faces)}" for oracle, faces in table["cards"].items())
    return packed(head)[:-1] + ',"cards":{\n' + cards + "\n}}\n"


# The most of the table one build may lose before someone has to look at it: half a
# percent, which a set's worth of printed text is over and a week's corrections are not.
MOST_LOST = 0.005


def lost(before: dict, after: dict) -> list[str]:
    """What `after` has lost of `before`, the table as it was, where that is more than a
    week's corrections take: its cards, its wordings and the printings that read them.
    MTGJSON has dropped the printed text of whole runs of printings before, and a table
    short of them would still be far over the fewest cards a table may have.

    Each is counted as what is no longer there, not as a difference of two totals, so what
    a new set adds hides nothing; and printings are counted as well as wordings, since a
    wording that keeps one of its printings is still there when the rest are gone.
    """

    def wordings(table: dict) -> set[tuple]:
        return {
            (oracle, name, wording.get("text"), wording.get("type"))
            for oracle, faces in (table.get("cards") or {}).items()
            for name, listed in faces.items()
            for wording in listed
        }

    def printings(table: dict, length: int) -> set[tuple]:
        return {
            (oracle, name, printing[:length])
            for oracle, faces in (table.get("cards") or {}).items()
            for name, listed in faces.items()
            for wording in listed
            for printing in wording.get("ids", [])
        }

    # The two may keep different lengths of an id: compared by the shorter.
    length = min(before.get("idLength") or ID_LENGTH, after.get("idLength") or ID_LENGTH)
    counted = [
        ("cards", set(before.get("cards") or {}), set(after.get("cards") or {})),
        ("wordings", wordings(before), wordings(after)),
        ("printings", printings(before, length), printings(after, length)),
    ]
    return [
        f"{len(old - new)} of {len(old)} {what} are gone"
        for what, old, new in counted
        if len(old - new) > MOST_LOST * len(old)
    ]


def main(argv: list[str]) -> int:
    if len(argv) >= 3 and argv[0] == "--rows":
        meta, rows = read_source(argv[1])
        with open(argv[2], "w", encoding="utf-8") as sink:
            sink.write(json.dumps({"meta": meta}) + "\n")
            for row in rows:
                sink.write(json.dumps(row, ensure_ascii=False) + "\n")
        print(len(rows), "printings")
        return 0
    if len(argv) < 2:
        print(__doc__)
        return 2
    meta, rows = read_source(argv[0])
    table, report = build(
        rows,
        meta,
        read_corrections(HERE / "corrections.json"),
        read_archive(HERE / "printed-2023.json"),
    )
    if len(table["cards"]) < 15000:
        print(f"only {len(table['cards'])} cards: MTGJSON's file looks wrong, nothing written")
        return 1
    out = Path(argv[1])
    if out.exists():
        before = json.loads(out.read_text(encoding="utf-8"))
        if all(before.get(key) == table[key] for key in ("version", "idLength", "cards")):
            # MTGJSON's date moves every day; a table that says the same is left as it is.
            print("no wording changed, nothing written")
            return 0
        losses = [] if "--allow-loss" in argv else lost(before, table)
        if losses:
            print(
                "; ".join(losses) + ": more than a week's corrections take, nothing written.\n"
                "See what MTGJSON's file has lost. If the loss is right, build with --allow-loss."
            )
            return 1
    out.write_text(as_text(table), encoding="utf-8", newline="\n")
    if "--report" in argv:
        Path(argv[argv.index("--report") + 1]).write_text(
            "\n".join(report) + "\n", encoding="utf-8", newline="\n"
        )
    print("\n".join(report[: report.index("")]))
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
