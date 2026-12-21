import Konva from "konva";

import type { CollectorInfoLine } from "@cardanvil/frame-kit";

import type { TextBox } from "../api/types.js";
import {
  type CollectorFace,
  type CollectorValues,
  layoutCollectorInfo,
} from "./collectorLayout.js";
import { resolveFamily } from "./fonts.js";
import { ptToPx } from "./metrics.js";
import { outlineAndShadow } from "./singleLine.js";

/**
 * Glyphs the mana font draws that a fallback face would print as letters. The
 * studio doesn't ship Manadings, so the artist's paintbrush is a pencil here.
 */
const MANA_STAND_INS: Readonly<Record<string, string>> = { a: "✎" };

/**
 * The family a run is set in. Gotham and Manadings aren't vendored, so those
 * runs are only close: a sans-serif in Gotham's place, and the fallback's own
 * dot. Beleren Small Caps is the studio's, and a line's own family resolves as
 * a box's does, to the frame's font first.
 */
function familyOf(face: CollectorFace): string {
  if (face.kind === "artist") {
    return resolveFamily("Beleren Small Caps").family;
  }
  if (face.kind === "line") {
    return resolveFamily(face.family).family;
  }
  // The creator name is Gotham too, unless the user picks another face in Card Anvil.
  return "Gotham, sans-serif";
}

const drawnText = (text: string, face: CollectorFace): string =>
  face.kind === "mana" ? (MANA_STAND_INS[text] ?? text) : text;

/** A run's Konva node, unplaced: measured as drawn, so layout and paint agree. */
function runNode(
  text: string,
  fontSizePt: number,
  face: CollectorFace,
  letterSpacing: number,
  box: TextBox,
): Konva.Text {
  const fontSize = ptToPx(fontSizePt);
  return new Konva.Text({
    text: drawnText(text, face),
    height: fontSize,
    verticalAlign: "middle",
    fontFamily: familyOf(face),
    fontSize,
    ...(letterSpacing !== 0 ? { letterSpacing } : {}),
    // Unlike every other box, collector text defaults to white.
    fill: box.color ?? "white",
    wrap: "none",
    listening: false,
    ...outlineAndShadow(box),
  });
}

const COLLECTOR_PREFIX = "collector.";

/** The sample text's `collector.<type>` fields, by element type. */
export function collectorValues(
  sample: Readonly<Record<string, string>>,
): CollectorValues {
  return Object.fromEntries(
    Object.entries(sample).flatMap(([key, value]) =>
      key.startsWith(COLLECTOR_PREFIX)
        ? [[key.slice(COLLECTOR_PREFIX.length), value]]
        : [],
    ),
  );
}

/**
 * Collector info as Card Anvil lays it out: the box's `lines`, or frame-kit's
 * default two, with each element's sample value in the face the renderer sets
 * it in, so a box's height, its line spacing and where each element lands can
 * be checked against the art. No overflow is reported for it, since two of its
 * faces are stand-ins.
 */
export function buildCollectorPreview(
  box: TextBox,
  lines: readonly CollectorInfoLine[],
  values: CollectorValues,
): Konva.Group {
  const group = new Konva.Group({ listening: false });
  const fontSize = box.fontSize ?? 0;
  const runs = layoutCollectorInfo(
    lines,
    { ...box, fontSize },
    values,
    (text, fontSizePt, face, letterSpacing) =>
      runNode(text, fontSizePt, face, letterSpacing, box).width(),
  );
  for (const run of runs) {
    const node = runNode(
      run.text,
      run.fontSizePt,
      run.face,
      run.letterSpacing,
      box,
    );
    node.position({ x: run.x, y: run.midY - ptToPx(run.fontSizePt) / 2 });
    group.add(node);
  }
  return group;
}
