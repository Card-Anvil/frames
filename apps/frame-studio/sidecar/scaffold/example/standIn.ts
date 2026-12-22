/** Art for tests: one 1×1 PNG for every image, so a test checks the source without drawing it. */
import type { Paint } from "./writeExample.ts";

const PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
  "base64",
);

export const standIn: Paint = () => Promise.resolve(PNG);
