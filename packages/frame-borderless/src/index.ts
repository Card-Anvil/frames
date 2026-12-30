import { Frame, TemplateSettingsConfig, TextBox } from "@cardanvil/frame-kit";
import {
  withCollectorInfoDefaults,
  withTransformIconSetting,
} from "@cardanvil/frame-kit";

import { borderlessAdventureLayoutConfig } from "./adventureStorybooks/config";
import {
  borderlessCaseLayoutConfig,
  borderlessClassLayoutConfig,
} from "./caseClass/config";
import {
  adventureStyleSettings,
  borderlessInsetLayoutConfig,
  borderlessPrepareInsetLayoutConfig,
  omenStyleSettings,
  prepareStyleSettings,
} from "./inset/config";
import {
  borderlessMdfcLayoutConfig,
  borderlessMdfcTextlessLayoutConfig,
} from "./mdfc/config";
import {
  borderlessOmenLayoutConfig,
  borderlessOmenTranslucentLayoutConfig,
} from "./omen/config";
import { borderlessPlaneswalkerLayoutConfig } from "./planewalker/config";
import {
  borderlessPrepareLayoutConfig,
  borderlessPrepareTranslucentLayoutConfig,
} from "./prepare/config";
import borderlessPreview from "./preview.jpg";
import {
  borderlessNormalLayoutConfig,
  borderlessNormalTextlessLayoutConfig,
  borderlessShortLayoutConfig,
  borderlessTokenLayoutConfig,
  borderlessTokenTextlessLayoutConfig,
  borderlessTokenShortLayoutConfig,
} from "./regular/config";
import {
  borderlessSagaLayoutConfig,
  borderlessSagaCreatureLayoutConfig,
  borderlessSagaTextlessLayoutConfig,
  borderlessSagaCreatureTextlessLayoutConfig,
} from "./saga/config";
import {
  borderlessSagaTransformLayoutConfig,
  borderlessSagaTransformCreatureLayoutConfig,
  borderlessSagaTransformTextlessLayoutConfig,
  borderlessSagaTransformCreatureTextlessLayoutConfig,
} from "./saga/transform/config";
import { borderlessStationLayoutConfig } from "./station/config";
import { borderlessTransformLayoutConfig } from "./transform/config";
import { borderlessTransformTextlessLayoutConfig } from "./transform/config";

export const defaultCollectorInfoBounds: TextBox = {
  x: 333,
  y: 4019,
  width: 2200,
  height: 200,
  fontSize: 50,
  color: "white",
  letterSpacing: 5,
};

export const borderlessSettings = {
  frameVariant: {
    type: "select",
    label: "Frame Variant",
    defaultValue: "normal",
    options: ["normal", "short", "textless"],
  },
  useNyxBorder: {
    type: "boolean",
    label: "Use Nyx Insert For Legendary Enchantments",
    defaultValue: false,
  },
  useLegendaryCrown: {
    type: "boolean",
    label: "Show Legendary Crown",
    helperText: "Off, a legendary card is drawn without its crown.",
    defaultValue: true,
  },
  /** What a companion has inside its crown. */
  useCompanionCrown: {
    type: "boolean",
    label: "Use Companion Crown For Companions",
    defaultValue: true,
  },
  /** Whether an enchantment's name bar has stars, as printed tokens' do. */
  nyxTitle: {
    type: "select",
    label: "Starry Name Bar",
    defaultValue: "tokens only",
    options: ["off", "tokens only", "all enchantments"],
  },
  useUBCrowns: {
    type: "boolean",
    label: "Use Universes Beyond Crowns",
    defaultValue: false,
  },
  useNoBorder: {
    type: "boolean",
    label: "No Border",
    defaultValue: false,
  },
} as const satisfies TemplateSettingsConfig;

