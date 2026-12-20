/** The repository's own frame-kit, which the sidecar runs as the repository's CI would. */
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";

/** The repository's frame-kit command-line script. */
export function frameKitCli(root: string): string {
  const require = createRequire(path.join(root, "package.json"));
  const manifest = require.resolve("@cardanvil/frame-kit/package.json");
  const { bin } = JSON.parse(readFileSync(manifest, "utf8")) as {
    bin?: string | Record<string, string>;
  };
  const script = typeof bin === "string" ? bin : bin?.["frame-kit"];
  if (script === undefined) {
    throw new Error("This repository's frame-kit has no command-line script.");
  }
  return path.join(path.dirname(manifest), script);
}
