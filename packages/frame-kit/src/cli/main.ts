#!/usr/bin/env node
import { appendFile, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { parseArgs } from "node:util";

import { validateFrames } from "./api.js";
import { buildFrames } from "./build.js";
import { describeBytes } from "./bundle.js";
import { PackagingError } from "./errors.js";
import { migrateFrames } from "./migrate.js";
import { runPsd } from "./psd/command.js";
import { Reporter, inGitHubActions } from "./report.js";
import { SCHEMA_NAMES, type SchemaName, toJsonSchema } from "./schema.js";
import { stableStringify } from "./stableJson.js";
import { type Rect, trimImages } from "./trim.js";
import { watchFrames } from "./watch.js";

const USAGE = `frame-kit — package Card Anvil frames

Usage:
  frame-kit validate [options]           check every frame, write nothing
  frame-kit build --out <dir> [options]  check every frame, then pack each one
  frame-kit schema <name> [--out <file>] print a format as JSON Schema
                                         (${SCHEMA_NAMES.join(" | ")})
  frame-kit trim <png...> [options]      cut images down to their visible
                                         pixels, and say where they sit
  frame-kit psd <export|assets> ...      build frame assets from a layered
                                         Photoshop template, per a recipe
                                         (see frame-kit psd --help)
  frame-kit migrate --from <x.y.z>       rewrite the frames for this frame-kit,
                                         after upgrading from version x.y.z
  frame-kit --help
  frame-kit --version

Options:
  --root <dir>          where to look for frames (default: the current directory)
  --frame <slug>        only this frame; repeatable
  --summary-md <file>   append a Markdown summary (use "$GITHUB_STEP_SUMMARY")
  --json                machine-readable output

build only:
  --out <dir>           where bundles are written (required)
  --version <x.y.z>     version stamped into every frame
                        (default: the version in the repository's package.json)
  --repository <o/n>    the GitHub repository the release belongs to
  --tag <vX.Y.Z>        the release tag; with --repository, puts download URLs
                        in the index
  --watch               rebuild a frame whenever its source changes

migrate only:
  --from <x.y.z>        the frame-kit the frames were written for (required)
  --dry-run             say which files would change, write nothing

trim only:
  --shared              cut every image to one rectangle holding all of their
                        visible pixels, so they keep one position on the sheet
  --out <dir>           write trimmed images here instead of replacing them
  --dry-run             say what would be cut, write nothing

A trimmed image keeps its pixels exactly, and records where it sits on the
sheet so a second trim still reports that position. Put the position in the
frame where the field asks for one, such as a Saga's bannerOrigin.

A frame is any directory containing a frame.meta.json. One with "private": true
is checked by validate but never built.
`;

/** 0 clean · 1 one or more frames failed · 2 the command was used wrongly. */
const EXIT = { ok: 0, failed: 1, usage: 2 } as const;

interface Values {
  root?: string | undefined;
  frame?: string[] | undefined;
  "summary-md"?: string | undefined;
  json?: boolean | undefined;
  out?: string | undefined;
  version?: string | undefined;
  repository?: string | undefined;
  tag?: string | undefined;
  watch?: boolean | undefined;
}

async function packageVersion(): Promise<string> {
  const manifest: unknown = JSON.parse(
    await readFile(
      path.join(import.meta.dirname, "../../package.json"),
      "utf8",
    ),
  );
  const version = (manifest as { version?: unknown }).version;
  return typeof version === "string" ? version : "0.0.0";
}

/** The single version every frame in a repository is released under. */
async function repositoryVersion(root: string): Promise<string> {
  try {
    const manifest: unknown = JSON.parse(
      await readFile(path.join(root, "package.json"), "utf8"),
    );
    const version = (manifest as { version?: unknown }).version;
    if (typeof version === "string") {
      return version;
    }
  } catch {
    // No package.json, or an unreadable one — the message below covers both.
  }
  throw new PackagingError(
    "no version to stamp into the frames. Pass --version, or set one in the " +
      "repository's package.json.",
  );
}

async function emit(
  reporter: Reporter,
  summaryFile: string | undefined,
): Promise<void> {
  if (reporter.problems.length > 0) {
    console.error(
      inGitHubActions() ? reporter.toAnnotations() : reporter.toText(),
    );
  }
  if (summaryFile) {
    const body = reporter.ok
      ? "### Frames\n\nEvery frame is valid.\n"
      : `### Frames\n\n${reporter.toMarkdown()}\n`;
    await appendFile(summaryFile, body, "utf8");
  }
}

function summarise(reporter: Reporter, frames: number): void {
  const { length: errors } = reporter.errors;
  const { length: warnings } = reporter.warnings;
  console.log(
    [
      `${String(frames)} frame${frames === 1 ? "" : "s"}`,
      errors > 0
        ? `${String(errors)} error${errors === 1 ? "" : "s"}`
        : undefined,
      warnings > 0
        ? `${String(warnings)} warning${warnings === 1 ? "" : "s"}`
        : undefined,
    ]
      .filter(Boolean)
      .join(", "),
  );
}

async function runValidate(
  root: string,
  only: readonly string[],
  values: Values,
): Promise<number> {
  const { reporter, frames } = await validateFrames({ root, only });
  if (values.json) {
    console.log(
      JSON.stringify(
        { ok: reporter.ok, frames: frames.length, problems: reporter.problems },
        null,
        2,
      ),
    );
  } else {
    await emit(reporter, values["summary-md"]);
    summarise(reporter, frames.length);
  }
  return reporter.ok ? EXIT.ok : EXIT.failed;
}

async function runBuild(
  root: string,
  only: readonly string[],
  values: Values,
): Promise<number> {
  if (values.out === undefined) {
    console.error(`build needs --out <dir>.\n\n${USAGE}`);
    return EXIT.usage;
  }
  const version = values.version ?? (await repositoryVersion(root));

  if (values.watch) {
    // Both are one-shot shapes meant for CI, and neither means anything for a
    // process that never finishes.
    if (values.json || values["summary-md"] !== undefined) {
      console.error("--watch cannot be combined with --json or --summary-md.");
      return EXIT.usage;
    }
    await watchFrames({
      root,
      only,
      outDir: values.out,
      version,
      generator: `@cardanvil/frame-kit@${await packageVersion()}`,
    });
    return EXIT.ok;
  }

  const reporter = new Reporter();
  const { frames: built, skipped } = await buildFrames(
    {
      root,
      only,
      outDir: values.out,
      version,
      generator: `@cardanvil/frame-kit@${await packageVersion()}`,
      // Both or neither: a download URL needs the repository and the tag.
      ...(values.repository !== undefined && values.tag !== undefined
        ? { source: { repository: values.repository, tag: values.tag } }
        : {}),
    },
    reporter,
  );

  if (values.json) {
    console.log(
      JSON.stringify(
        {
          ok: reporter.ok,
          version,
          frames: built.map((frame) => ({
            id: frame.manifest.id,
            slug: frame.loaded.discovered.slug,
            bundle: frame.bundleName,
            bytes: frame.bytes,
          })),
          skipped: skipped.map((frame) => ({
            id: frame.discovered.meta.id,
            slug: frame.discovered.slug,
            reason: "private",
          })),
          problems: reporter.problems,
        },
        null,
        2,
      ),
    );
  } else {
    await emit(reporter, values["summary-md"]);
    for (const frame of built) {
      console.log(`${frame.bundleName}  ${describeBytes(frame.bytes)}`);
    }
    for (const frame of skipped) {
      console.log(`${frame.discovered.slug}  skipped (private)`);
    }
    summarise(reporter, built.length);
  }
  return reporter.ok ? EXIT.ok : EXIT.failed;
}

function describeRect(rect: Rect): string {
  return `${String(rect.width)} × ${String(rect.height)} at (${String(rect.x)}, ${String(rect.y)})`;
}

async function runTrim(argv: string[]): Promise<number> {
  let parsed: {
    values: {
      shared?: boolean | undefined;
      out?: string | undefined;
      "dry-run"?: boolean | undefined;
      json?: boolean | undefined;
    };
    positionals: string[];
  };
  try {
    parsed = parseArgs({
      args: argv,
      options: {
        shared: { type: "boolean" },
        out: { type: "string" },
        "dry-run": { type: "boolean" },
        json: { type: "boolean" },
      },
      allowPositionals: true,
      strict: true,
    });
  } catch (cause) {
    console.error(
      `${cause instanceof Error ? cause.message : String(cause)}\n\n${USAGE}`,
    );
    return EXIT.usage;
  }
  const { values, positionals: files } = parsed;
  if (files.length === 0) {
    console.error(`trim needs at least one PNG.\n\n${USAGE}`);
    return EXIT.usage;
  }

  const result = await trimImages(files, {
    shared: values.shared === true,
    ...(values.out !== undefined ? { outDir: values.out } : {}),
    dryRun: values["dry-run"] === true,
  });

  if (values.json) {
    console.log(JSON.stringify(result, null, 2));
    return EXIT.ok;
  }
  for (const image of result.images) {
    const from = `${String(image.width)} × ${String(image.height)}`;
    const what = image.kept
      ? `${from} → ${describeRect(image.kept)}`
      : `${from}, nothing visible, left as it is`;
    const nothingToCut =
      image.kept?.width === image.width && image.kept.height === image.height;
    const action = image.written
      ? ""
      : nothingToCut
        ? "  (already trimmed)"
        : values["dry-run"] && image.kept
          ? "  (dry run)"
          : "";
    console.log(`${image.file}  ${what}${action}`);
  }
  if (result.shared) {
    console.log(
      `\nEvery image was cut to ${describeRect(result.shared)} on the sheet.`,
    );
  }
  return EXIT.ok;
}

async function runMigrate(argv: string[]): Promise<number> {
  let values: {
    from?: string | undefined;
    root?: string | undefined;
    "dry-run"?: boolean | undefined;
    json?: boolean | undefined;
  };
  try {
    ({ values } = parseArgs({
      args: argv,
      options: {
        from: { type: "string" },
        root: { type: "string" },
        "dry-run": { type: "boolean" },
        json: { type: "boolean" },
      },
      strict: true,
    }));
  } catch (cause) {
    console.error(
      `${cause instanceof Error ? cause.message : String(cause)}\n\n${USAGE}`,
    );
    return EXIT.usage;
  }
  if (values.from === undefined) {
    console.error(`migrate needs --from <x.y.z>.\n\n${USAGE}`);
    return EXIT.usage;
  }
  const result = await migrateFrames({
    root: path.resolve(values.root ?? process.cwd()),
    from: values.from,
    to: await packageVersion(),
    dryRun: values["dry-run"] === true,
  });
  if (values.json === true) {
    console.log(JSON.stringify(result));
    return EXIT.ok;
  }
  if (result.ran.length === 0) {
    console.log(
      `Nothing to change: frames written for ${values.from} work as they are.`,
    );
    return EXIT.ok;
  }
  for (const codemod of result.ran) {
    console.log(`${codemod.version}: ${codemod.summary}`);
  }
  const verb = values["dry-run"] === true ? "Would change" : "Changed";
  console.log(`\n${verb} ${String(result.changed.length)} files:`);
  for (const file of result.changed) {
    console.log(`  ${file}`);
  }
  return EXIT.ok;
}

function isSchemaName(name: string): name is SchemaName {
  return (SCHEMA_NAMES as string[]).includes(name);
}

async function runSchema(argv: string[]): Promise<number> {
  const name = argv[0];
  if (name === undefined || !isSchemaName(name)) {
    console.error(
      `schema needs one of: ${SCHEMA_NAMES.join(", ")}.

${USAGE}`,
    );
    return EXIT.usage;
  }
  let values: { out?: string | undefined };
  try {
    ({ values } = parseArgs({
      args: argv.slice(1),
      options: { out: { type: "string" } },
      strict: true,
    }));
  } catch (cause) {
    console.error(
      `${cause instanceof Error ? cause.message : String(cause)}

${USAGE}`,
    );
    return EXIT.usage;
  }

  const json = stableStringify(toJsonSchema(name));
  if (values.out === undefined) {
    process.stdout.write(json);
  } else {
    await writeFile(values.out, json, "utf8");
  }
  return EXIT.ok;
}

async function main(argv: string[]): Promise<number> {
  const command = argv[0];

  if (command === undefined || command === "--help" || command === "-h") {
    console.log(USAGE);
    return command === undefined ? EXIT.usage : EXIT.ok;
  }
  if (command === "--version" || command === "-v") {
    console.log(await packageVersion());
    return EXIT.ok;
  }
  if (command === "schema") {
    return await runSchema(argv.slice(1));
  }
  if (command === "trim") {
    return await runTrim(argv.slice(1));
  }
  if (command === "psd") {
    return await runPsd(argv.slice(1));
  }
  if (command === "migrate") {
    return await runMigrate(argv.slice(1));
  }
  if (command !== "validate" && command !== "build") {
    console.error(`Unknown command "${command}".\n\n${USAGE}`);
    return EXIT.usage;
  }

  let values: Values;
  try {
    ({ values } = parseArgs({
      args: argv.slice(1),
      options: {
        root: { type: "string" },
        frame: { type: "string", multiple: true },
        "summary-md": { type: "string" },
        json: { type: "boolean" },
        out: { type: "string" },
        version: { type: "string" },
        repository: { type: "string" },
        tag: { type: "string" },
        watch: { type: "boolean" },
      },
      strict: true,
    }));
  } catch (cause) {
    console.error(
      `${cause instanceof Error ? cause.message : String(cause)}\n\n${USAGE}`,
    );
    return EXIT.usage;
  }

  const root = path.resolve(values.root ?? process.cwd());
  const only = values.frame ?? [];

  return command === "build"
    ? await runBuild(root, only, values)
    : await runValidate(root, only, values);
}

try {
  process.exitCode = await main(process.argv.slice(2));
} catch (cause) {
  // A PackagingError is something the author can act on; anything else is a bug
  // in this tool and deserves its stack.
  if (cause instanceof PackagingError) {
    console.error(cause.message);
  } else {
    console.error(cause);
  }
  process.exitCode = EXIT.failed;
}
