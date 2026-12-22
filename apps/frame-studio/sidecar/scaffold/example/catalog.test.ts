import { expect, it } from "vitest";

import { LAYOUT_CHOICES, VARIANT_CHOICES } from "./catalog.ts";
import { exampleChoices, exampleLayouts } from "./writeExample.ts";

it("names every layout the example has, and nothing else", async () => {
  expect(LAYOUT_CHOICES.map((choice) => choice.key).sort()).toEqual(
    (await exampleLayouts()).sort(),
  );
});

it("lists a family's layouts together", () => {
  const groups = LAYOUT_CHOICES.map((choice) => choice.group);
  const order = groups.filter((group, index) => groups[index - 1] !== group);
  expect(order).toEqual([...new Set(groups)]);
});

it("offers each variant with the layouts it changes", async () => {
  const { variants } = await exampleChoices();
  expect(variants.map((variant) => variant.key)).toEqual(
    VARIANT_CHOICES.map((variant) => variant.key),
  );
  expect(variants.find((v) => v.key === "textless")?.layouts).toContain(
    "normal",
  );
  expect(variants.find((v) => v.key === "showcase")?.layouts).toContain("flip");
});
