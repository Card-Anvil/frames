import type ts from "typescript";

import { writeFileAtomic } from "../../cli/atomic.js";
import type { FramePath } from "../../manifest/walk.js";
import { formatPath, getAtPath, setAtPath } from "../../manifest/walk.js";
import { type Edit, renderLiteral } from "./applyEdits.js";
import type { BoxSetRef } from "./impact.js";
import { type ReadTypes, readTypes } from "./reads.js";
import {
  type ResolveContext,
  type ResolvedContainer,
  type SourceLocation,
  resolveContainerChain,
} from "./resolvePath.js";
import {
  type Splice,
  appendEntry,
  applySplices,
  indentUnit,
  lineIndent,
  ownProperty,
  renderKey,
} from "./structural.js";

/**
 * Gives one box set its own value where several read one literal.
 *
 * Frames share heavily: `token: regular` hands the normal layout's whole config
 * to tokens, and `{ ...boxes, ptImage }` hands one set's boxes to another. To
 * centre only the token's title, the token's path has to stop going through
 * the literal the normal layout reads. This finds the deepest object on the
 * edited path that no other box set reaches the same way, and writes the
 * value there, spreading what was read before:
 *
 * ```ts
 * token: {
 *   ...regular,
 *   boxes: {
 *     ...regular.boxes,
 *     title: { ...regular.boxes.title, textAlign: "center" },
 *   },
 * },
 * ```
 *
 * Each read is written with `?.` only where its type can be `undefined`, as
 * the frame's TypeScript settings say (`reads.ts`), so the result passes both
 * `tsc` and a type-aware linter.
 *
 * "The same way" is the same object *and* the same rest of the path: the
 * `layouts` object is read by every layout, but writing its `token` entry
 * changes only what is read through `layouts.token`.
 *
 * It only writes. The caller loads the frame again and checks that the edited
 * paths, and nothing else, changed — `restoreFork` puts the files back if
 * not — since a spread rewritten by text is exactly the kind of change that
 * could quietly move something else.
 */

export interface ForkOptions {
  readonly ctx: ResolveContext;
  readonly entryFile: string;
  readonly exportName: string;
  /** The frame as most recently loaded. */
  readonly frame: unknown;
  /** Every `kind: "boxes"` slot in the frame. */
  readonly boxSets: readonly BoxSetRef[];
  /** Edits inside one box set. Each is forked in turn. */
  readonly edits: readonly Edit[];
}

export interface ForkRejection {
  readonly path: FramePath;
  readonly reason:
    | "not-in-a-box-set"
    | "in-a-list"
    | "not-repeatable"
    | "ambiguous-spread"
    | "omitted"
    | "no-own-place"
    | "unreadable";
  readonly detail: string;
  readonly source?: SourceLocation;
}

export type ForkResult =
  | {
      readonly ok: true;
      /** Each file written, with its text before, to restore it from. */
      readonly before: ReadonlyMap<string, string>;
      /** Where each edit was written: the path of the object it went into. */
      readonly at: readonly FramePath[];
    }
  | ({ readonly ok: false } & ForkRejection);

/** A path segment that indexes a list. */
const isIndex = (segment: string | number): boolean =>
  typeof segment === "number" || /^\d+$/.test(segment);

const sameNode = (a: ResolvedContainer, b: ResolvedContainer): boolean =>
  a.file === b.file &&
  a.node.getStart(a.sourceFile) === b.node.getStart(b.sourceFile);

const samePath = (a: FramePath, b: FramePath): boolean =>
  a.length === b.length &&
  a.every((segment, i) => String(segment) === String(b[i]));

function boxSetOf(
  path: FramePath,
  boxSets: readonly BoxSetRef[],
): BoxSetRef | undefined {
  return boxSets.find(
    (set) =>
      path.length > set.path.length &&
      set.path.every((segment, i) => String(path[i]) === segment),
  );
}

/** An expression to read from again: its text, and its node, for its type. */
interface Origin {
  readonly text: string;
  readonly node: ts.Expression;
}

