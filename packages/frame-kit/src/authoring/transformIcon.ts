import {
  DFC_ICON_EFFECTS,
  type DfcIconEffect,
  type DfcIconSet,
} from "../schema/frameAssets.js";
import type { LayoutConfig, TemplateSettingConfig } from "../schema/frame.js";

/** The `transformIcon` setting's default: the icon the card itself names. */
export const TRANSFORM_ICON_AUTOMATIC = "Automatic";

/**
 * What the `transformIcon` setting calls each transform icon. A card keeps its
 * choice by this name, so changing one is taking it away.
 */
export const TRANSFORM_ICON_NAMES = {
  convertdfc: "Triangle",
  sunmoondfc: "Sun And Moon",
  compasslanddfc: "Compass",
  originpwdfc: "Planeswalker Spark",
  mooneldrazidfc: "Moon And Eldrazi",
  waxingandwaningmoondfc: "Crescent Moon",
  fandfc: "Fan",
  upsidedowndfc: "Upside Down",
} as const satisfies Record<DfcIconEffect, string>;

/**
 * The `transformIcon` setting for a layout whose faces have the icons in
 * `iconSets`: "Automatic", then each icon any of them has, by its name and
 * with its picture, the first face's that has it. It is one card's to choose
 * (`cardOnly`): no icon is a default for every card. Undefined where there are
 * fewer than two icons, and so nothing to choose.
 */
export function transformIconSetting(
  ...iconSets: readonly (DfcIconSet | undefined)[]
): TemplateSettingConfig | undefined {
  const icons = DFC_ICON_EFFECTS.filter((effect) =>
    iconSets.some((set) => set?.[effect] !== undefined),
  );
  if (icons.length < 2) {
    return undefined;
  }
  return {
    type: "select",
    label: "Transform Icon",
    helperText:
      "Automatic draws the icon the card was printed with. A card made by hand has none, and gets the triangle.",
    cardOnly: true,
    defaultValue: TRANSFORM_ICON_AUTOMATIC,
    options: [
      TRANSFORM_ICON_AUTOMATIC,
      ...icons.map((effect) => TRANSFORM_ICON_NAMES[effect]),
    ],
    optionImages: Object.fromEntries(
      icons.flatMap((effect) => {
        const picture = iconSets.find((set) => set?.[effect] !== undefined)?.[
          effect
        ];
        return picture === undefined
          ? []
          : [[TRANSFORM_ICON_NAMES[effect], picture]];
      }),
    ),
  };
}

/**
 * `config` with the `transformIcon` setting among its own, offering the icons
 * its faces have (`dfcIconSet`). A layout with fewer than two is left as it is.
 * The setting is the layout's, not the frame's: it is offered with the layouts
 * that have such an icon, and each keeps its own choice.
 */
export function withTransformIconSetting<T extends LayoutConfig>(config: T): T {
  const transformIcon = transformIconSetting(
    config.frameAssets.dfcIconSet,
    config.backFrameAssets?.dfcIconSet,
    config.sagaFrontFrameAssets?.dfcIconSet,
    config.sagaBackFrameAssets?.dfcIconSet,
  );
  if (transformIcon === undefined) {
    return config;
  }
  return {
    ...config,
    templateSettings: { ...config.templateSettings, transformIcon },
  };
}
