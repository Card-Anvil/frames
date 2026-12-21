/**
 * The studio: what Frame Studio's sidecar runs to open a frames repository,
 * show its frames and edit their source.
 *
 * Node only, like `./packaging`, and it needs TypeScript and Vite installed.
 */
export {
  EventStream,
  type Studio,
  type StudioEvent,
  type StudioOptions,
  openStudio,
  readJsonBody,
  sendJson,
} from "./server.js";
export type { FramePayload, FrameSlot, FrameSummary } from "./session.js";
export type { Edit } from "./edit/applyEdits.js";
export type {
  AssetRef,
  InsertValue,
  StructuralEdit,
} from "./edit/structural.js";
export { FONT_EXTENSIONS, IMAGE_EXTENSIONS } from "./assets.js";