/**
 * An expression that is safe to write again where it stands: a name, or a
 * name's members read with fixed keys. Undefined when it isn't one.
 */
function repeatable(
  api: ResolveContext["api"],
  node: ts.Expression,
  sourceFile: ts.SourceFile,
): Origin | undefined {
  let current: ts.Expression = node;
  while (
    api.isParenthesizedExpression(current) ||
    api.isAsExpression(current) ||
    api.isSatisfiesExpression(current) ||
    api.isNonNullExpression(current)
  ) {
    current = current.expression;
  }
  const text = current.getText(sourceFile);
  for (let part: ts.Expression = current; ;) {
    if (api.isIdentifier(part)) {
      return { text, node: current };
    }
    if (api.isPropertyAccessExpression(part)) {
      part = part.expression;
      continue;
    }
    if (
      api.isElementAccessExpression(part) &&
      (api.isStringLiteral(part.argumentExpression) ||
        api.isNumericLiteral(part.argumentExpression))
    ) {
      part = part.expression;
      continue;
    }
    return undefined;
  }
}

/** `base` read at `key`, with `?.` when `base` may be missing. */
function member(base: string, key: string, optional: boolean): string {
  return /^[A-Za-z_$][\w$]*$/.test(key)
    ? `${base}${optional ? "?." : "."}${key}`
    : `${base}${optional ? "?." : ""}[${JSON.stringify(key)}]`;
}

/**
 * Whether each read from `origin` at `keys` needs `?.`. Where the types
 * don't say, the first read is plain and later ones optional, which `tsc`
 * always accepts.
 */
function readsFrom(
  types: ReadTypes,
  file: string,
  origin: Origin,
  keys: readonly string[],
): (depth: number) => boolean {
  const answers = types.optional(file, origin.node, keys);
  return (depth) => answers[depth] ?? depth > 0;
}

/**
 * The value written in place of what `base` gives, with `rest` set to
 * `value`: each level spreads what it replaces. A level the frame doesn't
 * have is written without a spread, since there is nothing to keep.
 */
function nested(
  base: { readonly text: string; readonly read: number } | undefined,
  rest: readonly string[],
  value: Edit["value"],
  indent: string,
  unit: string,
  exists: (depth: number) => boolean,
  optional: (read: number) => boolean,
  depth = 0,
): string {
  const [key, ...deeper] = rest;
  if (key === undefined) {
    return renderLiteral(value, '"');
  }
  const inner = indent + unit;
  const child =
    base && exists(depth + 1)
      ? {
          text: member(base.text, key, optional(base.read)),
          read: base.read + 1,
        }
      : undefined;
  const entries = [
    ...(base ? [`...${base.text}`] : []),
    `${renderKey(key)}: ${nested(child, deeper, value, inner, unit, exists, optional, depth + 1)}`,
  ];
  return `{\n${entries.map((entry) => `${inner}${entry},`).join("\n")}\n${indent}}`;
}

/** Writes one edit at the deepest object only its box set reaches, or says why it can't. */
function forkOne(
  options: Omit<ForkOptions, "edits">,
  types: ReadTypes,
  edit: Edit,
): { splices: Splice[]; file: string; at: FramePath } | ForkRejection {
  const { ctx, entryFile, exportName, frame, boxSets } = options;
  const { api } = ctx;
  const target = edit.path;
  const set = boxSetOf(target, boxSets);
  if (!set) {
    return {
      path: target,
      reason: "not-in-a-box-set",
      detail: `${formatPath(target)} isn't in a box set, so it has no layout of its own to give a value.`,
    };
  }
  const tail = target.slice(set.path.length);
  const chain = resolveContainerChain(ctx, entryFile, exportName, target);
  const others = boxSets
    .filter((other) => other !== set)
    .map((other) => {
      const path = [...other.path, ...tail];
      return {
        path,
        chain: resolveContainerChain(ctx, entryFile, exportName, path),
      };
    });

  let refusal: ForkRejection | undefined;
  for (let i = target.length - 1; i >= 0; i--) {
    const container = chain[i];
    if (
      !container?.editable ||
      !api.isObjectLiteralExpression(container.node)
    ) {
      continue;
    }
    const suffix = target.slice(i);
    const shared = others.some((other) =>
      other.chain.some(
        (candidate, j) =>
          candidate.editable &&
          sameNode(candidate, container) &&
          samePath(other.path.slice(j), suffix),
      ),
    );
    if (shared) {
      continue;
    }
    const written = writeAt(
      ctx,
      types,
      frame,
      target,
      i,
      container,
      edit.value,
    );
    if ("splices" in written) {
      return { ...written, at: target.slice(0, i) };
    }
    refusal ??= written;
  }
  return (
    refusal ?? {
      path: target,
      reason: "no-own-place",
      detail: `Every object on the way to ${formatPath(target)} is read by another box set too, so it can't be given its own value here.`,
    }
  );
}

