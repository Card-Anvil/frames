import { createHash } from "node:crypto";
import path from "node:path";

import type ts from "typescript";

import { writeFileAtomic } from "../../cli/atomic.js";
import type { FramePath } from "../../manifest/walk.js";
import { formatPath, getAtPath } from "../../manifest/walk.js";
import type { EditableValue } from "./applyEdits.js";
import {
  type ResolveContext,
  type ResolvedContainer,
  type SourceLocation,
  type UnsupportedReason,
  resolveFrameContainer,
} from "./resolvePath.js";

/** A file a value imports, rather than a value written in place: an image or a font. */
export interface AssetRef {
  /** The file, absolute. It is imported from the file the value is written in. */
  readonly $asset: string;
}

/** A value a structural edit writes: what the contract holds, built of literals and files. */
export type InsertValue =
  | EditableValue
  | AssetRef
  | readonly InsertValue[]
  | { readonly [key: string]: InsertValue };

/**
 * A change to a frame's shape rather than to one literal:
 *
 * - `insert` adds a property the object at its parent path doesn't write.
 * - `append` adds an element to the end of the list at `path`.
 * - `remove` takes out a property, or an element of a list with no spreads.
 * - `asset` points the property at `path` at a file, importing it.
 */
export type StructuralEdit =
  | {
      readonly op: "insert";
      readonly path: FramePath;
      readonly value: InsertValue;
    }
  | {
      readonly op: "append";
      readonly path: FramePath;
      readonly value: InsertValue;
    }
  | { readonly op: "remove"; readonly path: FramePath }
  | { readonly op: "asset"; readonly path: FramePath; readonly file: string };

export interface StructuralRejection {
  readonly reason:
    | UnsupportedReason
    | "exists"
    | "absent"
    | "overridden"
    | "spread"
    | "empty-path";
  readonly detail: string;
  readonly source?: SourceLocation;
}

export type StructuralResult =
  | {
      readonly ok: true;
      readonly file: string;
      /** The file's new sha256, for the caller's self-write map. */
      readonly hash: string;
    }
  | ({ readonly ok: false } & StructuralRejection);

export interface StructuralOptions {
  readonly ctx: ResolveContext;
  readonly entryFile: string;
  readonly exportName: string;
  /** The frame as most recently loaded: what the edit is checked against. */
  readonly frame: unknown;
  readonly edit: StructuralEdit;
}

const sha256 = (text: string) =>
  createHash("sha256").update(text).digest("hex");

const refuse = (
  reason: StructuralRejection["reason"],
  detail: string,
  source?: SourceLocation,
): StructuralResult =>
  source
    ? { ok: false, reason, detail, source }
    : { ok: false, reason, detail };

const isAssetRef = (value: InsertValue): value is AssetRef =>
  typeof value === "object" &&
  !Array.isArray(value) &&
  typeof (value as { $asset?: unknown }).$asset === "string";

const IDENTIFIER = /^[A-Za-z_$][\w$]*$/;

/** A property key as Prettier writes it: bare when it can be, quoted otherwise. */
export function renderKey(key: string): string {
  return IDENTIFIER.test(key) ? key : JSON.stringify(key);
}

/** One text change: `[start, end)` replaced by `text`. */
export interface Splice {
  readonly start: number;
  readonly end: number;
  readonly text: string;
}

/**
 * Imports a file needs, named as they will be written, collected while values
 * are rendered.
 */
class Imports {
  /** Identifier by absolute file. */
  readonly added = new Map<string, string>();

  constructor(
    private readonly api: ResolveContext["api"],
    private readonly sourceFile: ts.SourceFile,
  ) {}

  /** The name `file` is imported as here, reusing an existing default import of it. */
  nameFor(file: string): string {
    const existing = this.existingImport(file);
    if (existing !== undefined) {
      return existing;
    }
    const known = this.added.get(file);
    if (known !== undefined) {
      return known;
    }
    const stem = path.basename(file, path.extname(file));
    const words = stem.split(/[^A-Za-z0-9]+/).filter(Boolean);
    let base = words
      .map((word, i) =>
        i === 0
          ? word.charAt(0).toLowerCase() + word.slice(1)
          : word.charAt(0).toUpperCase() + word.slice(1),
      )
      .join("");
    if (!IDENTIFIER.test(base)) {
      base = `asset${base.charAt(0).toUpperCase()}${base.slice(1)}`;
    }
    const taken = (name: string) =>
      new RegExp(`\\b${name.replaceAll("$", "\\$")}\\b`).test(
        this.sourceFile.text,
      ) || [...this.added.values()].includes(name);
    let name = base;
    for (let n = 2; taken(name); n++) {
      name = `${base}${String(n)}`;
    }
    this.added.set(file, name);
    return name;
  }

