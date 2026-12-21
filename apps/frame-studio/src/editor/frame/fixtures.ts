/**
 * A small frame for the frame drawer's stories: the shapes frame-kit's schema uses, a frame
 * that fills some of them, and its meta file.
 */
import type { FramePayload } from "../api/types.js";
import type { JsonSchema } from "../lib/schema.js";
import type { FrameMetaFile } from "../api/client.js";

const swatch = (color: string) =>
  `data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="63" height="88"><rect width="63" height="88" rx="4" fill="${color}"/></svg>`,
  )}`;

export const STORY_SCHEMA: JsonSchema = {
  type: "object",
  properties: {
    name: { type: "string" },
    description: { type: "string" },
    previewImage: { $ref: "#/$defs/asset" },
    tags: { type: "array", items: { type: "string" } },
    fonts: {
      type: "array",
      items: {
        type: "object",
        properties: {
          family: { type: "string", minLength: 1 },
          src: { $ref: "#/$defs/asset" },
          weight: { type: "string", enum: ["normal", "bold"] },
          style: { type: "string", enum: ["normal", "italic"] },
        },
        required: ["family", "src"],
      },
    },
    config: {
      type: "object",
      properties: {
        canvas: {
          type: "object",
          properties: {
            width: { type: "integer", minimum: 1 },
            height: { type: "integer", minimum: 1 },
          },
          required: ["width", "height"],
        },
        frameAssets: {
          type: "object",
          properties: {
            base: {
              type: "object",
              propertyNames: {
                type: "string",
                enum: ["w", "u", "b", "r", "g"],
              },
              additionalProperties: { $ref: "#/$defs/asset" },
            },
            crown: { $ref: "#/$defs/asset" },
          },
          required: ["base"],
        },
      },
      required: ["canvas", "frameAssets"],
    },
  },
  required: ["name", "previewImage", "config"],
  $defs: { asset: { type: "string", cardAnvilAsset: true } },
};

export const STORY_FRAME = {
  name: "Story Frame",
  description: "A frame for stories.",
  previewImage: swatch("#c9b37e"),
  tags: ["modern", "showcase"],
  fonts: [{ family: "Story Serif", src: "/story.woff2", weight: "bold" }],
  config: {
    canvas: { width: 3264, height: 4440 },
    frameAssets: { base: { w: swatch("#f2ecd8"), u: swatch("#3d7cc9") } },
  },
};

export const STORY_PAYLOAD: FramePayload = {
  slug: "story",
  id: "ada/story",
  name: "Story Frame",
  revision: 1,
  canvas: { width: 3264, height: 4440 },
  frame: STORY_FRAME,
  slots: [
    {
      key: "frameAssets",
      kind: "assets",
      required: true,
      variant: null,
      layout: "normal",
      path: ["config", "frameAssets"],
    },
  ],
  sourceFiles: ["frames/story/index.ts"],
  problems: [],
  stale: false,
};

export const STORY_META: FrameMetaFile = {
  id: "ada/story",
  author: { name: "Ada", url: "https://example.com" },
  license: "CC-BY-4.0",
};
