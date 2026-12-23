import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { PNG } from "pngjs";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import {
  type Logger,
  type PsdAssetReport,
  buildPsdAssets,
  fillGaps,
  median,
  smooth,
} from "./assets.js";
import { readPng } from "./png.js";
import type { PsdPost, PsdRecipe } from "./recipe.js";

let root: string;
let work: string;

beforeEach(async () => {
  root = await mkdtemp(path.join(tmpdir(), "frame-kit-psd-"));
  work = path.join(root, ".psd-export", "test");
  await mkdir(path.join(work, "raw"), { recursive: true });
});
afterEach(async () => {
  await rm(root, { recursive: true, force: true });
});

const quiet: Logger = {
  info: () => undefined,
  warn: () => undefined,
  error: () => undefined,
};

type Rgba = [number, number, number, number];
interface Fill {
  x: number;
  y: number;
  width: number;
  height: number;
  /** A colour, or one per column. */
  color: Rgba | ((x: number) => Rgba);
}

/** Write raw/<name>.png: a transparent canvas with `fills` painted on it. */
async function render(
  name: string,
  width: number,
  height: number,
  fills: Fill[],
): Promise<void> {
  const png = new PNG({ width, height });
  png.data.fill(0);
  for (const f of fills) {
    for (let y = f.y; y < f.y + f.height; y++) {
      for (let x = f.x; x < f.x + f.width; x++) {
        const c = typeof f.color === "function" ? f.color(x) : f.color;
        png.data.set(c, (y * width + x) * 4);
      }
    }
  }
  const file = path.join(work, "raw", `${name}.png`);
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, PNG.sync.write(png, { colorType: 6 }));
}

function build(post: Omit<PsdPost, "frameDir">, tables?: PsdRecipe["tables"]) {
  const recipe: PsdRecipe = {
    frame: "test",
    ...(tables ? { tables } : {}),
    post: { frameDir: "frames/test", ...post },
  };
  return buildPsdAssets(recipe, { root, work, log: quiet });
}

const asset = (rel: string) => readPng(path.join(root, "frames/test", rel));

const RED: Rgba = [255, 0, 0, 255];
const BLUE: Rgba = [0, 0, 255, 255];

describe("sheets", () => {
  it("copies a render whose art window is clear", async () => {
    await render("base/w", 16, 16, [
      { x: 0, y: 0, width: 16, height: 4, color: RED },
    ]);
    const report = await build(
      {
        canvas: [16, 16],
        artWindow: [4, 6, 8, 8],
        sheets: [{ from: "base/{c}", to: "base/{c}.png", each: "colors" }],
      },
      { colors: [{ c: "w" }] },
    );
    expect(report.failures).toEqual([]);
    const out = await asset("base/w.png");
    expect([out.width, out.height]).toEqual([16, 16]);
    expect([...out.data.subarray(0, 4)]).toEqual(RED);
  });

  it("fails a render that draws inside the art window", async () => {
    await render("base/w", 16, 16, [
      { x: 0, y: 0, width: 16, height: 16, color: RED },
    ]);
    const post = {
      canvas: [16, 16] as [number, number],
      artWindow: [4, 6, 8, 8] as [number, number, number, number],
    };
    const failed = await build({
      ...post,
      sheets: [{ from: "base/w", to: "w.png" }],
    });
    expect(failed.failures).toEqual([
      "base/w: art window not clear (max alpha 255)",
    ]);
    const skipped = await build({
      ...post,
      sheets: [{ from: "base/w", to: "w.png", artWindow: false }],
    });
    expect(skipped.failures).toEqual([]);
  });
});

