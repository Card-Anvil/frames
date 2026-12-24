import { Frame } from "@cardanvil/frame-kit";
import { withCollectorInfoDefaults } from "@cardanvil/frame-kit";
import {
  defaultCollectorInfoBounds,
  defaultSettings,
} from "@cardanvil/frame-m15/extend";

import {
  extendedLayoutConfig,
  extendedMdfcLayoutConfig,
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
      normal_planeswalker: withCollectorInfoDefaults(
        extendedPlaneswalkerLayoutConfig,
        defaultCollectorInfoBounds,
      ),
      transform: withCollectorInfoDefaults(
        extendedTransformLayoutConfig,
        defaultCollectorInfoBounds,
      ),
      modal_dfc: withCollectorInfoDefaults(
        extendedMdfcLayoutConfig,
        defaultCollectorInfoBounds,
      ),
      transform_planeswalker: withCollectorInfoDefaults(
        extendedTransformPlaneswalkerLayoutConfig,
        defaultCollectorInfoBounds,
      ),
      modal_dfc_planeswalker: withCollectorInfoDefaults(
        extendedMdfcPlaneswalkerLayoutConfig,
        defaultCollectorInfoBounds,
      ),
    },
    alternateLayouts: {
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
  },
} as const satisfies Frame;
