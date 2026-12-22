import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import { afterEach, describe, expect, it, vi } from "vitest";

import {
  type MigrationTools,
  SCAFFOLD_VERSION,
  migrateScaffold,
  scaffoldStatus,
} from "./migrations.ts";
import { standIn } from "./example/standIn.ts";
import { checkNewRepo, createRepository, repoFiles } from "./repo.ts";

const made: string[] = [];
function folder(): string {
  const dir = mkdtempSync(path.join(tmpdir(), "frame-studio-repo-"));
  made.push(dir);
  return dir;
}
afterEach(() => {
  for (const dir of made.splice(0)) {
    rmSync(dir, { recursive: true, force: true });
  }
});

/** Stands in for the repository's package manager: nothing is installed in a test. */
function tools(): MigrationTools {
  return {
    install: vi.fn<MigrationTools["install"]>(() => Promise.resolve()),
    format: vi.fn<MigrationTools["format"]>(() => Promise.resolve()),
  };
}

const json = (dir: string, file: string): Record<string, unknown> =>
  JSON.parse(readFileSync(path.join(dir, file), "utf8")) as Record<
    string,
    unknown
  >;

const request = {
  dir: "",
  name: "Ada's Frames",
  description: "Frames by Ada.",
  author: "Ada Lovelace",
};

describe("repoFiles", { timeout: 30_000 }, () => {
  it("names the package, records the scaffold, and licenses it to its author", () => {
    const files = repoFiles(request, 2027);
    const manifest = JSON.parse(files["package.json"] ?? "") as Record<
      string,
      unknown
    >;
    expect(manifest).toMatchObject({
      name: "ada-s-frames",
      description: "Frames by Ada.",
      frameStudio: { scaffold: SCAFFOLD_VERSION },
    });
    expect(manifest.scripts).not.toHaveProperty("studio");
    expect(manifest.scripts).toMatchObject({
      lint: "oxlint",
      format: "oxfmt",
    });
    expect(Object.keys(files)).toEqual(
      expect.arrayContaining([".oxlintrc.json", ".oxfmtrc.json"]),
    );
    expect(Object.keys(files)).not.toContain("eslint.config.js");
    expect(files.LICENSE).toContain("Copyright (c) 2027 Ada Lovelace");
    expect(Object.keys(files)).toContain(".github/workflows/release.yml");
  });
});

