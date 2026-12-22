import { expect, it } from "vitest";

import { exampleArt } from "./art.ts";
import type { Canvas } from "./canvas.ts";

// Every picture, drawn: tens of seconds of work.
it(
  "draws every image the example names, once per picture",
  { timeout: 600_000 },
  () => {
    const art = exampleArt();
    expect(new Set(art.map((image) => image.file)).size).toBe(art.length);
    // A barrel's image is named for its key, and the key is an export name.
    const misnamed = art.filter(
      (image) =>
        !image.file.endsWith(".png") ||
        (image.barrel !== null &&
          (image.file !== `${image.barrel}/${image.key}.png` ||
            !/^[A-Za-z_$][\w$]*$/.test(image.key))),
    );
    expect(misnamed.map((image) => image.file)).toEqual([]);

    const drawn = new Map<() => Canvas, Canvas>();
    for (const image of art) {
      drawn.set(image.draw, drawn.get(image.draw) ?? image.draw());
    }
    const blank = [...drawn.values()].filter(
      (canvas) =>
        canvas.width === 0 || canvas.words.every((word) => word === 0),
    );
    expect(blank).toHaveLength(0);

    // An asset set's images share one size: a frame's colours are drawn over one another.
    const sizes = new Map<string, Set<string>>();
    for (const image of art) {
      const canvas = drawn.get(image.draw);
      const barrel = image.barrel ?? image.file;
      sizes.set(
        barrel,
        (sizes.get(barrel) ?? new Set()).add(
          `${String(canvas?.width)}×${String(canvas?.height)}`,
        ),
      );
    }
    expect(
      [...sizes].filter(([, set]) => set.size > 1).map(([barrel]) => barrel),
    ).toEqual([]);
  },
);
