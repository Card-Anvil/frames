"""Run with: python -m unittest test_build.py"""

import unittest

import archive
import build


def row(**fields):
    base = {
        "id": "00000000-0000-0000-0000-000000000001",
        "oracle": "oracle-1",
        "set": "TST",
        "released": "2015-01-01",
        "number": "1",
        "name": "Test Card",
        "side": None,
        "text": "",
        "original": None,
        "type": "Creature \u2014 Elf",
        "originalType": None,
    }
    return {**base, **fields}


class MendSymbols(unittest.TestCase):
    def test_splits_symbols_joined_in_one_pair_of_braces(self):
        self.assertEqual(build.mend("{2WW}: Fly."), "{2}{W}{W}: Fly.")
        self.assertEqual(build.mend("Add {WUBRG}."), "Add {W}{U}{B}{R}{G}.")
        self.assertEqual(build.mend("You get {EE}."), "You get {E}{E}.")
        self.assertEqual(build.mend("Suspend X\u2014{X3R}."), "Suspend X\u2014{X}{3}{R}.")

    def test_leaves_whole_symbols_alone(self):
        self.assertEqual(build.mend("{10}, {T}, {G/W}, {X}: Go."), "{10}, {T}, {G/W}, {X}: Go.")

    def test_mends_gatherers_broken_hybrid_symbols(self):
        self.assertEqual(build.mend("Pay {(}g/w)}."), "Pay {G/W}.")
        self.assertEqual(build.mend("Pay {(}w/b){(}w/b)}."), "Pay {W/B}{W/B}.")
        self.assertEqual(build.mend("{(r/w)(r/w)}: Grow."), "{R/W}{R/W}: Grow.")
        self.assertEqual(build.mend("{5(r/g)}: Grow."), "{5}{R/G}: Grow.")
        self.assertEqual(build.mend("({(}g/w/p)} can be paid.)"), "({G/W/P} can be paid.)")

    def test_mends_snow_tap_and_split_numbers(self):
        self.assertEqual(build.mend("{S}i{S}i}: Grow."), "{S}{S}: Grow.")
        self.assertEqual(build.mend("{Si}: Grow."), "{S}: Grow.")
        self.assertEqual(build.mend("{4}, ocT: Draw."), "{4}, {T}: Draw.")
        self.assertEqual(build.mend("{cT}: Draw."), "{T}: Draw.")
        self.assertEqual(build.mend("Encore {1}2}"), "Encore {12}")


class MendText(unittest.TestCase):
    def test_writes_dashes_and_loyalty_costs_as_scryfall_does(self):
        self.assertEqual(build.mend("Landfall - Whenever"), "Landfall \u2014 Whenever")
        self.assertEqual(build.mend("+1: Draw.\n-3: Burn.\n0: Wait."), "+1: Draw.\n\u22123: Burn.\n0: Wait.")
        self.assertEqual(build.mend("[+1]: Draw.\n[\u22123]: Burn."), "+1: Draw.\n\u22123: Burn.")
        self.assertEqual(build.mend("Target creature gets -1/-1."), "Target creature gets -1/-1.")

    def test_tidies_spaces_line_ends_and_quotes(self):
        self.assertEqual(build.mend("Flying\\r\nHaste  \n\nA\u00a0b"), "Flying\nHaste\nA b")
        self.assertEqual(build.mend("\u201cDon\u2019t\u201d"), '"Don\'t"')

    def test_puts_back_a_lost_line_break(self):
        self.assertEqual(build.mend("FlyingVigilance", "Flying, vigilance"), "Flying\nVigilance")
        self.assertEqual(
            build.mend("Shuffle your library.-3: Burn.", "x"), "Shuffle your library.\n\u22123: Burn."
        )

    def test_keeps_letters_today_s_text_runs_together(self):
        self.assertEqual(build.mend("McCoy draws.", "McCoy draws a card."), "McCoy draws.")

    def test_says_what_is_still_broken(self):
        symbols = {"{T}", "{G}"}
        self.assertIsNone(build.broken("{T}: Add {G}.", symbols))
        self.assertEqual(build.broken("{T}: Add {Q9}.", symbols), "a symbol nothing draws")
        self.assertEqual(build.broken("{T}: Add {G.", symbols), "unbalanced braces")
        self.assertEqual(build.broken("G", symbols), "a basic land's letter")
        self.assertEqual(build.broken("Draw [two] cards.", symbols), "markup left in the text")
        self.assertIsNone(build.broken("Draw [two] cards.", symbols, "Draw [two] cards now."))


