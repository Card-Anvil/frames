import { Frame } from "@cardanvil/frame-kit";
import {
  withCollectorInfoDefaults,
  withTransformIconSetting,
} from "@cardanvil/frame-kit";
import {
  adventureStyleSettings,
  defaultCollectorInfoBounds,
  defaultSettings,
  omenStyleSettings,
  prepareStyleSettings,
} from "@cardanvil/frame-m15/extend";

import {
  extendedAdventureLayoutConfig,
  extendedLayoutConfig,
  extendedLevelerLayoutConfig,
  extendedMdfcLayoutConfig,
  extendedMutateLayoutConfig,
  extendedOmenLayoutConfig,
  extendedPrepareLayoutConfig,
  extendedPrototypeLayoutConfig,
  extendedStationLayoutConfig,
  extendedTransformLayoutConfig,
} from "./config";
import { extendedPlaneswalkerLayoutConfig } from "./planeswalker/config";
import {
  extendedMdfcPlaneswalkerLayoutConfig,
  extendedOriginTransformPlaneswalkerLayoutConfig,
  extendedTransformPlaneswalkerLayoutConfig,
} from "./planeswalker/doubleFaced";
import extendedPreview from "./preview.jpg";

export const extendedFrame = {
  name: "Extended Art",
  description: "Extended Art Frame",
  previewImage: extendedPreview,
  tags: ["Extended Art"],
  config: {
    layouts: {
      normal: withCollectorInfoDefaults(
        extendedLayoutConfig,
        defaultCollectorInfoBounds,
      ),
      adventure: withCollectorInfoDefaults(
        {
          ...extendedAdventureLayoutConfig,
          templateSettings: adventureStyleSettings,
        },
        defaultCollectorInfoBounds,
      ),
      omen: withCollectorInfoDefaults(
        { ...extendedOmenLayoutConfig, templateSettings: omenStyleSettings },
        defaultCollectorInfoBounds,
      ),
      prepare: withCollectorInfoDefaults(
        {
          ...extendedPrepareLayoutConfig,
          templateSettings: prepareStyleSettings,
        },
        defaultCollectorInfoBounds,
      ),
      mutate: withCollectorInfoDefaults(
        extendedMutateLayoutConfig,
        defaultCollectorInfoBounds,
      ),
      prototype: withCollectorInfoDefaults(
        extendedPrototypeLayoutConfig,
        defaultCollectorInfoBounds,
      ),
      leveler: withCollectorInfoDefaults(
        extendedLevelerLayoutConfig,
        defaultCollectorInfoBounds,
      ),
      normal_station: withCollectorInfoDefaults(
        extendedStationLayoutConfig,
        defaultCollectorInfoBounds,
      ),
      normal_planeswalker: withCollectorInfoDefaults(
        extendedPlaneswalkerLayoutConfig,
        defaultCollectorInfoBounds,
      ),
      transform: withCollectorInfoDefaults(
        withTransformIconSetting(extendedTransformLayoutConfig),
        defaultCollectorInfoBounds,
      ),
      modal_dfc: withCollectorInfoDefaults(
        extendedMdfcLayoutConfig,
        defaultCollectorInfoBounds,
      ),
      transform_planeswalker: withCollectorInfoDefaults(
        withTransformIconSetting(extendedTransformPlaneswalkerLayoutConfig),
        defaultCollectorInfoBounds,
      ),
      modal_dfc_planeswalker: withCollectorInfoDefaults(
        extendedMdfcPlaneswalkerLayoutConfig,
        defaultCollectorInfoBounds,
      ),
    },
    alternateLayouts: {
      // Named by the Adventure, Omen and Prepare layouts' own settings, as M15's
      // are.
      storybook: {
        omen: withCollectorInfoDefaults(
          extendedAdventureLayoutConfig,
          defaultCollectorInfoBounds,
        ),
        prepare: withCollectorInfoDefaults(
          extendedAdventureLayoutConfig,
          defaultCollectorInfoBounds,
        ),
      },
      omen: {
        adventure: withCollectorInfoDefaults(
          extendedOmenLayoutConfig,
          defaultCollectorInfoBounds,
        ),
        prepare: withCollectorInfoDefaults(
          extendedOmenLayoutConfig,
          defaultCollectorInfoBounds,
        ),
      },
      prepare: {
        adventure: withCollectorInfoDefaults(
          extendedPrepareLayoutConfig,
          defaultCollectorInfoBounds,
        ),
        omen: withCollectorInfoDefaults(
          extendedPrepareLayoutConfig,
          defaultCollectorInfoBounds,
        ),
      },
      // Named for a frame effect, as M15's is.
      originpwdfc: {
        transform_planeswalker: withCollectorInfoDefaults(
          extendedOriginTransformPlaneswalkerLayoutConfig,
          defaultCollectorInfoBounds,
        ),
      },
    },
  },
  templateSettings: {
    ...defaultSettings,
    useUBCrowns: {
      type: "boolean",
      label: "Use Universes Beyond Crowns",
      defaultValue: false,
    },
    useNoBorder: {
      type: "boolean",
      label: "No Border",
      helperText: "Cuts away the border so the art runs to the card edge.",
      defaultValue: false,
    },
  },
} as const satisfies Frame;
