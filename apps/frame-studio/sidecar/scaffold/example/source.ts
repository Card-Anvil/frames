/**
 * The example frame's hand-written files: its layouts' configs, boxes, settings and fonts, kept
 * in `source/` beside this file, each with `.tmpl` added so no tool here reads them as this
 * repository's own, and bundled into the sidecar as text. Its art and its barrels are drawn and
 * written by `art.ts`; its fonts are `fonts.ts` and `symbolFont.ts`.
 */
const files = import.meta.glob<string>("./source/**/*.tmpl", {
  query: "?raw",
  import: "default",
  eager: true,
});

/** Each file, by its path in the frame's folder: `regular/config.ts`. */
export const EXAMPLE_SOURCE: Readonly<Record<string, string>> =
  Object.fromEntries(
    Object.entries(files).map(([file, text]) => [
      file.replace(/^\.\/source\//, "").replace(/\.tmpl$/, ""),
      text,
    ]),
  );