describe("crops and crowns", () => {
  it("cuts every member of a group to one shared box", async () => {
    await render("pt/w", 16, 16, [
      { x: 2, y: 10, width: 4, height: 3, color: RED },
    ]);
    await render("pt/u", 16, 16, [
      { x: 4, y: 11, width: 5, height: 3, color: BLUE },
    ]);
    const report = await build(
      {
        canvas: [16, 16],
        crops: [
          { from: "pt/{c}", to: "pt/{c}.png", each: "colors", group: "pt" },
        ],
      },
      { colors: [{ c: "w" }, { c: "u" }] },
    );
    expect(report.placements.pt).toEqual({ x: 2, y: 10, width: 7, height: 4 });
    const w = await asset("pt/w.png");
    const u = await asset("pt/u.png");
    expect([w.width, w.height, u.width, u.height]).toEqual([7, 4, 7, 4]);
    // pt/u starts two pixels in and one down from the shared corner.
    expect([...u.data.subarray(0, 4)]).toEqual([0, 0, 0, 0]);
    expect([...u.data.subarray((1 * 7 + 2) * 4, (1 * 7 + 2) * 4 + 4)]).toEqual(
      BLUE,
    );
  });

  it("keeps only what a crown adds over its base", async () => {
    const base: Fill = { x: 0, y: 4, width: 16, height: 12, color: RED };
    await render("base/w", 16, 16, [base]);
    await render("crown/w", 16, 16, [
      base,
      { x: 3, y: 1, width: 10, height: 4, color: BLUE },
    ]);
    const report = await build({
      canvas: [16, 16],
      crowns: [
        { with: "crown/w", without: "base/w", to: "crown.png", group: "crown" },
      ],
    });
    expect(report.placements.crown).toEqual({
      x: 3,
      y: 1,
      width: 10,
      height: 4,
    });
    const crown = await asset("crown.png");
    expect([...crown.data.subarray(0, 4)]).toEqual(BLUE);
  });

  it("keeps a crown whole where it matches its own sheet", async () => {
    const colors: [string, Rgba][] = [
      ["w", RED],
      ["u", BLUE],
    ];
    for (const [c, color] of colors) {
      const base: Fill = { x: 0, y: 4, width: 16, height: 12, color: RED };
      await render(`base/${c}`, 16, 16, [base]);
      // Rows 1 to 6: the lower three cover the sheet, which w's crown matches.
      await render(`crown/${c}`, 16, 16, [
        base,
        { x: 3, y: 1, width: 10, height: 6, color },
      ]);
    }
    const report = await build(
      {
        canvas: [16, 16],
        crowns: [
          {
            with: "crown/{c}",
            without: "base/{c}",
            to: "crowns/{c}.png",
            each: "colors",
            group: "crown",
          },
        ],
      },
      { colors: [{ c: "w" }, { c: "u" }] },
    );
    expect(report.failures).toEqual([]);
    expect(report.placements.crown).toEqual({
      x: 3,
      y: 1,
      width: 10,
      height: 6,
    });
    for (const [c, color] of colors) {
      const crown = await asset(`crowns/${c}.png`);
      expect([crown.width, crown.height]).toEqual([10, 6]);
      expect([...crown.data]).toEqual(Array(60).fill(color).flat());
    }
  });

  it("keeps the shapes of different groups apart", async () => {
    const base: Fill = { x: 0, y: 8, width: 16, height: 8, color: RED };
    await render("base", 16, 16, [base]);
    await render("crown", 16, 16, [
      base,
      { x: 2, y: 0, width: 4, height: 2, color: BLUE },
    ]);
    await render("nyx", 16, 16, [
      base,
      { x: 10, y: 8, width: 3, height: 3, color: BLUE },
    ]);
    const report = await build({
      canvas: [16, 16],
      crowns: [
        { with: "crown", without: "base", to: "crown.png", group: "crown" },
        { with: "nyx", without: "base", to: "nyx.png", group: "nyx" },
      ],
    });
    expect(report.placements).toEqual({
      crown: { x: 2, y: 0, width: 4, height: 2 },
      nyx: { x: 10, y: 8, width: 3, height: 3 },
    });
  });

  it("fails a crown that adds nothing", async () => {
    await render("base/w", 16, 16, [
      { x: 0, y: 0, width: 16, height: 16, color: RED },
    ]);
    const report = await build({
      canvas: [16, 16],
      crowns: [
        { with: "base/w", without: "base/w", to: "c.png", group: "crown" },
      ],
    });
    expect(report.failures).toEqual(["base/w: adds nothing over base/w"]);
  });
});

