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

const INDEX = `import * as base from "./base";
import preview from "./preview.png";

export const fixtureFrame = {
  name: "Fixture",
  description: "A fixture frame for the studio server tests.",
  previewImage: preview,
  tags: ["Custom"],
  config: {
    layouts: {
      normal: {
        boxes: {
          art: { x: 144, y: 144, width: 2976, height: 2172 },
          mana: { x: 2600, y: 2446, width: 500, height: 180, fontSize: 82 },
          title: { x: 400, y: 2446, width: 2100, height: 180, fontSize: 82 },
          type: { x: 400, y: 2700, width: 2100, height: 150, fontSize: 64 },
          setSymbol: { x: 2700, y: 2700, width: 300, height: 150 },
        },
        frameAssets: { base },
      },
    },
  },
};
`;

// A 1×1 PNG.
const PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
  "base64",
);

beforeEach(async () => {
  root = await mkdtemp(path.join(tmpdir(), "frame-kit-server-"));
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
  await writeFile(path.join(dir, "index.ts"), INDEX);
  await writeFile(path.join(dir, "preview.png"), PNG);
  await writeFile(path.join(dir, "base", "w.png"), PNG);
  await writeFile(
    path.join(dir, "base", "index.ts"),
    `export { default as w } from "./w.png";\n`,
  );
  await writeFile(path.join(root, "drop.png"), PNG);
  await writeFile(path.join(root, "Old Style.woff2"), "not really a font");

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
}, 60_000);

afterEach(async () => {
  await new Promise((resolve) => server?.close(resolve));
  await studio?.close();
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

const frameJson = async () => {
  const res = await fetch(`${base}/api/frame?frame=fixture`);
  return (await res.json()) as { frame: Record<string, unknown> };
};

describe("the studio's write routes", { timeout: 60_000 }, () => {
  it("adds and removes properties", async () => {
    const title = ["config", "layouts", "normal", "boxes", "title"];
    expect(
      await post("/api/change", {
        frame: "fixture",
        change: { op: "insert", path: [...title, "color"], value: "#ffffff" },
      }),
    ).toMatchObject({ status: 200 });
    expect(JSON.stringify((await frameJson()).frame)).toContain(
      '"color":"#ffffff"',
    );

    expect(
      await post("/api/change", {
        frame: "fixture",
        change: { op: "remove", path: [...title, "fontSize"] },
      }),
    ).toMatchObject({ status: 200 });
    expect(await readFile(path.join(dir, "index.ts"), "utf8")).toContain(
      `title: { x: 400, y: 2446, width: 2100, height: 180, color: "#ffffff" },`,
    );

    expect(
      await post("/api/change", {
        frame: "fixture",
        change: { op: "insert", path: [...title, "x"], value: 1 },
      }),
    ).toMatchObject({ status: 409, body: { code: "exists" } });
  });

  it("adds art to a barrel, and replaces art in place", async () => {
    const added = await post("/api/assets/put", {
      frame: "fixture",
      path: ["config", "layouts", "normal", "frameAssets", "base", "u"],
      from: path.join(root, "drop.png"),
    });
    expect(added).toMatchObject({ status: 200, body: { kind: "barrel" } });
    expect(await readFile(path.join(dir, "base", "index.ts"), "utf8")).toBe(
      `export { default as w } from "./w.png";\nexport { default as u } from "./u.png";\n`,
    );
    const frame = (await frameJson()).frame as {
      config: {
        layouts: { normal: { frameAssets: { base: Record<string, string> } } };
      };
    };
    expect(Object.keys(frame.config.layouts.normal.frameAssets.base)).toEqual(
      expect.arrayContaining(["w", "u"]),
    );

    const before = (await frameJson()).frame.previewImage;
    // Long enough for the copy's modification time to differ from the original's.
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(
      await post("/api/assets/put", {
        frame: "fixture",
        path: ["previewImage"],
        from: path.join(root, "drop.png"),
      }),
    ).toMatchObject({ status: 200, body: { kind: "replace" } });
    // Same file, new version: the window reloads the image.
    const after = (await frameJson()).frame.previewImage;
    expect(after).toMatch(/&v=/);
    expect(after).not.toBe(before);
  });

  it("adds a font, importing its file", async () => {
    expect(
      await post("/api/fonts/add", {
        frame: "fixture",
        from: path.join(root, "Old Style.woff2"),
        family: "Old Style",
      }),
    ).toMatchObject({
      status: 200,
      body: { file: "frames/fixture/fonts/Old Style.woff2" },
    });
    const text = await readFile(path.join(dir, "index.ts"), "utf8");
    expect(text).toContain(`import oldStyle from "./fonts/Old Style.woff2";`);
    expect(text).toContain(
      `fonts: [\n    {\n      family: "Old Style",\n      src: oldStyle,`,
    );
  });

  it("changes the meta file, but not how the frame is found", async () => {
    expect(
      await post("/api/meta", {
        frame: "fixture",
        changes: { private: true, license: "CC-BY-4.0" },
      }),
    ).toMatchObject({ status: 200 });
    expect(
      JSON.parse(await readFile(path.join(dir, "frame.meta.json"), "utf8")),
    ).toMatchObject({
      private: true,
      license: "CC-BY-4.0",
      id: "com.example.fixture",
    });
    expect(
      await post("/api/meta", {
        frame: "fixture",
        changes: { id: "com.example.other" },
      }),
    ).toMatchObject({ status: 409, body: { code: "fixed" } });
    expect(
      await post("/api/meta", { frame: "fixture", changes: { license: "" } }),
    ).toMatchObject({ status: 400, body: { code: "invalid" } });
  });

  it("serves the frame schema", async () => {
    const res = await fetch(`${base}/api/schema`);
    const schema = (await res.json()) as {
      properties: Record<string, unknown>;
      $defs: Record<string, unknown>;
    };
    expect(Object.keys(schema.properties)).toEqual(
      expect.arrayContaining(["name", "fonts", "config"]),
    );
    // Shared parts by reference: the layouts' config is one definition.
    expect(Object.keys(schema.$defs).length).toBeGreaterThan(10);
  });
});