/** The splices writing `target` into `container`, the object at `target.slice(0, i)`. */
function writeAt(
  ctx: ResolveContext,
  types: ReadTypes,
  frame: unknown,
  target: FramePath,
  i: number,
  container: ResolvedContainer,
  value: Edit["value"],
): { splices: Splice[]; file: string } | ForkRejection {
  const { api } = ctx;
  const node = container.node as ts.ObjectLiteralExpression;
  const { sourceFile } = container;
  const text = sourceFile.text;
  const key = String(target[i]);
  const rest = target.slice(i + 1).map(String);
  const where = formatPath(target);

  if (rest.slice(0, -1).some(isIndex) || isIndex(key)) {
    return {
      path: target,
      reason: "in-a-list",
      detail: `${where} is inside a list, which can't be copied a level at a time.`,
    };
  }
  if (container.omitted.has(key)) {
    return {
      path: target,
      reason: "omitted",
      detail: `"${key}" is removed by \`omit(…)\` at ${formatPath(target.slice(0, i))}.`,
    };
  }
  const unit = indentUnit(text);
  const exists = (depth: number) =>
    getAtPath(frame, target.slice(0, i + 1 + depth)) !== undefined;

  const own = ownProperty(api, node, key);
  if (own && !own.spreadAfter) {
    const property = node.properties[own.index];
    if (!property) {
      return {
        path: target,
        reason: "unreadable",
        detail: `Could not read ${where}.`,
      };
    }
    const written = api.isShorthandPropertyAssignment(property)
      ? property.name
      : api.isPropertyAssignment(property)
        ? property.initializer
        : undefined;
    if (written !== undefined && rest.length === 0) {
      // The value itself is written here, and nothing else reads this object that way.
      return {
        file: container.file,
        splices: [
          {
            start: api.isShorthandPropertyAssignment(property)
              ? property.getStart(sourceFile)
              : written.getStart(sourceFile),
            end: written.getEnd(),
            text: api.isShorthandPropertyAssignment(property)
              ? `${renderKey(key)}: ${renderLiteral(value, '"')}`
              : renderLiteral(value, written.getText(sourceFile)),
          },
        ],
      };
    }
    const base =
      written === undefined ? undefined : repeatable(api, written, sourceFile);
    if (written === undefined || base === undefined) {
      return {
        path: target,
        reason: "not-repeatable",
        detail: `${formatPath(target.slice(0, i + 1))} is written as \`${(written ?? property).getText(sourceFile)}\`, which the studio won't copy; give this layout its own value in the source.`,
      };
    }
    const indent = lineIndent(text, property.getStart(sourceFile));
    const replacement = nested(
      exists(0) ? { text: base.text, read: 0 } : undefined,
      rest,
      value,
      indent,
      unit,
      exists,
      readsFrom(types, container.file, base, rest),
    );
    const range = api.isShorthandPropertyAssignment(property)
      ? {
          start: property.getStart(sourceFile),
          text: `${renderKey(key)}: ${replacement}`,
        }
      : { start: written.getStart(sourceFile), text: replacement };
    return {
      file: container.file,
      splices: [
        { start: range.start, end: written.getEnd(), text: range.text },
      ],
    };
  }

  // Not written here, or a spread after it decides: it comes from a spread, or isn't there.
  const spreads = node.properties
    .slice(own ? own.index + 1 : 0)
    .filter((property) => api.isSpreadAssignment(property));
  let base: string | undefined;
  let optional: (read: number) => boolean = (read) => read > 0;
  if (exists(0)) {
    if (spreads.length !== 1) {
      return {
        path: target,
        reason: "ambiguous-spread",
        detail: `${formatPath(target.slice(0, i + 1))} comes from one of ${String(spreads.length)} spreads here, and the studio can't tell which.`,
      };
    }
    const spread = spreads[0];
    const from =
      spread && api.isSpreadAssignment(spread)
        ? repeatable(api, spread.expression, sourceFile)
        : undefined;
    if (from === undefined) {
      return {
        path: target,
        reason: "not-repeatable",
        detail: `${formatPath(target.slice(0, i + 1))} comes from a spread the studio won't copy; give this layout its own value in the source.`,
      };
    }
    optional = readsFrom(types, container.file, from, [key, ...rest]);
    base = member(from.text, key, optional(0));
  }
  return {
    file: container.file,
    splices: [
      appendEntry(
        container,
        (indent) =>
          `${renderKey(key)}: ${nested(
            base === undefined ? undefined : { text: base, read: 1 },
            rest,
            value,
            indent,
            unit,
            exists,
            optional,
          )}`,
      ),
    ],
  };
}

