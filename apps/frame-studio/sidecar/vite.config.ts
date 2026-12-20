import { defineConfig } from "vite";

/**
 * The sidecar, bundled into one file for Node: `dist/main.js`.
 *
 * frame-kit is compiled in from source, as everything else is. Vite and
 * TypeScript stay outside it: frame-kit loads them when it needs them, and
 * they are large and Vite is partly native, so they are installed beside the
 * bundle instead.
 */
export default defineConfig({
  build: {
    ssr: "main.ts",
    outDir: "dist",
    emptyOutDir: true,
    target: "node24",
    minify: false,
    sourcemap: true,
    rolldownOptions: { output: { entryFileNames: "main.js" } },
  },
  ssr: {
    noExternal: true,
    external: ["vite", "typescript"],
  },
});
