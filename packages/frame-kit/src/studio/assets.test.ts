import path from "node:path";
import { describe, expect, it } from "vitest";

import { freeFile, planAsset, planFont, withBarrelLine } from "./assets.js";

const root = path.resolve("/repo/frames/parchment");
const fileOf = (url: string) => path.join(root, url);
const frame = {
  previewImage: "preview.png",
  fonts: [],
  config: {
    layouts: {
      normal: {
        frameAssets: {
          base: { w: "normal/base/w.png", u: "normal/base/u.png" },
          loose: { a: "art/a.png", b: "other/b.png" },
        },
      },
    },
  },
};
const assets = ["config", "layouts", "normal", "frameAssets"];
const barrel = path.join(root, "normal", "base", "index.ts");
const read = (file: string) =>
  file === barrel
    ? `export { default as w } from "./w.png";\nexport { default as u } from "./u.png";\n`
    : undefined;
const nothing = () => false;

describe("planAsset", () => {
  it("overwrites the file a field already draws", () => {
    expect(
      planAsset(
        {
          frame,
          path: ["previewImage"],
          from: "C:/drop/p.png",
          frameDir: root,
          fileOf,
        },
        read,
        nothing,
      ),
    ).toEqual({ kind: "replace", file: path.join(root, "preview.png") });
  });

  it("joins a barrel the field's siblings come from", () => {
    expect(
      planAsset(
        {
          frame,
          path: [...assets, "base", "pt"],
          from: "C:/drop/x.PNG",
          frameDir: root,
          fileOf,
        },
        read,
        nothing,
      ),
    ).toEqual({
      kind: "barrel",
      file: path.join(root, "normal", "base", "pt.png"),
      barrel,
      line: `export { default as pt } from "./pt.png";`,
    });
  });

  it("imports the image from beside the frame otherwise", () => {
    const file = path.join(root, "art", "c.png");
    expect(
      planAsset(
        {
          frame,
          path: [...assets, "loose", "c"],
          from: "C:/drop/x.png",
          frameDir: root,
          fileOf,
        },
        read,
        nothing,
      ),
    ).toEqual({
      kind: "import",
      file,
      edit: { op: "asset", path: [...assets, "loose", "c"], file },
    });
  });

  it("puts another kind of image beside the old one", () => {
    const file = path.join(root, "previewImage.webp");
    expect(
      planAsset(
        {
          frame,
          path: ["previewImage"],
          from: "C:/drop/p.webp",
          frameDir: root,
          fileOf,
        },
        read,
        nothing,
      ),
    ).toMatchObject({ kind: "import", file });
  });

  it("refuses what isn't an image", () => {
    expect(() =>
      planAsset(
        {
          frame,
          path: ["previewImage"],
          from: "C:/drop/p.psd",
          frameDir: root,
          fileOf,
        },
        read,
        nothing,
      ),
    ).toThrow(/isn't an image/);
  });
});

describe("planFont", () => {
  it("adds to the frame's fonts, leaving defaults out", () => {
    const file = path.join(root, "fonts", "Old.woff2");
    expect(
      planFont(
        frame,
        root,
        "C:/drop/Old.woff2",
        { family: " Old ", weight: "normal" },
        nothing,
      ),
    ).toEqual({
      file,
      edit: {
        op: "append",
        path: ["fonts"],
        value: { family: "Old", src: { $asset: file } },
      },
    });
  });

  it("starts the list when there is none", () => {
    expect(
      planFont(
        {},
        root,
        "C:/drop/Old.ttf",
        { family: "Old", weight: "bold" },
        nothing,
      ).edit,
    ).toMatchObject({
      op: "insert",
      path: ["fonts"],
      value: [{ weight: "bold" }],
    });
  });
});

describe("freeFile", () => {
  it("numbers a name already taken", () => {
    const taken = new Set(["a/pt.png", "a/pt-2.png"]);
    expect(freeFile("a/pt.png", (file) => taken.has(file))).toBe("a/pt-3.png");
  });
});

describe("withBarrelLine", () => {
  it("adds after the last export", () => {
    expect(
      withBarrelLine(
        `// art\nexport { default as w } from "./w.png";\n`,
        'export { default as u } from "./u.png";',
      ),
    ).toBe(
      `// art\nexport { default as w } from "./w.png";\nexport { default as u } from "./u.png";\n`,
    );
  });
});
