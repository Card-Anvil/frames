import { LayoutConfig, omit, TintedImage } from "@cardanvil/frame-kit";

import { regularLayoutConfig } from "../regular/config";
import artifactTag from "./artifactTag.webp";
import nameGap from "./nameGap.webp";
import nameTear from "./nameTear.webp";
import note from "./note.webp";
import strap from "./strap.webp";
import typeGap from "./typeGap.webp";
import typeTear from "./typeTear.webp";

const { boxes, frameAssets } = regularLayoutConfig;

/** The pinline shows through where a bar is torn. */
const pinline = {
  palette: {
    w: "#f6f7f1",
    u: "#0083c1",
    b: "#2c2821",
    r: "#ed421f",
    g: "#058140",
    m: "#efd16b",
    a: "#e3e4e6",
    c: "#e3e4e6",
    v: "#e3e4e6",
    l: "#a59684",
  },
  maxParts: 2,
} as const satisfies TintedImage["color"];

const drawn = { color: "#000000", keepColors: true } as const;

/** The line the trigger ends on, and the effect starts on. */
const readsAcrossAt = 3220;
const lineHeight = 122;

/**
 * The half of a creature an augment is put over: its name is cracked where the
 * strap holding the two together crosses it, and its trigger is on a note, so
 * that an augment covers both.
 */
export const hostLayoutConfig: LayoutConfig = {
  // No nickname: the strap would cut through its banner, the one a crown
  // carries as much as the plain one.
  ...omit(regularLayoutConfig, ["nicknameConfig"]),
  frameAssets: {
    ...omit(frameAssets, ["nickname"]),
    crown: frameAssets.crown && omit(frameAssets.crown, ["nickname"]),
  },
  boxes: {
    ...omit(boxes, ["nicknameTitle"]),
    title: { ...boxes.title, x: 384, width: 834, textAlign: "right" },
    titleEnd: { ...boxes.title, x: 1398, width: 1532 },
    rules: {
      x: 1398,
      y: readsAcrossAt,
      width: 1463,
      height: 726,
      fontSize: 92,
      verticalAlign: "top",
    },
  },
  rulesParts: [
    {
      rules: {
        x: 420,
        y: 2910,
        width: 836,
        height: readsAcrossAt + lineHeight - 2910,
        fontSize: 92,
      },
      fromBottom: true,
    },
    {
      rules: {
        x: 1398,
        y: 2872,
        width: 1463,
        height: 330,
        fontSize: 92,
        verticalAlign: "top",
      },
    },
  ],
  tintedImages: [
    { src: nameGap, x: 1224, y: 331, color: pinline },
    { src: nameTear, x: 1224, y: 331, ...drawn },
    { src: strap, x: 1214, y: 610, ...drawn },
    { src: note, x: 344, y: 2762, ...drawn },
  ],
  artifactTag: {
    images: [
      { src: typeGap, x: 311, y: 2473, color: pinline },
      { src: typeTear, x: 311, y: 2473, ...drawn },
      { src: artifactTag, x: 1845, y: 2811, ...drawn },
    ],
    type: { ...boxes.type, x: 420, width: 2470 },
  },
};
