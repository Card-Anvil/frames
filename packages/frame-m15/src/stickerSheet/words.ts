import type { StickerConfig } from "@cardanvil/frame-kit";

/** Every official sticker of words: Unfinity's, and Theros's seven abilities. */
export const stickerWords: NonNullable<StickerConfig["words"]> = {
  names: [
    "Acrobat",
    "Aether",
    "Ancestral",
    "Ancient",
    "Angel",
    "Baloney",
    "Bamboozle",
    "Beast",
    "Beeble",
    "Blessed",
    "Blood",
    "Brushwagg",
    "Bupkis",
    "Burrito",
    "Cake",
    "Cannonball",
    "Carnival",
    "Champion",
    "Charmed",
    "Cheese",
    "Circus",
    "Clown",
    "Contortionist",
    "Cool",
    "Coward",
    "Cursed",
    "Daredevil",
    "Dark",
    "Dead",
    "Death",
    "Deep-Fried",
    "Delusionary",
    "Demonic",
    "Dinosaur",
    "Doom",
    "Dragon",
    "Elder",
    "Eldrazi",
    "Elemental",
    "Elephant",
    "Elf",
    "Eternal",
    "Familiar",
    "Fire",
    "Firebreathing",
    "Fireworks",
    "Flame",
    "Flamingo",
    "Fluffy",
    "Fungus",
    "Fury",
    "Geek",
    "Gelatinous",
    "Giant",
    "Goblin",
    "Gremlin",
    "Guacamole",
    "Happy",
    "Homunculus",
    "Hot Dog",
    "Hunt",
    "Hydra",
    "Illusion",
    "Jetpack",
    "Juggler",
    "Kavu",
    "Kitty",
    "Knight",
    "Laser",
    "Lightning",
    "Lotus",
    "Loxodon",
    "Mage",
    "Magician",
    "Mana",
    "Mascot",
    "Merfolk",
    "Meteor",
    "Midway",
    "Mind",
    "Minotaur",
    "Misunderstood",
    "Monkey",
    "Mox",
    "Myr",
    "Mystic",
    "Narrow-Minded",
    "Night",
    "Ninja",
    "Notorious",
    "Ogre",
    "Otter",
    "Pants",
    "Parade",
    "Pea-Brained",
    "Phyrexian",
    "Pirate",
    "Plague",
    "Playable",
    "Primal",
    "Ringmaster",
    "Robot",
    "Sandwich",
    "Sassy",
    "Seltzer",
    "Serpent",
    "Shenanigans",
    "Slimy",
    "Sliver",
    "Snazzy",
    "Snickerdoodle",
    "Soul",
    "Space",
    "Sphinx",
    "Spooky",
    "Squid",
    "Squirrel",
    "Squishy",
    "Sticky",
    "Storm",
    "Tightrope",
    "Time",
    "Toast",
    "Tourist",
    "Trained",
    "Trapeze",
    "Trendy",
    "Unassuming",
    "Unglued",
    "Unhinged",
    "Unique",
    "Unsanctioned",
    "Unstable",
    "Urza's",
    "Vampire",
    "War",
    "Warrior",
    "Weird",
    "Werewolf",
    "Wild",
    "Wrinkly",
    "Yawgmoth",
    "Yogurt",
    "Zombie",
  ],
  abilities: [
    {
      text: "{1}, {T}: Tap target creature.",
      cost: 4,
    },
    {
      text: "{1}: Switch this creature's power and toughness until end of turn.",
      cost: 2,
    },
    {
      text: "{1}: Target creature can't block this creature this turn.",
      cost: 2,
    },
    {
      text: "{1}: Target creature gains all creature types until end of turn.",
      cost: 2,
    },
    {
      text: "{1}: This creature gets +1/-1 until end of turn.",
      cost: 2,
    },
    {
      text: "{2}, {T}: This permanent deals 2 damage to any target.",
      cost: 5,
    },
    {
      text: "{2}, Sacrifice this creature: It deals X damage divided as you choose among any number of target creatures, where X is its power.",
      cost: 4,
    },
    {
      text: "{2}: This creature gets +2/+0 until end of turn.",
      cost: 2,
    },
    {
      text: "{3}: Monstrosity 3. (If this creature isn't monstrous, put three +1/+1 counters on it and it becomes monstrous.)",
      cost: 3,
    },
    {
      text: "{3}: Target creature gains flying until end of turn.",
      cost: 5,
    },
    {
      text: "{5}: Creatures you control get +1/+1 until end of turn.",
      cost: 2,
    },
    {
      text: "Afflict 2 (Whenever this creature becomes blocked, defending player loses 2 life.)",
      cost: 2,
    },
    {
      text: "At the beginning of combat on your turn, target noncreature artifact you control becomes a 4/4 artifact creature with flying until end of turn.",
      cost: 4,
    },
    {
      text: "Battle cry (Whenever this creature attacks, each other attacking creature gets +1/+0 until end of turn.)",
      cost: 3,
    },
    {
      text: "Bushido 2 (Whenever this creature blocks or becomes blocked, it gets +2/+2 until end of turn.)",
      cost: 2,
    },
    {
      text: "Deathtouch",
      cost: 2,
    },
    {
      text: "Deathtouch, lifelink",
      cost: 4,
    },
    {
      text: "Double strike",
      cost: 3,
    },
    {
      text: "Equipped creature has double strike.",
    },
    {
      text: "Equipped creature has protection from enchantments.",
    },
    {
      text: "Equipped creature has vigilance and can block an additional creature each combat.",
    },
    {
      text: "Exalted, exalted (Whenever a creature you control attacks alone, it gets +1/+1 until end of turn for each instance of exalted among permanents you control.)",
      cost: 2,
    },
    {
      text: "Exile this permanent: You may cast target nonland card from your graveyard this turn.",
      cost: 2,
    },
    {
      text: "First strike",
      cost: 2,
    },
    {
      text: "Flying",
      cost: 3,
    },
    {
      text: "Haste",
      cost: 2,
    },
    {
      text: "Hellbent — This creature gets +3/+3 as long as you have no cards in hand.",
      cost: 2,
    },
    {
      text: "Heroic — Whenever you cast a spell that targets this permanent, put two +1/+1 counters on it.",
      cost: 2,
    },
    {
      text: "Hexproof",
      cost: 3,
    },
    {
      text: "Indestructible",
      cost: 4,
    },
    {
      text: "Infect (This permanent deals damage to creatures in the form of -1/-1 counters and to players in the form of poison counters.)",
      cost: 3,
    },
    {
      text: "Landfall — Whenever a land enters under your control, put a +1/+1 counter on this permanent.",
      cost: 2,
    },
    {
      text: "Lifelink",
      cost: 2,
    },
    {
      text: "Magecraft — Whenever you cast or copy an instant or sorcery spell, draw a card.",
      cost: 3,
    },
    {
      text: "Menace",
      cost: 2,
    },
    {
      text: "Mentor (Whenever this creature attacks, put a +1/+1 counter on target attacking creature with lesser power.)",
      cost: 2,
    },
    {
      text: "Metalcraft — This permanent has protection from noncreature permanents as long as you control three or more artifacts.",
      cost: 3,
    },
    {
      text: "Morbid — At the beginning of each end step, if a creature died this turn and this permanent is a creature, put a -1/-1 counter on this permanent and draw a card.",
      cost: 4,
    },
    {
      text: "Outlast {1} ({1}, {T}: Put a +1/+1 counter on this creature. Outlast only as a sorcery.)",
      cost: 2,
    },
    {
      text: "Persist (When this permanent dies, if it had no -1/-1 counters on it, return it to the battlefield under its owner's control with a -1/-1 counter on it.)",
      cost: 3,
    },
    {
      text: "Protection from creatures with two or more creature types",
      cost: 3,
    },
    {
      text: "Protection from even mana values",
      cost: 3,
    },
    {
      text: "Protection from odd mana values",
      cost: 3,
    },
    {
      text: "Provoke (Whenever this creature attacks, you may have target creature defending player controls untap and block it if able.)",
      cost: 4,
    },
    {
      text: "Prowess, prowess (Whenever you cast a noncreature spell, this creature gets +1/+1 until end of turn twice.)",
      cost: 2,
    },
    {
      text: "Sacrifice this permanent: Draw two cards.",
      cost: 2,
    },
    {
      text: "Shadow (This creature can block or be blocked only by creatures with shadow.)",
      cost: 3,
    },
    {
      text: "Skulk (This creature can't be blocked by creatures with greater power.)",
      cost: 2,
    },
    {
      text: "{T}: Add {2}. Spend this mana only to cast creature spells.",
      cost: 2,
    },
    {
      text: "{T}: Add {C}{C}. Spend this mana only to cast noncreature spells.",
      cost: 2,
    },
    {
      text: "{T}: Add one mana of any color.",
      cost: 2,
    },
    {
      text: "{T}: Draw a card, then discard a card.",
      cost: 2,
    },
    {
      text: "{T}: Exile target card from a graveyard.",
      cost: 2,
    },
    {
      text: "{T}: Target creature gains haste until end of turn.",
      cost: 2,
    },
    {
      text: "{T}: The next time target player would roll one or more dice this turn, instead they roll that many dice plus one, then you choose one of those rolls to ignore.",
      cost: 2,
    },
    {
      text: "{T}: Untap another target permanent.",
      cost: 3,
    },
    {
      text: "{T}: You gain 1 life.",
      cost: 2,
    },
    {
      text: "This creature must be blocked if able. Whenever this creature becomes blocked, it gets +1/+1 until end of turn for each creature blocking it.",
      cost: 3,
    },
    {
      text: "Threshold — As long as seven or more cards are in your graveyard, this creature gets +4/+0 and has trample.",
      cost: 3,
    },
    {
      text: "Trample",
      cost: 2,
    },
    {
      text: "Undying (When this creature dies, if it had no +1/+1 counters on it, return it to the battlefield under its owner's control with a +1/+1 counter on it.)",
      cost: 3,
    },
    {
      text: "Vigilance",
      cost: 2,
    },
    {
      text: "Vigilance, reach",
      cost: 3,
    },
    {
      text: "Ward {2} (Whenever this creature becomes the target of a spell or ability an opponent controls, counter it unless that player pays {2}.)",
      cost: 2,
    },
    {
      text: "When this creature dies, you may put X +1/+1 counters on target creature, where X is this creature's power.",
      cost: 3,
    },
    {
      text: "When this permanent dies, destroy target nonland permanent.",
      cost: 4,
    },
    {
      text: "When this permanent dies, return target noncreature, nonland card from your graveyard to your hand.",
      cost: 2,
    },
    {
      text: "When this permanent dies, you get seven {TK}.",
      cost: 3,
    },
    {
      text: "When this permanent leaves the battlefield, create five 1/1 white Clown Robot artifact creature tokens.",
      cost: 5,
    },
    {
      text: 'When this permanent leaves the battlefield, create two Food tokens. (They\'re artifacts with "{2}, {T}, Sacrifice this artifact: You gain 3 life.")',
      cost: 2,
    },
    {
      text: "When this permanent leaves the battlefield, draw a card.",
      cost: 2,
    },
    {
      text: "When this permanent leaves the battlefield, target player discards a card.",
      cost: 2,
    },
    {
      text: "When this permanent leaves the battlefield, you may destroy target creature with power 4 or greater.",
      cost: 3,
    },
    {
      text: "Whenever a creature blocks this creature, that creature gets -4/-4 until end of turn.",
      cost: 4,
    },
    {
      text: "Whenever a creature enters under your control, creatures you control get +1/+1 until end of turn.",
      cost: 4,
    },
    {
      text: "Whenever a creature enters under your control, this permanent becomes a 13/13 Eldrazi creature in addition to its other types until end of turn.",
      cost: 5,
    },
    {
      text: "Whenever a creature enters under your control, this permanent deals 2 damage to target player.",
      cost: 4,
    },
    {
      text: "Whenever a creature you control dies, each opponent loses 1 life and you gain 1 life.",
      cost: 4,
    },
    {
      text: "Whenever equipped creature deals damage, put a +1/+1 counter on it.",
    },
    {
      text: "Whenever equipped creature deals damage, put a 1/1 white Soldier creature token onto the battlefield.",
    },
    {
      text: "Whenever equipped creature deals damage, scry 1.",
    },
    {
      text: "Whenever equipped creature deals damage, untap two target lands.",
    },
    {
      text: "Whenever this creature attacks, bolster 1. (Choose a creature with the least toughness among creatures you control and put a +1/+1 counter on it.)",
      cost: 2,
    },
    {
      text: "Whenever this creature attacks, create a Treasure token.",
      cost: 2,
    },
    {
      text: "Whenever this creature attacks, creatures you control get +1/+1 until end of turn.",
      cost: 4,
    },
    {
      text: "Whenever this creature attacks, if it's not a Brushwagg, it gets +X/+0 until end of turn, where X is the number of supertypes, card types, and subtypes it has.",
      cost: 3,
    },
    {
      text: "Whenever this creature attacks, it gets +5/+5 until end of turn.",
      cost: 4,
    },
    {
      text: "Whenever this creature attacks, proliferate. (Choose any number of permanents and/or players, then give each another counter of each kind already there.)",
      cost: 3,
    },
    {
      text: "Whenever this creature attacks, put a +1/+1 counter on it.",
      cost: 2,
    },
    {
      text: "Whenever this creature attacks, scry 1.",
      cost: 2,
    },
    {
      text: "Whenever this creature attacks, tap each creature an opponent controls with the same power and/or same toughness as this creature.",
      cost: 4,
    },
    {
      text: "Whenever this creature attacks, untap target permanent.",
      cost: 2,
    },
    {
      text: "Whenever this creature attacks, you gain 2 life.",
      cost: 2,
    },
    {
      text: "Whenever this creature attacks, you gain 3 life and draw a card.",
      cost: 4,
    },
    {
      text: "Whenever this creature attacks, you get {TK}.",
      cost: 2,
    },
    {
      text: "Whenever this creature deals combat damage to a player, create that many 1/1 green Squirrel creature tokens.",
      cost: 5,
    },
    {
      text: "Whenever this creature deals combat damage to a player, draw that many cards.",
      cost: 4,
    },
    {
      text: "Whenever this creature deals combat damage to a player, exile target creature you control, then return it to the battlefield under its owner's control.",
      cost: 2,
    },
    {
      text: "Whenever this creature deals combat damage to a player, that player mills twice that many cards.",
      cost: 4,
    },
    {
      text: "Whenever this permanent dies, you may return target creature to its owner's hand.",
      cost: 2,
    },
    {
      text: "Whenever this permanent leaves the battlefield, you may destroy target artifact or enchantment.",
      cost: 3,
    },
    {
      text: "Whenever you cast a spell, this creature gets +X/+X until end of turn, where X is the amount of generic mana in that spell's mana cost.",
      cost: 2,
    },
    {
      text: "You may cast this card from your graveyard by paying 2 life in addition to paying its other costs.",
      cost: 5,
    },
  ],
  powerToughness: [
    {
      text: "1/4",
      cost: 2,
    },
    {
      text: "1/5",
      cost: 2,
    },
    {
      text: "2/3",
      cost: 2,
    },
    {
      text: "2/4",
      cost: 2,
    },
    {
      text: "3/3",
      cost: 2,
    },
    {
      text: "3/2",
      cost: 2,
    },
    {
      text: "4/2",
      cost: 2,
    },
    {
      text: "4/1",
      cost: 2,
    },
    {
      text: "5/1",
      cost: 2,
    },
    {
      text: "2/6",
      cost: 3,
    },
    {
      text: "2/7",
      cost: 3,
    },
    {
      text: "3/6",
      cost: 3,
    },
    {
      text: "3/5",
      cost: 3,
    },
    {
      text: "4/5",
      cost: 3,
    },
    {
      text: "4/4",
      cost: 3,
    },
    {
      text: "5/3",
      cost: 3,
    },
    {
      text: "5/4",
      cost: 3,
    },
    {
      text: "6/2",
      cost: 3,
    },
    {
      text: "6/3",
      cost: 3,
    },
    {
      text: "7/2",
      cost: 3,
    },
    {
      text: "4/7",
      cost: 4,
    },
    {
      text: "4/8",
      cost: 4,
    },
    {
      text: "5/6",
      cost: 4,
    },
    {
      text: "6/6",
      cost: 4,
    },
    {
      text: "6/5",
      cost: 4,
    },
    {
      text: "7/4",
      cost: 4,
    },
    {
      text: "8/4",
      cost: 4,
    },
    {
      text: "6/8",
      cost: 5,
    },
    {
      text: "6/9",
      cost: 5,
    },
    {
      text: "7/7",
      cost: 5,
    },
    {
      text: "7/8",
      cost: 5,
    },
    {
      text: "8/7",
      cost: 5,
    },
    {
      text: "8/6",
      cost: 5,
    },
    {
      text: "9/6",
      cost: 5,
    },
    {
      text: "10/10",
      cost: 6,
    },
  ],
};
