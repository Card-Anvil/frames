import { Frame, TemplateSettingsConfig, TextBox } from "@cardanvil/frame-kit";
import { withCollectorInfoDefaults } from "@cardanvil/frame-kit";

import {
  borderlessSourceMaterialAdventureLayoutConfig,
  borderlessSourceMaterialPrepareLayoutConfig,
} from "./inset/config";
import {
  borderlessSourceMaterialDfcPlaneswalkerLayoutConfig,
  borderlessSourceMaterialModalDfcLayoutConfig,
  borderlessSourceMaterialPlaneswalkerLayoutConfig,
  borderlessSourceMaterialTransformLayoutConfig,
} from "./planeswalker/config";
import borderlessSourceMaterialPreview from "./preview.jpg";
import { borderlessSourceMaterialLayoutConfig } from "./regular/config";
import {
  borderlessSourceMaterialSagaCreatureLayoutConfig,
  borderlessSourceMaterialSagaLayoutConfig,
  borderlessSourceMaterialSagaTransformCreatureLayoutConfig,
  borderlessSourceMaterialSagaTransformLayoutConfig,
  borderlessSourceMaterialSectionedLayoutConfig,
} from "./sectioned/config";
import { borderlessSourceMaterialStationLayoutConfig } from "./station/config";
import {
  borderlessSourceMaterialAftermathLayoutConfig,
  borderlessSourceMaterialBattleLayoutConfig,
  borderlessSourceMaterialFlipLayoutConfig,
  borderlessSourceMaterialSplitLayoutConfig,
} from "./turned/config";

export const defaultCollectorInfoBounds = {
  x: 333,
  y: 4019,
  width: 2200,
  height: 200,
  fontSize: 50,
  color: "white",
  // outlineColor: "black",
  // outlineWidth: 30,
  letterSpacing: 5,
} as const satisfies TextBox;

export const borderlessSourceMaterialSettings = {
  useNoBorder: {
    type: "boolean",
    label: "No Border",
    helperText:
      "Drops the bottom band so art runs to the card edge. Collector info gains an outline to stay readable over it.",
    defaultValue: false,
  },
} as const satisfies TemplateSettingsConfig;

export const borderlessSourceMaterialFrame = {
  name: "Borderless Source Material",
  description: "Borderless Source Material Frame",
  previewImage: borderlessSourceMaterialPreview,
  config: {
    layouts: {
      normal: withCollectorInfoDefaults(
        borderlessSourceMaterialLayoutConfig,
        defaultCollectorInfoBounds,
      ),
      adventure: withCollectorInfoDefaults(
        borderlessSourceMaterialAdventureLayoutConfig,
        defaultCollectorInfoBounds,
      ),
      // An Omen differs from an Adventure only in its frame art, and this
      // frame has none.
      omen: withCollectorInfoDefaults(
        borderlessSourceMaterialAdventureLayoutConfig,
        defaultCollectorInfoBounds,
      ),
      prepare: withCollectorInfoDefaults(
        borderlessSourceMaterialPrepareLayoutConfig,
        defaultCollectorInfoBounds,
      ),
      battle: withCollectorInfoDefaults(
        borderlessSourceMaterialBattleLayoutConfig,
        defaultCollectorInfoBounds,
      ),
      // Rooms and Fuse cards are split cards to Scryfall and to this frame. A
      // Fuse card is drawn with `split` unless a frame says otherwise.
      split: withCollectorInfoDefaults(
        borderlessSourceMaterialSplitLayoutConfig,
        defaultCollectorInfoBounds,
      ),
      room: withCollectorInfoDefaults(
        borderlessSourceMaterialSplitLayoutConfig,
        defaultCollectorInfoBounds,
      ),
      aftermath: withCollectorInfoDefaults(
        borderlessSourceMaterialAftermathLayoutConfig,
        defaultCollectorInfoBounds,
      ),
      flip: withCollectorInfoDefaults(
        borderlessSourceMaterialFlipLayoutConfig,
        defaultCollectorInfoBounds,
      ),
      saga: withCollectorInfoDefaults(
        borderlessSourceMaterialSagaLayoutConfig,
        defaultCollectorInfoBounds,
      ),
      saga_creature: withCollectorInfoDefaults(
        borderlessSourceMaterialSagaCreatureLayoutConfig,
        defaultCollectorInfoBounds,
      ),
      saga_transform: withCollectorInfoDefaults(
        borderlessSourceMaterialSagaTransformLayoutConfig,
        defaultCollectorInfoBounds,
      ),
      saga_transform_creature: withCollectorInfoDefaults(
        borderlessSourceMaterialSagaTransformCreatureLayoutConfig,
        defaultCollectorInfoBounds,
      ),
      // A Class's levels and a Case's steps share one column of boxes.
      class: withCollectorInfoDefaults(
        borderlessSourceMaterialSectionedLayoutConfig,
        defaultCollectorInfoBounds,
      ),
      case: withCollectorInfoDefaults(
        borderlessSourceMaterialSectionedLayoutConfig,
        defaultCollectorInfoBounds,
      ),
      // A Spacecraft's or a Planet's rules, then a band for each threshold.
      normal_station: withCollectorInfoDefaults(
        borderlessSourceMaterialStationLayoutConfig,
        defaultCollectorInfoBounds,
      ),
      normal_planeswalker: withCollectorInfoDefaults(
        borderlessSourceMaterialPlaneswalkerLayoutConfig,
        defaultCollectorInfoBounds,
      ),
      transform: withCollectorInfoDefaults(
        borderlessSourceMaterialTransformLayoutConfig,
        defaultCollectorInfoBounds,
      ),
      modal_dfc: withCollectorInfoDefaults(
        borderlessSourceMaterialModalDfcLayoutConfig,
        defaultCollectorInfoBounds,
      ),
      // The planeswalker face of a double-faced planeswalker; its other face,
      // when it is not one, is drawn through `transform` or `modal_dfc`.
      transform_planeswalker: withCollectorInfoDefaults(
        borderlessSourceMaterialDfcPlaneswalkerLayoutConfig,
        defaultCollectorInfoBounds,
      ),
      modal_dfc_planeswalker: withCollectorInfoDefaults(
        borderlessSourceMaterialDfcPlaneswalkerLayoutConfig,
        defaultCollectorInfoBounds,
      ),
    },
  },
  templateSettings: {
    ...borderlessSourceMaterialSettings,
  },
  tags: ["Borderless Source Material"],
} as const satisfies Frame;
