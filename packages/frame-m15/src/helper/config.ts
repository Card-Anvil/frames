import { type LayoutConfig } from "@cardanvil/frame-kit";

import { inEveryColor, movedBy } from "../sheet";

// A card that explains a rule, as printed since 2022: The Initiative, The
// Monarch, City's Blessing. Measured on scans of the first two.

/** Every layout has these; a helper card prints neither. */
const unused = { x: 400, y: 4100, width: 400, height: 40, fontSize: 20 };

/** A helper card in `frame`, drawn `y` px below where M15's is on the sheet. */
export const helperLayout = (frame: string, y = 0): LayoutConfig => ({
  boxes: movedBy(y, {
    // Down to the middle of the name bar: Scryfall's art stops above it.
    art: { x: 257, y: 257, width: 2750, height: 2333 },
    title: {
      x: 420,
      y: 2494,
      width: 2436,
      height: 238,
      fontSize: 100.4,
      fontFamily: "Beleren Small Caps",
      color: "white",
      textAlign: "center",
    },
    mana: unused,
    type: unused,
    setSymbol: { x: 400, y: 4100, width: 40, height: 40 },
    rules: {
      x: 410,
      y: 2775,
      width: 2444,
      height: 1190,
      fontSize: 94.6,
      color: "white",
    },
  }),
  frameAssets: { base: inEveryColor(frame) },
  disabledFields: ["setSymbol"],
});
