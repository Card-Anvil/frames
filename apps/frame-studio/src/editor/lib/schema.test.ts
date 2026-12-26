import { describe, expect, it } from "vitest";

import {
  type JsonSchema,
  choices,
  kindOf,
  missingFields,
  narrow,
  recordKeys,
  schemaAt,
  starterValue,
} from "./schema.js";

/** The shapes frame-kit's schema uses, small. */
const root: JsonSchema = {
  type: "object",
  properties: {
    name: { type: "string" },
    previewImage: { $ref: "#/$defs/asset" },
    disabled: { type: "boolean" },
    tags: { type: "array", items: { type: "string" } },
    fonts: {
      type: "array",
      items: {
        type: "object",
        properties: {
          family: { type: "string", minLength: 1 },
          src: { $ref: "#/$defs/asset" },
          weight: { type: "string", enum: ["normal", "bold"] },
        },
        required: ["family", "src"],
      },
    },
    config: {
      type: "object",
      properties: {
        canvas: {
          type: "object",
          properties: {
            width: { type: "integer", minimum: 1 },
            height: { type: "integer", minimum: 1 },
          },
          required: ["width", "height"],
        },
        layouts: {
          type: "object",
          propertyNames: { type: "string", enum: ["normal", "saga"] },
          additionalProperties: { $ref: "#/$defs/layout" },
        },
      },
      required: ["layouts"],
    },
  },
  required: ["name", "previewImage", "config"],
  $defs: {
    asset: { type: "string", cardAnvilAsset: true },
    layout: {
      type: "object",
      properties: {
        align: {
          anyOf: [
            { type: "string", const: "left" },
            { type: "string", const: "right" },
          ],
        },
        paint: {
          anyOf: [
            {
              type: "object",
              properties: {
                type: { const: "solid" },
                color: { type: "string" },
              },
            },
            {
              type: "object",
              properties: {
                type: { const: "image" },
                src: { $ref: "#/$defs/asset" },
              },
            },
          ],
        },
        opacity: { anyOf: [{ type: "number" }, { type: "null" }] },
      },
    },
  },
};

const frame = {
  name: "Test",
  previewImage: "/p.png",
  fonts: [{ family: "Old", src: "/old.woff2" }],
  config: { layouts: { normal: { paint: { type: "image", src: "/i.png" } } } },
};

/** The kind of field at a path in the test frame. */
const at = (...path: string[]) => {
  const schema = schemaAt(root, frame, path);
  if (!schema) {
    throw new Error(path.join("."));
  }
  return kindOf(root, schema);
};

describe("kindOf", () => {
  it("names each field's kind, following refs and unions", () => {
    expect(at("name")).toBe("string");
    expect(at("previewImage")).toBe("asset");
    expect(at("disabled")).toBe("boolean");
    expect(at("tags")).toBe("array");
    expect(at("fonts", "0")).toBe("object");
    expect(at("fonts", "0", "src")).toBe("asset");
    expect(at("fonts", "0", "weight")).toBe("enum");
    expect(at("config", "layouts")).toBe("record");
    expect(at("config", "layouts", "normal", "align")).toBe("enum");
    expect(at("config", "layouts", "normal", "opacity")).toBe("number");
    // A discriminated union is read by the value there.
    expect(at("config", "layouts", "normal", "paint", "src")).toBe("asset");
  });
});

describe("choices", () => {
  it("gathers a union of constants into one list", () => {
    const align = schemaAt(root, frame, [
      "config",
      "layouts",
      "normal",
      "align",
    ]);
    expect(align && choices(root, align)).toEqual(["left", "right"]);
  });
});

describe("narrow", () => {
  it("picks the union member a value is", () => {
    const paint = schemaAt(root, frame, [
      "config",
      "layouts",
      "normal",
      "paint",
    ]);
    expect(
      paint && narrow(root, paint, { type: "solid" }).properties,
    ).toHaveProperty("color");
    expect(
      paint && narrow(root, paint, { type: "image" }).properties,
    ).toHaveProperty("src");
  });
});

describe("missingFields and recordKeys", () => {
  it("lists what an object could have but doesn't, and what keys a record takes", () => {
    expect(missingFields(root, root, frame)).toEqual(["disabled", "tags"]);
    const layouts = schemaAt(root, frame, ["config", "layouts"]);
    expect(layouts && recordKeys(root, layouts)).toEqual(["normal", "saga"]);
  });
});

describe("starterValue", () => {
  it("starts a field with something valid, and an object with what it requires", () => {
    const config = schemaAt(root, frame, ["config"]);
    const canvas = config && schemaAt(root, frame, ["config", "canvas"]);
    expect(canvas && starterValue(root, canvas)).toEqual({
      width: 1,
      height: 1,
    });
    const weight = schemaAt(root, frame, ["fonts", "0", "weight"]);
    expect(weight && starterValue(root, weight)).toBe("normal");
    // A font needs a file, which a form asks for: no starter.
    const font = schemaAt(root, frame, ["fonts", "0"]);
    expect(font && starterValue(root, font)).toBeUndefined();
  });

  it("starts a number past a limit it can't be", () => {
    const above = (exclusiveMinimum: number): JsonSchema => ({
      type: "number",
      exclusiveMinimum,
    });
    expect(starterValue(root, above(0))).toBe(1);
    expect(starterValue(root, above(-5))).toBe(0);
  });
});