  /** The specifier `file` is imported by from this file. */
  specifier(file: string): string {
    const relative = path
      .relative(path.dirname(this.sourceFile.fileName), file)
      .replaceAll("\\", "/");
    return relative.startsWith(".") ? relative : `./${relative}`;
  }

  private existingImport(file: string): string | undefined {
    const { api } = this;
    const wanted = this.specifier(file);
    for (const statement of this.sourceFile.statements) {
      if (
        api.isImportDeclaration(statement) &&
        api.isStringLiteral(statement.moduleSpecifier) &&
        statement.moduleSpecifier.text === wanted &&
        statement.importClause?.name
      ) {
        return statement.importClause.name.text;
      }
    }
    return undefined;
  }

  /** The splice that writes the new imports, after the last one there. */
  splice(): Splice | undefined {
    if (this.added.size === 0) {
      return undefined;
    }
    const { api, sourceFile } = this;
    const lines = [...this.added].map(
      ([file, name]) => `import ${name} from "${this.specifier(file)}";`,
    );
    const imports = sourceFile.statements.filter((statement) =>
      api.isImportDeclaration(statement),
    );
    const last = imports.at(-1);
    if (last) {
      return {
        start: last.getEnd(),
        end: last.getEnd(),
        text: `\n${lines.join("\n")}`,
      };
    }
    return { start: 0, end: 0, text: `${lines.join("\n")}\n\n` };
  }
}

/** The indentation of the line `position` is on. */
export function lineIndent(text: string, position: number): string {
  const lineStart = text.lastIndexOf("\n", position - 1) + 1;
  return /^[ \t]*/.exec(text.slice(lineStart))?.[0] ?? "";
}

/** The file's indent step: what its first indented line uses, or two spaces. */
export function indentUnit(text: string): string {
  const found = /\n([ \t]+)\S/.exec(text);
  return found?.[1]?.startsWith("\t") ? "\t" : "  ";
}

/**
 * `value` as source, as Prettier would write it: scalars and files inline,
 * objects and lists one entry a line.
 */
export function renderValue(
  value: InsertValue,
  indent: string,
  unit: string,
  imports: Imports,
): string {
  if (typeof value === "string") {
    return JSON.stringify(value);
  }
  if (typeof value === "number") {
    return Number.isInteger(value) ? String(value) : String(Math.round(value));
  }
  if (typeof value === "boolean") {
    return String(value);
  }
  if (isAssetRef(value)) {
    return imports.nameFor(value.$asset);
  }
  const inner = indent + unit;
  if (Array.isArray(value)) {
    const items = value as readonly InsertValue[];
    if (items.length === 0) {
      return "[]";
    }
    return `[\n${items.map((item) => `${inner}${renderValue(item, inner, unit, imports)},`).join("\n")}\n${indent}]`;
  }
  const entries = Object.entries(value as Record<string, InsertValue>);
  if (entries.length === 0) {
    return "{}";
  }
  return `{\n${entries.map(([key, item]) => `${inner}${renderKey(key)}: ${renderValue(item, inner, unit, imports)},`).join("\n")}\n${indent}}`;
}

/** Whether a container is written across lines, so a new entry goes on its own. */
function isMultiline(
  text: string,
  node: ts.ObjectLiteralExpression | ts.ArrayLiteralExpression,
  sourceFile: ts.SourceFile,
): boolean {
  return text.slice(node.getStart(sourceFile), node.getEnd()).includes("\n");
}

/** The splice adding `entry` (already rendered) as the container's last entry. */
export function appendEntry(
  container: ResolvedContainer,
  render: (indent: string) => string,
): Splice {
  const { node, sourceFile } = container;
  const text = sourceFile.text;
  const unit = indentUnit(text);
  const entries = "properties" in node ? node.properties : node.elements;
  const start = node.getStart(sourceFile);
  const end = node.getEnd();
  const last = entries.at(-1);

  if (!last) {
    // An empty `{}` or `[]` opens up onto lines of its own.
    const outer = lineIndent(text, start);
    const inner = outer + unit;
    const [open, close] = "properties" in node ? ["{", "}"] : ["[", "]"];
    return {
      start,
      end,
      text: `${open}\n${inner}${render(inner)},\n${outer}${close}`,
    };
  }

  if (!isMultiline(text, node, sourceFile)) {
    const indent = lineIndent(text, start);
    return {
      start: last.getEnd(),
      end: last.getEnd(),
      text: `, ${render(indent)}`,
    };
  }

  const indent = lineIndent(text, last.getStart(sourceFile));
  if (entries.hasTrailingComma) {
    const comma = text.indexOf(",", last.getEnd());
    return {
      start: comma + 1,
      end: comma + 1,
      text: `\n${indent}${render(indent)},`,
    };
  }
  return {
    start: last.getEnd(),
    end: last.getEnd(),
    text: `,\n${indent}${render(indent)},`,
  };
}

