import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import type { ResolveContext } from "./resolvePath.js";
import { createSourceIndex } from "./sourceIndex.js";
import {
  type StructuralEdit,
  applyStructuralEdit,
  renderKey,
} from "./structural.js";
import { loadTypeScript } from "./ts.js";

let dir: string;
let ctx: ResolveContext;

const INDEX = `import type { Frame } from "@cardanvil/frame-kit";

import preview from "./preview.png";
import { boxes } from "./boxes";

export const testFrame = {
  name: "Test",
  description: "A test frame.",
  previewImage: preview,
  tags: ["Custom"],
  fonts: [],
  config: {
    layouts: {
      normal: {
        boxes,
        frameAssets: { base: { w: preview } },
      },
    },
  },
} as const satisfies Frame;
`;

const BOXES = `const defaults = { fontSize: 82 };

export const boxes = {
  art: { x: 144, y: 144, width: 2976, height: 2172 },
  title: {
    ...defaults,
    x: 400,
    y: 2446,
    width: 2100,
    height: 180,
  },
  type: { ...defaults, x: 400, y: 2700, width: 2100, height: 150, fontSize: 64 },
};
`;

/** The frame as the loader would read it. */
const frame = {
  name: "Test",
  description: "A test frame.",
  previewImage: "/preview.png",
  tags: ["Custom"],
  fonts: [],
  config: {
    layouts: {
      normal: {
        boxes: {
          art: { x: 144, y: 144, width: 2976, height: 2172 },
          title: { fontSize: 82, x: 400, y: 2446, width: 2100, height: 180 },
          type: { fontSize: 64, x: 400, y: 2700, width: 2100, height: 150 },
        },
        frameAssets: { base: { w: "/preview.png" } },
      },
    },
  },
};

const box = (...segments: string[]) => [
  "config",
  "layouts",
  "normal",
  "boxes",
  ...segments,
];

beforeEach(async () => {
  dir = await mkdtemp(path.join(tmpdir(), "frame-kit-structural-"));
  await writeFile(path.join(dir, "index.ts"), INDEX);
  await writeFile(path.join(dir, "boxes.ts"), BOXES);
  const api = await loadTypeScript();
  ctx = { api, index: createSourceIndex(api), root: dir };
});

afterEach(async () => {
  await rm(dir, { recursive: true, force: true });
});

const run = (edit: StructuralEdit) =>
  applyStructuralEdit({
    ctx,
    entryFile: path.join(dir, "index.ts"),
    exportName: "testFrame",
    frame,
    edit,
  });

const read = (file: string) => readFile(path.join(dir, file), "utf8");

describe("insert", () => {
  it("adds a property to a multi-line object, on its own line", async () => {
    const result = await run({
      op: "insert",
      path: box("title", "color"),
      value: "#ffffff",
    });
    expect(result.ok).toBe(true);
    expect(await read("boxes.ts")).toContain(
      `    height: 180,\n    color: "#ffffff",\n  },`,
    );
  });

  it("adds to a one-line object inline", async () => {
    await run({ op: "insert", path: box("art", "radius"), value: 12 });
    expect(await read("boxes.ts")).toContain(
      "art: { x: 144, y: 144, width: 2976, height: 2172, radius: 12 },",
    );
  });

  it("writes objects and files, importing each file once", async () => {
    const font = path.join(dir, "fonts", "Old Style-Bold.woff2");
    const result = await run({
      op: "insert",
      path: ["disabled"],
      value: false,
    });
    expect(result.ok).toBe(true);
    await run({
      op: "append",
      path: ["fonts"],
      value: { family: "Old Style", src: { $asset: font }, weight: "bold" },
    });
    const text = await read("index.ts");
    expect(text).toContain(
      `import { boxes } from "./boxes";\nimport oldStyleBold from "./fonts/Old Style-Bold.woff2";`,
    );
    expect(text).toContain(
      `  fonts: [\n    {\n      family: "Old Style",\n      src: oldStyleBold,\n      weight: "bold",\n    },\n  ],`,
    );
    expect(text).toContain(`  },\n  disabled: false,\n} as const`);
  });

  it("refuses a property that is already there, even through a spread", async () => {
    expect(
      await run({ op: "insert", path: box("title", "fontSize"), value: 1 }),
    ).toMatchObject({ ok: false, reason: "exists" });
    expect(
      await run({ op: "insert", path: box("title", "x"), value: 1 }),
    ).toMatchObject({ ok: false, reason: "exists" });
  });
});

describe("remove", () => {
  it("takes a property out with its line", async () => {
    await run({ op: "remove", path: box("title", "height") });
    expect(await read("boxes.ts")).toContain("    width: 2100,\n  },\n  type:");
  });

  it("takes a middle property out of a one-line object", async () => {
    await run({ op: "remove", path: box("art", "y") });
    expect(await read("boxes.ts")).toContain(
      "art: { x: 144, width: 2976, height: 2172 },",
    );
  });

  it("refuses what a spread supplies, and what a later spread overrides", async () => {
    expect(
      await run({ op: "remove", path: box("title", "fontSize") }),
    ).toMatchObject({ ok: false, reason: "absent" });
  });

  it("drops an import nothing uses any more", async () => {
    await run({
      op: "remove",
      path: ["config", "layouts", "normal", "frameAssets"],
    });
    // preview is still the preview image, so its import stays.
    expect(await read("index.ts")).toContain(
      `import preview from "./preview.png";`,
    );
    await run({ op: "remove", path: ["previewImage"] });
    expect(await read("index.ts")).not.toContain("import preview");
  });

  it("takes an element out of a list", async () => {
    await run({ op: "remove", path: ["tags", "0"] });
    expect(await read("index.ts")).toContain("  tags: [],");
  });
});

describe("asset", () => {
  it("points a property at a file, importing it and dropping the old import", async () => {
    const art = path.join(dir, "art", "new preview.png");
    expect(
      await run({ op: "asset", path: ["previewImage"], file: art }),
    ).toMatchObject({
      ok: true,
    });
    const text = await read("index.ts");
    expect(text).toContain(`  previewImage: newPreview,`);
    expect(text).toContain(`import newPreview from "./art/new preview.png";`);
    // Still used by frameAssets.base.w.
    expect(text).toContain(`import preview from "./preview.png";`);
  });
});

describe("renderKey", () => {
  it("quotes only what an identifier can't be", () => {
    expect(renderKey("fontSize")).toBe("fontSize");
    expect(renderKey("normal_planeswalker")).toBe("normal_planeswalker");
    expect(renderKey("font-size")).toBe('"font-size"');
  });
});