class Alike(unittest.TestCase):
    def test_sets_old_templating_and_the_card_s_name_aside(self):
        printed = "When Elf comes into play, draw a card."
        today = "When this creature enters, draw a card."
        self.assertEqual(build.alike(printed, today, "Elf"), 1.0)

    def test_reads_past_reminder_text(self):
        self.assertEqual(build.alike("Flying", "Flying (It soars.)", "Bird"), 1.0)

    def test_tells_another_card_s_text(self):
        self.assertLess(build.alike("Destroy all lands.", "Draw two cards.", "Bird"), 0.2)


class YoungerThanItsPrinting(unittest.TestCase):
    def test_enters_alone_is_too_young_before_bloomburrow(self):
        text = "When this creature enters, draw a card."
        self.assertTrue(build.younger_than_its_printing(text, "2019-01-01"))
        self.assertFalse(build.younger_than_its_printing(text, "2024-08-02"))

    def test_old_wording_that_says_enters_is_let_be(self):
        for text in (
            "When Elf enters the battlefield, draw a card.",
            "As Hydra enters the battlefield, roll a die. It enters with counters.",
            "(As this Saga enters and after your draw step, add a lore counter.)\nI \u2014 Draw.",
            "Creatures enter the battlefield tapped. They enter as copies.",
        ):
            self.assertFalse(build.younger_than_its_printing(text, "2019-01-01"), text)


class Faces(unittest.TestCase):
    def test_each_half_of_a_split_card_keeps_its_own(self):
        joined = "Destroy target artifact you own. // Instant\nDestroy target enchantment you own."
        wear = row(name="Wear", side="a", text="Destroy target artifact.", original=joined)
        tear = row(name="Tear", side="b", text="Destroy target enchantment.", original=joined)
        found = build.texts_of([wear, tear])
        self.assertEqual(found["Wear"][0], "Destroy target artifact you own.")
        self.assertEqual(found["Tear"][0], "Destroy target enchantment you own.")

    def test_faces_given_each_other_s_text_get_their_own_back(self):
        day = row(name="Day", side="a", text="Flying", original="Trample, haste")
        night = row(name="Night", side="b", text="Trample, haste, menace", original="Flying, reach")
        found = build.texts_of([day, night])
        self.assertEqual(found["Day"][0], "Flying, reach")
        self.assertEqual(found["Night"][0], "Trample, haste")

    def test_a_flip_card_s_other_half_loses_its_heading(self):
        whole = "Elf can't block.\n-----\nElf's Essence\nLegendary Enchantment\nCreatures you control have flying."
        top = row(name="Elf", side="a", text="This creature can't block.", original=whole)
        bottom = row(name="Elf's Essence", side="b", text="Creatures you control have flying and haste.", original=whole)
        found = build.texts_of([top, bottom])
        self.assertEqual(found["Elf's Essence"][0], "Creatures you control have flying.")

    def test_an_artist_s_name_under_a_half_goes(self):
        joined = "Fire deals 2 damage. // Draw a card, then discard.\nDan Scott"
        fire = row(name="Fire", side="a", text="Fire deals 3 damage.", original=joined)
        ice = row(name="Ice", side="b", text="Draw a card.", original=joined)
        self.assertEqual(build.texts_of([fire, ice])["Ice"][0], "Draw a card, then discard.")


class PrintedType(unittest.TestCase):
    def test_keeps_a_line_short_of_a_subtype_gained_since(self):
        face = row(type="Artifact \u2014 Book", originalType="Artifact")
        self.assertEqual(build.printed_type(face, [face]), "Artifact")
        face = row(type="Creature \u2014 Human Wizard Sorcerer", originalType="Creature \u2013 Human Wizard")
        self.assertEqual(build.printed_type(face, [face]), "Creature \u2014 Human Wizard")

    def test_today_s_line_with_another_dash_is_no_wording(self):
        face = row(type="Creature \u2014 Elf", originalType="Creature - Elf")
        self.assertIsNone(build.printed_type(face, [face]))

    def test_another_card_s_line_is_left_out(self):
        face = row(type="Creature \u2014 Halfling Knight", originalType="Legendary Creature - Boar God")
        self.assertIsNone(build.printed_type(face, [face]))
        face = row(type="Instant", originalType="Sorcery")
        self.assertIsNone(build.printed_type(face, [face]))


