/**
 * Every image the example frame uses, as a list of what to draw where: placeholder art in flat
 * shapes, in each frame colour, each image labelled with what it is, so a card rendered in Card
 * Anvil shows which asset drew which part of it.
 *
 * The shapes are measured on the 3264 × 4440 sheet, the full printed sheet including bleed, the
 * same space as the frame's boxes. The card face inside it is 63 × 88 mm. The example's
 * `boxes.ts` and each layout's config sit their text inside the shapes drawn here, so moving a bar
 * here means moving the boxes over it too.
 *
 * This was frame-template's `scripts/generate-example-assets.js`, drawn with a native canvas.
 * Frame Studio draws it when it writes the example instead, on its own canvas (`canvas.ts`).
 */

import { Canvas, type Context, Path2D, registerFont } from "./canvas.ts";
import { MONTSERRAT_MEDIUM, readFont } from "./fonts.ts";

const W = 3264;
const H = 4440;

const LABEL_FONT = "Example Label";
let labelFontReady = false;

/** Makes the label font drawable. Drawing any image does this first. */
function ensureLabelFont(): void {
  if (!labelFontReady) {
    registerFont(LABEL_FONT, readFont(MONTSERRAT_MEDIUM));
    labelFontReady = true;
  }
}

// ---------------------------------------------------------------------------
// Colours

type ColorKey =
  | "w"
  | "u"
  | "b"
  | "r"
  | "g"
  | "m"
  | "a"
  | "c"
  | "l"
  | "v"
  | "c2";

/** The body colour of each frame colour, and `c2`, the hybrid bar wash. */
const PALETTE: Record<ColorKey, string> = {
  w: "#e6d9b8",
  u: "#2f6db5",
  b: "#4b4542",
  r: "#c4432e",
  g: "#2e7a48",
  m: "#c9a332",
  a: "#97a2ab",
  c: "#c4bfb7",
  l: "#9c7b5e",
  v: "#6e4f35",
  c2: "#d6d1c9",
};

const ALL: readonly ColorKey[] = [
  "w",
  "u",
  "b",
  "r",
  "g",
  "m",
  "a",
  "c",
  "l",
  "v",
];
const ALL_C2: readonly ColorKey[] = [...ALL, "c2"];
const NO_VEHICLE: readonly ColorKey[] = [
  "w",
  "u",
  "b",
  "r",
  "g",
  "m",
  "a",
  "c",
  "l",
];
const WUBRGM: readonly ColorKey[] = ["w", "u", "b", "r", "g", "m"];

const BORDER = "#121212";

