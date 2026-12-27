import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { EventStream, type Studio, openStudio } from "./server.js";

let root: string;
let dir: string;
let studio: Studio | undefined;
let server: Server | undefined;
let base: string;

/** Shaped like a real frame: one config handed to several layouts, and box sets spread from one. */
const INDEX = `import * as base from "./base";
import { boxes, transformBoxes } from "./boxes";
import preview from "./preview.png";

const ptImage = { x: 2415, y: 3835 };

const regular = {
  boxes: { ...boxes, ptImage },
  frameAssets: { base },
};

const transform = {
  ...regular,
  boxes: { ...transformBoxes, ptImage },
};

const modalDfc = {
  ...regular,
  backFrameAssets: { base },
  backBoxes: { ...boxes, ptImage },
};

export const fixtureFrame = {
  name: "Fixture",
  description: "A fixture frame for forking a shared value.",
  previewImage: preview,
  tags: ["Custom"],
  config: {
    layouts: {
      normal: regular,
      token: regular,
      transform,
      modal_dfc: modalDfc,
      meld: { ...regular, boxes: { ...boxes, ...transformBoxes } },
    },
  },
};
`;

const BOXES = `export const boxes = {
  art: { x: 374, y: 599, width: 2516, height: 1867 },
  title: { x: 389, y: 378, width: 2300, height: 172, fontSize: 117 },
  type: { x: 400, y: 2559, width: 2240, height: 144, fontSize: 99 },
  mana: { x: 370, y: 362, width: 2531, height: 177, fontSize: 55 },
  setSymbol: { x: 2559, y: 2540, width: 300, height: 172 },
};

export const transformBoxes = {
  ...boxes,
  title: { x: 620, y: 378, width: 2077, height: 172, fontSize: 117 },
};
`;

/** Strict, as a frames repository's is: a fork's reads are written for these types. */
const TSCONFIG = JSON.stringify({
  compilerOptions: {
    strict: true,
    noEmit: true,
    target: "ESNext",
    module: "ESNext",
    moduleResolution: "bundler",
  },
  include: ["frames"],
});

// A 1×1 PNG.
const PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
  "base64",
);

beforeEach(async () => {
  root = await mkdtemp(path.join(tmpdir(), "frame-kit-fork-"));
  dir = path.join(root, "frames", "fixture");
  await mkdir(path.join(dir, "base"), { recursive: true });
  await writeFile(
    path.join(dir, "frame.meta.json"),
    `${JSON.stringify(
      {
        id: "com.example.fixture",
        export: "fixtureFrame",
        author: { name: "Jane" },
        license: "MIT",
      },
      null,
      2,
    )}\n`,
  );
  await writeFile(path.join(root, "tsconfig.json"), TSCONFIG);
  await writeFile(path.join(dir, "index.ts"), INDEX);
  await writeFile(path.join(dir, "boxes.ts"), BOXES);
  await writeFile(path.join(dir, "preview.png"), PNG);
  await writeFile(path.join(dir, "base", "w.png"), PNG);
  await writeFile(
    path.join(dir, "base", "index.ts"),
    `export { default as w } from "./w.png";\n`,
  );
  await open();
}, 60_000);

/** Opens the studio on the fixture, and serves it. */
async function open(): Promise<void> {
  const opened = await openStudio({ root, events: new EventStream() });
  studio = opened;
  server = createServer((req, res) => {
    void opened
      .handle(req, res, new URL(req.url ?? "/", "http://localhost"))
      .then((handled) => {
        if (!handled) {
          res.writeHead(404).end();
        }
      });
  });
  await new Promise<void>((resolve) => server?.listen(0, "127.0.0.1", resolve));
  base = `http://127.0.0.1:${String((server.address() as AddressInfo).port)}`;
}

async function close(): Promise<void> {
  await new Promise((resolve) => server?.close(resolve));
  await studio?.close();
}

afterEach(async () => {
  await close();
  await rm(root, { recursive: true, force: true });
});