/** The splice taking entry `index` out of its container, with its comma and line. */
function removeEntry(container: ResolvedContainer, index: number): Splice {
  const { node, sourceFile } = container;
  const text = sourceFile.text;
  const entries = "properties" in node ? node.properties : node.elements;
  const entry = entries[index];
  if (!entry) {
    throw new Error(`no entry ${String(index)}`);
  }
  if (entries.length === 1) {
    return {
      start: node.getStart(sourceFile),
      end: node.getEnd(),
      text: "properties" in node ? "{}" : "[]",
    };
  }
  const next = entries[index + 1];
  if (next) {
    // Through to where the next entry's own leading trivia begins.
    return { start: entry.getFullStart(), end: next.getFullStart(), text: "" };
  }
  // The last one: take the comma before it, and its own, if any.
  const previous = entries[index - 1];
  const after = entries.hasTrailingComma
    ? text.indexOf(",", entry.getEnd()) + 1
    : entry.getEnd();
  return {
    start: previous ? previous.getEnd() : entry.getFullStart(),
    end: after,
    text: entries.hasTrailingComma && previous ? "," : "",
  };
}

/** The index of the property that writes `key` last in `node`, and whether a spread follows it. */
export function ownProperty(
  api: ResolveContext["api"],
  node: ts.ObjectLiteralExpression,
  key: string,
): { index: number; spreadAfter: boolean } | undefined {
  let found: number | undefined;
  let spreadAfter = false;
  node.properties.forEach((property, index) => {
    const name =
      (api.isPropertyAssignment(property) ||
        api.isShorthandPropertyAssignment(property)) &&
      (api.isIdentifier(property.name) ||
        api.isStringLiteral(property.name) ||
        api.isNumericLiteral(property.name))
        ? property.name.text
        : undefined;
    if (name === key) {
      found = index;
      spreadAfter = false;
    } else if (found !== undefined && api.isSpreadAssignment(property)) {
      spreadAfter = true;
    }
  });
  return found === undefined ? undefined : { index: found, spreadAfter };
}

/** Default imports among `names` that no identifier outside the imports uses. */
function unusedImports(
  api: ResolveContext["api"],
  sourceFile: ts.SourceFile,
  names: ReadonlySet<string>,
): Splice[] {
  // Every identifier written outside an import: a path such as "./preview.png"
  // is a string, so it doesn't count as a use of `preview`.
  const used = new Set<string>();
  const visit = (node: ts.Node): void => {
    if (api.isImportDeclaration(node)) {
      return;
    }
    if (api.isIdentifier(node)) {
      used.add(node.text);
    }
    api.forEachChild(node, visit);
  };
  api.forEachChild(sourceFile, visit);

  const splices: Splice[] = [];
  for (const statement of sourceFile.statements) {
    const clause = api.isImportDeclaration(statement)
      ? statement.importClause
      : undefined;
    const name = clause?.name?.text;
    if (
      !clause ||
      name === undefined ||
      !names.has(name) ||
      clause.namedBindings
    ) {
      continue;
    }
    if (!used.has(name)) {
      const start = statement.getFullStart();
      splices.push({ start, end: statement.getEnd(), text: "" });
    }
  }
  return splices;
}

export function applySplices(text: string, splices: readonly Splice[]): string {
  let next = text;
  for (const splice of [...splices].sort((a, b) => b.start - a.start)) {
    next = next.slice(0, splice.start) + splice.text + next.slice(splice.end);
  }
  return next;
}

/** Identifiers in a stretch of source, for finding imports a removal leaves unused. */
function identifiersIn(text: string): Set<string> {
  return new Set(text.match(/[A-Za-z_$][\w$]*/g) ?? []);
}

/**
 * Adds to a frame's source or takes from it, or refuses and writes nothing.
 *
 * Like `applyEdits`, it changes only the characters it must: the new entry, the
 * imports it needs, or the entry taken out, so comments and the rest of the
 * file's formatting survive. What it writes is shaped as Prettier writes it,
 * and the repository's formatter settles the rest when it is committed.
 *
 * It is checked against the frame as loaded: it adds only what the frame
 * lacks, and takes out only what the source writes where it looks.
 */
