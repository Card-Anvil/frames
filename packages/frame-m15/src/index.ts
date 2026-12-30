import {
  Frame,
  LayoutConfig,
  TemplateConfig,
  TemplateSettingConfig,
  TemplateSettingsConfig,
  TextBox,
} from "@cardanvil/frame-kit";
import { alternateArtCards, artCardLayoutConfig } from "./artCard/config";
import {
  omit,
  withCollectorInfoDefaults,
  withSettingsDefaults,
  withTransformIconSetting,
} from "@cardanvil/frame-kit";

import { adventureLayoutConfig } from "./adventure/config";
import { aftermathLayoutConfig } from "./aftermath/config";
import { augmentLayoutConfig } from "./augment/config";
import { battleLayoutConfig } from "./battle/config";
import { attractionLayoutConfig } from "./attraction/config";
import { caseLayoutConfig, classLayoutConfig } from "./caseClass/config";
import { conspiracyLayoutConfig } from "./conspiracy/config";
import { contraptionLayoutConfig } from "./contraption/config";
import {
  emblemLayoutConfig,
  emblemStyleSettings,
  emblemSymbolLayoutConfig,
} from "./emblem/config";
import { flipLayoutConfig } from "./flip/config";
import {
  alternateHelperLayouts,
  helperCardSettings,
  helperLayout,
} from "./helper/config";
import helperFrame from "./helper/frame.webp";
import { hostLayoutConfig } from "./host/config";
import { levelerLayoutConfig } from "./leveler/config";
import { mdfcLayoutConfig } from "./mdfc/config";
import { meldBackSettings, meldLayoutConfig } from "./meld/config";
import { alternateMinigames, minigameLayoutConfig } from "./minigame/config";
import { mutateLayoutConfig } from "./mutate/config";
import { omenLayoutConfig } from "./omen/config";
import { planeswalkerLayoutConfig } from "./planewalker/config";
import { mdfcPlaneswalkerLayoutConfig } from "./planewalker/mdfc/config";
import { meldPlaneswalkerLayoutConfig } from "./planewalker/meld/config";
import { tokenPlaneswalkerLayoutConfig } from "./planewalker/token/config";
import {
  originTransformPlaneswalkerLayoutConfig,
  transformPlaneswalkerLayoutConfig,
} from "./planewalker/transform/config";
import {
  planarLayoutConfig,
  universesBeyondPlanarLayoutConfig,
} from "./planar/config";
import { prepareLayoutConfig } from "./prepare/config";
import normalPreview from "./preview.jpg";
import { normalLayoutConfig } from "./regular/config";
import { prototypeLayoutConfig } from "./prototype/config";
import { alternateRings, ringLayoutConfig } from "./ring/config";
import { roomLayoutConfig } from "./room/config";
import { sagaLayoutConfig } from "./saga/config";
import { sagaCreatureLayoutConfig } from "./saga/creature/config";
import { sagaTransformCreatureLayoutConfig } from "./saga/creature/transform/config";
import { sagaTransformLayoutConfig } from "./saga/transform";
import {
  duskmournSchemeLayoutConfig,
  nicolBolasSchemeLayoutConfig,
  schemeLayoutConfig,
} from "./scheme/config";
import {
  adventureStyleSettings,
  omenStyleSettings,
  prepareStyleSettings,
} from "./spellStyles";
import { splitFuseLayoutConfig, splitLayoutConfig } from "./split/config";
import {
  tokenLayoutConfig,
  tokenShortLayoutConfig,
  tokenSizeSettings,
  tokenTextlessLayoutConfig,
} from "./token/config";
import { stationLayoutConfig } from "./station/config";
import {
  alternateStickerSheets,
  stickerSheetLayoutConfig,
} from "./stickerSheet/config";
import { dungeonLayout } from "./dungeon/config";
import dungeonFrame from "./dungeon/frame.webp";
import { alternateThemeCards, themeCardLayoutConfig } from "./theme/config";
import { transformLayoutConfig } from "./transform/config";
import {
  magicOnlineVanguardLayoutConfig,
  vanguardLayoutConfig,
} from "./vanguard/config";

