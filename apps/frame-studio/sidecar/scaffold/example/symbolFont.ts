/**
 * `fonts/ExampleSymbols.otf`, the font the example's showcase variant draws its mana symbols in.
 * Each symbol is drawn as layers of its glyphs (see `manaSymbols.font` in `showcase/config.ts`):
 * `o` is the disc, `p` its shadow, and the letters and digits are Montserrat's, made smaller and
 * centred on the disc. Being built from Montserrat, it is under the same licence.
 */
import { Font, Glyph, Path } from "opentype.js";

import { MONTSERRAT_SEMIBOLD, readFont } from "./fonts.ts";

/** The sum of a font's big-endian 32-bit words, as its checksums count them. */
function fontChecksum(bytes: Uint8Array): number {
  let sum = 0;
  for (let i = 0; i < bytes.length; i += 4) {
    let word = 0;
    for (let j = 0; j < 4; j++) {
      word = word * 256 + (bytes[i + j] ?? 0);
    }
    sum = (sum + word) >>> 0;
  }
  return sum;
}

/**
 * Zeroes the `head` table's created and modified times, which opentype.js sets to the time it
 * wrote the font, so every build writes the same bytes. The table's checksum and the font's
 * checksum adjustment are fixed to match.
 */
function withoutTimestamps(font: Buffer): Buffer {
  const tables = font.readUInt16BE(4);
  for (let t = 0; t < tables; t++) {
    const record = 12 + t * 16;
    if (font.toString("latin1", record, record + 4) !== "head") {
      continue;
    }
    const offset = font.readUInt32BE(record + 8);
    const length = font.readUInt32BE(record + 12);
    font.fill(0, offset + 20, offset + 36); // created, modified
    font.writeUInt32BE(0, offset + 8); // checkSumAdjustment
    font.writeUInt32BE(
      fontChecksum(font.subarray(offset, offset + length)),
      record + 4,
    );
    font.writeUInt32BE((0xb1b0afba - fontChecksum(font)) >>> 0, offset + 8);
  }
  return font;
}

export function symbolFont(): Buffer {
  const source = MONTSERRAT_SEMIBOLD;
  const montserrat = readFont(source);
  const advance = 1000;
  const disc = { x: 500, y: 330, r: 430 };

  const circle = (cx: number, cy: number, r: number) => {
    const k = 0.5523 * r;
    const p = new Path();
    p.moveTo(cx + r, cy);
    p.curveTo(cx + r, cy + k, cx + k, cy + r, cx, cy + r);
    p.curveTo(cx - k, cy + r, cx - r, cy + k, cx - r, cy);
    p.curveTo(cx - r, cy - k, cx - k, cy - r, cx, cy - r);
    p.curveTo(cx + k, cy - r, cx + r, cy - k, cx + r, cy);
    p.close();
    return p;
  };

  const glyphs = [
    new Glyph({ name: ".notdef", advanceWidth: advance, path: new Path() }),
    new Glyph({
      name: "space",
      unicode: 32,
      advanceWidth: advance,
      path: new Path(),
    }),
    new Glyph({
      name: "disc",
      unicode: "o".charCodeAt(0),
      advanceWidth: advance,
      path: circle(disc.x, disc.y, disc.r),
    }),
    new Glyph({
      name: "shadow",
      unicode: "p".charCodeAt(0),
      advanceWidth: advance,
      path: circle(disc.x + 40, disc.y - 40, disc.r),
    }),
  ];

  // Montserrat's letters, scaled to sit inside the disc.
  const scale = 0.62;
  for (const ch of "WUBRGCTXSE0123456789") {
    const from = montserrat.charToGlyph(ch);
    const bounds = from.getBoundingBox();
    const width = (bounds.x2 - bounds.x1) * scale;
    const height = (bounds.y2 - bounds.y1) * scale;
    const dx = disc.x - width / 2 - bounds.x1 * scale;
    const dy = disc.y - height / 2 - bounds.y1 * scale;
    const t = (x: number, y: number) =>
      [x * scale + dx, y * scale + dy] as const;
    const p = new Path();
    for (const cmd of from.path.commands) {
      if (cmd.type === "M") {
        p.moveTo(...t(cmd.x, cmd.y));
      } else if (cmd.type === "L") {
        p.lineTo(...t(cmd.x, cmd.y));
      } else if (cmd.type === "C") {
        p.curveTo(
          ...t(cmd.x1, cmd.y1),
          ...t(cmd.x2, cmd.y2),
          ...t(cmd.x, cmd.y),
        );
      } else if (cmd.type === "Q") {
        p.quadTo(...t(cmd.x1, cmd.y1), ...t(cmd.x, cmd.y));
      } else {
        p.close();
      }
    }
    glyphs.push(
      new Glyph({
        name: `sym_${ch}`,
        unicode: ch.charCodeAt(0),
        advanceWidth: advance,
        path: p,
      }),
    );
  }

  const font = new Font({
    familyName: "Example Symbols",
    styleName: "Regular",
    unitsPerEm: 1000,
    ascender: 800,
    descender: -200,
    designer: "Card Anvil frame template, from Montserrat",
    copyright:
      "Copyright 2011 The Montserrat Project Authors (https://github.com/JulietaUla/Montserrat)",
    license:
      "This Font Software is licensed under the SIL Open Font License, Version 1.1.",
    licenseURL: "https://openfontlicense.org",
    glyphs,
  });
  return withoutTimestamps(Buffer.from(font.toArrayBuffer()));
}
