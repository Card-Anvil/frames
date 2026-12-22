import { execFile } from "node:child_process";
import { mkdir, mkdtemp, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { promisify } from "node:util";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { FrameSchema, LayoutEnum } from "@cardanvil/frame-kit";
import {
  type LoadedFrame,
  validateFrames,
} from "@cardanvil/frame-kit/packaging";

import { repoFiles } from "../repo.ts";
import { unusedOptions } from "./coverage.ts";
import { standIn } from "./standIn.ts";
import {
  type ExampleFrame,
  exampleLayouts,
  loadTypeScript,
  writeExampleFrame,
} from "./writeExample.ts";

const FRAMES = path.resolve(import.meta.dirname, "../../../../..");
const APP = path.join(FRAMES, "apps/frame-studio");

const frameFor = (slug: string, keep?: ExampleFrame["keep"]): ExampleFrame => ({
  name: `Pick ${slug}`,
  description: "A frame made from some of the example.",
  id: `com.example.${slug}`,
  author: "Ada",
  license: "MIT",
  exportName: `${slug.replace(/-(\w)/g, (_, c: string) => c.toUpperCase())}Frame`,
  ...(keep === undefined ? { private: true } : { keep }),
});

/** Picks a new frame could be made from: each layout alone, and each variant with some. */
async function picks(): Promise<Map<string, ExampleFrame>> {
  const out = new Map<string, ExampleFrame>();
  for (const layout of await exampleLayouts()) {
    const slug = `only-${layout.replace(/_/g, "-")}`;
    out.set(
      slug,
      frameFor(slug, { layouts: new Set([layout]), variants: new Set() }),
    );
  }
  const variantPicks: [string, string[], string[]][] = [
    ["textless-normal", ["normal"], ["textless"]],
    ["showcase-flip", ["flip", "token"], ["showcase"]],
    ["both-variants", ["normal", "adventure"], ["textless", "showcase"]],
    // Neither variant has a saga of its own: both groups go, and the setting with them.
    ["saga-variants", ["saga"], ["textless", "showcase"]],
  ];
  for (const [slug, layouts, variants] of variantPicks) {
    out.set(
      slug,
      frameFor(slug, {
        layouts: new Set(layouts),
        variants: new Set(variants),
      }),
    );
  }
  return out;
}

let root = "";
let frames: LoadedFrame[] = [];
let problems = "";
let made = new Map<string, ExampleFrame>();

beforeAll(async () => {
  root = await mkdtemp(path.join(tmpdir(), "frame-studio-example-"));
  const files = repoFiles({
    dir: root,
    name: "Test",
    description: "",
    author: "Ada",
  });
  for (const [file, text] of Object.entries(files)) {
    const target = path.join(root, file);
    await mkdir(path.dirname(target), { recursive: true });
    await writeFile(target, text);
  }
  // As the repository's install would: frame-kit, and the Vite its tsconfig reads types from.
  await mkdir(path.join(root, "node_modules/@cardanvil"), { recursive: true });
  await symlink(
    path.join(FRAMES, "packages/frame-kit"),
    path.join(root, "node_modules/@cardanvil/frame-kit"),
    "junction",
  );
  for (const dependency of ["vite", "@types"]) {
    await symlink(
      path.join(APP, "node_modules", dependency),
      path.join(root, "node_modules", dependency),
      "junction",
    );
  }
  made = new Map([["example", frameFor("example")], ...(await picks())]);
  for (const [slug, frame] of made) {
    await writeExampleFrame(path.join(root, "frames", slug), frame, standIn);
  }
  const result = await validateFrames({ root });
  frames = result.frames;
  problems = result.reporter.toText();
}, 600_000);

afterAll(async () => {
  await rm(root, { recursive: true, force: true });
});

describe("the example", { timeout: 600_000 }, () => {
  it("passes frame-kit's checks, whole and in every pick", () => {
    expect(problems).not.toMatch(/error/i);
    expect(frames.map((frame) => frame.discovered.slug).sort()).toEqual(
      [...made.keys()].sort(),
    );
  });

  it("uses every layout and option frame-kit offers", () => {
    const example = frames.find((frame) => frame.discovered.slug === "example");
    expect(
      unusedOptions(FrameSchema, example?.plain, LayoutEnum.options),
    ).toEqual([]);
  });

  it("tells a frame what it leaves out", () => {
    // The check itself, on a frame that leaves almost everything out: were it to find no
    // fields, unions or keys to look for, the test above would pass on any frame.
    const only = frames.find((frame) => frame.discovered.slug === "only-saga");
    const problems = unusedOptions(
      FrameSchema,
      only?.plain,
      LayoutEnum.options,
    );
    expect(problems).toContain("missing layout: normal");
    expect(problems.some((p) => p.startsWith("unused field: "))).toBe(true);
    expect(problems.some((p) => p.startsWith("unused union option "))).toBe(
      true,
    );
    expect(problems.some((p) => /^unused keys .*w/.test(p))).toBe(true);
  });

  it("keeps the layouts picked, and only those", () => {
    const picked = frames.flatMap((frame) => {
      const keep = made.get(frame.discovered.slug)?.keep;
      return keep === undefined ? [] : [{ frame: frame.frame, keep }];
    });
    expect(picked).toHaveLength(made.size - 1);
    for (const { frame, keep } of picked) {
      expect(Object.keys(frame.config.layouts).sort()).toEqual(
        [...keep.layouts].sort(),
      );
      const variants = Object.keys(frame.config.alternateLayouts ?? {})
        .filter((variant) => variant !== "inset")
        .sort();
      expect(variants.filter((variant) => !keep.variants.has(variant))).toEqual(
        [],
      );
      // The setting offers the variants left, and goes when none is.
      const setting = frame.templateSettings?.frameVariant;
      expect(
        setting?.type === "select" ? setting.options.slice(1).sort() : [],
      ).toEqual(variants);
    }
  });

  it("type-checks as strictly as a new repository does", async () => {
    const api = await loadTypeScript();
    const parsed = api.getParsedCommandLineOfConfigFile(
      path.join(root, "tsconfig.json"),
      undefined,
      {
        ...api.sys,
        onUnRecoverableConfigFileDiagnostic: (diagnostic) => {
          throw new Error(
            api.flattenDiagnosticMessageText(diagnostic.messageText, "\n"),
          );
        },
      },
    );
    expect(parsed?.errors ?? []).toEqual([]);
    const program = api.createProgram(
      parsed?.fileNames ?? [],
      parsed?.options ?? {},
    );
    expect(program.getRootFileNames().length).toBeGreaterThan(100);
    const diagnostics = api.getPreEmitDiagnostics(program).map((diagnostic) =>
      api.formatDiagnostic(diagnostic, {
        getCanonicalFileName: (name) => name,
        getCurrentDirectory: () => root,
        getNewLine: () => "\n",
      }),
    );
    expect(diagnostics).toEqual([]);
  });

  it("is formatted as the repository's formatter writes it", async () => {
    const run = promisify(execFile);
    await expect(
      run(
        process.execPath,
        [
          path.join(FRAMES, "node_modules/oxfmt/bin/oxfmt"),
          "--check",
          "frames",
        ],
        { cwd: root },
      ),
    ).resolves.toBeDefined();
  });
});