describe("createRepository", { timeout: 30_000 }, () => {
  it("writes the template and a private example frame into an empty folder", async () => {
    const dir = folder();
    await createRepository({ ...request, dir }, standIn);
    const meta = JSON.parse(
      readFileSync(path.join(dir, "frames/example/frame.meta.json"), "utf8"),
    ) as Record<string, unknown>;
    expect(meta).toMatchObject({
      id: "com.example.example",
      private: true,
      author: { name: "Ada Lovelace" },
    });
    // The whole example: every layout, and the art for them.
    expect(existsSync(path.join(dir, "frames/example/turned/config.ts"))).toBe(
      true,
    );
    expect(existsSync(path.join(dir, "frames/example/preview.png"))).toBe(true);
    expect(await scaffoldStatus(dir)).toMatchObject({
      managed: true,
      version: SCAFFOLD_VERSION,
      pending: [],
    });
  });

  it("refuses a folder with something in it", async () => {
    const dir = folder();
    writeFileSync(path.join(dir, "notes.txt"), "");
    expect(await checkNewRepo(dir)).toMatch(/isn't empty/);
    await expect(createRepository({ ...request, dir })).rejects.toThrow(
      /isn't empty/,
    );
  });
});

describe("scaffold migrations", { timeout: 30_000 }, () => {
  it("bring a repository made from the template up to date", async () => {
    const dir = folder();
    writeFileSync(
      path.join(dir, "package.json"),
      JSON.stringify({
        name: "my-card-frames",
        scripts: { studio: "frame-kit studio", validate: "frame-kit validate" },
      }),
    );
    const before = await scaffoldStatus(dir);
    expect(before).toMatchObject({ managed: true, version: 0, latest: 2 });
    expect(before.pending).toHaveLength(2);
    const after = await migrateScaffold(dir, tools());
    expect(after).toMatchObject({ version: 2, pending: [] });
    const manifest = json(dir, "package.json");
    expect(manifest.scripts).toEqual({ validate: "frame-kit validate" });
    expect(manifest.frameStudio).toEqual({ scaffold: 2 });
  });

  it("move a repository from ESLint and Prettier to oxlint and oxfmt", async () => {
    const dir = folder();
    writeFileSync(
      path.join(dir, "package.json"),
      JSON.stringify({
        name: "my-card-frames",
        scripts: {
          validate: "frame-kit validate",
          lint: "eslint .",
          "lint:fix": "eslint --fix .",
          format: "prettier --write .",
          "format:ci": "prettier --check . --log-level warn",
        },
        devDependencies: {
          "@cardanvil/frame-kit": "^0.13.0",
          "@eslint/js": "^10.0.1",
          eslint: "^10.4.1",
          prettier: "^3.8.4",
          "typescript-eslint": "^8.61.0",
          typescript: "~6.0.3",
        },
        prettier: { importOrder: ["^@cardanvil/(.*)$", "^[./]"] },
        "lint-staged": {
          "*.{ts,tsx,js,mjs,cjs}": ["eslint --fix", "prettier --write"],
          "*.{json,md,css,yml,yaml}": ["prettier --write"],
        },
        frameStudio: { scaffold: 1 },
      }),
    );
    writeFileSync(path.join(dir, "eslint.config.js"), "export default [];\n");
    writeFileSync(
      path.join(dir, ".prettierignore"),
      "*.png\ndist\n# art exports\n.psd-export\n",
    );
    mkdirSync(path.join(dir, ".vscode"));
    writeFileSync(
      path.join(dir, ".vscode", "extensions.json"),
      JSON.stringify(
        {
          recommendations: [
            "dbaeumer.vscode-eslint",
            "esbenp.prettier-vscode",
            "editorconfig.editorconfig",
          ],
        },
        null,
        2,
      ),
    );

    const run = tools();
    expect(await migrateScaffold(dir, run)).toMatchObject({
      version: 2,
      pending: [],
    });

    const manifest = json(dir, "package.json") as {
      scripts: Record<string, string>;
      devDependencies: Record<string, string>;
      "lint-staged": Record<string, unknown>;
    };
    expect(manifest.scripts).toEqual({
      validate: "frame-kit validate",
      lint: "oxlint",
      "lint:fix": "oxlint --fix",
      format: "oxfmt",
      // Not the template's: the user's own, left alone.
      "format:ci": "prettier --check . --log-level warn",
    });
    expect(Object.keys(manifest.devDependencies)).toEqual([
      "@cardanvil/frame-kit",
      "oxfmt",
      "oxlint",
      "oxlint-tsgolint",
      "typescript",
    ]);
    expect(manifest).not.toHaveProperty("prettier");
    expect(manifest["lint-staged"]).toEqual({
      "*.{ts,tsx,js,mjs,cjs}": [
        "oxlint --fix --no-error-on-unmatched-pattern",
        "oxfmt --no-error-on-unmatched-pattern",
      ],
      "*.{json,md,css,yml,yaml}": ["oxfmt --no-error-on-unmatched-pattern"],
    });

    expect(existsSync(path.join(dir, "eslint.config.js"))).toBe(false);
    expect(existsSync(path.join(dir, ".prettierignore"))).toBe(false);
    expect(json(dir, ".oxlintrc.json")).toMatchObject({
      options: { typeAware: true },
    });
    // The user's own ignore line comes along; the template's own are there already.
    expect(json(dir, ".oxfmtrc.json")).toMatchObject({
      printWidth: 80,
      ignorePatterns: [
        "*.png",
        "*.jpg",
        "*.jpeg",
        "dist",
        "pnpm-lock.yaml",
        ".psd-export",
      ],
    });
    expect(json(dir, ".vscode/extensions.json")).toEqual({
      recommendations: ["oxc.oxc-vscode", "editorconfig.editorconfig"],
    });

    expect(run.install).toHaveBeenCalledWith(dir);
    expect(run.format).toHaveBeenCalledWith(
      dir,
      expect.arrayContaining([
        "package.json",
        ".oxlintrc.json",
        ".oxfmtrc.json",
        ".vscode/extensions.json",
      ]),
    );
  });

  it("leave a repository with tooling of its own alone", async () => {
    const dir = folder();
    writeFileSync(
      path.join(dir, "package.json"),
      JSON.stringify({ scripts: { validate: "pnpm -r validate" } }),
    );
    expect(await migrateScaffold(dir, tools())).toMatchObject({
      managed: false,
    });
  });
});
