/**
 * `frame-kit psd`: build a frame's assets from a layered Photoshop template,
 * such as a Proxyshop .psd, per a JSON recipe.
 */
import path from "node:path";
import { parseArgs } from "node:util";

import { buildPsdAssets } from "./assets.js";
import { exportPsd } from "./export.js";
import { type PsdRecipe, readRecipe } from "./recipe.js";

export const PSD_USAGE = `frame-kit psd — build frame assets from a layered Photoshop template

Usage:
  frame-kit psd export <recipe.json> --psd <file.psd> [options]
      render each layer combination the recipe lists to a full-canvas PNG
      (Windows with Photoshop only)
  frame-kit psd assets <recipe.json> [options]
      build the frame's sheets, crops, masks and blend from those PNGs,
      check them, and draft its text boxes

Options:
  --root <dir>      what the recipe's post.frameDir is relative to
                    (default: the current directory)
  --work <dir>      the work folder for renders and reports
                    (default: <root>/.psd-export/<recipe.frame>)

export only:
  --psd <file>      the template to open (required)
  --dump            also write layers.json: bounds, blend modes, type
  --dump-only       write layers.json and render nothing
  --only <prefix>   only renders whose names start with this; repeatable

assets only:
  --skip-assets     run every check and write the reports, but no assets

The work folder is scratch: keep it out of version control. Commit the
recipe and the assets. Write a recipe against the JSON Schema from
\`frame-kit schema psd-recipe\`.
`;

const EXIT = { ok: 0, failed: 1, usage: 2 } as const;

function usageError(message: string): number {
  console.error(`${message}\n\n${PSD_USAGE}`);
  return EXIT.usage;
}

function workDir(
  root: string,
  work: string | undefined,
  recipe: PsdRecipe,
): string {
  return work === undefined
    ? path.join(root, ".psd-export", recipe.frame)
    : path.resolve(work);
}

export async function runPsd(argv: string[]): Promise<number> {
  const sub = argv[0];
  if (sub === undefined || sub === "--help" || sub === "-h") {
    console.log(PSD_USAGE);
    return sub === undefined ? EXIT.usage : EXIT.ok;
  }
  if (sub !== "export" && sub !== "assets") {
    return usageError(`Unknown psd command "${sub}".`);
  }

  let parsed;
  try {
    parsed = parseArgs({
      args: argv.slice(1),
      options: {
        root: { type: "string" },
        work: { type: "string" },
        psd: { type: "string" },
        dump: { type: "boolean" },
        "dump-only": { type: "boolean" },
        only: { type: "string", multiple: true },
        "skip-assets": { type: "boolean" },
      },
      allowPositionals: true,
      strict: true,
    });
  } catch (cause) {
    return usageError(cause instanceof Error ? cause.message : String(cause));
  }
  const { values, positionals } = parsed;
  const [recipeFile, ...extra] = positionals;
  if (recipeFile === undefined || extra.length > 0) {
    return usageError(`psd ${sub} needs exactly one recipe.`);
  }
  const exportOnly = ["psd", "dump", "dump-only", "only"] as const;
  const misplaced =
    sub === "assets"
      ? exportOnly.find((flag) => values[flag] !== undefined)
      : values["skip-assets"] !== undefined
        ? "skip-assets"
        : undefined;
  if (misplaced !== undefined) {
    return usageError(`--${misplaced} does not apply to psd ${sub}.`);
  }

  const root = path.resolve(values.root ?? process.cwd());
  const recipe = await readRecipe(recipeFile);
  const work = workDir(root, values.work, recipe);

  if (sub === "export") {
    if (values.psd === undefined) {
      return usageError("psd export needs --psd <file.psd>.");
    }
    const result = await exportPsd(recipe, {
      psd: values.psd,
      work,
      dump: values.dump === true,
      dumpOnly: values["dump-only"] === true,
      only: values.only ?? [],
    });
    console.log(result.lastLine);
    if (!result.ok) {
      console.error(`See ${result.log}.`);
    }
    return result.ok ? EXIT.ok : EXIT.failed;
  }

  const report = await buildPsdAssets(recipe, {
    root,
    work,
    writeAssets: values["skip-assets"] !== true,
  });
  if (report.failures.length > 0) {
    console.error(
      `${String(report.failures.length)} check(s) failed; see ${path.join(work, "report.json")}`,
    );
    return EXIT.failed;
  }
  return EXIT.ok;
}
