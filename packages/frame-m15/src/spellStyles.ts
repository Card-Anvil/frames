import { TemplateSettingsConfig } from "@cardanvil/frame-kit";

/**
 * How a card with a second spell can be drawn: as an Adventure, an Omen or a
 * Prepare card is printed. Each layout offers all three and starts on its own.
 * The renderer looks any other up in the frame's `alternateLayouts`, so "omen"
 * draws an Adventure from `alternateLayouts.omen.adventure`.
 */
export const adventureStyleSettings = {
  style: {
    type: "select",
    label: "Adventure",
    defaultValue: "storybook",
    options: ["storybook", "omen", "prepare"],
  },
} as const satisfies TemplateSettingsConfig;

export const omenStyleSettings = {
  style: {
    type: "select",
    label: "Omen",
    defaultValue: "omen",
    options: ["storybook", "omen", "prepare"],
  },
} as const satisfies TemplateSettingsConfig;

export const prepareStyleSettings = {
  style: {
    type: "select",
    label: "Prepare",
    defaultValue: "prepare",
    options: ["storybook", "omen", "prepare"],
  },
} as const satisfies TemplateSettingsConfig;
