/**
 * Scaffold 2: lint with oxlint and format with oxfmt, in place of ESLint and Prettier, as the
 * template has since. oxlint runs type-aware, through oxlint-tsgolint, so the strictTypeChecked
 * rules the ESLint config held carry over; oxfmt at 80 columns formats as Prettier did, imports
 * sorted in the same groups.
 */
import { readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";

import { TEMPLATE_FILES } from "./template.ts";

type Json = Record<string, unknown>;

/** The tools the template no longer uses. */
const OLD_TOOLS = [
  "@eslint/js",
  "@trivago/prettier-plugin-sort-imports",
  "eslint",
  "eslint-config-prettier",
  "globals",
  "prettier",
  "typescript-eslint",
];

const NEW_TOOLS = ["oxfmt", "oxlint", "oxlint-tsgolint"];

/** The template's scripts, then and now: one the user changed is left as it is. */
const SCRIPTS: Readonly<Record<string, readonly [string, string]>> = {
  lint: ["eslint .", "oxlint"],
  "lint:fix": ["eslint --fix .", "oxlint --fix"],
  format: ["prettier --write .", "oxfmt"],
  "format:ci": ["prettier --check .", "oxfmt --check"],
};

/** lint-staged's commands, then and now. */
const STAGED: Readonly<Record<string, string>> = {
  "eslint --fix": "oxlint --fix --no-error-on-unmatched-pattern",
  "prettier --write": "oxfmt --no-error-on-unmatched-pattern",
};

/** What the template's .prettierignore held, which .oxfmtrc.json already ignores. */
const OLD_PRETTIER_IGNORE = [
  "*.png",
  "*.jpg",
  "*.jpeg",
  "dist",
  "pnpm-lock.yaml",
];

const template = (file: string): string => {
  const text = TEMPLATE_FILES[file];
  if (text === undefined) {
    throw new Error(`The template has no ${file}.`);
  }
  return text;
};

const isRecord = (value: unknown): value is Json =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/** package.json with oxlint and oxfmt in place of ESLint and Prettier. */
export function oxcManifest<T extends Json>(manifest: T): T {
  const next: Json = { ...manifest };
  const scripts = isRecord(manifest.scripts) ? { ...manifest.scripts } : {};
  for (const [name, [was, now]] of Object.entries(SCRIPTS)) {
    if (scripts[name] === was) {
      scripts[name] = now;
    }
  }
  next.scripts = scripts;

  const versions = JSON.parse(template("package.json")) as {
    devDependencies: Record<string, string>;
  };
  const dev = Object.entries(
    isRecord(manifest.devDependencies) ? manifest.devDependencies : {},
  ).filter(([name]) => !OLD_TOOLS.includes(name));
  for (const name of NEW_TOOLS) {
    if (!dev.some(([have]) => have === name)) {
      dev.push([name, versions.devDependencies[name]]);
    }
  }
  next.devDependencies = Object.fromEntries(
    dev.toSorted(([a], [b]) => a.localeCompare(b)),
  );
  delete next.prettier;

  const staged = manifest["lint-staged"];
  if (isRecord(staged)) {
    const swap = (command: unknown): unknown =>
      typeof command === "string" ? (STAGED[command] ?? command) : command;
    next["lint-staged"] = Object.fromEntries(
      Object.entries(staged).map(([glob, commands]) => [
        glob,
        Array.isArray(commands) ? commands.map(swap) : swap(commands),
      ]),
    );
  }
  return next as T;
}

async function readText(file: string): Promise<string | undefined> {
  return readFile(file, "utf8").catch(() => undefined);
}

/**
 * The files besides package.json: the oxlint and oxfmt configs in, ESLint's and Prettier's out,
 * with any ignore lines of the user's own carried into .oxfmtrc.json, and the editor told to use
 * oxc. Resolves to the files it wrote, to be formatted once oxfmt is installed.
 */
export async function oxcFiles(root: string): Promise<string[]> {
  const written: string[] = [];
  const at = (file: string) => path.join(root, file);

  if ((await readText(at(".oxlintrc.json"))) === undefined) {
    await writeFile(at(".oxlintrc.json"), template(".oxlintrc.json"));
    written.push(".oxlintrc.json");
  }
  const ignored = await readText(at(".prettierignore"));
  if ((await readText(at(".oxfmtrc.json"))) === undefined) {
    const config = JSON.parse(template(".oxfmtrc.json")) as {
      ignorePatterns: string[];
    };
    const own = (ignored ?? "")
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(
        (line) =>
          line !== "" &&
          !line.startsWith("#") &&
          !OLD_PRETTIER_IGNORE.includes(line),
      );
    config.ignorePatterns = [...config.ignorePatterns, ...own];
    await writeFile(
      at(".oxfmtrc.json"),
      own.length === 0
        ? template(".oxfmtrc.json")
        : `${JSON.stringify(config, null, 2)}\n`,
    );
    written.push(".oxfmtrc.json");
  }
  await rm(at(".prettierignore"), { force: true });
  await rm(at("eslint.config.js"), { force: true });

  for (const file of [
    ".vscode/extensions.json",
    ".devcontainer/devcontainer.json",
  ]) {
    const text = await readText(at(file));
    if (text === undefined) {
      continue;
    }
    const next = text
      .replace(/"esbenp\.prettier-vscode"/g, '"oxc.oxc-vscode"')
      .replace(/"dbaeumer\.vscode-eslint",?\s*/g, "");
    if (next !== text) {
      await writeFile(at(file), next);
      written.push(file);
    }
  }
  return written;
}
