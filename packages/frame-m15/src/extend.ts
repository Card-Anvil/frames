/**
 * Public API for frames that derive from M15.
 *
 * Everything exported here is part of this package's contract: a breaking
 * change is a breaking change for every dependent frame. Keep it to pieces
 * that are genuinely reusable, not whatever happens to be internal.
 */
export {
  defaultCollectorInfoBounds,
  defaultSettings,
  sagaSettings,
} from "./index";

export { adventureLayoutConfig } from "./adventure/config";
export { mdfcLayoutConfig } from "./mdfc/config";
export { omenLayoutConfig } from "./omen/config";
export {
  planeswalkerAbilityIcons,
  planeswalkerLayoutConfig,
} from "./planewalker/config";
export { mdfcPlaneswalkerLayoutConfig } from "./planewalker/mdfc/config";
export {
  originTransformPlaneswalkerLayoutConfig,
  transformPlaneswalkerLayoutConfig,
} from "./planewalker/transform/config";
export { prepareLayoutConfig } from "./prepare/config";
export { normalLayoutConfig, regularLayoutConfig } from "./regular/config";
export { sagaLayoutConfig } from "./saga/config";
export {
  adventureStyleSettings,
  omenStyleSettings,
  prepareStyleSettings,
} from "./spellStyles";
export { transformLayoutConfig } from "./transform/config";