class ArchivedType(unittest.TestCase):
    def test_takes_an_old_card_s_type_line_from_the_older_record(self):
        face = row(type="Creature \u2014 Elf Druid")
        archived = {"Test Card": {"type": "Summon - Elves"}}
        self.assertEqual(build.archived_type(face, [face], archived), "Summon Elves")
        archived = {"Test Card": {"type": "Tribal Enchantment - Faerie"}}
        face = row(type="Kindred Enchantment \u2014 Faerie")
        self.assertEqual(
            build.archived_type(face, [face], archived), "Tribal Enchantment \u2014 Faerie"
        )

    def test_today_s_line_is_no_wording(self):
        face = row(type="Creature \u2014 Elf")
        self.assertIsNone(build.archived_type(face, [face], {"Test Card": {"type": "Creature - Elf"}}))
        self.assertIsNone(build.archived_type(face, [face], {}))

    def test_each_half_takes_its_part_of_a_joined_line(self):
        fire = row(name="Fire", side="a", type="Instant")
        ice = row(name="Ice", side="b", type="Instant")
        archived = {"Ice": {"type": "Sorcery // Interrupt"}, "Fire": {"type": "Sorcery // Interrupt"}}
        self.assertEqual(build.archived_type(ice, [fire, ice], archived), "Interrupt")
        self.assertEqual(build.archived_type(fire, [fire, ice], archived), "Sorcery")

    def test_what_is_no_type_line_is_left_out(self):
        face = row(type="Instant")
        for junk in ("Tap target permanent.", "(none)", "o3oB"):
            self.assertIsNone(build.archived_type(face, [face], {"Test Card": {"type": junk}}), junk)


class MendNamesAndLines(unittest.TestCase):
    def test_a_card_s_own_name_is_not_broken(self):
        self.assertEqual(
            build.mend("Henry Wu, InGen Geneticist has exploit.", "Exploit", "Henry Wu, InGen Geneticist"),
            "Henry Wu, InGen Geneticist has exploit.",
        )
        self.assertEqual(
            build.mend("Phoebe, Head of S.N.E.A.K. can't be blocked.", "", "Phoebe, Head of S.N.E.A.K."),
            "Phoebe, Head of S.N.E.A.K. can't be blocked.",
        )

    def test_a_legend_s_short_name_is_not_broken(self):
        self.assertEqual(
            build.mend("McCoy gets +1/+1.", "This creature gets +1/+1.", "McCoy, Ship's Doctor"),
            "McCoy gets +1/+1.",
        )

    def test_a_break_lost_beside_the_name_is_still_put_back(self):
        self.assertEqual(
            build.mend("FlyingHenry Wu, InGen Geneticist has exploit.", "", "Henry Wu, InGen Geneticist"),
            "Flying\nHenry Wu, InGen Geneticist has exploit.",
        )

    def test_a_sentence_broken_where_the_card_s_line_ended_is_joined(self):
        self.assertEqual(
            build.mend("When this creature enters the battlefield,\nyou may draw a card.\nFlying"),
            "When this creature enters the battlefield, you may draw a card.\nFlying",
        )
        self.assertEqual(
            build.mend("target player adds {C} to his or her mana\npool. Otherwise, that\nplayer loses."),
            "target player adds {C} to his or her mana pool. Otherwise, that player loses.",
        )

    def test_lines_that_are_abilities_stay_apart(self):
        self.assertEqual(build.mend("Flying\nFirst strike"), "Flying\nFirst strike")
        self.assertEqual(build.mend("Choose one \u2014\n\u2022 Draw a card."), "Choose one \u2014\n\u2022 Draw a card.")
        # As today's text has it, a small letter and all.
        self.assertEqual(build.mend("Flying\nfirst strike", "Flying\nfirst strike"), "Flying\nfirst strike")
        self.assertEqual(build.mend("flying,\nfirst strike", "flying,\nfirst strike"), "flying,\nfirst strike")


class BrokenSymbols(unittest.TestCase):
    SYMBOLS = {"{T}", "{C}", "{3}", "{\u00bd}"}

    def test_a_symbol_inside_another_cannot_be_used(self):
        self.assertEqual(
            build.broken("Spells you play cost {o{\u00bd}} less to play.", self.SYMBOLS),
            "a symbol nothing draws",
        )
        self.assertEqual(build.broken("{{3}}: Draw a card.", self.SYMBOLS), "a symbol nothing draws")

    def test_gatherer_s_oldest_symbols_cannot_be_used(self):
        self.assertEqual(
            build.broken("target player adds oC to his or her mana pool.", self.SYMBOLS),
            "a symbol nothing draws",
        )
        self.assertEqual(build.broken("o2, {T}: Draw a card.", self.SYMBOLS), "a symbol nothing draws")

    def test_nor_can_a_run_of_them(self):
        self.assertEqual(build.broken("o1oG, ocT: Draw a card.", self.SYMBOLS), "a symbol nothing draws")
        self.assertEqual(build.broken("Pay o10 or oWoW.", self.SYMBOLS), "a symbol nothing draws")

    def test_words_that_start_with_o_are_no_symbols(self):
        self.assertIsNone(build.broken("Target ox or owl gets +1/+1. Look out. OK?", self.SYMBOLS))

    def test_whole_symbols_can(self):
        self.assertIsNone(build.broken("{3}, {T}: Add {C}. Go to it.", self.SYMBOLS))


