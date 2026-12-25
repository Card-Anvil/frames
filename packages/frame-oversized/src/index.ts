import { Frame, omit } from "@cardanvil/frame-kit";
import { m15Frame } from "@cardanvil/frame-m15";

import oversizedPreview from "./preview.jpg";

/**
 * An oversized card's face. Two meld cards laid side by side make one, and so
 * do the commanders and the planes printed at that size.
 */
const FACE_MM = { width: 88, height: 126 };

/** The face of an ordinary card, which M15's art is drawn for at 1200 DPI. */
const ORDINARY_FACE_MM = { width: 63, height: 88 };

/**
 * M15 on an oversized card. In print that is the ordinary frame enlarged until
 * it is as wide as the card (1.4 times), and centered, with a little more
 * border over and under it. So this frame has no art of its own: it draws all
 * of M15's layouts on M15's canvas, and says only how large that is printed.
 *
 * A layout of its own, such as a plane, goes beside the ones it takes from M15.
 */
export const oversizedFrame = {
  name: "Oversized",
  description: "Oversized Magic 2015 Frame",
  previewImage: oversizedPreview,
  config: {
    ...m15Frame.config,
    printSize: {
      widthMm: FACE_MM.width,
      heightMm: FACE_MM.height,
      dpi: (1200 * ORDINARY_FACE_MM.width) / FACE_MM.width,
    },
  },
  // The back of a meld card's part is always the full card here: this is the
  // size it has with both halves together.
  templateSettings: omit(m15Frame.templateSettings, ["useFullMeldBack"]),
  tags: ["Oversized"],
} as const satisfies Frame;
