import type { TemplateSettingConfig } from "../schema/frame.js";

/**
 * What the `tombstone` setting offers. A card keeps its choice by these names,
 * so changing one is taking it away.
 */
export const TOMBSTONE_OPTIONS = {
  automatic: "Automatic",
  on: "On",
  off: "Off",
} as const;

/**
 * The `tombstone` setting, for a frame with a tombstone to draw beside a
 * card's name (`frameAssets.tombstoneIcon`): "Automatic" leaves it to the card
 * (`hasTombstone`), and the other two draw it or leave it out whatever the
 * card says.
 */
export const tombstoneSetting = {
  type: "select",
  label: "Tombstone",
  helperText:
    "Automatic draws it on a card printed with one, and on a card whose rules or reminder text say it works from your graveyard, as flashback's do.",
  defaultValue: TOMBSTONE_OPTIONS.automatic,
  options: Object.values(TOMBSTONE_OPTIONS),
} as const satisfies TemplateSettingConfig;