export const defaultCollectorInfoBounds = {
  x: 333,
  y: 4015,
  width: 2200,
  height: 200,
  fontSize: 50,
  color: "white",
  letterSpacing: 7.5,
  // `masks.border` stops short of the collector strip, so the strip only takes
  // a border color once "Color Entire Border" swaps in `masks.borderFull`.
  // These replace the helper's on-border defaults, which leave that out.
  overrides: [
    {
      when: { border: "none" },
      style: { outlineColor: "black", outlineWidth: 19 },
    },
    {
      when: { border: "light", settings: { useFullBorder: true } },
      style: { color: "black" },
    },
  ],
} as const satisfies TextBox;

/**
 * Whether an enchantment's name bar has stars through it. Printed tokens are
 * the only cards that do.
 */
const nyxTitle = {
  type: "select",
  label: "Starry Name Bar",
  defaultValue: "tokens only",
  options: ["off", "tokens only", "all enchantments"],
} as const satisfies TemplateSettingConfig;

export const defaultSettings = {
  useNyxBorder: {
    type: "boolean",
    label: "Use Nyx Border For Enchantments",
    defaultValue: true,
  },
  /** Cards printed since Kaldheim with "Snow" in their type line. */
  useSnowFrame: {
    type: "boolean",
    label: "Use Snow Frame For Snow Cards",
    defaultValue: true,
  },
  /** The rays and the point on the name bar of a card with a miracle cost. */
  useMiracleFrame: {
    type: "boolean",
    label: "Use Miracle Frame For Miracle Cards",
    defaultValue: true,
  },
  /** The slanted end and the plus on the name bar of a card with Spree. */
  useSpreeFrame: {
    type: "boolean",
    label: "Use Spree Frame For Spree Cards",
    defaultValue: true,
  },
  /** The scalloped rim of the cards that do something in a draft. */
  useDraftFrame: {
    type: "boolean",
    label: "Use Conspiracy Rim For Draft Cards",
    defaultValue: true,
  },
  /** Off, a legendary card is drawn as cards before Dominaria were. */
  useLegendaryCrown: {
    type: "boolean",
    label: "Show Legendary Crown",
    helperText:
      "Off, a legendary card has a plain top, as cards printed before 2018 do.",
    defaultValue: true,
  },
  /** What a companion has inside its crown. */
  useCompanionCrown: {
    type: "boolean",
    label: "Use Companion Crown For Companions",
    defaultValue: true,
  },
  /** The mana symbol a basic land has in its text box in place of rules. */
  useBasicLandMark: {
    type: "boolean",
    label: "Show Mana Symbol On Basic Lands",
    helperText:
      "Off, a basic land has its reminder text there instead, as any land does.",
    defaultValue: true,
  },
  nyxTitle,
  /**
   * Off by default: `masks.border` colors only the region outside the
   * collector strip, and turning this on swaps in `masks.borderFull` to color
   * the whole ring. Lives in the shared defaults so frames deriving from M15
   * inherit it — they inherit `regularLayoutConfig.masks`, and with it both
   * border masks, so the toggle is wired up for them too.
   */
  useFullBorder: {
    type: "boolean",
    label: "Color Entire Border",
    helperText:
      "Extends the border color across the collector strip, which is left uncolored by default.",
    defaultValue: false,
  },
} as const satisfies TemplateSettingsConfig;

/** A theme card, whose border runs under its collector line. */
const withThemeCardCollector = (layout: LayoutConfig) =>
  withCollectorInfoDefaults(
    layout,
    omit(defaultCollectorInfoBounds, ["overrides"]),
  );

const withHelperCollector = (layout: LayoutConfig) =>
  withCollectorInfoDefaults(
    layout,
    omit(defaultCollectorInfoBounds, ["overrides"]),
  );