class Archive(unittest.TestCase):
    OWN = "When this creature enters the battlefield, draw a card."

    def kept(self, released: str, original: str, witness: list[dict] | None = None) -> dict:
        found = archive.archive(
            [row(released=released, text=self.OWN, original=original, originalType="Creature - Elf")],
            {},
            witness,
        )
        return found["printings"]["00000000-0000-0000-0000-000000000001"]["Test Card"]

    def test_a_text_that_was_not_the_card_s_own_is_kept(self):
        self.assertEqual(
            self.kept("2003-07-28", "When this comes into play, draw a card.")["text"],
            "When this comes into play, draw a card.",
        )

    def test_the_card_s_own_text_is_no_record_of_an_old_printing(self):
        self.assertNotIn("text", self.kept("2003-07-28", self.OWN))
        # Its type line is kept all the same.
        self.assertEqual(self.kept("2003-07-28", self.OWN)["type"], "Creature - Elf")

    def test_it_is_kept_for_a_printing_of_the_record_s_own_day(self):
        self.assertEqual(self.kept("2022-06-10", self.OWN)["text"], self.OWN)

    def test_it_is_kept_where_a_later_record_says_the_same(self):
        same = [row(original=self.OWN.replace("draw", " draw"))]
        other = [row(original="When this comes into play, draw a card.")]
        self.assertEqual(self.kept("2015-07-17", self.OWN, same)["text"], self.OWN)
        self.assertNotIn("text", self.kept("2015-07-17", self.OWN, other))
        self.assertNotIn("text", self.kept("2015-07-17", self.OWN, [row(original=None)]))


class Lost(unittest.TestCase):
    @staticmethod
    def table(cards: int, wordings: int = 1, printings: int = 1, first: int = 0) -> dict:
        def listed(card: int) -> list[dict]:
            return [
                {
                    "text": f"wording {n}",
                    "year": 2000,
                    "sets": ["TST"],
                    "ids": [f"{card:04d}{n:02d}{p:02d}" for p in range(printings)],
                }
                for n in range(wordings)
            ]

        return {
            "idLength": 8,
            "cards": {f"oracle-{n}": {"Card": listed(n)} for n in range(first, first + cards)},
        }

    def test_a_week_s_corrections_are_no_loss(self):
        self.assertEqual(build.lost(self.table(1000), self.table(995)), [])

    def test_a_table_that_grew_has_lost_nothing(self):
        self.assertEqual(build.lost(self.table(1000), self.table(1200, 2, 2)), [])

    def test_cards_gone_are_a_loss(self):
        self.assertEqual(
            build.lost(self.table(1000), self.table(994)),
            [
                "6 of 1000 cards are gone",
                "6 of 1000 wordings are gone",
                "6 of 1000 printings are gone",
            ],
        )

    def test_what_is_new_hides_nothing_that_is_gone(self):
        # As many cards and wordings as before, and none of them the same.
        self.assertEqual(
            build.lost(self.table(1000), self.table(1000, first=1000)),
            [
                "1000 of 1000 cards are gone",
                "1000 of 1000 wordings are gone",
                "1000 of 1000 printings are gone",
            ],
        )

    def test_wordings_gone_are_a_loss_with_every_card_still_there(self):
        self.assertEqual(
            build.lost(self.table(100, 2), self.table(100, 1)),
            ["100 of 200 wordings are gone", "100 of 200 printings are gone"],
        )

    def test_printings_gone_are_a_loss_with_every_wording_still_there(self):
        self.assertEqual(
            build.lost(self.table(100, 1, 3), self.table(100, 1, 1)),
            ["200 of 300 printings are gone"],
        )

    def test_a_reworded_wording_is_gone(self):
        after = self.table(100)
        for faces in after["cards"].values():
            faces["Card"][0]["text"] = "reworded"
        self.assertEqual(build.lost(self.table(100), after), ["100 of 100 wordings are gone"])

    def test_printings_are_told_by_the_shorter_of_the_ids_kept(self):
        longer = self.table(100)
        longer["idLength"] = 10
        for faces in longer["cards"].values():
            faces["Card"][0]["ids"] = [printing + "ab" for printing in faces["Card"][0]["ids"]]
        self.assertEqual(build.lost(self.table(100), longer), [])
        self.assertEqual(build.lost(longer, self.table(100)), [])

    def test_nothing_is_lost_of_no_table(self):
        self.assertEqual(build.lost({}, self.table(10)), [])


