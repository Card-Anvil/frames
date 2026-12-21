import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { mkdir, mkdtemp, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";

import { afterEach, describe, expect, it } from "vitest";

import frameKitManifest from "../../../packages/frame-kit/package.json" with { type: "json" };
import {
  APP_API,
  APP_KIT,
  apiSupport,
  buildWindowKit,
  loadKit,
  parseApi,
  readInstalledKit,
} from "./kit.ts";

const FRAME_KIT = path.resolve(
  import.meta.dirname,
  "../../../packages/frame-kit",
);

const roots: string[] = [];
afterEach(async () => {
  await Promise.all(
    roots.splice(0).map((root) => rm(root, { recursive: true, force: true })),
  );
});

/** A repository whose node_modules holds `kit`: a manifest of its own, or frame-kit itself. */
async function repoWith(
  kit: { manifest: object } | "workspace",
): Promise<string> {
  const root = await mkdtemp(path.join(tmpdir(), "frame-studio-kit-test-"));
  roots.push(root);
  await writeFile(path.join(root, "package.json"), '{"type":"module"}');
  const scope = path.join(root, "node_modules/@cardanvil");
  await mkdir(scope, { recursive: true });
  if (kit === "workspace") {
    // As a pnpm workspace links it: frame-kit's own folder, its source and its dependencies.
    await symlink(FRAME_KIT, path.join(scope, "frame-kit"), "junction");
  } else {
    await mkdir(path.join(scope, "frame-kit"));
    await writeFile(
      path.join(scope, "frame-kit/package.json"),
      JSON.stringify(kit.manifest),
    );
  }
  return root;
}

// A 1×1 PNG.
const PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
  "base64",
);

/** One frame, as frame-kit's own studio tests write it. */
async function writeFixtureFrame(root: string): Promise<void> {
  const dir = path.join(root, "frames", "fixture");
  await mkdir(path.join(dir, "base"), { recursive: true });
  await writeFile(
    path.join(dir, "frame.meta.json"),
    JSON.stringify({
      id: "com.example.fixture",
      export: "fixtureFrame",
      author: { name: "Jane" },
      license: "MIT",
    }),
  );
  await writeFile(
    path.join(dir, "index.ts"),
    [
      'import * as base from "./base";',
      'import preview from "./preview.png";',
      "export const fixtureFrame = {",
      '  name: "Fixture",',
      '  description: "A fixture frame.",',
      "  previewImage: preview,",
      '  tags: ["Custom"],',
      "  config: { layouts: { normal: {",
      "    boxes: {",
      "      art: { x: 144, y: 144, width: 2976, height: 2172 },",
      "      mana: { x: 2600, y: 2446, width: 500, height: 180, fontSize: 82 },",
      "      title: { x: 400, y: 2446, width: 2100, height: 180, fontSize: 82 },",
      "      type: { x: 400, y: 2700, width: 2100, height: 150, fontSize: 64 },",
      "      setSymbol: { x: 2700, y: 2700, width: 300, height: 150 },",
      "    },",
      "    frameAssets: { base },",
      "  } } },",
      "};",
      "",
    ].join("\n"),
  );
  await writeFile(path.join(dir, "preview.png"), PNG);
  await writeFile(path.join(dir, "base", "w.png"), PNG);
  await writeFile(
    path.join(dir, "base", "index.ts"),
    'export { default as w } from "./w.png";\n',
  );
}

describe("the studio API", () => {
  it("reads major.minor, and nothing else", () => {
    expect(parseApi("1.4")).toEqual({ major: 1, minor: 4 });
    expect(parseApi("1")).toBeNull();
    expect(parseApi("1.4.0")).toBeNull();
    expect(parseApi(1.4)).toBeNull();
  });

  it("is built with frame-kit's own", () => {
    expect(APP_API.major).toBe(
      parseApi(frameKitManifest.frameStudio.api)?.major,
    );
  });

  it("works with its major from the minor it needs, and says which side is behind", () => {
    expect(apiSupport({ major: APP_API.major, minor: APP_API.minor })).toBe(
      "ok",
    );
    expect(apiSupport({ major: APP_API.major, minor: APP_API.minor + 5 })).toBe(
      "ok",
    );
    expect(apiSupport({ major: APP_API.major + 1, minor: 0 })).toBe(
      "app-behind",
    );
    expect(apiSupport({ major: APP_API.major - 1, minor: 99 })).toBe(
      "repo-behind",
    );
  });
});

describe("loadKit", () => {
  it("runs the app's own frame-kit for one from before the studio API", async () => {
    const root = await repoWith({ manifest: { version: "0.11.0" } });
    expect(await readInstalledKit(root)).toEqual({
      version: "0.11.0",
      api: null,
    });
    expect(await loadKit(root)).toBe(APP_KIT);
  });

  it("runs the app's own for one whose studio API it can't work with", async () => {
    const root = await repoWith({
      manifest: {
        version: "9.0.0",
        frameStudio: { api: `${String(APP_API.major + 1)}.0` },
      },
    });
    expect(await loadKit(root)).toBe(APP_KIT);
  });

  it("runs the repository's own frame-kit when it can, and builds it for the window", async () => {
    const root = await repoWith("workspace");
    const kit = await loadKit(root);
    try {
      expect(kit.state).toEqual({
        source: "repository",
        version: frameKitManifest.version,
        api: frameKitManifest.frameStudio.api,
      });
      // Loaded from the repository, not the app's bundle: other module instances.
      expect(kit.studio).not.toBe(APP_KIT.studio);
      expect(typeof kit.studio.openStudio).toBe("function");
      expect(typeof kit.packaging.startWatch).toBe("function");

      // And it opens the repository's frames, as the sidecar does.
      await writeFixtureFrame(root);
      const studio = await kit.studio.openStudio({
        root,
        events: new APP_KIT.studio.EventStream(),
      });
      const server = createServer((req, res) => {
        void studio
          .handle(req, res, new URL(req.url ?? "/", "http://localhost"))
          .then((handled) => {
            if (!handled) {
              res.writeHead(404).end();
            }
          });
      });
      try {
        await new Promise<void>((resolve) =>
          server.listen(0, "127.0.0.1", resolve),
        );
        const { port } = server.address() as AddressInfo;
        const { frames } = (await (
          await fetch(`http://127.0.0.1:${String(port)}/api/frames`)
        ).json()) as { frames: { slug: string; errors: number }[] };
        expect(frames).toEqual([
          expect.objectContaining({ slug: "fixture", errors: 0 }),
        ]);
      } finally {
        await new Promise((resolve) => server.close(resolve));
        await studio.close();
      }
    } finally {
      await kit.close();
    }

    const code = await buildWindowKit(root);
    // The window runs it from a blob, where nothing resolves a bare import: everything it
    // needs is inside, zod included.
    const kitModule = (await import(
      `data:text/javascript;base64,${Buffer.from(code).toString("base64")}`
    )) as {
      layout: Record<string, unknown>;
      root: Record<string, unknown>;
    };
    expect(typeof kitModule.layout.placementOrigin).toBe("function");
    expect(typeof kitModule.layout.selectFrameLayers).toBe("function");
    expect(kitModule.root.SectionColorsSchema).toBeDefined();
  }, 120_000);
});
