import { useCallback, useState } from "react";

/** Sample strings the studio draws in single-line boxes. */
export type SampleText = Readonly<Record<string, string>>;

const STORAGE_KEY = "frame-studio.sampleText";

/**
 * What each collector element prints, by `collector.<type>`, shared by every
 * preset: the collector box is laid out from these as Card Anvil lays out a
 * card's. The separator and the artist symbol are glyphs, so they have none.
 */
export const COLLECTOR_SAMPLE: SampleText = {
  "collector.rarity": "R",
  "collector.cardNumber": "0279",
  "collector.creatorName": "Proxy Maker",
  "collector.setCode": "SET",
  "collector.language": "EN",
  "collector.artist": "Artist Name",
};

/** The collector sample fields, in the order a card prints them. */
export const COLLECTOR_SAMPLE_KEYS = Object.keys(COLLECTOR_SAMPLE);

export const DEFAULT_SAMPLE: SampleText = {
  title: "Serra Angel",
  type: "Creature — Angel",
  nicknameTitle: "",
  keyword: "Flying, vigilance",
  power: "4",
  toughness: "4",
  defense: "4",
  handModifier: "+1",
  lifeModifier: "+3",
  ...COLLECTOR_SAMPLE,
};

/** Presets worth checking a box against: typical, long, and worst case. */
export const PRESETS: Readonly<Record<string, SampleText>> = {
  typical: DEFAULT_SAMPLE,
  long: {
    title: "Rona, Sheoldred's Faithful",
    type: "Legendary Creature — Phyrexian Human Wizard",
    nicknameTitle: "Herald of the Machine Orthodoxy",
    keyword: "Flying, first strike, lifelink",
    power: "10",
    toughness: "10",
    defense: "7",
    handModifier: "-1",
    lifeModifier: "+10",
    ...COLLECTOR_SAMPLE,
  },
  worst: {
    title: "Ramirez DePietro, Pillager of the Coast",
    type: "Legendary Artifact Creature — Phyrexian Horror Berserker",
    nicknameTitle: "Ramirez DePietro, Pillager of the Coast",
    keyword: "Flying, vigilance, trample, haste, lifelink",
    power: "13",
    toughness: "13",
    defense: "12",
    handModifier: "+10",
    lifeModifier: "+18",
    ...COLLECTOR_SAMPLE,
  },
};

function load(): SampleText {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (!stored) {
      return DEFAULT_SAMPLE;
    }
    const parsed: unknown = JSON.parse(stored);
    return typeof parsed === "object" && parsed !== null
      ? { ...DEFAULT_SAMPLE, ...(parsed as Record<string, string>) }
      : DEFAULT_SAMPLE;
  } catch {
    // Private windows and blocked site data both throw here; the defaults are
    // perfectly usable, so this is never worth surfacing.
    return DEFAULT_SAMPLE;
  }
}

export function useSampleText(): {
  sampleText: SampleText;
  setField: (key: string, value: string) => void;
  applyPreset: (name: string) => void;
} {
  const [sampleText, setSampleText] = useState<SampleText>(load);

  const persist = useCallback((next: SampleText) => {
    setSampleText(next);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      /* nothing here is worth losing the edit over */
    }
  }, []);

  return {
    sampleText,
    setField: useCallback(
      (key: string, value: string) => {
        persist({ ...sampleText, [key]: value });
      },
      [sampleText, persist],
    ),
    applyPreset: useCallback(
      (name: string) => {
        persist(PRESETS[name] ?? DEFAULT_SAMPLE);
      },
      [persist],
    ),
  };
}