describe("masks", () => {
  it("combines renders and earlier masks", async () => {
    await render("mask/a", 16, 16, [
      { x: 0, y: 0, width: 8, height: 16, color: RED },
    ]);
    await render("mask/b", 16, 16, [
      { x: 8, y: 0, width: 8, height: 16, color: RED },
    ]);
    await render("mask/hole", 16, 16, [
      { x: 0, y: 0, width: 16, height: 4, color: RED },
    ]);
    const report = await build({
      canvas: [16, 16],
      masks: {
        both: { union: ["mask/a", "mask/b"], minus: ["mask/hole"] },
        top: { union: ["both"], rect: [0, 4, 16, 4] },
      },
      writeMasks: { top: "top.png" },
    });
    expect(report.masks.both?.coverage).toBe(0.75);
    expect(report.masks.top?.coverage).toBe(0.25);
    const top = await asset("top.png");
    expect(top.data[(5 * 16 + 3) * 4 + 3]).toBe(255);
    expect(top.data[(9 * 16 + 3) * 4 + 3]).toBe(0);
  });

  it("inverts a mask after everything else", async () => {
    await render("mask/body", 16, 16, [
      { x: 0, y: 0, width: 16, height: 16, color: RED },
    ]);
    // The body with its top quarter masked away, as a legendary crown does.
    await render("mask/body-legendary", 16, 16, [
      { x: 0, y: 4, width: 16, height: 12, color: RED },
    ]);
    // A ramp, opaque on the left.
    await render("mask/ramp", 16, 16, [
      {
        x: 0,
        y: 0,
        width: 16,
        height: 16,
        color: (x) => [255, 255, 255, 255 - x * 17],
      },
    ]);
    const report = await build({
      canvas: [16, 16],
      masks: {
        legendary: {
          union: ["mask/body"],
          minus: ["mask/body-legendary"],
          invert: true,
        },
        ramp: { union: ["mask/ramp"], invert: true },
      },
      writeMasks: { legendary: "legendary.png", ramp: "ramp.png" },
    });
    expect(report.failures).toEqual([]);
    expect(report.warnings).toEqual([]);
    expect(report.masks.legendary?.coverage).toBe(0.75);
    const legendary = await asset("legendary.png");
    expect(legendary.data[(2 * 16 + 8) * 4 + 3]).toBe(0);
    expect(legendary.data[(8 * 16 + 8) * 4 + 3]).toBe(255);
    const ramp = await asset("ramp.png");
    expect(ramp.data[(8 * 16 + 0) * 4 + 3]).toBe(0);
    expect(ramp.data[(8 * 16 + 15) * 4 + 3]).toBe(255);
  });

  it("warns when a frame would ship its own rightHalf", async () => {
    await render("mask/a", 16, 16, [
      { x: 8, y: 0, width: 8, height: 16, color: RED },
    ]);
    const report = await build({
      canvas: [16, 16],
      masks: { rightHalf: { union: ["mask/a"] } },
      writeMasks: { rightHalf: "rightHalf.png" },
    });
    expect(report.failures).toEqual([]);
    expect(report.warnings).toEqual([
      expect.stringMatching(/^writeMasks\.rightHalf: .*shared rightHalf/),
    ]);
  });

  it("warns when two shapes that should match do not", async () => {
    await render("mask/a", 16, 16, [
      { x: 0, y: 0, width: 8, height: 16, color: RED },
    ]);
    await render("mask/b", 16, 16, [
      { x: 0, y: 0, width: 9, height: 16, color: RED },
    ]);
    const report = await build({
      canvas: [16, 16],
      compareMasks: { ab: ["mask/a", "mask/b"] },
    });
    expect(report.masks.ab?.differs).toBe(0.0625);
    expect(report.warnings).toHaveLength(1);
  });

  it("fails a mask written before it is built", async () => {
    const report = await build({
      canvas: [16, 16],
      writeMasks: { nope: "x.png" },
    });
    expect(report.failures).toEqual(['writeMasks: no mask "nope"']);
  });
});

