import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import type ts from "typescript";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { readTypes } from "./reads.js";
import { loadTypeScript } from "./ts.js";

const SOURCE = `interface Box { x: number; textAlign?: string }
interface Layout {
  boxes: { title?: Box; type: Box };
  extra?: { title: Box };
  named: Record<string, Box>;
  loose: any;
}
declare const regular: Layout;
export const a = regular;
`;

let root: string;
let file: string;

beforeEach(async () => {
  root = await mkdtemp(path.join(tmpdir(), "frame-kit-reads-"));
  file = path.join(root, "index.ts");
  await writeFile(file, SOURCE);
});

afterEach(async () => {
  await rm(root, { recursive: true, force: true });
});

const config = (options: Record<string, unknown>) =>
  writeFile(
    path.join(root, "tsconfig.json"),
    JSON.stringify({ compilerOptions: { noEmit: true, ...options } }),
  );

/** `regular` in `export const a = regular`, as the studio's index parses it. */
async function origin(text = SOURCE): Promise<ts.Node> {
  const api = await loadTypeScript();
  const sourceFile = api.createSourceFile(
    file,
    text,
    api.ScriptTarget.Latest,
    true,
  );
  const at = text.lastIndexOf("regular");
  let found: ts.Node | undefined;
  const visit = (node: ts.Node): void => {
    if (api.isIdentifier(node) && node.getStart(sourceFile) === at) {
      found = node;
    }
    api.forEachChild(node, visit);
  };
  visit(sourceFile);
  if (!found) {
    throw new Error("no origin");
  }
  return found;
}

describe("readTypes", { timeout: 60_000 }, () => {
  it("asks for ?. only where a read may be missing", async () => {
    await config({ strict: true });
    const types = readTypes(await loadTypeScript());
    const node = await origin();
    // regular.boxes.title?.x: `boxes` is always there; `title` may not be.
    expect(types.optional(file, node, ["boxes", "title", "x"])).toEqual([
      false,
      false,
      true,
    ]);
    expect(types.optional(file, node, ["extra", "title", "x"])).toEqual([
      false,
      true,
      false,
    ]);
  });

  it("reads an index signature as missing only under noUncheckedIndexedAccess", async () => {
    await config({ strict: true });
    const node = await origin();
    expect(
      readTypes(await loadTypeScript()).optional(file, node, [
        "named",
        "title",
        "x",
      ]),
    ).toEqual([false, false, false]);

    await config({ strict: true, noUncheckedIndexedAccess: true });
    expect(
      readTypes(await loadTypeScript()).optional(file, node, [
        "named",
        "title",
        "x",
      ]),
    ).toEqual([false, false, true]);
  });

  it("leaves to the caller what the types don't settle", async () => {
    await config({ strict: true });
    const types = readTypes(await loadTypeScript());
    const node = await origin();
    expect(types.optional(file, node, ["loose", "title", "x"])).toEqual([
      false,
      undefined,
      undefined,
    ]);
    expect(types.optional(file, node, ["nothing", "x"])).toEqual([
      false,
      undefined,
    ]);
  });

  it("says nothing without a tsconfig.json, or once the file has moved on", async () => {
    const api = await loadTypeScript();
    // The temporary folder may sit under a tsconfig.json of its own: say there's none here.
    const unconfigured = readTypes({
      ...api,
      findConfigFile: () => undefined,
    });
    expect(
      unconfigured.optional(file, await origin(), ["boxes", "title"]),
    ).toEqual([undefined, undefined]);

    await config({ strict: true });
    const types = readTypes(api);
    const edited = `// edited\n${SOURCE}`;
    expect(types.optional(file, await origin(edited), ["boxes"])).toEqual([
      undefined,
    ]);
    await writeFile(file, edited);
    types.invalidate();
    expect(types.optional(file, await origin(edited), ["boxes"])).toEqual([
      false,
    ]);
  });
});
