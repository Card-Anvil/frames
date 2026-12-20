import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["packages/*/src/**/*.test.ts"],
    // studio-ui runs its own tests, stories included, in a browser (test:apps).
    exclude: ["packages/studio-ui/**", "**/node_modules/**"],
    environment: "node",
  },
});
