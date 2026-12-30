import {
  CollectorInfoBox,
  Frame,
  retroCollectorInfoLines,
  TemplateSettingsConfig,
  tombstoneSetting,
  withCollectorInfoDefaults,
} from "@cardanvil/frame-kit";

import preview from "./preview.png";
import {
  modalBadgeLayoutConfig,
  modalLayoutConfig,
  multicolorFrameOptions,
  regularLayoutConfig,
  transformLayoutConfig,
} from "./regular/config";

// Matches M15's collector info bounds — the Retro boxes were copied from M15
// as a starting point and share its canvas size.
export const defaultCollectorInfoBounds = {
  x: 460,
  y: 3880,
  width: 2330,
  height: 200,
  fontSize: 58,
  color: "white",
  shadow: true,
  shadowOffsetX: 4,
  shadowOffsetY: 6,
  // Printed on the frame body under the text box, not on the border ring, so
  // neither a border color nor "No Border" ever reaches it.
  overrides: [],
  // Artist and creator name, each centered on its own line.
  lines: retroCollectorInfoLines,
} as const satisfies CollectorInfoBox;

export const retroSettings = {
  useNoBorder: {
    type: "boolean",
    label: "No Border",
    defaultValue: false,
  },
  multicolorFrame: {
    type: "select",
    label: "Multicolor Frame",
    helperText:
      "Split Frame splits every two-color card down the middle. Gold Frame prints hybrids on gold too. Three or more colors are always gold.",
    defaultValue: multicolorFrameOptions.default,
    options: Object.values(multicolorFrameOptions),
  },
  dividerBarStyle: {
    type: "select",
    label: "Flavor Divider Bar",
    helperText:
      "Style of the divider bar between rules and flavor text, or none to leave a plain gap.",
    defaultValue: "none",
    options: ["none", "modern", "portal"],
  },
  tombstone: tombstoneSetting,
} as const satisfies TemplateSettingsConfig;

export const retroFrame = {
  name: "Retro",
  description: "Retro Frame",
  previewImage: preview,
  tags: ["Retro"],
  config: {
    layouts: {
      normal: withCollectorInfoDefaults(
        regularLayoutConfig,
        defaultCollectorInfoBounds,
      ),
      transform: withCollectorInfoDefaults(
        transformLayoutConfig,
        defaultCollectorInfoBounds,
      ),
      modal_dfc: withCollectorInfoDefaults(
        modalLayoutConfig,
        defaultCollectorInfoBounds,
      ),
    },
    alternateLayouts: {
      // Named by the modal layout's own setting.
      showOtherFaceBadge: {
        modal_dfc: withCollectorInfoDefaults(
          modalBadgeLayoutConfig,
          defaultCollectorInfoBounds,
        ),
      },
    },
  },
  templateSettings: {
    ...retroSettings,
  },
} as const satisfies Frame;
