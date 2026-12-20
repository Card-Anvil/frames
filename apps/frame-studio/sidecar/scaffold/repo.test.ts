import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import { afterEach, describe, expect, it } from "vitest";

import { migrateScaffold, scaffoldStatus } from "./migrations.ts";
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
      frameStudio: { scaffold: 1 },
    });
    expect(manifest.scripts).not.toHaveProperty("studio");
    expect(files.LICENSE).toContain("Copyright (c) 2027 Ada Lovelace");
    expect(Object.keys(files)).toContain(".github/workflows/release.yml");
  });
});

describe("createRepository", { timeout: 30_000 }, () => {
  it("writes the template and a private example frame into an empty folder", async () => {
    const dir = folder();
    await createRepository({ ...request, dir });
    const meta = JSON.parse(
      readFileSync(path.join(dir, "frames/example/frame.meta.json"), "utf8"),
    ) as Record<string, unknown>;
    expect(meta).toMatchObject({ id: "com.example.example", private: true });
    expect(await scaffoldStatus(dir)).toMatchObject({
      managed: true,
      version: 1,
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
    expect(before).toMatchObject({ managed: true, version: 0, latest: 1 });
    expect(before.pending).toHaveLength(1);
    const after = await migrateScaffold(dir);
    expect(after).toMatchObject({ version: 1, pending: [] });
    const manifest = JSON.parse(
      readFileSync(path.join(dir, "package.json"), "utf8"),
    ) as { scripts: Record<string, string>; frameStudio: unknown };
    expect(manifest.scripts).toEqual({ validate: "frame-kit validate" });
    expect(manifest.frameStudio).toEqual({ scaffold: 1 });
  });

  it("leave a repository with tooling of its own alone", async () => {
    const dir = folder();
    writeFileSync(
      path.join(dir, "package.json"),
      JSON.stringify({ scripts: { validate: "pnpm -r validate" } }),
    );
    expect(await migrateScaffold(dir)).toMatchObject({ managed: false });
  });
});
