import path from "node:path";
import type ts from "typescript";

import type { TypeScriptApi } from "./ts.js";

/**
 * Which reads in a chain such as `regular.boxes.title` need `?.`, from the
 * types the frame's own TypeScript settings give them.
 *
 * A fork writes reads like that to spread what a layout had before. Written
 * with `.` where the type can be `undefined`, the frame stops type-checking;
 * written with `?.` where it can't, a type-aware linter refuses the commit
 * (`no-unnecessary-condition`), and its fix is only a suggestion, which no
 * `--fix` applies. Only the type checker can tell the two apart.
 *
 * A program is built for the file a question is about, with the `tsconfig.json`
 * nearest it, once until `invalidate` says the files on disk have moved on. With
 * no `tsconfig.json`, or a file the program doesn't hold as the parser read it,
 * every answer is `undefined`, and the caller writes what it would have without
 * types.
 */
export interface ReadTypes {
  /**
   * For `origin`, a node in `file` as the studio's index parsed it, read at
   * each of `keys` in turn: whether each read needs `?.`, or `undefined` from
   * the first read the types don't settle on.
   */
  optional(
    file: string,
    origin: ts.Node,
    keys: readonly string[],
  ): readonly (boolean | undefined)[];
  /** The files on disk changed: the next question builds the program again. */
  invalidate(): void;
}

export function readTypes(api: TypeScriptApi): ReadTypes {
  let program: ts.Program | undefined;
  let stale = true;
  const configs = new Map<string, ts.ParsedCommandLine | undefined>();

  const configFor = (file: string): ts.ParsedCommandLine | undefined => {
    const found = api.findConfigFile(path.dirname(file), (name) =>
      api.sys.fileExists(name),
    );
    if (found === undefined) {
      return undefined;
    }
    if (!configs.has(found)) {
      configs.set(
        found,
        api.getParsedCommandLineOfConfigFile(
          found,
          {},
          { ...api.sys, onUnRecoverableConfigFileDiagnostic: () => undefined },
        ),
      );
    }
    return configs.get(found);
  };

  const programFor = (file: string): ts.Program | undefined => {
    if (!stale && program?.getSourceFile(file)) {
      return program;
    }
    const config = configFor(file);
    if (!config) {
      return undefined;
    }
    program = api.createProgram({
      rootNames: [file],
      options: { ...config.options, noEmit: true },
      ...(program ? { oldProgram: program } : {}),
    });
    stale = false;
    return program;
  };

  return {
    optional(file, origin, keys) {
      const unknown = keys.map(() => undefined);
      const built = programFor(file);
      const sourceFile = built?.getSourceFile(file);
      if (
        !built ||
        !sourceFile ||
        sourceFile.text !== origin.getSourceFile().text
      ) {
        return unknown;
      }
      const node = nodeAt(
        api,
        sourceFile,
        origin.getStart(origin.getSourceFile()),
        origin.getEnd(),
      );
      if (!node) {
        return unknown;
      }
      const checker = built.getTypeChecker();
      const options = built.getCompilerOptions();
      if (options.strict !== true && options.strictNullChecks !== true) {
        // Without null checks nothing is nullable, and `.` is always what types accept.
        return keys.map(() => false);
      }
      const answers: (boolean | undefined)[] = [];
      let read: Read | undefined = {
        type: checker.getTypeAtLocation(node),
        optional: false,
      };
      for (const key of keys) {
        if (read === undefined || isUnsettled(api, read.type)) {
          answers.push(undefined);
          read = undefined;
          continue;
        }
        answers.push(read.optional || isNullable(api, read.type));
        read = memberOf(api, checker, options, node, read.type, key);
      }
      return answers;
    },
    invalidate() {
      stale = true;
    },
  };
}

/** The node spanning exactly `start` to `end`: the outermost, as the parser built it. */
function nodeAt(
  api: TypeScriptApi,
  sourceFile: ts.SourceFile,
  start: number,
  end: number,
): ts.Node | undefined {
  let found: ts.Node | undefined;
  const visit = (node: ts.Node): void => {
    if (found || node.getEnd() < end || node.pos > start) {
      return;
    }
    if (node.getStart(sourceFile) === start && node.getEnd() === end) {
      found = node;
      return;
    }
    api.forEachChild(node, visit);
  };
  api.forEachChild(sourceFile, visit);
  return found;
}

/** `any`, `unknown` or an error type: nothing can be said of a read from it. */
function isUnsettled(api: TypeScriptApi, type: ts.Type): boolean {
  return (type.flags & (api.TypeFlags.Any | api.TypeFlags.Unknown)) !== 0;
}

function isNullable(api: TypeScriptApi, type: ts.Type): boolean {
  if (type.isUnion()) {
    return type.types.some((member) => isNullable(api, member));
  }
  return (
    (type.flags &
      (api.TypeFlags.Undefined | api.TypeFlags.Null | api.TypeFlags.Void)) !==
    0
  );
}

/** What a read gives: its type, and whether it may be missing though the type doesn't say so. */
interface Read {
  readonly type: ts.Type;
  readonly optional: boolean;
}

/** `type` read at `key`; undefined when the type has no such member. */
function memberOf(
  api: TypeScriptApi,
  checker: ts.TypeChecker,
  options: ts.CompilerOptions,
  at: ts.Node,
  type: ts.Type,
  key: string,
): Read | undefined {
  const present = checker.getNonNullableType(type);
  const property = checker.getPropertyOfType(present, key);
  if (property) {
    return {
      type: checker.getTypeOfSymbolAtLocation(property, at),
      optional: (property.flags & api.SymbolFlags.Optional) !== 0,
    };
  }
  const indexed = present.getStringIndexType();
  return indexed === undefined
    ? undefined
    : { type: indexed, optional: options.noUncheckedIndexedAccess === true };
}