/**
 * Forks each edit in turn, writing as it goes so the next one is resolved
 * against the source the last one left. Nothing is left written on a refusal.
 */
export async function forkEdits(options: ForkOptions): Promise<ForkResult> {
  const { ctx, edits } = options;
  const before = new Map<string, string>();
  const at: FramePath[] = [];
  let frame = structuredClone(options.frame);
  const types = readTypes(ctx.api);

  for (const edit of edits) {
    const result = forkOne({ ...options, frame }, types, edit);
    if (!("splices" in result)) {
      await restoreFork(ctx, before);
      return { ok: false, ...result };
    }
    const text = ctx.index.text(result.file);
    if (text === undefined) {
      await restoreFork(ctx, before);
      return {
        ok: false,
        path: edit.path,
        reason: "unreadable",
        detail: `Could not read ${result.file}.`,
      };
    }
    if (!before.has(result.file)) {
      before.set(result.file, text);
    }
    await writeFileAtomic(result.file, applySplices(text, result.splices));
    ctx.index.invalidate(result.file);
    types.invalidate();
    at.push(result.at);
    frame = structuredClone(frame);
    setAtPath(frame, edit.path, edit.value);
  }
  return { ok: true, before, at };
}

/** Puts back the files a fork wrote. */
export async function restoreFork(
  ctx: ResolveContext,
  before: ReadonlyMap<string, string>,
): Promise<void> {
  for (const [file, text] of before) {
    await writeFileAtomic(file, text);
    ctx.index.invalidate(file);
  }
}

/** Whether two loaded frames hold the same values, whatever order their keys are in. */
export function sameValue(a: unknown, b: unknown): boolean {
  if (a === b) {
    return true;
  }
  if (Array.isArray(a) || Array.isArray(b)) {
    return (
      Array.isArray(a) &&
      Array.isArray(b) &&
      a.length === b.length &&
      a.every((item, i) => sameValue(item, b[i]))
    );
  }
  if (
    typeof a !== "object" ||
    typeof b !== "object" ||
    a === null ||
    b === null
  ) {
    return false;
  }
  const keysA = Object.keys(a).filter(
    (key) => (a as Record<string, unknown>)[key] !== undefined,
  );
  const keysB = Object.keys(b).filter(
    (key) => (b as Record<string, unknown>)[key] !== undefined,
  );
  return (
    keysA.length === keysB.length &&
    keysA.every((key) =>
      sameValue(
        (a as Record<string, unknown>)[key],
        (b as Record<string, unknown>)[key],
      ),
    )
  );
}