export async function applyStructuralEdit(
  options: StructuralOptions,
): Promise<StructuralResult> {
  const { ctx, entryFile, exportName, frame, edit } = options;
  const { api } = ctx;

  const containerPath =
    edit.op === "append" ? edit.path : edit.path.slice(0, -1);
  const key = edit.op === "append" ? undefined : edit.path.at(-1);
  if (edit.op !== "append" && key === undefined) {
    return refuse("empty-path", "A frame itself can't be added or removed.");
  }

  const container = resolveFrameContainer(
    ctx,
    entryFile,
    exportName,
    containerPath,
  );
  if (!container.editable) {
    return refuse(container.reason, container.detail, container.source);
  }
  const { node, sourceFile } = container;
  const text = sourceFile.text;
  const unit = indentUnit(text);
  const imports = new Imports(api, sourceFile);
  const splices: Splice[] = [];
  let removedText = "";

  const loaded = getAtPath(frame, edit.path);
  const where = formatPath(edit.path);

  switch (edit.op) {
    case "append": {
      if (!api.isArrayLiteralExpression(node)) {
        return refuse("not-a-literal", `${where} isn't written as a list.`);
      }
      splices.push(
        appendEntry(container, (indent) =>
          renderValue(edit.value, indent, unit, imports),
        ),
      );
      break;
    }
    case "insert": {
      if (!api.isObjectLiteralExpression(node)) {
        return refuse(
          "not-a-literal",
          `${where}'s parent isn't written as an object.`,
        );
      }
      const name = String(key);
      if (loaded !== undefined || ownProperty(api, node, name)) {
        return refuse(
          "exists",
          `${where} is already written; change it instead.`,
        );
      }
      if (container.omitted.has(name)) {
        return refuse(
          "overridden",
          `"${name}" is removed by \`omit(…)\` here, so writing it would change nothing.`,
        );
      }
      splices.push(
        appendEntry(
          container,
          (indent) =>
            `${renderKey(name)}: ${renderValue(edit.value, indent, unit, imports)}`,
        ),
      );
      break;
    }
    case "remove":
    case "asset": {
      if (api.isArrayLiteralExpression(node)) {
        if (edit.op === "asset") {
          return refuse(
            "not-a-literal",
            `${where} is in a list; point it at a file from its form.`,
          );
        }
        if (node.elements.some((element) => api.isSpreadElement(element))) {
          return refuse(
            "spread",
            `${formatPath(containerPath)} spreads another list into itself, so its entries can't be told apart here.`,
          );
        }
        const index = Number(key);
        if (!Number.isInteger(index) || !node.elements[index]) {
          return refuse("absent", `${where} isn't in the list.`);
        }
        const element = node.elements[index];
        removedText = element.getText(sourceFile);
        splices.push(removeEntry(container, index));
        break;
      }
      const name = String(key);
      const own = ownProperty(api, node, name);
      if (own?.spreadAfter) {
        return refuse(
          "overridden",
          `A spread after "${name}" decides its value, so the property written here does nothing.`,
        );
      }
      if (edit.op === "remove") {
        if (!own) {
          return refuse(
            "absent",
            `${where} isn't written here: it comes from a spread or a default.`,
          );
        }
        const property = node.properties[own.index];
        removedText = property?.getText(sourceFile) ?? "";
        splices.push(removeEntry(container, own.index));
        break;
      }
      // asset
      if (!own) {
        if (loaded !== undefined) {
          return refuse(
            "absent",
            `${where} comes from a spread or a default; point it at a file where it is written.`,
          );
        }
        splices.push(
          appendEntry(
            container,
            () => `${renderKey(name)}: ${imports.nameFor(edit.file)}`,
          ),
        );
        break;
      }
      const property = node.properties[own.index];
      if (!property || !api.isPropertyAssignment(property)) {
        return refuse(
          "not-a-literal",
          `${where} is written as a shorthand; give it a value of its own first.`,
        );
      }
      const initializer = property.initializer;
      removedText = initializer.getText(sourceFile);
      const identifier = imports.nameFor(edit.file);
      splices.push({
        start: initializer.getStart(sourceFile),
        end: initializer.getEnd(),
        text: identifier,
      });
      if (removedText === identifier) {
        return { ok: true, file: container.file, hash: sha256(text) };
      }
      break;
    }
  }

  const importSplice = imports.splice();
  if (importSplice) {
    splices.push(importSplice);
  }
  let next = applySplices(text, splices);

  // An import only the removed text used goes too, or the frame stops
  // type-checking under `noUnusedLocals`.
  if (removedText !== "") {
    const reparsed = api.createSourceFile(
      sourceFile.fileName,
      next,
      api.ScriptTarget.Latest,
      true,
    );
    const orphaned = unusedImports(api, reparsed, identifiersIn(removedText));
    if (orphaned.length > 0) {
      next = applySplices(next, orphaned);
    }
  }

  await writeFileAtomic(container.file, next);
  ctx.index.invalidate(container.file);
  return { ok: true, file: container.file, hash: sha256(next) };
}
