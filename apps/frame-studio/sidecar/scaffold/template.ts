/**
 * The files a new frames repository starts with: what Card-Anvil/frame-template held, which this
 * replaces. Kept in `template/` beside this file, each with `.tmpl` added so no tool here
 * mistakes them for this repository's own, and bundled into the sidecar as text.
 */
import file0 from "./template/.devcontainer/devcontainer.json.tmpl?raw";
import file1 from "./template/.editorconfig.tmpl?raw";
import file2 from "./template/.gitattributes.tmpl?raw";
import file3 from "./template/.github/ISSUE_TEMPLATE/config.yml.tmpl?raw";
import file4 from "./template/.github/dependabot.yml.tmpl?raw";
import file5 from "./template/.github/workflows/release.yml.tmpl?raw";
import file6 from "./template/.github/workflows/validate.yml.tmpl?raw";
import file7 from "./template/.gitignore.tmpl?raw";
import file8 from "./template/.husky/pre-commit.tmpl?raw";
import file9 from "./template/.oxfmtrc.json.tmpl?raw";
import file10 from "./template/.oxlintrc.json.tmpl?raw";
import file11 from "./template/.vscode/extensions.json.tmpl?raw";
import file12 from "./template/AGENTS.md.tmpl?raw";
import file13 from "./template/CLAUDE.md.tmpl?raw";
import file14 from "./template/LICENSE.tmpl?raw";
import file15 from "./template/README.md.tmpl?raw";
import file16 from "./template/package.json.tmpl?raw";
import file17 from "./template/pnpm-workspace.yaml.tmpl?raw";
import file18 from "./template/tsconfig.json.tmpl?raw";

/** Each file, by its path in the new repository. */
export const TEMPLATE_FILES: Readonly<Record<string, string>> = {
  ".devcontainer/devcontainer.json": file0,
  ".editorconfig": file1,
  ".gitattributes": file2,
  ".github/ISSUE_TEMPLATE/config.yml": file3,
  ".github/dependabot.yml": file4,
  ".github/workflows/release.yml": file5,
  ".github/workflows/validate.yml": file6,
  ".gitignore": file7,
  ".husky/pre-commit": file8,
  ".oxfmtrc.json": file9,
  ".oxlintrc.json": file10,
  ".vscode/extensions.json": file11,
  "AGENTS.md": file12,
  "CLAUDE.md": file13,
  LICENSE: file14,
  "README.md": file15,
  "package.json": file16,
  "pnpm-workspace.yaml": file17,
  "tsconfig.json": file18,
};
