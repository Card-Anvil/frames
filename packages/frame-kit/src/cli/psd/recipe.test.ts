import { readFile } from "node:fs/promises";
import path from "node:path";
import { describe, expect, it } from "vitest";

import { PackagingError } from "../errors.js";
import {
  type PsdRecipe,
  expand,
  expandRecipe,
  fill,
  parseRecipe,
} from "./recipe.js";

const recipe: PsdRecipe = {
  frame: "test",
  tables: {
    colors: [
      { c: "w", C: "W" },
      { c: "u", C: "U" },
    ],
  },
  renders: [
    {
      name: "base/{c}",
      each: "colors",
      show: ["Background/{C}"],
      hide: ["Border/{C}"],
    },
    { name: "plain", show: ["Art Frame"] },
  ],
};

describe("fill", () => {
  it("replaces every placeholder from the row", () => {
    expect(fill("{a}/{b}/{a}", { a: "x", b: "y" })).toBe("x/y/x");
  });
  it("names the key a row is missing", () => {
    expect(() => fill("{nope}", { a: "x" })).toThrow(/No value for \{nope\}/);
  });
});

describe("expandRecipe", () => {
  it("repeats an entry per row of its table and fills every field", () => {
    expect(expandRecipe(recipe)).toEqual([
      { name: "base/w", show: ["Background/W"], hide: ["Border/W"] },
      { name: "base/u", show: ["Background/U"], hide: ["Border/U"] },
      { name: "plain", show: ["Art Frame"], hide: [] },
    ]);
  });

  it("refuses a table that does not exist", () => {
    expect(() =>
      expandRecipe({ frame: "t", renders: [{ name: "x", each: "nope" }] }),
    ).toThrow(PackagingError);
  });

  it("fills fill colours and mask paths from the row", () => {
    const renders = expandRecipe({
      frame: "t",
      tables: {
        colors: [
          { c: "w", pin: "#FCFEFF" },
          { c: "u", pin: "0075be" },
        ],
      },
      renders: [
        {
          name: "base/{c}",
          each: "colors",
          show: ["Pinlines"],
          fill: [{ layer: "Pinlines", color: "{pin}" }],
          enableMask: ["Pinlines/Shape/{c}"],
        },
        { name: "mask/blend", layerMask: "Masks/1/2" },
      ],
    });
    expect(renders).toEqual([
      {
        name: "base/w",
        show: ["Pinlines"],
        hide: [],
        fill: [{ layer: "Pinlines", color: "fcfeff" }],
        enableMask: ["Pinlines/Shape/w"],
      },
      {
        name: "base/u",
        show: ["Pinlines"],
        hide: [],
        fill: [{ layer: "Pinlines", color: "0075be" }],
        enableMask: ["Pinlines/Shape/u"],
      },
      { name: "mask/blend", show: [], hide: [], layerMask: "Masks/1/2" },
    ]);
  });

  it("refuses a fill colour that is not #rrggbb", () => {
    expect(() =>
      expandRecipe({
        frame: "t",
        renders: [{ name: "x", fill: [{ layer: "Pinlines", color: "#fff" }] }],
      }),
    ).toThrow(/Render "x": fill colour "#fff" is not "#rrggbb"/);
  });

  it("refuses a layerMask render that also shows or fills", () => {
    expect(() =>
      expandRecipe({
        frame: "t",
        renders: [{ name: "x", layerMask: "Masks/1/2", show: ["Border"] }],
      }),
    ).toThrow(/Render "x": layerMask renders the mask on its own/);
  });

  it("refuses two renders of one name", () => {
    expect(() =>
      expandRecipe({
        frame: "t",
        tables: { rows: [{ c: "w" }, { c: "w" }] },
        renders: [{ name: "base/{c}", each: "rows" }],
      }),
    ).toThrow(/Render "base\/w" twice/);
  });
});

describe("expand", () => {
  it("fills only the fields asked for", () => {
    const entry = {
      from: "base/{c}",
      to: "{c}.png",
      group: "{c}",
      each: "colors",
    };
    expect(expand(recipe, entry, ["from", "to"])).toEqual([
      { from: "base/w", to: "w.png" },
      { from: "base/u", to: "u.png" },
    ]);
  });
});

describe("parseRecipe", () => {
  it("accepts the Crimson Fang recipe", async () => {
    const file = path.join(
      import.meta.dirname,
      "__fixtures__/crimson-fang.recipe.json",
    );
    const parsed = parseRecipe(JSON.parse(await readFile(file, "utf8")), file);
    expect(parsed.frame).toBe("crimson-fang");
    expect(expandRecipe(parsed).length).toBeGreaterThan(50);
  });

  it("requires a frame", () => {
    expect(() => parseRecipe({ renders: [] }, "r.json")).toThrow(
      /r\.json is not a valid recipe/,
    );
  });

  it("refuses a misspelt key rather than ignoring it", () => {
    expect(() =>
      parseRecipe({ frame: "t", post: { frameDir: "f", crop: [] } }, "r.json"),
    ).toThrow(PackagingError);
  });
});
