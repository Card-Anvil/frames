import frame from "./frame.webp";
import {
  openSheet,
  secretLairSheet,
  therosSheet,
  unfinitySheet,
} from "./layouts";
import openSky from "./openSky.webp";
import secretLair from "./secretLair.webp";
import white from "./white.png";

const unfinity = unfinitySheet(frame);
const lair = secretLairSheet(secretLair);
const theros = therosSheet(white);

export const stickerSheetLayoutConfig = unfinity;

/** By the names the setting has for them, and the sets they were printed in. */
export const alternateStickerSheets = {
  Unfinity: { sticker_sheet: unfinity },
  "Secret Lair": { sticker_sheet: lair },
  Theros: { sticker_sheet: theros },
  "Open Sky": { sticker_sheet: openSheet(openSky, "white") },
  White: { sticker_sheet: openSheet(white, "black") },
  sld: { sticker_sheet: lair },
  thp3: { sticker_sheet: theros },
};
