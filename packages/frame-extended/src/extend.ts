/**
 * Public API for frames that derive from Extended Art. See the note in
 * `@cardanvil/frame-m15/extend`.
 */
export {
  extendedLayoutConfig,
  extendedMdfcLayoutConfig,
  extendedTransformLayoutConfig,
} from "./config";
export { extendedPlaneswalkerLayoutConfig } from "./planeswalker/config";
export {
  extendedMdfcPlaneswalkerLayoutConfig,
  extendedOriginTransformPlaneswalkerLayoutConfig,
  extendedTransformPlaneswalkerLayoutConfig,
} from "./planeswalker/doubleFaced";