const post = async (route: string, body: unknown) => {
  const res = await fetch(`${base}${route}`, {
    method: "POST",
    body: JSON.stringify(body),
  });
  return {
    status: res.status,
    body: (await res.json()) as Record<string, unknown>,
  };
};

type Layouts = Record<
  string,
  {
    boxes: Record<string, Record<string, unknown>>;
    backBoxes?: Record<string, Record<string, unknown>>;
  }
>;

const layouts = async (): Promise<Layouts> => {
  const res = await fetch(`${base}/api/frame?frame=fixture`);
  const body = (await res.json()) as {
    frame: { config: { layouts: Layouts } };
    problems: unknown[];
  };
  expect(body.problems).toEqual([]);
  return body.frame.config.layouts;
};

const boxes = (layout: string) => ["config", "layouts", layout, "boxes"];

describe("forking a shared value", { timeout: 60_000 }, () => {
  it("is what the edit route asks for first", async () => {
    const edit = await post("/api/edit", {
      frame: "fixture",
      edits: [{ path: [...boxes("token"), "title", "x"], value: 500 }],
    });
    expect(edit).toMatchObject({ status: 409, body: { code: "shared" } });
  });

  it("gives one layout a field the others don't get", async () => {
    const result = await post("/api/fork", {
      frame: "fixture",
      edits: [
        { path: [...boxes("token"), "title", "textAlign"], value: "center" },
      ],
    });
    expect(result).toMatchObject({
      status: 200,
      body: { at: [["config", "layouts"]] },
    });

    const after = await layouts();
    expect(after.token?.boxes.title).toMatchObject({
      x: 389,
      textAlign: "center",
    });
    expect(after.normal?.boxes.title?.textAlign).toBeUndefined();
    expect(after.modal_dfc?.boxes.title?.textAlign).toBeUndefined();

    const index = await readFile(path.join(dir, "index.ts"), "utf8");
    expect(index).toContain("token: {\n        ...regular,\n");
    expect(index).toContain("...regular.boxes,");
    // Every read is there, so none is optional: a type-aware linter would refuse `?.`.
    expect(index).toContain(
      '...regular.boxes.title,\n            textAlign: "center",',
    );
    // The shared literal itself is untouched.
    expect(await readFile(path.join(dir, "boxes.ts"), "utf8")).toBe(BOXES);
  });

  it("lets a variant that spreads the frame's config follow", async () => {
    const file = path.join(dir, "index.ts");
    const [before = "", rest = ""] = INDEX.split("  config: {\n");
    const layoutsText = rest.slice(0, rest.indexOf("\n  },\n};"));
    await writeFile(
      file,
      `${before.replace(
        "export const",
        `const config = {\n${layoutsText}\n};\n\nexport const`,
      )}  config,
  variants: {
    oversized: {
      name: "Fixture Oversized",
      previewImage: preview,
      config: { ...config, printSize: { widthMm: 88, heightMm: 126, dpi: 839 } },
    },
  },
};
`,
    );
    await close();
    await open();

    const result = await post("/api/fork", {
      frame: "fixture",
      edits: [{ path: [...boxes("token"), "title", "x"], value: 500 }],
    });
    expect(result).toMatchObject({ status: 200 });
    const after = await layouts();
    expect(after.token?.boxes.title?.x).toBe(500);
    expect(after.normal?.boxes.title?.x).toBe(389);
  });

  it("reads with ?. where the types say a value may be missing", async () => {
    await writeFile(
      path.join(dir, "index.ts"),
      INDEX.replace(
        "const regular = {",
        "const regular: {\n  boxes?: typeof boxes & { ptImage: typeof ptImage };\n  frameAssets: { base: typeof base };\n} = {",
      ),
    );
    await close();
    await open();
    expect(
      await post("/api/fork", {
        frame: "fixture",
        edits: [
          { path: [...boxes("token"), "title", "textAlign"], value: "center" },
        ],
      }),
    ).toMatchObject({ status: 200 });

    const index = await readFile(path.join(dir, "index.ts"), "utf8");
    expect(index).toContain("...regular.boxes,");
    expect(index).toContain("...regular.boxes?.title,");
  });

  it("moves one layout's box and leaves the rest", async () => {
    expect(
      await post("/api/fork", {
        frame: "fixture",
        edits: [
          { path: [...boxes("token"), "title", "x"], value: 500 },
          { path: [...boxes("token"), "title", "y"], value: 400 },
        ],
      }),
    ).toMatchObject({ status: 200 });

    const after = await layouts();
    expect(after.token?.boxes.title).toMatchObject({ x: 500, y: 400 });
    expect(after.normal?.boxes.title).toMatchObject({ x: 389, y: 378 });
    expect(after.modal_dfc?.backBoxes?.title).toMatchObject({ x: 389 });

    // A second edit to the forked box is an ordinary one now.
    expect(
      await post("/api/edit", {
        frame: "fixture",
        edits: [{ path: [...boxes("token"), "title", "x"], value: 510 }],
      }),
    ).toMatchObject({ status: 200 });
  });

  it("writes into an object only one box set reads, as deep as it can", async () => {
    expect(
      await post("/api/fork", {
        frame: "fixture",
        edits: [
          {
            path: ["config", "layouts", "modal_dfc", "backBoxes", "title", "x"],
            value: 450,
          },
        ],
      }),
    ).toMatchObject({
      status: 200,
      body: { at: [["config", "layouts", "modal_dfc", "backBoxes"]] },
    });

    const after = await layouts();
    expect(after.modal_dfc?.backBoxes?.title).toMatchObject({ x: 450, y: 378 });
    expect(after.modal_dfc?.boxes.title).toMatchObject({ x: 389 });

    const index = await readFile(path.join(dir, "index.ts"), "utf8");
    expect(index).toContain("    ...boxes.title,\n    x: 450,\n");
  });

  it("asks before adding a field to a box other layouts read, when told to", async () => {
    const change = {
      op: "insert",
      path: [...boxes("token"), "title", "textAlign"],
      value: "center",
    };
    const asked = await post("/api/change", {
      frame: "fixture",
      change,
      checkShared: true,
    });
    expect(asked).toMatchObject({ status: 409, body: { code: "shared" } });
    const shared = (asked.body.shared as { layout: string }[]).map(
      (impact) => impact.layout,
    );
    expect(shared).toEqual(expect.arrayContaining(["normal", "modal_dfc"]));
    expect(shared).not.toContain("transform");

    // Transform's title is its own, but for the meld layout's last spread.
    const transform = await post("/api/change", {
      frame: "fixture",
      change: {
        op: "insert",
        path: [...boxes("transform"), "title", "textAlign"],
        value: "center",
      },
      checkShared: true,
    });
    expect(
      (transform.body.shared as { layout: string }[]).map(
        (impact) => impact.layout,
      ),
    ).toEqual(["meld"]);

    // Once forked, the token's title is its own, and is added to without asking.
    expect(
      await post("/api/fork", {
        frame: "fixture",
        edits: [{ path: [...boxes("token"), "title", "x"], value: 500 }],
      }),
    ).toMatchObject({ status: 200 });
    expect(
      await post("/api/change", {
        frame: "fixture",
        change,
        checkShared: true,
      }),
    ).toMatchObject({ status: 200 });
    expect((await layouts()).normal?.boxes.title?.textAlign).toBeUndefined();
  });

  it("refuses, and writes nothing, when it can't tell where a value comes from", async () => {
    const before = await readFile(path.join(dir, "index.ts"), "utf8");
    const result = await post("/api/fork", {
      frame: "fixture",
      edits: [{ path: [...boxes("meld"), "type", "x"], value: 10 }],
    });
    expect(result).toMatchObject({
      status: 409,
      body: { code: "ambiguous-spread" },
    });
    expect(await readFile(path.join(dir, "index.ts"), "utf8")).toBe(before);
  });
});
