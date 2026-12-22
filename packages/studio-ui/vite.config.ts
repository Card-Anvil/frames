/// <reference types="vitest/config" />
import { fileURLToPath, URL } from "node:url";

import { storybookTest } from "@storybook/addon-vitest/vitest-plugin";
import react from "@vitejs/plugin-react";
import { playwright } from "@vitest/browser-playwright";
import { defineConfig } from "vite";

// Only Storybook and its tests use this config; the apps compile the library's
// source themselves.
export default defineConfig({
  resolve: {
    // One copy of each, as the app has (apps/frame-studio/vite.config.ts). pnpm can install two
    // copies when their optional peers differ, and two Chakras or Reacts don't share a context:
    // a story renders nothing.
    dedupe: [
      "@chakra-ui/react",
      "@emotion/react",
      "next-themes",
      "react",
      "react-dom",
    ],
  },
  plugins: [react()],
  test: {
    projects: [
      {
        extends: true,
        test: {
          name: "unit",
          environment: "node",
          include: ["src/**/*.test.ts"],
        },
      },
      {
        // Every story is a test: it must render, its play function must pass,
        // and the a11y addon reports what axe finds.
        extends: true,
        plugins: [
          storybookTest({
            configDir: fileURLToPath(new URL("./.storybook", import.meta.url)),
            storybookUrl: "http://localhost:6008",
          }),
        ],
        test: {
          name: "storybook",
          browser: {
            enabled: true,
            headless: true,
            provider: playwright({}),
            instances: [{ browser: "chromium" }],
          },
        },
      },
    ],
  },
});
