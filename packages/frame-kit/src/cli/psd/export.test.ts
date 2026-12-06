import { access, readFile } from "node:fs/promises";
import path from "node:path";
import { describe, expect, it } from "vitest";

import {
  EXTENDSCRIPT,
  exportConfig,
  exportScript,
  powershellCommand,
} from "./export.js";
import type { PsdRecipe } from "./recipe.js";

const recipe: PsdRecipe = {
  frame: "test",
  tables: {
    colors: [
      { c: "w", C: "W" },
      { c: "u", C: "U" },
    ],
  },
  baseline: { clear: ["Background"] },
  renders: [
    { name: "base/{c}", each: "colors", show: ["Background/{C}"] },
    { name: "crown/{c}", each: "colors", show: ["Legendary Crown/{C}"] },
  ],
};

describe("exportConfig", () => {
  it("expands the renders and resolves paths with forward slashes", () => {
    const config = exportConfig(recipe, { psd: "t.psd", work: "work" });
    expect(config.psd).toBe(path.resolve("t.psd").replaceAll("\\", "/"));
    expect(config.out).not.toContain("\\");
    expect(config.dump).toBe(false);
    expect(config.baseline).toEqual({ clear: ["Background"] });
    expect(config.renders.map((r) => r.name)).toEqual([
      "base/w",
      "base/u",
      "crown/w",
      "crown/u",
    ]);
  });

  it("keeps only renders matching a prefix", () => {
    const config = exportConfig(recipe, {
      psd: "t.psd",
      work: "w",
      only: ["crown/", "base/u"],
    });
    expect(config.renders.map((r) => r.name)).toEqual([
      "base/u",
      "crown/w",
      "crown/u",
    ]);
  });

  it("passes fills and masks through to Photoshop", () => {
    const config = exportConfig(
      {
        frame: "t",
        renders: [
          {
            name: "base/u",
            fill: [{ layer: "Pinlines", color: "#0075BE" }],
            enableMask: ["Pinlines/Shape/Normal"],
          },
          { name: "mask/blend", layerMask: "Masks/1/2" },
        ],
      },
      { psd: "t.psd", work: "w" },
    );
    const script = exportScript(config, "");
    expect(script).toContain(
      '"fill":[{"layer":"Pinlines","color":"0075be"}],"enableMask":["Pinlines/Shape/Normal"]',
    );
    expect(script).toContain('"layerMask":"Masks/1/2"');
  });

  it("renders nothing, but dumps, with dumpOnly", () => {
    const config = exportConfig(recipe, {
      psd: "t.psd",
      work: "w",
      dumpOnly: true,
    });
    expect(config.renders).toEqual([]);
    expect(config.dump).toBe(true);
  });
});

describe("the Photoshop script", () => {
  it("prepends the config to the exporter", () => {
    const config = exportConfig(recipe, { psd: "t.psd", work: "w" });
    const script = exportScript(config, "/* exporter */");
    expect(script).toBe(
      `var PSD_IMPORT = ${JSON.stringify(config)};\n/* exporter */`,
    );
  });

  it("ships the exporter where the module looks for it", async () => {
    await access(EXTENDSCRIPT);
    expect(await readFile(EXTENDSCRIPT, "utf8")).toContain("PSD_IMPORT");
  });

  it("quotes the script path for PowerShell", () => {
    const command = powershellCommand("C:\\it's here\\_run.jsx");
    expect(command).toContain(
      "$app.DoJavaScriptFile('C:\\it''s here\\_run.jsx')",
    );
    expect(command).toContain("New-Object -ComObject Photoshop.Application");
  });
});
