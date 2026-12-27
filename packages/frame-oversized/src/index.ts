import { Frame, Layout, LayoutConfig, omit } from "@cardanvil/frame-kit";
import { m15Frame } from "@cardanvil/frame-m15";

import { dungeonLayoutConfig, helperLayoutConfig } from "./dungeon/config";
import {
  planarLayoutConfig,
  universesBeyondPlanarLayoutConfig,
} from "./planar/config";
import oversizedPreview from "./preview.jpg";
import {
  duskmournSchemeLayoutConfig,
  nicolBolasSchemeLayoutConfig,
  schemeLayoutConfig,
} from "./scheme/config";
import {
  magicOnlineVanguardLayoutConfig,
  vanguardLayoutConfig,
} from "./vanguard/config";

/**
 * An oversized card's face. Two meld cards laid side by side make one, and so
 * do the commanders and the planes printed at that size.
 */
const FACE_MM = { width: 88, height: 126 };

/**
 * How much larger than an ordinary card's the frame is printed, measured from
 * the oversized commanders of 2014 to 2020. It is as tall as the card is, near
 * enough, so a little of its border is cut away at the sides.
 */
const SCALE = 1.43;

/** The DPI M15's art is drawn at for an ordinary card. */
const M15_DPI = 1200;

/**
 * M15 on an oversized card. In print that is the ordinary frame enlarged, and
 * set a little above the card's middle. So it draws all of M15's layouts, art
 * and all, on M15's canvas, and says only how large that is printed, and where
 * the card is on it.
 *
 * All but planes, schemes, vanguards and dungeons, which reach nearer the card's
 * edges than M15's frame does and are in its middle, so M15's would be off center
 * here: they have art of their own, on the same layouts. Helper cards have the
 * one look that was printed oversized. Theme cards, The Ring and minigames never
 * were, and are M15's as they are, 0.6 mm above the middle on M15's own sheet.
 */
export const oversizedFrame = {
  name: "Oversized",
  description: "Oversized Magic 2015 Frame",
  previewImage: oversizedPreview,
  config: {
    ...m15Frame.config,
    layouts: {
      ...m15Frame.config.layouts,
      planar: planarLayoutConfig,
      scheme: schemeLayoutConfig,
      vanguard: vanguardLayoutConfig,
      dungeon: dungeonLayoutConfig,
      helper: helperLayoutConfig,
    },
    alternateLayouts: {
      // Its helper cards have the one look, so none of M15's stand in for it.
      ...Object.fromEntries(
        Object.entries<Partial<Record<Layout, LayoutConfig>>>(
          m15Frame.config.alternateLayouts,
        ).map(([name, layouts]) => [name, omit(layouts, ["helper"])]),
      ),
      useUniversesBeyondPlanes: { planar: universesBeyondPlanarLayoutConfig },
      "Nicol Bolas": { scheme: nicolBolasSchemeLayoutConfig },
      Duskmourn: { scheme: duskmournSchemeLayoutConfig },
      "Magic Online": { vanguard: magicOnlineVanguardLayoutConfig },
    },
    printSize: {
      widthMm: FACE_MM.width,
      heightMm: FACE_MM.height,
      dpi: M15_DPI / SCALE,
      // 0.88 mm more than centered, which is how far above the card's middle
      // the frame is.
      bleedTopMm: 5.08,
    },
  },
  // The back of a meld card's part is always the full card here: this is the
  // size it has with both halves together.
  templateSettings: omit(m15Frame.templateSettings, ["useFullMeldBack"]),
  tags: ["Oversized"],
} as const satisfies Frame;