class Build(unittest.TestCase):
    def rows(self):
        today = "When this creature enters, draw a card."
        old = "When Test Card comes into play, draw a card."
        newer = "When Test Card enters the battlefield, draw a card."
        return [
            row(id="aaaaaaaa-1", set="OLD", released="2004-01-01", text=today, original=old),
            row(id="bbbbbbbb-1", set="MID", released="2012-01-01", text=today, original=newer),
            row(id="cccccccc-1", set="MI2", released="2013-01-01", text=today, original=newer),
            row(id="dddddddd-1", set="NEW", released="2025-01-01", text=today, original=today),
            row(id="eeeeeeee-1", set="BAD", released="2016-01-01", text=today, original="Destroy all lands. Then each player discards their hand."),
            row(id="ffffffff-1", set="NON", released="2017-01-01", text=today, original=None),
        ]

    def test_lists_each_wording_once_oldest_first_with_its_printings(self):
        table, _ = build.build(self.rows(), {"version": "5", "date": "2026-01-01"}, {"drop": [], "replace": {}})
        self.assertEqual(table["version"], build.VERSION)
        self.assertEqual(table["source"], {"mtgjson": "5", "date": "2026-01-01"})
        wordings = table["cards"]["oracle-1"]["Test Card"]
        self.assertEqual(
            wordings,
            [
                {"text": "When Test Card comes into play, draw a card.", "year": 2004, "sets": ["OLD"], "ids": ["aaaaaaaa"]},
                {"text": "When Test Card enters the battlefield, draw a card.", "year": 2012, "sets": ["MID", "MI2"], "ids": ["bbbbbbbb", "cccccccc"]},
            ],
        )

    def test_ids_are_lengthened_until_a_card_s_printings_differ(self):
        rows = self.rows()
        rows[1]["id"] = "aaaaaaaa-2"
        table, _ = build.build(rows, {}, {"drop": [], "replace": {}})
        self.assertEqual(table["idLength"], 10)
        ids = [i for w in table["cards"]["oracle-1"]["Test Card"] for i in w["ids"]]
        self.assertIn("aaaaaaaa-1", ids)
        self.assertIn("aaaaaaaa-2", ids)

    def test_the_older_record_fills_in_for_a_text_left_out(self):
        archive = {
            "eeeeeeee-1": {"Test Card": {"text": "When Test Card enters the battlefield, draw two cards."}},
            "ffffffff-1": {"Test Card": {"text": "oc\nT: Draw a card when Test Card comes into play."}},
            "aaaaaaaa-1": {"Test Card": {"type": "Summon - Elves", "text": "Never read: today has one."}},
        }
        table, _ = build.build(self.rows(), {}, {"drop": [], "replace": {}}, archive)
        wordings = table["cards"]["oracle-1"]["Test Card"]
        by_set = {tuple(w["sets"]): w for w in wordings}
        self.assertEqual(
            by_set[("BAD",)]["text"], "When Test Card enters the battlefield, draw two cards."
        )
        # A symbol written Gatherer's oldest way is not trusted.
        self.assertNotIn(("NON",), by_set)
        self.assertEqual(
            by_set[("OLD",)],
            {
                "text": "When Test Card comes into play, draw a card.",
                "type": "Summon Elves",
                "year": 2004,
                "sets": ["OLD"],
                "ids": ["aaaaaaaa"],
            },
        )

    def test_corrections_drop_and_replace(self):
        corrections = {"drop": ["OLD/1/Test Card", "MI2/*"], "replace": {"MID/1/Test Card": "Fixed by hand."}}
        table, _ = build.build(self.rows(), {}, corrections)
        wordings = table["cards"]["oracle-1"]["Test Card"]
        self.assertEqual([w["text"] for w in wordings], ["Fixed by hand."])
        self.assertEqual(wordings[0]["sets"], ["MID"])


if __name__ == "__main__":
    unittest.main()
