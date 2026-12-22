import { describe, expect, it } from "vitest";

import { Canvas, parseColor, registerFont } from "./canvas.ts";
import { MONTSERRAT_MEDIUM, readFont } from "./fonts.ts";

/** Pixel `(x, y)` of `canvas`, straight RGBA. */
const pixel = (canvas: Canvas, x: number, y: number) => {
  const i = (y * canvas.width + x) * 4;
  return [...canvas.rgba().subarray(i, i + 4)];
};

describe("parseColor", () => {
  it("reads hex and rgb()", () => {
    expect(parseColor("#abc")).toEqual({ r: 170, g: 187, b: 204, a: 1 });
    expect(parseColor("#102030")).toEqual({ r: 16, g: 32, b: 48, a: 1 });
    expect(parseColor("rgba(1, 2, 3, 0.5)")).toEqual({
      r: 1,
      g: 2,
      b: 3,
      a: 0.5,
    });
    expect(() => parseColor("teal")).toThrow(/Can't read/);
  });
});

describe("Canvas", () => {
  it("fills, and blends a translucent fill over it", () => {
    const canvas = new Canvas(4, 4);
    const ctx = canvas.getContext();
    ctx.fillStyle = "#ff0000";
    ctx.fillRect(0, 0, 4, 4);
    ctx.fillStyle = "rgba(0, 0, 255, 0.5)";
    ctx.fillRect(2, 0, 2, 4);
    expect(pixel(canvas, 0, 0)).toEqual([255, 0, 0, 255]);
    const [r = 0, g = 0, b = 0, a = 0] = pixel(canvas, 3, 3);
    expect(Math.abs(r - 128)).toBeLessThanOrEqual(1);
    expect(g).toBe(0);
    expect(Math.abs(b - 128)).toBeLessThanOrEqual(1);
    expect(a).toBe(255);
  });

  it("punches with destination-out, and paints only within a clip", () => {
    const canvas = new Canvas(6, 6);
    const ctx = canvas.getContext();
    ctx.fillStyle = "#00ff00";
    ctx.fillRect(0, 0, 6, 6);
    ctx.globalCompositeOperation = "destination-out";
    ctx.fillRect(0, 0, 2, 2);
    ctx.globalCompositeOperation = "source-over";
    ctx.save();
    ctx.beginPath();
    ctx.rect(4, 4, 2, 2);
    ctx.clip();
    ctx.fillStyle = "#000000";
    ctx.fillRect(0, 0, 6, 6);
    ctx.restore();
    expect(pixel(canvas, 0, 0)).toEqual([0, 0, 0, 0]);
    expect(pixel(canvas, 3, 3)).toEqual([0, 255, 0, 255]);
    expect(pixel(canvas, 5, 5)).toEqual([0, 0, 0, 255]);
  });

  it("strokes a line its width wide", () => {
    const canvas = new Canvas(10, 10);
    const ctx = canvas.getContext();
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, 5);
    ctx.lineTo(10, 5);
    ctx.stroke();
    expect(pixel(canvas, 5, 4)).toEqual([255, 255, 255, 255]);
    expect(pixel(canvas, 5, 5)).toEqual([255, 255, 255, 255]);
    expect(pixel(canvas, 5, 2)).toEqual([0, 0, 0, 0]);
  });

  it("draws text in a registered font, where it's aligned", () => {
    registerFont("Test Sans", readFont(MONTSERRAT_MEDIUM));
    const canvas = new Canvas(200, 60);
    const ctx = canvas.getContext();
    ctx.font = "40px Test Sans";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#000000";
    ctx.fillText("Hi", 100, 30);
    const alpha = canvas.rgba().filter((_, i) => i % 4 === 3);
    const inked = [...alpha.keys()].filter((i) => (alpha[i] ?? 0) > 0);
    expect(inked.length).toBeGreaterThan(100);
    const xs = inked.map((i) => i % 200);
    const middle = (Math.min(...xs) + Math.max(...xs)) / 2;
    expect(Math.abs(middle - 100)).toBeLessThan(4);
  });
});
