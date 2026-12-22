/**
 * Montserrat, the one binary the example carries: the frame ships it, for its boxes to name as
 * "Example Sans", and the art draws its labels and builds its symbol font from it. It is under
 * the SIL Open Font License (`source/fonts/OFL.txt`), which lets it be redistributed. Bundled
 * into the sidecar as text.
 */
import { type Font, parse } from "opentype.js";

import medium from "./fonts/Montserrat-Medium.ttf?inline";
import semiBold from "./fonts/Montserrat-SemiBold.ttf?inline";

/** The bytes of a `data:` URL, as Vite inlines a file. */
function bytesOf(dataUrl: string): Buffer {
  return Buffer.from(dataUrl.slice(dataUrl.indexOf(",") + 1), "base64");
}

export const MONTSERRAT_MEDIUM = bytesOf(medium);
export const MONTSERRAT_SEMIBOLD = bytesOf(semiBold);

/** A font's bytes read as a font, copied out of the pool a small `Buffer` may share. */
export function readFont(bytes: Buffer): Font {
  const own = new ArrayBuffer(bytes.byteLength);
  new Uint8Array(own).set(bytes);
  return parse(own);
}