function hexToRgb(hex: string): [number, number, number] {
  const n = Number.parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function mix(a: string, b: string, t: number): string {
  const [ar, ag, ab] = hexToRgb(a);
  const [br, bg, bb] = hexToRgb(b);
  const c = (x: number, y: number) => Math.round(x + (y - x) * t);
  return `rgb(${String(c(ar, br))}, ${String(c(ag, bg))}, ${String(c(ab, bb))})`;
}

interface Shades {
  readonly body: string;
  readonly bar: string;
  readonly box: string;
  readonly line: string;
  readonly ink: string;
}

/** The shades one frame colour is drawn in. */
function shades(key: ColorKey): Shades {
  const body = PALETTE[key];
  const dark = key === "b" || key === "v";
  return {
    body,
    bar: mix(body, "#ffffff", dark ? 0.45 : 0.6),
    box: mix(body, "#ffffff", dark ? 0.72 : 0.84),
    line: mix(body, "#000000", 0.4),
    ink: mix(body, "#000000", 0.55),
  };
}

// ---------------------------------------------------------------------------
// Geometry, on the sheet

interface Rect {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
}

const rect = (x: number, y: number, w: number, h: number): Rect => ({
  x,
  y,
  w,
  h,
});

/** The card's coloured body; outside it is the black border ring. */
const BODY = rect(240, 240, 2784, 3760);

/** The regular layout. `boxes.ts` puts its text inside these. */
const REG = {
  title: rect(320, 360, 2624, 215),
  art: rect(376, 610, 2512, 1839),
  type: rect(320, 2470, 2624, 245),
  text: rect(350, 2740, 2564, 1215),
};

/** The textless variant: the art runs down to a type bar near the bottom. */
const TEXTLESS = {
  title: REG.title,
  art: rect(376, 610, 2512, 3030),
  type: rect(320, 3660, 2624, 245),
};

/** The textless creature: the type bar moves up over a baked-in P/T plate. */
const TEXTLESS_CREATURE = {
  title: REG.title,
  art: rect(376, 610, 2512, 2970),
  type: rect(320, 3600, 2624, 215),
  plate: rect(2429, 3826, 552, 294),
};

interface ColumnGeometry {
  readonly title: Rect;
  readonly column: Rect;
  readonly art: Rect;
  readonly type: Rect;
  readonly keyword?: Rect;
}

/** A Saga: chapters in a column on the left, art on the right. */
const SAGA: ColumnGeometry = {
  title: REG.title,
  column: rect(350, 610, 1250, 3030),
  art: rect(1620, 610, 1268, 3030),
  type: rect(320, 3680, 2624, 245),
};

/** A Saga creature: the column stops short of a keyword and P/T box. */
const SAGA_CREATURE: ColumnGeometry = {
  title: REG.title,
  column: rect(350, 610, 1250, 2630),
  art: rect(1620, 610, 1268, 2630),
  type: rect(320, 3270, 2624, 230),
  keyword: rect(350, 3530, 2564, 425),
};

/** A Class or a Case: art on the left, its sections in a column on the right. */
const SECTIONED: ColumnGeometry = {
  title: REG.title,
  art: rect(376, 610, 1238, 3030),
  column: rect(1634, 610, 1280, 3030),
  type: rect(320, 3680, 2624, 245),
};

/** A storybook Adventure: the text box is an open book. */
const STORYBOOK = {
  title: REG.title,
  art: REG.art,
  type: REG.type,
  leftPage: rect(350, 2740, 1282, 1215),
  leftTitle: rect(350, 2740, 1282, 185),
  leftType: rect(350, 2925, 1282, 190),
  rightPage: rect(1632, 2740, 1282, 1215),
  wings: [rect(282, 2760, 68, 1175), rect(2914, 2760, 68, 1175)],
};

interface PlaneswalkerGeometry {
  readonly title: Rect;
  readonly art: Rect;
  readonly type: Rect;
  readonly abilities: Rect;
}

/**
 * A planeswalker: art behind the whole card, bars over it. The title bar is where the regular
 * frame's is, so DFC marks and nickname banners fit both.
 */
const PW: PlaneswalkerGeometry = {
  title: REG.title,
  art: rect(340, 550, 2585, 3420),
  type: rect(320, 2475, 2624, 240),
  abilities: rect(350, 2740, 2564, 1215),
};

/** A planeswalker with four abilities: the type bar rides higher. */
const PW_TALL: PlaneswalkerGeometry = {
  ...PW,
  type: rect(320, 2190, 2624, 240),
  abilities: rect(350, 2450, 2564, 1505),
};

/** Where the starting loyalty shield's corner goes, centred on its box. */
const STARTING_LOYALTY = { x: 2535, y: 3825 };

/** Where the nickname banner hangs under the title bar. */
const NICKNAME = rect(402, 586, 2460, 168);

/** The legendary crown's corner on the sheet, and its nickname variant's. */
const CROWN = rect(217, 221, 2830, 717);
const CROWN_NICKNAME = rect(229, 219, 2808, 539);
const NYX_INSERT = { w: 2040, h: 56 };

/** The P/T plate, drawn at the layout's `ptImage`. */
const PT_PLATE = { w: 552, h: 294 };

/** The transform icon, a disc at the left end of the title bar. */
const DFC_ICON = { cx: 440, cy: 467, r: 74 };

/** A modal DFC's flipside badge, under the bottom-left of its text box. */
const FLIPSIDE = rect(350, 3846, 1320, 150);

/** Where the token name plate sits over the title bar. */
const TOKEN_TITLE = rect(560, 336, 2144, 262);

/**
 * Every Saga banner is cut to this rectangle of the sheet. A Saga creature's stops as much
 * short of its shorter column.
 */
const SAGA_BANNER = { x: 237, y: 811, w: 244, h: 2787 };
const SAGA_CREATURE_BANNER_H = 2387;

/** The band the showcase variant's extended art runs across. */
const EXTENDED_ART = rect(0, 600, W, 1859);

/** The floating showcase's only chrome: a black band along the sheet's bottom. */
const SHOWCASE_BAND = rect(0, 4000, W, H - 4000);

interface Bars {
  readonly title: Rect;
  readonly type: Rect;
  readonly text: Rect;
}

/**
 * The turned layouts, each measured in the space its text reads in (see `turnInto`): turned 90
 * or 270 that is 4440 wide and 3264 tall, and the body lies at x 440 to 4200 (90) or 240 to 4000
 * (270), y 240 to 3024. Turned 180 the body lies at y 440 to 4200. `turned/config.ts` puts its
 * text in these.
 */
const BATTLE = {
  title: rect(520, 360, 3600, 215),
  art: rect(576, 610, 3488, 1250),
  type: rect(520, 1880, 3600, 230),
  text: rect(550, 2135, 3540, 820),
  defense: { x: 3560, y: 2790 },
};

/** A split card's half, starting at `x` along the turned body. */
const splitHalf = (x: number) => ({
  title: rect(x + 60, 360, 1760, 190),
  art: rect(x + 96, 590, 1688, 1060),
  type: rect(x + 60, 1670, 1760, 190),
  text: rect(x + 80, 1885, 1720, 860),
});
const SPLIT = {
  halves: [splitHalf(440), splitHalf(2320)],
  gutter: 2320,
  fuse: rect(520, 2775, 3600, 190),
};

/**
 * Aftermath: the first half upright, the second turned 270 below it, each with its own art
 * window, between its title and its type line.
 */
const AFTERMATH = {
  title: REG.title,
  art: rect(376, 610, 2512, 1000),
  type: rect(320, 1630, 2624, 215),
  text: rect(350, 1870, 2564, 500),
  gutter: 2395,
  second: {
    title: rect(2480, 320, 1450, 190),
    art: rect(2516, 540, 1378, 820),
    type: rect(2480, 1385, 1450, 190),
    text: rect(2500, 1600, 1410, 1350),
  },
};

/**
 * Flip: each face a block of title, rules, then type line beside its P/T plate, the second the
 * first upside down, with the art between them.
 */
const flipFace = (top: number) => ({
  title: rect(320, top, 2624, 215),
  text: rect(350, top + 240, 2564, 520),
  type: rect(320, top + 780, 2040, 215),
  plate: { x: 2412, y: top + 740 },
});
const FLIP = {
  faces: [flipFace(360), flipFace(560)] as const,
  art: rect(376, 1420, 2512, 1400),
};

/** Where a composited front face changes from its top frame to its bottom. */
const HALF_Y = 2460;

// ---------------------------------------------------------------------------
// Drawing

function canvas(w = W, h = H): { c: Canvas; ctx: Context } {
  ensureLabelFont();
  const c = new Canvas(w, h);
  return { c, ctx: c.getContext() };
}

function roundRectPath(r: Rect, radius: number): Path2D {
  const p = new Path2D();
  p.roundRect(r.x, r.y, r.w, r.h, radius);
  return p;
}

function fillRect(ctx: Context, r: Rect, color: string, radius = 0): void {
  ctx.fillStyle = color;
  ctx.fill(roundRectPath(r, radius));
}

function strokeRect(
  ctx: Context,
  r: Rect,
  color: string,
  width: number,
  radius = 0,
): void {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.stroke(roundRectPath(r, radius));
}

function clearRect(ctx: Context, r: Rect, radius = 0): void {
  ctx.save();
  ctx.globalCompositeOperation = "destination-out";
  ctx.fillStyle = "#000";
  ctx.fill(roundRectPath(r, radius));
  ctx.restore();
}

function label(
  ctx: Context,
  text: string,
  x: number,
  y: number,
  color: string,
  size = 34,
  align: "left" | "center" | "right" = "left",
): void {
  ctx.save();
  ctx.font = `${String(size)}px "${LABEL_FONT}"`;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = "middle";
  ctx.fillText(text, x, y);
  ctx.restore();
}

/** A deterministic sequence, so patterns come out the same on every run. */
function random(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function seedOf(text: string): number {
  let h = 2166136261;
  for (const ch of text) {
    h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  }
  return h >>> 0;
}

/** Diagonal stripes over `r`, clipped to it. */
function stripes(
  ctx: Context,
  r: Rect,
  color: string,
  gap = 60,
  width = 18,
): void {
  ctx.save();
  ctx.beginPath();
  ctx.rect(r.x, r.y, r.w, r.h);
  ctx.clip();
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  for (let d = -r.h; d < r.w; d += gap) {
    ctx.beginPath();
    ctx.moveTo(r.x + d, r.y + r.h);
    ctx.lineTo(r.x + d + r.h, r.y);
    ctx.stroke();
  }
  ctx.restore();
}

/** A field of stars over `r`, for the nyx frames. */
function stars(
  ctx: Context,
  r: Rect,
  color: string,
  seed: number,
  count = 900,
): void {
  const next = random(seed);
  ctx.save();
  ctx.fillStyle = color;
  for (let i = 0; i < count; i++) {
    const x = r.x + next() * r.w;
    const y = r.y + next() * r.h;
    const size = 2 + next() * 7;
    ctx.beginPath();
    ctx.arc(x, y, size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/** Black everywhere, with the body on top. The start of every frame. */
function ringAndBody(ctx: Context, bodyColor: string): void {
  ctx.fillStyle = BORDER;
  ctx.fillRect(0, 0, W, H);
  fillRect(ctx, BODY, bodyColor, 40);
}

/** A bar or box, outlined in the frame's line colour. */
function panel(
  ctx: Context,
  r: Rect,
  fill: string,
  line: string,
  radius = 22,
): void {
  fillRect(ctx, r, fill, radius);
  strokeRect(ctx, r, line, 8, radius);
}

/** The thin line drawn around an art window. */
function artPinline(ctx: Context, r: Rect, line: string): void {
  strokeRect(ctx, rect(r.x - 10, r.y - 10, r.w + 20, r.h + 20), line, 10, 6);
}

type Style = "base" | "land" | "nyx" | "back";

/** How a family's body is decorated beyond its flat colour. */
function decorate(ctx: Context, style: Style, key: ColorKey, s: Shades): void {
  if (style === "land") {
    stripes(ctx, BODY, mix(PALETTE.l, "#000000", 0.18), 70, 22);
  } else if (style === "nyx") {
    stars(ctx, BODY, mix(s.body, "#ffffff", 0.55), seedOf(`nyx-${key}`));
  } else if (style === "back") {
    fillRect(ctx, BODY, "rgba(0, 0, 0, 0.42)", 40);
  }
}

/** A family's colours: a land keeps its brown body and takes its colour in the bars. */
function familyShades(style: Style, key: ColorKey): Shades {
  const s = shades(key);
  if (style === "land") {
    const land = shades("l");
    return { ...s, body: land.body, line: land.line, ink: land.ink };
  }
  return s;
}

function sheetLabel(ctx: Context, text: string, s: Shades): void {
  label(ctx, text, 400, 3978, s.box, 32);
}

// ---------------------------------------------------------------------------
// Frames

function regularFrame(key: ColorKey, style: Style, name: string): Canvas {
  const { c, ctx } = canvas();
  const s = familyShades(style, key);
  ringAndBody(ctx, s.body);
  decorate(ctx, style, key, s);
  artPinline(ctx, REG.art, s.line);
  panel(ctx, REG.title, s.bar, s.line);
  panel(ctx, REG.type, s.bar, s.line);
  panel(ctx, REG.text, s.box, s.line, 10);
  clearRect(ctx, REG.art);
  sheetLabel(ctx, `${name} · ${key}`, s);
  return c;
}

function textlessFrame(key: ColorKey, creature: boolean): Canvas {
  const g = creature ? TEXTLESS_CREATURE : TEXTLESS;
  const { c, ctx } = canvas();
  const s = shades(key);
  ringAndBody(ctx, s.body);
  artPinline(ctx, g.art, s.line);
  panel(ctx, g.title, s.bar, s.line);
  panel(ctx, g.type, s.bar, s.line);
  clearRect(ctx, g.art);
  if (creature) {
    ptPlateArt(ctx, TEXTLESS_CREATURE.plate.x, TEXTLESS_CREATURE.plate.y, key);
  }
  sheetLabel(ctx, `${creature ? "textless creature" : "textless"} · ${key}`, s);
  return c;
}

function columnFrame(
  key: ColorKey,
  g: ColumnGeometry,
  style: Style,
  name: string,
): Canvas {
  const { c, ctx } = canvas();
  const s = familyShades(style, key);
  ringAndBody(ctx, s.body);
  decorate(ctx, style, key, s);
  artPinline(ctx, g.art, s.line);
  panel(ctx, g.title, s.bar, s.line);
  panel(ctx, g.column, s.box, s.line, 10);
  panel(ctx, g.type, s.bar, s.line);
  if (g.keyword) {
    panel(ctx, g.keyword, s.box, s.line, 10);
  }
  clearRect(ctx, g.art);
  sheetLabel(ctx, `${name} · ${key}`, s);
  return c;
}

function storybookFrame(key: ColorKey): Canvas {
  const g = STORYBOOK;
  const { c, ctx } = canvas();
  const s = shades(key);
  ringAndBody(ctx, s.body);
  artPinline(ctx, g.art, s.line);
  panel(ctx, g.title, s.bar, s.line);
  panel(ctx, g.type, s.bar, s.line);
  for (const wing of g.wings) {
    fillRect(ctx, wing, mix(s.body, "#ffffff", 0.3), 16);
    strokeRect(ctx, wing, s.line, 6, 16);
  }
  panel(ctx, g.leftPage, s.box, s.line, 18);
  panel(ctx, g.rightPage, s.box, s.line, 18);
  fillRect(ctx, g.leftTitle, s.bar, 18);
  fillRect(ctx, g.leftType, mix(s.body, "#ffffff", 0.45), 0);
  strokeRect(ctx, g.leftPage, s.line, 8, 18);
  clearRect(ctx, g.art);
  sheetLabel(ctx, `storybook · ${key}`, s);
  return c;
}

function planeswalkerFrame(
  key: ColorKey,
  g: PlaneswalkerGeometry,
  name: string,
): Canvas {
  const { c, ctx } = canvas();
  const s = shades(key);
  ringAndBody(ctx, s.body);
  clearRect(ctx, g.art, 30);
  strokeRect(ctx, g.art, s.line, 10, 30);
  panel(ctx, g.title, s.bar, s.line);
  panel(ctx, g.type, s.bar, s.line);
  strokeRect(ctx, g.abilities, s.line, 8, 12);
  // Card Anvil sets the starting loyalty over the frame but does not draw
  // `planeswalker.startingLoyalty`, so the shield is part of the frame too.
  ctx.drawImage(startingLoyalty(), STARTING_LOYALTY.x, STARTING_LOYALTY.y);
  sheetLabel(ctx, `${name} · ${key}`, s);
  return c;
}

/** The floating showcase draws one image for every colour: the band alone. */
function showcaseBand(): Canvas {
  const { c, ctx } = canvas();
  fillRect(ctx, SHOWCASE_BAND, BORDER);
  label(ctx, "showcase band · every colour", 400, 4380, "#6b6b6b", 32);
  return c;
}

/**
 * Draws with `draw` in a turned set's space, mapped onto the sheet the way Card Anvil maps its
 * boxes (frame-kit's `turnMatrix`).
 */
function turnInto(
  ctx: Context,
  rotation: 90 | 180 | 270,
  draw: () => void,
): void {
  const matrix = {
    90: [0, -1, 1, 0, 0, H],
    180: [-1, 0, 0, -1, W, H],
    270: [0, 1, -1, 0, W, 0],
  }[rotation];
  ctx.save();
  ctx.transform(
    matrix[0] ?? 1,
    matrix[1] ?? 0,
    matrix[2] ?? 0,
    matrix[3] ?? 1,
    matrix[4] ?? 0,
    matrix[5] ?? 0,
  );
  draw();
  ctx.restore();
}

/** A title bar, an optional type bar and a text box, in one frame's shades. */
function bars(ctx: Context, g: Bars, s: Shades): void {
  panel(ctx, g.title, s.bar, s.line);
  panel(ctx, g.type, s.bar, s.line);
  panel(ctx, g.text, s.box, s.line, 10);
}

function battleFrame(key: ColorKey): Canvas {
  const { c, ctx } = canvas();
  const s = shades(key);
  ringAndBody(ctx, s.body);
  turnInto(ctx, 90, () => {
    artPinline(ctx, BATTLE.art, s.line);
    bars(ctx, BATTLE, s);
    clearRect(ctx, BATTLE.art);
    defensePlateArt(ctx, BATTLE.defense.x, BATTLE.defense.y, key);
    label(ctx, `battle · ${key}`, 560, 3060, s.box, 32);
  });
  return c;
}

function splitFrame(key: ColorKey): Canvas {
  const { c, ctx } = canvas();
  const s = shades(key);
  ringAndBody(ctx, s.body);
  turnInto(ctx, 90, () => {
    ctx.fillStyle = s.line;
    ctx.fillRect(SPLIT.gutter - 5, 300, 10, SPLIT.fuse.y - 330);
    for (const half of SPLIT.halves) {
      artPinline(ctx, half.art, s.line);
      bars(ctx, half, s);
      clearRect(ctx, half.art);
    }
    panel(ctx, SPLIT.fuse, s.bar, s.line);
    label(ctx, `split · ${key}`, 560, 3060, s.box, 32);
  });
  return c;
}

function aftermathFrame(key: ColorKey): Canvas {
  const { c, ctx } = canvas();
  const s = shades(key);
  ringAndBody(ctx, s.body);
  artPinline(ctx, AFTERMATH.art, s.line);
  bars(ctx, AFTERMATH, s);
  clearRect(ctx, AFTERMATH.art);
  ctx.fillStyle = s.line;
  ctx.fillRect(300, AFTERMATH.gutter - 5, W - 600, 10);
  turnInto(ctx, 270, () => {
    const second = AFTERMATH.second;
    artPinline(ctx, second.art, s.line);
    bars(ctx, second, s);
    clearRect(ctx, second.art);
  });
  sheetLabel(ctx, `aftermath · ${key}`, s);
  return c;
}

function flipFrame(key: ColorKey): Canvas {
  const { c, ctx } = canvas();
  const s = shades(key);
  ringAndBody(ctx, s.body);
  artPinline(ctx, FLIP.art, s.line);
  clearRect(ctx, FLIP.art);
  const [first, second] = FLIP.faces;
  bars(ctx, first, s);
  ptPlateArt(ctx, first.plate.x, first.plate.y, key);
  turnInto(ctx, 180, () => {
    bars(ctx, second, s);
    ptPlateArt(ctx, second.plate.x, second.plate.y, key);
  });
  label(ctx, `flip · ${key}`, 400, 3978, s.box, 32);
  return c;
}

// ---------------------------------------------------------------------------
// Pieces drawn at their own size

function ptPlateArt(ctx: Context, x: number, y: number, key: ColorKey): void {
  const s = shades(key);
  const r = rect(x + 12, y + 12, PT_PLATE.w - 24, PT_PLATE.h - 24);
  const fill = key === "v" ? s.body : s.bar;
  fillRect(ctx, r, fill, 60);
  strokeRect(ctx, r, s.line, 12, 60);
  label(
    ctx,
    `pt · ${key}`,
    x + PT_PLATE.w / 2,
    y + PT_PLATE.h - 34,
    s.line,
    24,
    "center",
  );
}

/** A battle's defense: a shield the size of a P/T plate. */
function defensePlateArt(
  ctx: Context,
  x: number,
  y: number,
  key: ColorKey,
): void {
  const s = shades(key);
  const { w, h } = PT_PLATE;
  const p = new Path2D();
  p.moveTo(x + 20, y + 14);
  p.lineTo(x + w - 20, y + 14);
  p.lineTo(x + w - 20, y + h * 0.6);
  p.lineTo(x + w / 2, y + h - 10);
  p.lineTo(x + 20, y + h * 0.6);
  p.closePath();
  ctx.fillStyle = key === "v" ? s.body : s.bar;
  ctx.fill(p);
  ctx.strokeStyle = s.line;
  ctx.lineWidth = 12;
  ctx.stroke(p);
  label(ctx, `defense · ${key}`, x + w / 2, y + h - 62, s.line, 22, "center");
}

function ptPlate(key: ColorKey): Canvas {
  const { c, ctx } = canvas(PT_PLATE.w, PT_PLATE.h);
  ptPlateArt(ctx, 0, 0, key);
  return c;
}

/**
 * The crown's band, along the top of the body and tucked under the title bar, with three peaks
 * rising into the border. A legendary frame cuts away the body's top (its `legendary` mask), so
 * the black strip shows between them.
 */
function crownBand(
  ctx: Context,
  bandTop: number,
  bottom: number,
  left: number,
  right: number,
  fill: string,
  line: string,
): void {
  const p = new Path2D();
  const peak = (cx: number, half: number, height: number) => {
    p.lineTo(cx - half, bandTop);
    p.lineTo(cx, bandTop - height);
    p.lineTo(cx + half, bandTop);
  };
  p.moveTo(left, bottom);
  p.lineTo(left, bandTop);
  peak(left + (right - left) * 0.25, 170, bandTop * 0.6);
  peak((left + right) / 2, 280, bandTop - 4);
  peak(left + (right - left) * 0.75, 170, bandTop * 0.6);
  p.lineTo(right, bandTop);
  p.lineTo(right, bottom);
  p.closePath();
  ctx.fillStyle = fill;
  ctx.fill(p);
  ctx.strokeStyle = line;
  ctx.lineWidth = 10;
  ctx.stroke(p);
}

/** Where the crown's band starts down the sheet, below the peaks. */
const CROWN_BAND_TOP = 300;

function crown(key: ColorKey, { ub = false, nickname = false } = {}): Canvas {
  const size = nickname ? CROWN_NICKNAME : CROWN;
  const { c, ctx } = canvas(size.w, size.h);
  const s = shades(key);
  const left = BODY.x - size.x;
  const right = BODY.x + BODY.w - size.x;
  const bandTop = CROWN_BAND_TOP - size.y;
  const bottom = REG.title.y + 4 - size.y;
  crownBand(ctx, bandTop, bottom, left, right, s.body, s.line);
  if (!nickname) {
    // Pillars down either side of the title bar.
    const pillarTop = REG.title.y - size.y - 20;
    for (const x of [left, REG.title.x + REG.title.w + 10 - size.x]) {
      const r = rect(x, pillarTop, 70, size.h - pillarTop - 10);
      fillRect(ctx, r, s.body, 30);
      strokeRect(ctx, r, s.line, 10, 30);
    }
  } else {
    const r = rect(
      NICKNAME.x - size.x,
      NICKNAME.y - size.y,
      NICKNAME.w,
      NICKNAME.h,
    );
    bannerShape(ctx, r, s.body, s.line);
  }
  if (ub) {
    ctx.save();
    ctx.globalCompositeOperation = "source-atop";
    stripes(ctx, rect(0, 0, size.w, size.h), "rgba(0, 0, 0, 0.22)", 46, 14);
    ctx.restore();
  }
  const name = ["crown", nickname && "nickname", ub && "UB"]
    .filter(Boolean)
    .join(" ");
  label(
    ctx,
    `${name} · ${key}`,
    size.w / 2,
    (bandTop + bottom) / 2,
    s.box,
    26,
    "center",
  );
  return c;
}

function nyxInsert(key: ColorKey, ub: boolean): Canvas {
  const { c, ctx } = canvas(NYX_INSERT.w, NYX_INSERT.h);
  const s = shades(key);
  const r = rect(6, 6, NYX_INSERT.w - 12, NYX_INSERT.h - 12);
  fillRect(ctx, r, mix(s.body, "#000000", 0.55), 20);
  ctx.save();
  ctx.clip(roundRectPath(r, 20));
  stars(
    ctx,
    r,
    mix(s.body, "#ffffff", 0.7),
    seedOf(`insert-${key}-${String(ub)}`),
    120,
  );
  ctx.restore();
  strokeRect(ctx, r, s.line, 6, 20);
  label(
    ctx,
    `nyx insert${ub ? " UB" : ""} · ${key}`,
    NYX_INSERT.w / 2,
    NYX_INSERT.h / 2,
    "#ffffff",
    22,
    "center",
  );
  return c;
}

/** A ribbon: chevron ends of `END` px either side of a plain middle. */
const BANNER_END = 120;

function bannerShape(ctx: Context, r: Rect, fill: string, line: string): void {
  const p = new Path2D();
  const mid = r.y + r.h / 2;
  p.moveTo(r.x, r.y);
  p.lineTo(r.x + r.w, r.y);
  p.lineTo(r.x + r.w - BANNER_END * 0.6, mid);
  p.lineTo(r.x + r.w, r.y + r.h);
  p.lineTo(r.x, r.y + r.h);
  p.lineTo(r.x + BANNER_END * 0.6, mid);
  p.closePath();
  ctx.fillStyle = fill;
  ctx.fill(p);
  ctx.strokeStyle = line;
  ctx.lineWidth = 8;
  ctx.stroke(p);
}

function nicknameBanner(key: ColorKey, size: Rect, name: string): Canvas {
  const { c, ctx } = canvas(size.w, size.h);
  const s = shades(key);
  bannerShape(ctx, rect(4, 4, size.w - 8, size.h - 8), s.body, s.line);
  // The label sits at an end, so stretching the plain middle leaves it whole.
  label(ctx, `${name} · ${key}`, BANNER_END + 10, size.h / 2, s.box, 26);
  return c;
}

function tokenTitle(key: ColorKey): Canvas {
  const { c, ctx } = canvas();
  const s = shades(key);
  bannerShape(ctx, TOKEN_TITLE, s.bar, s.line);
  label(
    ctx,
    `token title · ${key}`,
    TOKEN_TITLE.x + TOKEN_TITLE.w / 2,
    TOKEN_TITLE.y + TOKEN_TITLE.h - 26,
    s.line,
    24,
    "center",
  );
  return c;
}

function stationBadge(key: ColorKey): Canvas {
  const size = 243;
  const { c, ctx } = canvas(size, size);
  const s = shades(key);
  const p = new Path2D();
  for (let i = 0; i < 6; i++) {
    const a = (Math.PI / 3) * i + Math.PI / 6;
    const x = size / 2 + Math.cos(a) * 112;
    const y = size / 2 + Math.sin(a) * 112;
    if (i === 0) {
      p.moveTo(x, y);
    } else {
      p.lineTo(x, y);
    }
  }
  p.closePath();
  ctx.fillStyle = s.bar;
  ctx.fill(p);
  ctx.strokeStyle = s.line;
  ctx.lineWidth = 10;
  ctx.stroke(p);
  label(ctx, `station · ${key}`, size / 2, size - 46, s.line, 18, "center");
  return c;
}

// Saga chapter pieces

/**
 * Light, because Card Anvil draws a chapter's numeral in black over badge art (where it draws a
 * planeswalker's costs in white, over dark badges).
 */
function sagaBadge(): Canvas {
  const { c, ctx } = canvas(240, 267);
  const p = new Path2D();
  p.moveTo(20, 20);
  p.lineTo(220, 20);
  p.lineTo(220, 170);
  p.lineTo(120, 250);
  p.lineTo(20, 170);
  p.closePath();
  ctx.fillStyle = "#f1ead8";
  ctx.fill(p);
  ctx.strokeStyle = "#8a6d1f";
  ctx.lineWidth = 10;
  ctx.stroke(p);
  // Above the numeral, which Card Anvil centres on the badge.
  label(ctx, "saga badge", 120, 42, "#8a6d1f", 18, "center");
  return c;
}

function divider(w: number, h: number, name: string): Canvas {
  const { c, ctx } = canvas(w, h);
  ctx.fillStyle = "#3a352e";
  ctx.fillRect(h, h / 2 - Math.max(2, h / 8), w - 2 * h, Math.max(4, h / 4));
  for (const x of [h / 2, w - h / 2]) {
    ctx.beginPath();
    ctx.moveTo(x, 2);
    ctx.lineTo(x + h / 2 - 2, h / 2);
    ctx.lineTo(x, h - 2);
    ctx.lineTo(x - h / 2 + 2, h / 2);
    ctx.closePath();
    ctx.fill();
  }
  if (h >= 30) {
    label(ctx, name, w / 2, h / 2, "#d9d2c2", h * 0.45, "center");
  }
  return c;
}

function sagaBanner(
  key: ColorKey,
  transform: boolean,
  h = SAGA_BANNER.h,
): Canvas {
  const { w } = SAGA_BANNER;
  const { c, ctx } = canvas(w, h);
  const s = shades(key);
  const p = new Path2D();
  p.moveTo(10, 10);
  p.lineTo(w - 10, 10);
  p.lineTo(w - 10, h - 10);
  p.lineTo(w / 2, h - 90);
  p.lineTo(10, h - 10);
  p.closePath();
  ctx.fillStyle = s.body;
  ctx.fill(p);
  ctx.fillStyle = s.bar;
  ctx.fillRect(w / 2 - 30, 10, 60, h - 140);
  ctx.strokeStyle = s.line;
  ctx.lineWidth = 10;
  ctx.stroke(p);
  if (transform) {
    // A read-ahead banner: a chevron points the way the card turns.
    ctx.fillStyle = s.line;
    ctx.beginPath();
    ctx.moveTo(w / 2 - 70, 160);
    ctx.lineTo(w / 2, 90);
    ctx.lineTo(w / 2 + 70, 160);
    ctx.closePath();
    ctx.fill();
  }
  ctx.save();
  ctx.translate(w / 2 + 70, h / 2);
  ctx.rotate(-Math.PI / 2);
  label(
    ctx,
    `${transform ? "saga banner transform" : "saga banner"} · ${key}`,
    0,
    0,
    s.ink,
    30,
    "center",
  );
  ctx.restore();
  return c;
}

function sagaBannerMask(part: "right" | "stripe", h = SAGA_BANNER.h): Canvas {
  const { w } = SAGA_BANNER;
  const { c, ctx } = canvas(w, h);
  ctx.fillStyle = "#ffffff";
  if (part === "right") {
    ctx.fillRect(w / 2, 0, w / 2, h);
  } else {
    ctx.fillRect(w / 2 - 30, 10, 60, h - 140);
  }
  return c;
}

// Planeswalker loyalty pieces

function loyaltyBadge(kind: "plus" | "minus" | "zero"): Canvas {
  const sizes = {
    plus: [365, 255],
    minus: [365, 254],
    zero: [365, 230],
  } as const;
  const [w, h] = sizes[kind];
  const { c, ctx } = canvas(w, h);
  const p = new Path2D();
  const l = 30;
  const r = w - 30;
  if (kind === "plus") {
    p.moveTo(l, 70);
    p.lineTo(w / 2, 10);
    p.lineTo(r, 70);
    p.lineTo(r, h - 20);
    p.lineTo(l, h - 20);
  } else if (kind === "minus") {
    p.moveTo(l, 20);
    p.lineTo(r, 20);
    p.lineTo(r, h - 70);
    p.lineTo(w / 2, h - 10);
    p.lineTo(l, h - 70);
  } else {
    p.moveTo(l, 20);
    p.lineTo(r, 20);
    p.lineTo(r, h - 20);
    p.lineTo(l, h - 20);
  }
  p.closePath();
  ctx.fillStyle = "#2b2926";
  ctx.fill(p);
  ctx.strokeStyle = "#d8d0bd";
  ctx.lineWidth = 10;
  ctx.stroke(p);
  label(
    ctx,
    `loyalty ${kind}`,
    w / 2,
    kind === "minus" ? 44 : h - 44,
    "#8f8a80",
    20,
    "center",
  );
  return c;
}

function startingLoyalty(): Canvas {
  const { c, ctx } = canvas(460, 282);
  const p = new Path2D();
  p.moveTo(30, 20);
  p.lineTo(430, 20);
  p.lineTo(430, 190);
  p.lineTo(230, 266);
  p.lineTo(30, 190);
  p.closePath();
  ctx.fillStyle = "#2b2926";
  ctx.fill(p);
  ctx.strokeStyle = "#d8d0bd";
  ctx.lineWidth = 10;
  ctx.stroke(p);
  label(ctx, "starting loyalty", 230, 46, "#8f8a80", 20, "center");
  return c;
}

// Transform and modal DFC marks, each a full sheet with the mark in its place.

function iconDisc(ctx: Context, fill: string, line: string): void {
  const { cx, cy, r } = DFC_ICON;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = line;
  ctx.lineWidth = 10;
  ctx.stroke();
}

const DFC_GLYPHS = {
  convertdfc: "▲",
  sunmoondfc: "☀",
  compasslanddfc: "✦",
  originpwdfc: "✧",
  mooneldrazidfc: "◉",
  waxingandwaningmoondfc: "◐",
  fandfc: "✺",
  upsidedowndfc: "⇅",
} as const;

function dfcIcon(name: string, glyph: string, back: boolean): Canvas {
  const { c, ctx } = canvas();
  const fill = back ? "#2b2926" : "#efe8d6";
  const ink = back ? "#efe8d6" : "#2b2926";
  iconDisc(ctx, fill, "#121212");
  ctx.save();
  // A shape for every glyph, so the label font needs none of them.
  drawDfcGlyph(ctx, glyph, ink);
  ctx.restore();
  label(
    ctx,
    `${name}${back ? " back" : ""}`,
    DFC_ICON.cx,
    DFC_ICON.cy + DFC_ICON.r + 24,
    "#6b6b6b",
    18,
    "center",
  );
  return c;
}

/** Simple shapes standing in for each transform mark. */
function drawDfcGlyph(ctx: Context, glyph: string, ink: string): void {
  const { cx, cy } = DFC_ICON;
  ctx.fillStyle = ink;
  ctx.strokeStyle = ink;
  ctx.lineWidth = 10;
  const poly = (points: readonly (readonly [number, number])[]) => {
    ctx.beginPath();
    points.forEach(([x, y], i) => {
      if (i === 0) {
        ctx.moveTo(cx + x, cy + y);
      } else {
        ctx.lineTo(cx + x, cy + y);
      }
    });
    ctx.closePath();
    ctx.fill();
  };
  const star = (points: number, outer: number, inner: number) => {
    poly(
      Array.from({ length: points * 2 }, (_, i) => {
        const a = (Math.PI / points) * i - Math.PI / 2;
        const rr = i % 2 === 0 ? outer : inner;
        return [Math.cos(a) * rr, Math.sin(a) * rr] as const;
      }),
    );
  };
  switch (glyph) {
    case "▲":
      poly([
        [0, -40],
        [36, 30],
        [-36, 30],
      ]);
      break;
    case "☀":
      star(8, 46, 24);
      break;
    case "✦":
      star(4, 48, 14);
      break;
    case "✧":
      star(5, 46, 18);
      break;
    case "◉":
      ctx.beginPath();
      ctx.ellipse(cx, cy, 48, 26, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(cx, cy, 14, 0, Math.PI * 2);
      ctx.fill();
      break;
    case "◐":
      ctx.beginPath();
      ctx.arc(cx, cy, 40, Math.PI / 2, (Math.PI * 3) / 2);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.arc(cx, cy, 40, 0, Math.PI * 2);
      ctx.stroke();
      break;
    case "✺":
      for (let i = 0; i < 5; i++) {
        const a = -Math.PI / 2 + ((i - 2) * Math.PI) / 7;
        ctx.beginPath();
        ctx.moveTo(cx, cy + 30);
        ctx.lineTo(cx + Math.cos(a) * 48, cy + 30 + Math.sin(a) * 70);
        ctx.stroke();
      }
      break;
    case "⇅":
      poly([
        [-22, -44],
        [-2, -14],
        [-42, -14],
      ]);
      poly([
        [22, 44],
        [2, 14],
        [42, 14],
      ]);
      ctx.fillRect(cx - 27, cy - 16, 10, 40);
      ctx.fillRect(cx + 17, cy - 24, 10, 40);
      break;
    case "book":
      ctx.fillRect(cx - 44, cy - 30, 40, 60);
      ctx.fillRect(cx + 4, cy - 30, 40, 60);
      break;
    default:
      poly([
        [-40, 10],
        [0, -40],
        [40, 10],
      ]);
      poly([
        [-40, -10],
        [0, 40],
        [40, -10],
      ]);
  }
}

function dfcColorIcon(key: ColorKey, back: boolean): Canvas {
  const { c, ctx } = canvas();
  const s = shades(key);
  // Dark on the front, light on the back, either way unlike the bar.
  iconDisc(ctx, back ? "#f6f2ea" : s.line, s.line);
  const { cx, cy } = DFC_ICON;
  ctx.fillStyle = back ? s.line : "#f6f2ea";
  ctx.beginPath();
  const dir = back ? 1 : -1;
  ctx.moveTo(cx, cy + 38 * dir);
  ctx.lineTo(cx + 36, cy - 28 * dir);
  ctx.lineTo(cx - 36, cy - 28 * dir);
  ctx.closePath();
  ctx.fill();
  label(
    ctx,
    `mdfc ${back ? "back" : "front"} · ${key}`,
    DFC_ICON.cx,
    DFC_ICON.cy + DFC_ICON.r + 24,
    "#6b6b6b",
    18,
    "center",
  );
  return c;
}

function flipsideBadge(key: ColorKey, back: boolean): Canvas {
  const { c, ctx } = canvas();
  const s = shades(key);
  const fill = back ? s.box : s.body;
  fillRect(ctx, FLIPSIDE, fill, 40);
  strokeRect(ctx, FLIPSIDE, s.line, 8, 40);
  label(
    ctx,
    `flipside ${back ? "back" : "front"} · ${key}`,
    FLIPSIDE.x + FLIPSIDE.w - 30,
    FLIPSIDE.y + FLIPSIDE.h - 22,
    back ? s.line : s.box,
    20,
    "right",
  );
  return c;
}

// Showcase variant pieces, painted in the card's colours by the app.

function symbol(size: number, draw: (ctx: Context, n: number) => void): Canvas {
  const { c, ctx } = canvas(size, size);
  ctx.fillStyle = "#ffffff";
  ctx.strokeStyle = "#ffffff";
  draw(ctx, size);
  return c;
}

const showcaseShapes = {
  sword: (ctx: Context, n: number) => {
    ctx.beginPath();
    ctx.moveTo(n * 0.5, n * 0.06);
    ctx.lineTo(n * 0.6, n * 0.62);
    ctx.lineTo(n * 0.4, n * 0.62);
    ctx.closePath();
    ctx.fill();
    ctx.fillRect(n * 0.22, n * 0.62, n * 0.56, n * 0.08);
    ctx.fillRect(n * 0.45, n * 0.7, n * 0.1, n * 0.24);
  },
  shield: (ctx: Context, n: number) => {
    ctx.beginPath();
    ctx.moveTo(n * 0.15, n * 0.12);
    ctx.lineTo(n * 0.85, n * 0.12);
    ctx.lineTo(n * 0.85, n * 0.5);
    ctx.lineTo(n * 0.5, n * 0.92);
    ctx.lineTo(n * 0.15, n * 0.5);
    ctx.closePath();
    ctx.fill();
  },
  gem: (ctx: Context, n: number) => {
    ctx.beginPath();
    ctx.moveTo(n * 0.5, n * 0.06);
    ctx.lineTo(n * 0.94, n * 0.5);
    ctx.lineTo(n * 0.5, n * 0.94);
    ctx.lineTo(n * 0.06, n * 0.5);
    ctx.closePath();
    ctx.fill();
  },
  dot: (ctx: Context, n: number) => {
    ctx.beginPath();
    ctx.arc(n / 2, n / 2, n * 0.42, 0, Math.PI * 2);
    ctx.fill();
  },
};

function dashBar(): Canvas {
  const { c, ctx } = canvas(12, 150);
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, 12, 150);
  return c;
}

// ---------------------------------------------------------------------------
// Masks: white where a mask covers, clear elsewhere.

function mask(draw: (ctx: Context) => void): Canvas {
  const { c, ctx } = canvas();
  ctx.fillStyle = "#ffffff";
  ctx.strokeStyle = "#ffffff";
  draw(ctx);
  return c;
}

const cover = (ctx: Context, r: Rect, radius = 0) => {
  fillRect(ctx, r, "#ffffff", radius);
};

const uncover = (ctx: Context, r: Rect, radius = 0) => {
  clearRect(ctx, r, radius);
};

/** The coloured body around the bars, boxes and art: what a pinline colour paints. */
function pinlinesMask(holes: readonly Rect[], art: Rect): Canvas {
  return mask((ctx) => {
    cover(ctx, BODY, 40);
    for (const r of holes) {
      uncover(ctx, r, 22);
    }
    uncover(ctx, art);
  });
}

function shapesMask(shapes: readonly Rect[], radius = 22): Canvas {
  return mask((ctx) => {
    for (const r of shapes) {
      cover(ctx, r, radius);
    }
  });
}

/** The black ring, less the collector strip under the body. */
function borderMask(full: boolean): Canvas {
  return mask((ctx) => {
    ctx.fillRect(0, 0, W, H);
    uncover(ctx, BODY, 40);
    if (!full) {
      uncover(ctx, rect(BODY.x, BODY.y + BODY.h, BODY.w, H - BODY.y - BODY.h));
    }
  });
}

/** The black ring alone. One function, so a writer that draws each `draw` once draws it once. */
function borderOnly(): Canvas {
  return borderMask(false);
}

/** What "No Border" keeps: the body, so the ring is cut away. */
function noBorderMask(): Canvas {
  return shapesMask([BODY], 40);
}

/** What a legendary card keeps of its frame: all but the top the crown replaces. */
function legendaryMask(): Canvas {
  return mask((ctx) => {
    ctx.fillRect(0, 0, W, H);
    uncover(ctx, rect(BODY.x, BODY.y, BODY.w, REG.title.y - BODY.y));
  });
}

/** A storybook page's mask, fading in across its middle. */
function fadeRight(page: Rect): Canvas {
  return mask((ctx) => {
    const grad = ctx.createLinearGradient(page.x, 0, page.x + page.w, 0);
    grad.addColorStop(0.45, "rgba(255, 255, 255, 0)");
    grad.addColorStop(0.55, "rgba(255, 255, 255, 1)");
    ctx.fillStyle = grad;
    ctx.fill(roundRectPath(page, 18));
  });
}

/**
 * The frame's gallery preview, 600 × 816: a white legendary card with a nickname, built from the
 * same pieces Card Anvil would draw, without text.
 */
function previewImage(): Canvas {
  const sheet = canvas();
  sheet.ctx.drawImage(regularFrame("w", "base", "base"), 0, 0);
  // The bar Card Anvil draws behind a crown, over the top the crown replaces.
  sheet.ctx.fillStyle = BORDER;
  sheet.ctx.fillRect(220, 200, 2815, 160);
  sheet.ctx.drawImage(
    crown("w", { nickname: true }),
    CROWN_NICKNAME.x,
    CROWN_NICKNAME.y,
  );
  sheet.ctx.drawImage(ptPlate("w"), 2429, 3826);
  const { c, ctx } = canvas(600, 816);
  ctx.drawImage(sheet.c, 0, 0, 600, 816);
  return c;
}

// ---------------------------------------------------------------------------
// What gets drawn where

/** An image of the example frame, and how to draw it. */
export interface ArtImage {
  /** Its path in the frame's folder, such as `base/w.png`. */
  readonly file: string;
  /**
   * The folder whose barrel (`index.ts`) exports it as `key`, or null for one a layout imports
   * by name.
   */
  readonly barrel: string | null;
  readonly key: string;
  /** Keep every colour: for an image whose in-between shades are the point, such as a fade. */
  readonly exact: boolean;
  /** Draws it. Images that are the same picture share one, so it need only be drawn once. */
  readonly draw: () => Canvas;
}

/** Every image of the example, in the order its barrels list them. */
export function exampleArt(): readonly ArtImage[] {
  const images: ArtImage[] = [];
  const save = (
    folder: string,
    key: string,
    draw: () => Canvas,
    exact = false,
  ) => {
    images.push({
      file: `${folder}/${key}.png`,
      barrel: folder,
      key,
      exact,
      draw,
    });
  };
  const saveLoose = (
    folder: string,
    file: string,
    draw: () => Canvas,
    exact = false,
  ) => {
    images.push({
      file: folder === "" ? file : `${folder}/${file}`,
      barrel: null,
      key: file.replace(/\.png$/, ""),
      exact,
      draw,
    });
  };

  // Regular: base, land, nyx, the transform back, and their masks.
  for (const key of ALL_C2) {
    save("base", key, () => regularFrame(key, "base", "base"));
  }
  for (const key of [...WUBRGM, "l" as const]) {
    save("regular/land", key, () => regularFrame(key, "land", "land"));
  }
  // A nyx vehicle draws `nyx.a`, so there is no `v`.
  for (const key of NO_VEHICLE) {
    save("regular/nyx", key, () => regularFrame(key, "nyx", "nyx"));
  }
  for (const key of ALL_C2) {
    save("regular/back", key, () => regularFrame(key, "back", "back"));
  }
  const regularMasks: Record<string, () => Canvas> = {
    pinlines: () => pinlinesMask([REG.title, REG.type, REG.text], REG.art),
    rules: () => shapesMask([REG.text], 10),
    titleAndType: () => shapesMask([REG.title, REG.type]),
    title: () => shapesMask([REG.title]),
    type: () => shapesMask([REG.type]),
    border: borderOnly,
    borderFull: () => borderMask(true),
    noBorder: noBorderMask,
    legendary: legendaryMask,
  };
  for (const [key, draw] of Object.entries(regularMasks)) {
    save("regular/masks", key, draw);
  }
  // The composited front face of a transforming modal DFC: which half of the sheet each frame
  // keeps, and that face's own crown and border cutouts.
  save("regular/compositeMasks", "topHalf", () =>
    shapesMask([rect(0, 0, W, HALF_Y)], 0),
  );
  save("regular/compositeMasks", "bottomHalf", () =>
    shapesMask([rect(0, HALF_Y, W, H - HALF_Y)], 0),
  );
  save("regular/compositeMasks", "legendaryTransform", legendaryMask);
  save("regular/compositeMasks", "noBorderTransform", noBorderMask);

  // Pieces placed by the layout's render config.
  for (const key of ALL) {
    save("pt", key, () => ptPlate(key));
  }
  for (const key of NO_VEHICLE) {
    save("crown/base", key, () => crown(key));
    save("crown/ub", key, () => crown(key, { ub: true }));
    save("crown/nickname", key, () => crown(key, { nickname: true }));
    save("crown/nicknameUb", key, () =>
      crown(key, { nickname: true, ub: true }),
    );
    save("nickname", key, () => nicknameBanner(key, NICKNAME, "nickname"));
    save("crown/nyxInsert", key, () => nyxInsert(key, false));
    save("crown/nyxInsertUb", key, () => nyxInsert(key, true));
  }
  // Keyed by the frame's own color, so a vehicle token has one too.
  for (const key of ALL) {
    save("regular/tokenTitle", key, () => tokenTitle(key));
  }
  saveLoose("misc", "black.png", () => {
    const black = canvas(1, 1);
    black.ctx.fillStyle = BORDER;
    black.ctx.fillRect(0, 0, 1, 1);
    return black.c;
  });
  saveLoose("misc", "fullBorder.png", () =>
    mask((ctx) => {
      ctx.fillStyle = BORDER;
      ctx.fillRect(0, 0, W, H);
      uncover(ctx, BODY, 40);
    }),
  );
  saveLoose("misc", "sectionDivider.png", () =>
    divider(1000, 14, "section divider"),
  );

  // Transform and modal DFC marks.
  for (const [name, glyph] of Object.entries(DFC_GLYPHS)) {
    save("dfc/front", name, () => dfcIcon(name, glyph, false));
    save("dfc/back", name, () => dfcIcon(name, glyph, true));
  }
  saveLoose("dfc", "dfcIcon.png", () => dfcIcon("dfcIcon", "arrows", false));
  saveLoose("dfc", "lessonIcon.png", () => dfcIcon("lesson", "book", false));
  for (const key of ALL) {
    save("dfc/modalFront", key, () => dfcColorIcon(key, false));
    save("dfc/modalBack", key, () => dfcColorIcon(key, true));
  }
  for (const key of NO_VEHICLE) {
    save("dfc/flipsideFront", key, () => flipsideBadge(key, false));
    save("dfc/flipsideBack", key, () => flipsideBadge(key, true));
  }

  // Planeswalkers.
  const pwKeys: readonly ColorKey[] = [
    "w",
    "u",
    "b",
    "r",
    "g",
    "m",
    "a",
    "c",
    "c2",
  ];
  for (const key of pwKeys) {
    save("planeswalker/base", key, () =>
      planeswalkerFrame(key, PW, "planeswalker"),
    );
    // `tall` takes the frame colors only: there is no tall hybrid wash.
    if (key !== "c2") {
      save("planeswalker/tall", key, () =>
        planeswalkerFrame(key, PW_TALL, "planeswalker tall"),
      );
    }
  }
  for (const key of NO_VEHICLE) {
    save("planeswalker/nickname", key, () =>
      nicknameBanner(key, NICKNAME, "pw nickname"),
    );
  }
  for (const kind of ["plus", "minus", "zero"] as const) {
    saveLoose("planeswalker", `${kind}.png`, () => loyaltyBadge(kind));
  }
  saveLoose("planeswalker", "startingLoyalty.png", startingLoyalty);
  saveLoose("planeswalker", "separator.png", () =>
    divider(2406, 61, "loyalty separator"),
  );
  for (const [name, g] of [
    ["masks", PW],
    ["tallMasks", PW_TALL],
  ] as const) {
    save(`planeswalker/${name}`, "pinlines", () =>
      pinlinesMask([g.title, g.type], g.art),
    );
    save(`planeswalker/${name}`, "titleAndType", () =>
      shapesMask([g.title, g.type]),
    );
    save(`planeswalker/${name}`, "title", () => shapesMask([g.title]));
    save(`planeswalker/${name}`, "type", () => shapesMask([g.type]));
    save(`planeswalker/${name}`, "border", borderOnly);
    save(`planeswalker/${name}`, "noBorder", noBorderMask);
  }
  save("planeswalker/abilityMasks", "regular", () =>
    shapesMask([PW.abilities], 12),
  );
  save("planeswalker/abilityMasks", "tall", () =>
    shapesMask([PW_TALL.abilities], 12),
  );
  save("planeswalker/colorlessNicknameMasks", "regular", () =>
    shapesMask([NICKNAME], 0),
  );
  save("planeswalker/colorlessNicknameMasks", "tall", () =>
    shapesMask([NICKNAME], 0),
  );

  // Sagas.
  for (const key of NO_VEHICLE) {
    save("saga/base", key, () => columnFrame(key, SAGA, "base", "saga"));
    save("saga/creature", key, () =>
      columnFrame(key, SAGA_CREATURE, "base", "saga creature"),
    );
    save("saga/banner", key, () => sagaBanner(key, false));
    save("saga/bannerTransform", key, () => sagaBanner(key, true));
    save("saga/creatureBanner", key, () =>
      sagaBanner(key, false, SAGA_CREATURE_BANNER_H),
    );
    save("saga/creatureBannerTransform", key, () =>
      sagaBanner(key, true, SAGA_CREATURE_BANNER_H),
    );
  }
  for (const key of WUBRGM) {
    save("saga/nyx", key, () => columnFrame(key, SAGA, "nyx", "saga nyx"));
  }
  for (const folder of ["bannerMasks", "bannerTransformMasks"]) {
    save(`saga/${folder}`, "right", () => sagaBannerMask("right"));
    save(`saga/${folder}`, "stripe", () => sagaBannerMask("stripe"));
  }
  for (const folder of [
    "creatureBannerMasks",
    "creatureBannerTransformMasks",
  ]) {
    const h = SAGA_CREATURE_BANNER_H;
    save(`saga/${folder}`, "right", () => sagaBannerMask("right", h));
    save(`saga/${folder}`, "stripe", () => sagaBannerMask("stripe", h));
  }
  saveLoose("saga", "badge.png", sagaBadge);
  saveLoose("saga", "divider.png", () => divider(769, 43, "saga divider"));
  for (const [name, g] of [
    ["masks", SAGA],
    ["creatureMasks", SAGA_CREATURE],
  ] as const) {
    const holes = [
      g.title,
      g.column,
      g.type,
      ...(g.keyword ? [g.keyword] : []),
    ];
    save(`saga/${name}`, "pinlines", () => pinlinesMask(holes, g.art));
    save(`saga/${name}`, "rules", () =>
      shapesMask([g.column, ...(g.keyword ? [g.keyword] : [])], 10),
    );
    save(`saga/${name}`, "titleAndType", () => shapesMask([g.title, g.type]));
    save(`saga/${name}`, "border", borderOnly);
    save(`saga/${name}`, "noBorder", noBorderMask);
    save(`saga/${name}`, "legendary", legendaryMask);
    const keyword = g.keyword;
    if (keyword) {
      save(`saga/${name}`, "keyword", () => shapesMask([keyword], 10));
    }
  }

  // Classes and Cases.
  for (const key of NO_VEHICLE) {
    save("sectioned/base", key, () =>
      columnFrame(key, SECTIONED, "base", "sectioned"),
    );
  }
  save("sectioned/masks", "pinlines", () =>
    pinlinesMask(
      [SECTIONED.title, SECTIONED.column, SECTIONED.type],
      SECTIONED.art,
    ),
  );
  save("sectioned/masks", "rules", () => shapesMask([SECTIONED.column], 10));
  save("sectioned/masks", "titleAndType", () =>
    shapesMask([SECTIONED.title, SECTIONED.type]),
  );
  save("sectioned/masks", "border", borderOnly);
  save("sectioned/masks", "legendary", legendaryMask);

  // The storybook Adventure.
  const book = STORYBOOK;
  for (const key of NO_VEHICLE) {
    save("storybook/base", key, () => storybookFrame(key));
  }
  save("storybook/masks", "rules", () => shapesMask([book.rightPage], 18));
  save("storybook/masks", "rulesRight", () => fadeRight(book.rightPage), true);
  save("storybook/masks", "adventureRules", () =>
    shapesMask([book.leftPage], 18),
  );
  save(
    "storybook/masks",
    "adventureRulesRight",
    () => fadeRight(book.leftPage),
    true,
  );
  save("storybook/masks", "wings", () => shapesMask(book.wings, 16));
  save("storybook/masks", "titleAndType", () =>
    shapesMask([book.title, book.type]),
  );
  save("storybook/masks", "title", () => shapesMask([book.title]));
  save("storybook/masks", "type", () => shapesMask([book.type]));
  save("storybook/masks", "border", borderOnly);
  save("storybook/masks", "noBorder", noBorderMask);
  save("storybook/masks", "legendary", legendaryMask);

  // Station cards: the regular frame, with a badge for each threshold.
  for (const key of ALL) {
    save("station/badges", key, () => stationBadge(key));
  }

  // The textless variant, and its creature frame with the P/T plate baked in.
  for (const key of ALL) {
    save("textless/base", key, () => textlessFrame(key, false));
    save("textless/creature", key, () => textlessFrame(key, true));
  }
  for (const [name, g] of [
    ["masks", TEXTLESS],
    ["creatureMasks", TEXTLESS_CREATURE],
  ] as const) {
    save(`textless/${name}`, "pinlines", () =>
      pinlinesMask([g.title, g.type], g.art),
    );
    save(`textless/${name}`, "titleAndType", () =>
      shapesMask([g.title, g.type]),
    );
    save(`textless/${name}`, "border", borderOnly);
    save(`textless/${name}`, "noBorder", noBorderMask);
  }

  // The turned layouts: a frame of each colour, its chrome turned to read.
  for (const [name, draw] of [
    ["battle", battleFrame],
    ["split", splitFrame],
    ["aftermath", aftermathFrame],
    ["flip", flipFrame],
  ] as const) {
    for (const key of ALL) {
      save(`turned/${name}`, key, () => draw(key));
    }
  }
  save("turned/masks", "border", borderOnly);
  save("turned/masks", "noBorder", noBorderMask);

  // The floating showcase: one image for every colour, the band alone.
  saveLoose("showcase", "band.png", showcaseBand);
  save("showcase/bandMasks", "border", () => shapesMask([SHOWCASE_BAND], 0));
  save("showcase/bandMasks", "noBorder", () =>
    shapesMask([rect(0, 0, W, SHOWCASE_BAND.y)], 0),
  );

  // The showcase variant.
  saveLoose("showcase", "power.png", () => symbol(120, showcaseShapes.sword));
  saveLoose("showcase", "toughness.png", () =>
    symbol(120, showcaseShapes.shield),
  );
  saveLoose("showcase", "gem.png", () => symbol(110, showcaseShapes.gem));
  saveLoose("showcase", "dashDot.png", () => symbol(64, showcaseShapes.dot));
  saveLoose("showcase", "dashBar.png", dashBar);
  saveLoose("showcase", "extendedOverlay.png", () =>
    mask((ctx) => {
      ctx.fillStyle = "#c9a332";
      ctx.fillRect(BODY.x, EXTENDED_ART.y - 6, BODY.w, 12);
      ctx.fillRect(BODY.x, EXTENDED_ART.y + EXTENDED_ART.h - 6, BODY.w, 12);
    }),
  );
  saveLoose("showcase", "extended.png", () =>
    mask((ctx) => {
      ctx.fillRect(0, 0, W, H);
      uncover(ctx, EXTENDED_ART);
    }),
  );
  // Where the showcase rules may run: the text box, less a corner kept clear for the P/T
  // symbols.
  saveLoose("showcase", "rulesShape.png", () =>
    mask((ctx) => {
      cover(ctx, rect(390, 2766, 2471, 1180));
      uncover(ctx, rect(2300, 3780, 700, 200), 40);
    }),
  );

  saveLoose("", "preview.png", previewImage, true);
  return images;
}
