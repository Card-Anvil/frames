# Card data

Data that Card Anvil reads from this branch while it runs. The branch shares no history with
`trunk`: it holds the data and the scripts that build it, and nothing of the frames.

## Original wordings

`original-wordings.json` lists what each printing of a card said when it was printed, where that
differs from the card's text today. Scryfall gives an English printing only today's text, so Card
Anvil reads this table to offer a card its older wordings: "Lightning Bolt does 3 damage to one
target" for an Alpha printing, say.

It is built from [MTGJSON](https://mtgjson.com)'s `AllPrintings`, which keeps what Gatherer
recorded as printed in `originalText` and `originalType`. The **Original wordings** workflow on
`trunk` rebuilds it every Monday and commits it here if a wording changed. A week with no change
adds no commit, and the branch is never rewritten, so its history is the history of the data.

Two records go into it:

- **Today's `AllPrintings`**, fetched by the workflow each week. This is where new printings
  come from.
- **`printed-2023.json`**, taken once from MTGJSON's file of 2023-05-29 and never changed.
  Gatherer was rebuilt in 2025 and lost some of its record on the way: the type lines of old
  cards became today's ("Creature — Elf Druid" for a card printed "Summon Elves"), and whole
  sets were given other cards' text. The file of 2023 still has both. The builder takes a
  printing's type line from it, and falls back on its text where today's is missing or was left
  out. It holds the printed texts of that day that can be trusted, so a printing whose text
  MTGJSON later drops still has one: those that differed from the card's own text then, and
  those that were the card's own where the printing is recent or a later copy of MTGJSON
  recorded the same. `archive.py` made it; its docstring says how.

### The table

```jsonc
{
  "version": 1, // the shape below; Card Anvil refuses a version it does not know
  "source": { "mtgjson": "5.3.0+20261231", "date": "2026-12-31" },
  "idLength": 8, // how much of a printing's Scryfall id `ids` keeps
  "cards": {
    // by Scryfall oracle id, then by the name of the face
    "68954295-54e3-4303-a6bc-fc4547a4e3a3": {
      "Llanowar Elves": [
        {
          "text": "Tap to add 1 green mana to your mana pool. This tap can be played as an interrupt.",
          "type": "Summon Elves",
          "year": 1993, // of the first printing that read so
          "sets": ["LEA", "LEB", "2ED"], // oldest first
          "ids": ["abd80204", "…"], // the start of each such printing's Scryfall id
        },
      ],
    },
  },
}
```

A wording has `text` (rules text, written as Scryfall writes it), `type` (a type line) or both.
A card's wordings are listed oldest first. A printing that is in none of them either reads as the
card does today, or has no trustworthy record. The file has one card to a line, so a change to
one card is a change to one line.

Type lines come from the record of 2023 for printings it has: "Summon Elves", "Enchant
Creature", "Interrupt", "Mono Artifact", "Tribal Enchantment — Faerie", "Planeswalker — Ajani".
For a newer printing only today's record is left, whose type line is today's or close to it, so
the one thing taken from it is a line short of a subtype the card has gained since.

### What the builder does to Gatherer's text

Gatherer's record is not clean. `build.py` mends what a rule can mend and leaves out what cannot
be trusted. `report.txt` lists every printing left out and why, and every one kept that reads
little like its card today.

Mended:

- symbols: `{2WW}` to `{2}{W}{W}`, `{(}g/w)}` to `{G/W}`, `{S}i}` to `{S}`, `ocT` to `{T}`,
  `{1}0}` to `{10}`
- a spaced hyphen to a long dash, a loyalty cost's hyphen to a minus sign, curly quotes to
  straight ones
- lost line breaks ("FlyingVigilance"), stray carriage returns, blank lines and doubled spaces
- the halves of split, adventure and flip cards, which Gatherer joins on each half; and the faces
  of some transforming cards, which have each other's text. Each piece goes to the face it reads
  most like.
- "Summon - Elves" to "Summon Elves": the dash is Gatherer's, and was never printed

Left out:

- a text that is another card's: found under another card, or reading too little like its own.
  A set where much is wrong (Commander Legends: Battle for Baldur's Gate has made-up text on a
  fifth of its cards) has to be closer to be kept. Printings from before Eighth Edition are held
  to less, since they were worded far from today's text.
- a text worded younger than its printing: "enters" alone, in a set from before Bloomburrow
- a half that came out short, a symbol that is still broken, markup left in the text
- a basic land's single letter
- in the record of 2023, a text with a symbol in Gatherer's oldest form ("oc T", "o G"), which
  no rule here mends, and a type line that is not one ("(none)", a line of rules text)

### Correcting a card

`corrections.json` is for what the rules get wrong:

```json
{
  "drop": ["CLB/17/Far Traveler", "MB2/*"],
  "replace": { "LEA/161/Lightning Bolt": "Lightning Bolt does 3 damage to one target." }
}
```

A key is `SET/number/face name`, with MTGJSON's set code and collector number. `SET/*` drops a
whole set. A replacement is the rules text, written as Scryfall would write it.

### Running it

Python 3.10 or later, with nothing to install.

```bash
curl -LO https://mtgjson.com/api/v5/AllPrintings.json.xz
python build.py AllPrintings.json.xz original-wordings.json --report report.txt
python -m unittest test_build.py
```

Reading `AllPrintings` takes a few minutes and several gigabytes of memory. To try a rule many
times, write the rows the builder needs once and build from those, which takes seconds:

```bash
python build.py --rows AllPrintings.json.xz rows.jsonl
python build.py rows.jsonl original-wordings.json --report report.txt
```

The builder writes nothing if no wording changed, and refuses to write a table with fewer than
15,000 cards, which would mean MTGJSON's file was not what it should be. It also refuses a
table that has lost more than half a percent of the cards, the wordings or the printings of
the one it would replace, each counted as what is no longer there: MTGJSON has dropped the
printed text of whole runs of printings before, and a set's worth is more than a week's
corrections take. The weekly workflow then fails and the table stays as it was.
Once someone has seen what was lost and the loss is right, build with `--allow-loss` (the
workflow, run by hand, has a box for it). It reads
`printed-2023.json` and `corrections.json` from its own folder.