export const borderlessFrame = {
  name: "Borderless",
  description: "Borderless Frame",
  previewImage: borderlessPreview,
  tags: ["Borderless 2023"],
  config: {
    layouts: {
      normal: withCollectorInfoDefaults(
        borderlessNormalLayoutConfig,
        defaultCollectorInfoBounds,
      ),
      // Tokens have no mana cost — widen the title by 10px and center it.
      token: withCollectorInfoDefaults(
        borderlessTokenLayoutConfig,
        defaultCollectorInfoBounds,
      ),
      adventure: withCollectorInfoDefaults(
        {
          ...borderlessAdventureLayoutConfig,
          templateSettings: adventureStyleSettings,
        },
        defaultCollectorInfoBounds,
      ),
      omen: withCollectorInfoDefaults(
        { ...borderlessOmenLayoutConfig, templateSettings: omenStyleSettings },
        defaultCollectorInfoBounds,
      ),
      prepare: withCollectorInfoDefaults(
        {
          ...borderlessPrepareLayoutConfig,
          templateSettings: prepareStyleSettings,
        },
        defaultCollectorInfoBounds,
      ),
      class: withCollectorInfoDefaults(
        borderlessClassLayoutConfig,
        defaultCollectorInfoBounds,
      ),
      case: withCollectorInfoDefaults(
        borderlessCaseLayoutConfig,
        defaultCollectorInfoBounds,
      ),
      // A Spacecraft's or a Planet's rules, then a band for each threshold.
      normal_station: withCollectorInfoDefaults(
        borderlessStationLayoutConfig,
        defaultCollectorInfoBounds,
      ),
      normal_planeswalker: withCollectorInfoDefaults(
        borderlessPlaneswalkerLayoutConfig,
        defaultCollectorInfoBounds,
      ),
      saga: withCollectorInfoDefaults(
        borderlessSagaLayoutConfig,
        defaultCollectorInfoBounds,
      ),
      saga_creature: withCollectorInfoDefaults(
        borderlessSagaCreatureLayoutConfig,
        defaultCollectorInfoBounds,
      ),
      saga_transform: withCollectorInfoDefaults(
        withTransformIconSetting(borderlessSagaTransformLayoutConfig),
        defaultCollectorInfoBounds,
      ),
      saga_transform_creature: withCollectorInfoDefaults(
        withTransformIconSetting(borderlessSagaTransformCreatureLayoutConfig),
        defaultCollectorInfoBounds,
      ),
      transform: withCollectorInfoDefaults(
        withTransformIconSetting(borderlessTransformLayoutConfig),
        defaultCollectorInfoBounds,
      ),
      modal_dfc: withCollectorInfoDefaults(
        borderlessMdfcLayoutConfig,
        defaultCollectorInfoBounds,
      ),
    },
    // Alternate configs used instead of `layouts` (per-layout) when a
    // non-default frame variant is selected. Each key is a variant name
    // matching an option in the `frameVariant` select setting — or in a
    // layout's own select setting, as `inset` is; only layouts listed under
    // that key get the alternate look, any other layout falls back to its
    // normal config unaffected.
    alternateLayouts: {
      textless: {
        normal: withCollectorInfoDefaults(
          borderlessNormalTextlessLayoutConfig,
          defaultCollectorInfoBounds,
        ),
        // Tokens have no mana cost — widen the title by 10px and center it.
        token: withCollectorInfoDefaults(
          borderlessTokenTextlessLayoutConfig,
          defaultCollectorInfoBounds,
        ),
        saga: withCollectorInfoDefaults(
          borderlessSagaTextlessLayoutConfig,
          defaultCollectorInfoBounds,
        ),
        saga_creature: withCollectorInfoDefaults(
          borderlessSagaCreatureTextlessLayoutConfig,
          defaultCollectorInfoBounds,
        ),
        saga_transform: withCollectorInfoDefaults(
          borderlessSagaTransformTextlessLayoutConfig,
          defaultCollectorInfoBounds,
        ),
        saga_transform_creature: withCollectorInfoDefaults(
          borderlessSagaTransformCreatureTextlessLayoutConfig,
          defaultCollectorInfoBounds,
        ),
        transform: withCollectorInfoDefaults(
          borderlessTransformTextlessLayoutConfig,
          defaultCollectorInfoBounds,
        ),
        modal_dfc: withCollectorInfoDefaults(
          borderlessMdfcTextlessLayoutConfig,
          defaultCollectorInfoBounds,
        ),
      },
      short: {
        normal: withCollectorInfoDefaults(
          borderlessShortLayoutConfig,
          defaultCollectorInfoBounds,
        ),
        // Tokens have no mana cost — widen the title by 10px and center it.
        token: withCollectorInfoDefaults(
          borderlessTokenShortLayoutConfig,
          defaultCollectorInfoBounds,
        ),
      },
      // Not frame variants: named by the Adventure, Omen and Prepare layouts'
      // own settings, which draw one as another of them is printed, with
      // see-through boxes, or with its spell inset on the regular frame.
      storybook: {
        omen: withCollectorInfoDefaults(
          borderlessAdventureLayoutConfig,
          defaultCollectorInfoBounds,
        ),
        prepare: withCollectorInfoDefaults(
          borderlessAdventureLayoutConfig,
          defaultCollectorInfoBounds,
        ),
      },
      omen: {
        adventure: withCollectorInfoDefaults(
          borderlessOmenLayoutConfig,
          defaultCollectorInfoBounds,
        ),
        prepare: withCollectorInfoDefaults(
          borderlessOmenLayoutConfig,
          defaultCollectorInfoBounds,
        ),
      },
      prepare: {
        adventure: withCollectorInfoDefaults(
          borderlessPrepareLayoutConfig,
          defaultCollectorInfoBounds,
        ),
        omen: withCollectorInfoDefaults(
          borderlessPrepareLayoutConfig,
          defaultCollectorInfoBounds,
        ),
      },
      "translucent omen": {
        adventure: withCollectorInfoDefaults(
          borderlessOmenTranslucentLayoutConfig,
          defaultCollectorInfoBounds,
        ),
        omen: withCollectorInfoDefaults(
          borderlessOmenTranslucentLayoutConfig,
          defaultCollectorInfoBounds,
        ),
        prepare: withCollectorInfoDefaults(
          borderlessOmenTranslucentLayoutConfig,
          defaultCollectorInfoBounds,
        ),
      },
      "translucent prepare": {
        adventure: withCollectorInfoDefaults(
          borderlessPrepareTranslucentLayoutConfig,
          defaultCollectorInfoBounds,
        ),
        omen: withCollectorInfoDefaults(
          borderlessPrepareTranslucentLayoutConfig,
          defaultCollectorInfoBounds,
        ),
        prepare: withCollectorInfoDefaults(
          borderlessPrepareTranslucentLayoutConfig,
          defaultCollectorInfoBounds,
        ),
      },
      inset: {
        adventure: withCollectorInfoDefaults(
          borderlessInsetLayoutConfig,
          defaultCollectorInfoBounds,
        ),
        omen: withCollectorInfoDefaults(
          borderlessInsetLayoutConfig,
          defaultCollectorInfoBounds,
        ),
        prepare: withCollectorInfoDefaults(
          borderlessPrepareInsetLayoutConfig,
          defaultCollectorInfoBounds,
        ),
      },
    },
  },
  templateSettings: {
    ...borderlessSettings,
  },
} as const satisfies Frame;