export const sagaSettings = {
  useNyxBorder: {
    type: "boolean",
    label: "Use Nyx Border",
    defaultValue: true,
  },
} as const satisfies TemplateSettingsConfig;

/**
 * The alternates of several settings as one map. Two settings can call a style
 * the same, as sticker sheets and minigames both do "White", so a name has the
 * layouts of each rather than those of the last.
 */
const mergeAlternates = (
  ...maps: NonNullable<TemplateConfig["alternateLayouts"]>[]
): NonNullable<TemplateConfig["alternateLayouts"]> => {
  const merged: NonNullable<TemplateConfig["alternateLayouts"]> = {};
  for (const [name, layouts] of maps.flatMap((map) => Object.entries(map))) {
    merged[name] = { ...merged[name], ...layouts };
  }
  return merged;
};

export const m15Frame = {
  name: "M15",
  description: "Magic 2015 Frame",
  previewImage: normalPreview,
  config: {
    layouts: {
      normal: withCollectorInfoDefaults(
        normalLayoutConfig,
        defaultCollectorInfoBounds,
      ),
      adventure: withCollectorInfoDefaults(
        { ...adventureLayoutConfig, templateSettings: adventureStyleSettings },
        defaultCollectorInfoBounds,
      ),
      omen: withCollectorInfoDefaults(
        { ...omenLayoutConfig, templateSettings: omenStyleSettings },
        defaultCollectorInfoBounds,
      ),
      prepare: withCollectorInfoDefaults(
        { ...prepareLayoutConfig, templateSettings: prepareStyleSettings },
        defaultCollectorInfoBounds,
      ),
      token: withCollectorInfoDefaults(
        { ...tokenShortLayoutConfig, templateSettings: tokenSizeSettings },
        defaultCollectorInfoBounds,
      ),
      emblem: withCollectorInfoDefaults(
        { ...emblemLayoutConfig, templateSettings: emblemStyleSettings },
        defaultCollectorInfoBounds,
      ),
      mutate: withCollectorInfoDefaults(
        mutateLayoutConfig,
        defaultCollectorInfoBounds,
      ),
      prototype: withCollectorInfoDefaults(
        prototypeLayoutConfig,
        defaultCollectorInfoBounds,
      ),
      leveler: withCollectorInfoDefaults(
        levelerLayoutConfig,
        defaultCollectorInfoBounds,
      ),
      normal_station: withCollectorInfoDefaults(
        stationLayoutConfig,
        defaultCollectorInfoBounds,
      ),
      normal_planeswalker: withCollectorInfoDefaults(
        planeswalkerLayoutConfig,
        defaultCollectorInfoBounds,
      ),
      token_planeswalker: withCollectorInfoDefaults(
        tokenPlaneswalkerLayoutConfig,
        defaultCollectorInfoBounds,
      ),
      saga: withSettingsDefaults(
        withCollectorInfoDefaults(
          sagaLayoutConfig,
          // The saga's `border` mask does cover the collector strip, so it
          // takes the helper's on-border default rather than the rule above.
          omit(defaultCollectorInfoBounds, ["overrides"]),
        ),
        sagaSettings,
      ),
      saga_creature: withCollectorInfoDefaults(
        sagaCreatureLayoutConfig,
        defaultCollectorInfoBounds,
      ),
      // A Saga on either face; the other is drawn as `transform` draws it.
      saga_transform: withCollectorInfoDefaults(
        withTransformIconSetting(sagaTransformLayoutConfig),
        defaultCollectorInfoBounds,
      ),
      saga_transform_creature: withCollectorInfoDefaults(
        withTransformIconSetting(sagaTransformCreatureLayoutConfig),
        defaultCollectorInfoBounds,
      ),
      class: withCollectorInfoDefaults(
        classLayoutConfig,
        // As the Saga's, whose `border` mask these share.
        omit(defaultCollectorInfoBounds, ["overrides"]),
      ),
      case: withCollectorInfoDefaults(
        caseLayoutConfig,
        omit(defaultCollectorInfoBounds, ["overrides"]),
      ),
      transform: withCollectorInfoDefaults(
        withTransformIconSetting(transformLayoutConfig),
        defaultCollectorInfoBounds,
      ),
      // Its front alone is the battle; `transform` draws a planeswalker back.
      battle: withCollectorInfoDefaults(
        withTransformIconSetting(battleLayoutConfig),
        defaultCollectorInfoBounds,
      ),
      split: withCollectorInfoDefaults(
        splitLayoutConfig,
        defaultCollectorInfoBounds,
      ),
      split_fuse: withCollectorInfoDefaults(
        splitFuseLayoutConfig,
        defaultCollectorInfoBounds,
      ),
      room: withCollectorInfoDefaults(
        roomLayoutConfig,
        defaultCollectorInfoBounds,
      ),
      aftermath: withCollectorInfoDefaults(
        aftermathLayoutConfig,
        defaultCollectorInfoBounds,
      ),
      flip: withCollectorInfoDefaults(
        flipLayoutConfig,
        defaultCollectorInfoBounds,
      ),
      modal_dfc: withCollectorInfoDefaults(
        mdfcLayoutConfig,
        defaultCollectorInfoBounds,
      ),
      host: withCollectorInfoDefaults(
        hostLayoutConfig,
        defaultCollectorInfoBounds,
      ),
      augment: withCollectorInfoDefaults(
        augmentLayoutConfig,
        defaultCollectorInfoBounds,
      ),
      planar: planarLayoutConfig,
      scheme: schemeLayoutConfig,
      vanguard: vanguardLayoutConfig,
      sticker_sheet: stickerSheetLayoutConfig,
      dungeon: withCollectorInfoDefaults(
        dungeonLayout(dungeonFrame),
        omit(defaultCollectorInfoBounds, ["overrides"]),
      ),
      helper: withHelperCollector({
        ...helperLayout(helperFrame),
        templateSettings: helperCardSettings,
      }),
      theme_card: withThemeCardCollector(themeCardLayoutConfig),
      art_series: artCardLayoutConfig,
      ring: withHelperCollector(ringLayoutConfig),
      minigame: withHelperCollector(minigameLayoutConfig),
      conspiracy: withCollectorInfoDefaults(
        conspiracyLayoutConfig,
        defaultCollectorInfoBounds,
      ),
      attraction: withCollectorInfoDefaults(
        attractionLayoutConfig,
        omit(defaultCollectorInfoBounds, ["overrides"]),
      ),
      // With no border to be on, its collector line is outlined.
      contraption: withCollectorInfoDefaults(contraptionLayoutConfig, {
        ...omit(defaultCollectorInfoBounds, ["overrides"]),
        outlineColor: "black",
        outlineWidth: 19,
      }),
      // Its front is a part of a meld card, and its back the card they make, or
      // the half of it a part has on its back.
      meld: withCollectorInfoDefaults(
        meldLayoutConfig,
        defaultCollectorInfoBounds,
      ),
      meld_planeswalker: withCollectorInfoDefaults(
        meldPlaneswalkerLayoutConfig,
        defaultCollectorInfoBounds,
      ),
      // The planeswalker face of a double-faced planeswalker; its other face,
      // when it is not one, is drawn through `transform` or `modal_dfc`.
      transform_planeswalker: withCollectorInfoDefaults(
        withTransformIconSetting(transformPlaneswalkerLayoutConfig),
        defaultCollectorInfoBounds,
      ),
      modal_dfc_planeswalker: withCollectorInfoDefaults(
        mdfcPlaneswalkerLayoutConfig,
        defaultCollectorInfoBounds,
      ),
    },
    alternateLayouts: {
      // Named by the Adventure, Omen and Prepare layouts' own settings, which
      // draw one as another of them is printed.
      storybook: {
        omen: withCollectorInfoDefaults(
          adventureLayoutConfig,
          defaultCollectorInfoBounds,
        ),
        prepare: withCollectorInfoDefaults(
          adventureLayoutConfig,
          defaultCollectorInfoBounds,
        ),
      },
      omen: {
        adventure: withCollectorInfoDefaults(
          omenLayoutConfig,
          defaultCollectorInfoBounds,
        ),
        prepare: withCollectorInfoDefaults(
          omenLayoutConfig,
          defaultCollectorInfoBounds,
        ),
      },
      prepare: {
        adventure: withCollectorInfoDefaults(
          prepareLayoutConfig,
          defaultCollectorInfoBounds,
        ),
        omen: withCollectorInfoDefaults(
          prepareLayoutConfig,
          defaultCollectorInfoBounds,
        ),
      },
      // Named by the token layout's own setting.
      normal: {
        token: withCollectorInfoDefaults(
          tokenLayoutConfig,
          defaultCollectorInfoBounds,
        ),
      },
      textless: {
        token: withCollectorInfoDefaults(
          tokenTextlessLayoutConfig,
          defaultCollectorInfoBounds,
        ),
      },
      // Named by the emblem layout's own setting.
      symbol: {
        emblem: withCollectorInfoDefaults(
          emblemSymbolLayoutConfig,
          defaultCollectorInfoBounds,
        ),
      },
      // Named by the planar layout's own setting.
      useUniversesBeyondPlanes: { planar: universesBeyondPlanarLayoutConfig },
      // Named by the scheme layout's own setting.
      "Nicol Bolas": { scheme: nicolBolasSchemeLayoutConfig },
      Duskmourn: { scheme: duskmournSchemeLayoutConfig },
      // Named by the vanguard layout's own setting.
      "Magic Online": { vanguard: magicOnlineVanguardLayoutConfig },
      // Named by the setting of the layout each is for, or for a set.
      ...mergeAlternates(
        alternateStickerSheets,
        Object.fromEntries(
          Object.entries(alternateThemeCards).map(([name, { theme_card }]) => [
            name,
            { theme_card: withThemeCardCollector(theme_card) },
          ]),
        ),
        Object.fromEntries(
          Object.entries(alternateMinigames).map(([name, minigame]) => [
            name,
            { minigame: withHelperCollector(minigame) },
          ]),
        ),
        Object.fromEntries(
          Object.entries(alternateRings).map(([name, ring]) => [
            name,
            { ring: withHelperCollector(ring) },
          ]),
        ),
        Object.fromEntries(
          Object.entries(alternateHelperLayouts).map(([name, helper]) => [
            name,
            { helper: withHelperCollector(helper) },
          ]),
        ),
        {
          "Tall Box": {
            helper: withHelperCollector({
              ...helperLayout(helperFrame),
              templateSettings: helperCardSettings,
            }),
          },
        },
        alternateArtCards,
      ),
      // Named for a frame effect: cards that have it are drawn with these.
      originpwdfc: {
        transform_planeswalker: withCollectorInfoDefaults(
          originTransformPlaneswalkerLayoutConfig,
          defaultCollectorInfoBounds,
        ),
      },
    },
  },
  templateSettings: {
    ...defaultSettings,
    ...meldBackSettings,
    // Not in `defaultSettings`: a frame built on M15 with crowns of its own,
    // as Extended Art is, has no such crown for it to turn off.
    useNicknameCrown: {
      type: "boolean",
      label: "Join Nickname Banner To Crown",
      helperText:
        "A legendary card's nickname banner is drawn as part of its crown, as newer cards print it. Off, it is the plain banner under the crown.",
      defaultValue: true,
    },
    useNoBorder: {
      type: "boolean",
      label: "No Border",
      helperText: "Cuts away the border so the art runs to the card edge.",
      defaultValue: false,
    },
  },
  tags: ["M15"],
} as const satisfies Frame;