describe("rightHalf", () => {
  const W = 64;
  const H = 8;
  /** The blend a two-colour layer draws: all a left of 16, all b from 48. */
  const t = (x: number) => Math.min(1, Math.max(0, (x - 16) / 32));
  const mix = (x: number): Rgba => [
    Math.round(255 * (1 - t(x))),
    0,
    Math.round(255 * t(x)),
    255,
  ];

  it("recovers the blend between a pair's colours", async () => {
    const all = { x: 0, y: 0, width: W, height: H };
    await render("base/r", W, H, [{ ...all, color: RED }]);
    await render("base/b", W, H, [{ ...all, color: BLUE }]);
    await render("pair/RB", W, H, [{ ...all, color: mix }]);
    await render("region", W, H, [{ ...all, color: RED }]);
    const report: PsdAssetReport = await build(
      {
        canvas: [W, H],
        rightHalf: {
          each: "pairs",
          pair: "pair/{P}",
          a: "base/{a}",
          b: "base/{b}",
          within: ["region"],
          minSamples: 4,
          smooth: 0,
          to: "rightHalf.png",
        },
      },
      { pairs: [{ P: "RB", a: "r", b: "b" }] },
    );
    expect(report.failures).toEqual([]);
    // Writing it is allowed, for inspection, but a frame should not ship it.
    expect(report.warnings).toEqual([
      expect.stringMatching(/^rightHalf\.to: .*shared rightHalf/),
    ]);
    expect(report.rightHalf["pair/RB"]).toBeLessThan(1);
    expect(report.rightHalf.profile).toEqual({
      "10%": 20,
      "50%": 32,
      "90%": 45,
    });
    const mask = await asset("rightHalf.png");
    for (const x of [0, 16, 24, 32, 40, 48, 63]) {
      expect(mask.data[x * 4 + 3]).toBeCloseTo(255 * t(x), -0.5);
    }
  });
});

describe("boxes.draft.ts", () => {
  it("drafts boxes from layers.json", async () => {
    await writeFile(
      path.join(work, "layers.json"),
      JSON.stringify({
        layers: [
          {
            name: "Text and Icons",
            bounds: [0, 0, 100, 100],
            children: [
              {
                name: "Power / Toughness",
                bounds: [10, 20, 40, 35],
                text: {
                  font: "Beleren",
                  justification: "Justification.CENTER",
                  color: "FFFFFF",
                  sizePx: 100,
                },
              },
            ],
          },
        ],
      }),
    );
    const report = await build({
      canvas: [16, 16],
      boxes: {
        pt: { layer: "Text and Icons/Power / Toughness" },
        missing: { layer: "Nope" },
      },
    });
    expect(report.warnings).toEqual(["boxes.missing: no layer Nope"]);
    const draft = await readFile(path.join(work, "boxes.draft.ts"), "utf8");
    expect(draft).toContain(
      'pt: {x: 10,y: 20,width: 30,height: 15,fontSize: 75,color: "#ffffff"}, // Beleren, Justification.CENTER, ink bounds',
    );
  });

  it("warns instead of failing without layers.json", async () => {
    const report = await build({
      canvas: [16, 16],
      boxes: { a: { layer: "A" } },
    });
    expect(report.failures).toEqual([]);
    expect(report.warnings[0]).toMatch(/no layers\.json/);
  });
});

describe("profile helpers", () => {
  it("takes the median", () => {
    expect(median([3, 1, 2])).toBe(2);
    expect(median([4, 1, 2, 3])).toBe(2.5);
    expect(median([])).toBeNaN();
  });

  it("fills gaps between, before and after known columns", () => {
    expect(fillGaps([NaN, 0.2, NaN, 0.6, NaN])).toEqual([0, 0.2, 0.4, 0.6, 1]);
    expect(fillGaps([NaN, NaN])).toBeNull();
  });

  it("smooths with a window that narrows at the edges", () => {
    expect(smooth([0, 0, 3, 0, 0], 1)).toEqual([0, 1, 1, 1, 0]);
  });
});
