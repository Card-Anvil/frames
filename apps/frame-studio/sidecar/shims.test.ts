import { describe, expect, it } from "vitest";

import { shimFiles } from "./shims.ts";

describe("shimFiles", () => {
  const files = shimFiles(
    "C:\\Program Files\\Frame Studio\\sidecar\\node.exe",
    "C:\\Program Files\\Frame Studio\\sidecar\\corepack\\dist\\corepack.js",
  );

  it("runs pnpm through the app's corepack, for sh with forward slashes", () => {
    expect(files.pnpm).toBe(
      '#!/bin/sh\nexec "C:/Program Files/Frame Studio/sidecar/node.exe" "C:/Program Files/Frame Studio/sidecar/corepack/dist/corepack.js" pnpm "$@"\n',
    );
    expect(files.node).toBe(
      '#!/bin/sh\nexec "C:/Program Files/Frame Studio/sidecar/node.exe" "$@"\n',
    );
  });

  it("writes cmd versions for Windows, quoting the paths", () => {
    expect(files["pnpm.cmd"]).toBe(
      '@"C:\\Program Files\\Frame Studio\\sidecar\\node.exe" "C:\\Program Files\\Frame Studio\\sidecar\\corepack\\dist\\corepack.js" pnpm %*\r\n',
    );
    expect(files["node.cmd"]).toBe(
      '@"C:\\Program Files\\Frame Studio\\sidecar\\node.exe" %*\r\n',
    );
  });
});
