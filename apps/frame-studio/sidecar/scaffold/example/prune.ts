/**
 * The example cut down to a frame of its own: the layouts and variants a new frame was made with,
 * and nothing the rest no longer uses. Its modules share a lot (most layouts start from
 * `regular/config.ts`), so files are not kept or dropped whole: every top-level declaration is
 * kept only if the frame reaches it, through declarations and imports, from its export; then
 * each import keeps only the names still read, and a file nothing reaches is left out, with the
 * art its barrels name, which is then never drawn.
 *
 * Source is edited as text, statements and properties taken out whole, so what is left reads as
 * it did, formatted as oxfmt formats it.
 */
import path from "node:path";

import type ts from "typescript";

type Ts = typeof ts;

/** What the new frame keeps of the example. */
export interface Keep {
  /** Layout keys, as `config.layouts` names them: `normal`, `saga`… */
  readonly layouts: ReadonlySet<string>;
  /** Values of the "Frame variant" setting besides `normal`: `textless`, `showcase`. */
  readonly variants: ReadonlySet<string>;
}

/** The variants the example offers, and the sentence of the setting's help that each one is. */
export const VARIANT_HELP: Readonly<Record<string, string>> = {
  textless: "Textless drops the text box.",
  showcase: "Showcase shows off the options the normal frame leaves out.",
};

/** A frame's source: its TypeScript and other text by path, and the binary files it may use. */
export interface FrameSource {
  readonly files: Readonly<Record<string, string>>;
  readonly assets: ReadonlySet<string>;
}

interface Edit {
  readonly start: number;
  readonly end: number;
  readonly text: string;
}

function applyEdits(text: string, edits: readonly Edit[]): string {
  let out = text;
  for (const edit of [...edits].sort((a, b) => b.start - a.start)) {
    out = out.slice(0, edit.start) + edit.text + out.slice(edit.end);
  }
  return out;
}

/** Blank lines left two deep by removals made one again, and one newline at the end. */
function tidy(text: string): string {
  return `${text
    .replace(/\n[ \t]*\n(?:[ \t]*\n)+/g, "\n\n")
    .replace(/^\s*\n/, "")
    .replace(/\{\n\n/g, "{\n")
    .trimEnd()}\n`;
}

function parse(api: Ts, file: string, text: string): ts.SourceFile {
  return api.createSourceFile(
    file,
    text,
    api.ScriptTarget.Latest,
    true,
    api.ScriptKind.TS,
  );
}

/** `x as const satisfies T`, `x satisfies T` and `(x)`, down to `x`. */
function unwrap(api: Ts, node: ts.Expression): ts.Expression {
  let current = node;
  while (
    api.isAsExpression(current) ||
    api.isSatisfiesExpression(current) ||
    api.isParenthesizedExpression(current)
  ) {
    current = current.expression;
  }
  return current;
}

function propertyOf(
  api: Ts,
  object: ts.ObjectLiteralExpression,
  name: string,
): ts.PropertyAssignment | undefined {
  return object.properties.find(
    (property): property is ts.PropertyAssignment =>
      api.isPropertyAssignment(property) &&
      (api.isIdentifier(property.name) || api.isStringLiteral(property.name)) &&
      property.name.text === name,
  );
}

function objectOf(api: Ts, property: ts.PropertyAssignment | undefined) {
  const value =
    property === undefined ? undefined : unwrap(api, property.initializer);
  return value !== undefined && api.isObjectLiteralExpression(value)
    ? value
    : undefined;
}

/** A property taken out of its object whole: its comments, its line and its comma. */
function removeProperty(text: string, property: ts.Node): Edit {
  let end = property.getEnd();
  if (text[end] === ",") {
    end += 1;
  }
  return { start: property.getFullStart(), end, text: "" };
}

/** The frame object `exportName` declares in `file`. */
export function frameObject(
  api: Ts,
  file: ts.SourceFile,
  exportName: string,
): ts.ObjectLiteralExpression {
  for (const statement of file.statements) {
    if (!api.isVariableStatement(statement)) {
      continue;
    }
    for (const declaration of statement.declarationList.declarations) {
      if (
        api.isIdentifier(declaration.name) &&
        declaration.name.text === exportName &&
        declaration.initializer !== undefined
      ) {
        const value = unwrap(api, declaration.initializer);
        if (api.isObjectLiteralExpression(value)) {
          return value;
        }
      }
    }
  }
  throw new Error(`The example has no ${exportName} to start from`);
}

/** The names of an object literal's properties, in order. */
function keysOf(
  api: Ts,
  object: ts.ObjectLiteralExpression | undefined,
): string[] {
  return (object?.properties ?? []).flatMap((property) =>
    property.name !== undefined &&
    (api.isIdentifier(property.name) || api.isStringLiteral(property.name))
      ? [property.name.text]
      : [],
  );
}

/**
 * The layout keys of a frame's `config.layouts`, in order, and of each group of its
 * `config.alternateLayouts`.
 */
export function layoutKeys(
  api: Ts,
  index: string,
  exportName: string,
): {
  readonly layouts: string[];
  readonly alternates: Record<string, string[]>;
} {
  const frame = frameObject(api, parse(api, "index.ts", index), exportName);
  const config = objectOf(api, propertyOf(api, frame, "config"));
  const alternates =
    config && objectOf(api, propertyOf(api, config, "alternateLayouts"));
  return {
    layouts: keysOf(
      api,
      config && objectOf(api, propertyOf(api, config, "layouts")),
    ),
    alternates: Object.fromEntries(
      (alternates?.properties ?? []).flatMap((group) =>
        api.isPropertyAssignment(group) &&
        (api.isIdentifier(group.name) || api.isStringLiteral(group.name))
          ? [[group.name.text, keysOf(api, objectOf(api, group))]]
          : [],
      ),
    ),
  };
}

/**
 * `index.ts` with only the layouts kept, in `config.layouts` and in each of
 * `config.alternateLayouts`: a variant not kept goes whole, as does a group left empty. Also
 * the variants left, which are fewer than those kept when one has none of the layouts.
 */
function pruneLayouts(
  api: Ts,
  index: string,
  exportName: string,
  keep: Keep,
): { readonly text: string; readonly variants: ReadonlySet<string> } {
  const file = parse(api, "index.ts", index);
  const config = objectOf(
    api,
    propertyOf(api, frameObject(api, file, exportName), "config"),
  );
  const variants = new Set<string>();
  if (config === undefined) {
    return { text: index, variants };
  }
  const edits: Edit[] = [];
  const named = (property: ts.ObjectLiteralElementLike) =>
    property.name !== undefined &&
    (api.isIdentifier(property.name) || api.isStringLiteral(property.name))
      ? property.name.text
      : "";
  const layouts = objectOf(api, propertyOf(api, config, "layouts"));
  for (const property of layouts?.properties ?? []) {
    if (!keep.layouts.has(named(property))) {
      edits.push(removeProperty(index, property));
    }
  }
  const alternatesProperty = propertyOf(api, config, "alternateLayouts");
  const alternates = objectOf(api, alternatesProperty);
  if (alternatesProperty !== undefined && alternates !== undefined) {
    // Kept apart until it's known whether any group is left: edits may not overlap.
    const inner: Edit[] = [];
    let groupsLeft = 0;
    for (const group of alternates.properties) {
      const name = named(group);
      const entries = objectOf(
        api,
        api.isPropertyAssignment(group) ? group : undefined,
      );
      const kept = (entries?.properties ?? []).filter((entry) =>
        keep.layouts.has(named(entry)),
      );
      const isVariant = name in VARIANT_HELP;
      if ((isVariant && !keep.variants.has(name)) || kept.length === 0) {
        inner.push(removeProperty(index, group));
        continue;
      }
      groupsLeft++;
      if (isVariant) {
        variants.add(name);
      }
      for (const entry of entries?.properties ?? []) {
        if (!keep.layouts.has(named(entry))) {
          inner.push(removeProperty(index, entry));
        }
      }
    }
    edits.push(
      ...(groupsLeft === 0
        ? [removeProperty(index, alternatesProperty)]
        : inner),
    );
  }
  return { text: applyEdits(index, edits), variants };
}

/**
 * `settings.ts` offering only the variants kept: its "Frame variant" lists them, and its help
 * says only what they do. With none kept, the setting goes.
 */
function pruneSettings(
  api: Ts,
  settings: string,
  variants: ReadonlySet<string>,
): string {
  const file = parse(api, "settings.ts", settings);
  // What the setting comes to, once found.
  const found: Edit[] = [];
  const visit = (node: ts.Node): void => {
    if (
      found.length === 0 &&
      api.isPropertyAssignment(node) &&
      api.isIdentifier(node.name) &&
      node.name.text === "frameVariant"
    ) {
      const setting = objectOf(api, node);
      const options =
        setting === undefined ? undefined : propertyOf(api, setting, "options");
      const helper =
        setting === undefined
          ? undefined
          : propertyOf(api, setting, "helperText");
      const kept = Object.keys(VARIANT_HELP).filter((variant) =>
        variants.has(variant),
      );
      if (kept.length === 0) {
        found.push(removeProperty(settings, node));
        return;
      }
      if (options === undefined || setting === undefined) {
        return;
      }
      // Rewritten whole: the options as one line, the help on its own when it no longer fits.
      const edits: Edit[] = [
        {
          start: options.initializer.getStart(),
          end: options.initializer.getEnd(),
          text: JSON.stringify(["normal", ...kept]).replace(/","/g, '", "'),
        },
      ];
      if (helper !== undefined) {
        const help = JSON.stringify(
          kept.map((variant) => VARIANT_HELP[variant]).join(" "),
        );
        const indent = " ".repeat(
          helper.getStart() - settings.lastIndexOf("\n", helper.getStart()) - 1,
        );
        const oneLine = `${indent}helperText: ${help},`;
        edits.push({
          start: helper.name.getEnd() + 1,
          end: helper.initializer.getEnd(),
          text: oneLine.length <= 80 ? ` ${help}` : `\n${indent}  ${help}`,
        });
      }
      const start = setting.getStart();
      found.push({
        start,
        end: setting.getEnd(),
        text: applyEdits(
          settings.slice(start, setting.getEnd()),
          edits.map((e) => ({
            ...e,
            start: e.start - start,
            end: e.end - start,
          })),
        ),
      });
      return;
    }
    api.forEachChild(node, visit);
  };
  visit(file);
  return applyEdits(settings, found);
}

// ---------------------------------------------------------------------------
// What the frame reaches

interface ImportBinding {
  readonly spec: string;
  /** `default`, `*` for a namespace, or the name imported. */
  readonly imported: string;
}

interface ReExport {
  readonly spec: string;
  readonly imported: string;
  readonly statement: ts.ExportDeclaration;
}

interface Module {
  readonly file: string;
  readonly source: ts.SourceFile;
  readonly imports: Map<string, ImportBinding>;
  readonly declarations: Map<string, ts.Statement>;
  readonly exported: Set<string>;
  readonly reExports: Map<string, ReExport>;
}

function declaredNames(api: Ts, statement: ts.Statement): string[] {
  if (api.isVariableStatement(statement)) {
    return statement.declarationList.declarations.flatMap((declaration) =>
      api.isIdentifier(declaration.name) ? [declaration.name.text] : [],
    );
  }
  if (
    (api.isFunctionDeclaration(statement) ||
      api.isClassDeclaration(statement) ||
      api.isInterfaceDeclaration(statement) ||
      api.isTypeAliasDeclaration(statement) ||
      api.isEnumDeclaration(statement)) &&
    statement.name !== undefined
  ) {
    return [statement.name.text];
  }
  return [];
}

function isExported(api: Ts, statement: ts.Statement): boolean {
  return (
    api.canHaveModifiers(statement) &&
    (api.getModifiers(statement) ?? []).some(
      (modifier) => modifier.kind === api.SyntaxKind.ExportKeyword,
    )
  );
}

function readModule(api: Ts, file: string, text: string): Module {
  const source = parse(api, file, text);
  const module: Module = {
    file,
    source,
    imports: new Map(),
    declarations: new Map(),
    exported: new Set(),
    reExports: new Map(),
  };
  for (const statement of source.statements) {
    if (
      api.isImportDeclaration(statement) &&
      api.isStringLiteral(statement.moduleSpecifier)
    ) {
      const spec = statement.moduleSpecifier.text;
      const clause = statement.importClause;
      if (clause?.name !== undefined) {
        module.imports.set(clause.name.text, { spec, imported: "default" });
      }
      const bindings = clause?.namedBindings;
      if (bindings !== undefined && api.isNamespaceImport(bindings)) {
        module.imports.set(bindings.name.text, { spec, imported: "*" });
      } else if (bindings !== undefined) {
        for (const element of bindings.elements) {
          module.imports.set(element.name.text, {
            spec,
            imported: (element.propertyName ?? element.name).text,
          });
        }
      }
    } else if (
      api.isExportDeclaration(statement) &&
      statement.moduleSpecifier !== undefined &&
      api.isStringLiteral(statement.moduleSpecifier) &&
      statement.exportClause !== undefined &&
      api.isNamedExports(statement.exportClause)
    ) {
      for (const element of statement.exportClause.elements) {
        module.reExports.set(element.name.text, {
          spec: statement.moduleSpecifier.text,
          imported: (element.propertyName ?? element.name).text,
          statement,
        });
      }
    } else {
      for (const name of declaredNames(api, statement)) {
        module.declarations.set(name, statement);
        if (isExported(api, statement)) {
          module.exported.add(name);
        }
      }
    }
  }
  return module;
}

/** Whether `node` names something read, rather than a property, member or declaration. */
function isReference(api: Ts, node: ts.Identifier): boolean {
  const parent = node.parent;
  if (
    (api.isPropertyAssignment(parent) ||
      api.isPropertySignature(parent) ||
      api.isPropertyDeclaration(parent) ||
      api.isMethodDeclaration(parent) ||
      api.isMethodSignature(parent) ||
      api.isEnumMember(parent) ||
      api.isVariableDeclaration(parent) ||
      api.isFunctionDeclaration(parent) ||
      api.isParameter(parent) ||
      api.isTypeParameterDeclaration(parent) ||
      api.isTypeAliasDeclaration(parent) ||
      api.isInterfaceDeclaration(parent)) &&
    parent.name === node
  ) {
    return false;
  }
  if (api.isPropertyAccessExpression(parent) && parent.name === node) {
    return false;
  }
  if (api.isQualifiedName(parent) && parent.right === node) {
    return false;
  }
  if (
    api.isBindingElement(parent) &&
    (parent.propertyName === node || parent.name === node)
  ) {
    return false;
  }
  return true;
}

/**
 * The frame `exportName` declares in `index.ts`, cut down to what it reaches: each file's
 * statements and imports that it uses, every file it doesn't left out, and the assets still named.
 */
function sweep(api: Ts, source: FrameSource, exportName: string): FrameSource {
  const modules = new Map<string, Module>();
  for (const [file, text] of Object.entries(source.files)) {
    if (file.endsWith(".ts")) {
      modules.set(file, readModule(api, file, text));
    }
  }
  const keptStatements = new Set<ts.Statement>();
  const usedImports = new Map<string, Set<string>>();
  const keptAssets = new Set<string>();
  const reached = new Set<string>(["index.ts"]);

  type Target = { readonly module: Module } | { readonly asset: string } | null;
  const resolve = (from: string, spec: string): Target => {
    if (!spec.startsWith(".")) {
      return null;
    }
    const base = path.posix.join(path.posix.dirname(from), spec);
    if (source.assets.has(base)) {
      return { asset: base };
    }
    const module = modules.get(`${base}.ts`) ?? modules.get(`${base}/index.ts`);
    if (module === undefined) {
      throw new Error(
        `${from} imports ${spec}, which the example doesn't have`,
      );
    }
    return { module };
  };

  const work: (() => void)[] = [];
  const markStatement = (module: Module, statement: ts.Statement) => {
    if (keptStatements.has(statement)) {
      return;
    }
    keptStatements.add(statement);
    reached.add(module.file);
    const visit = (node: ts.Node): void => {
      if (api.isIdentifier(node) && isReference(api, node)) {
        const name = node.text;
        work.push(() => {
          markLocal(module, name);
        });
      }
      api.forEachChild(node, visit);
    };
    visit(statement);
  };
  const markTarget = (target: Target, imported: string) => {
    if (target === null) {
      return;
    }
    if ("asset" in target) {
      keptAssets.add(target.asset);
      return;
    }
    if (imported === "*") {
      for (const name of [
        ...target.module.exported,
        ...target.module.reExports.keys(),
      ]) {
        markExport(target.module, name);
      }
    } else {
      markExport(target.module, imported);
    }
  };
  const markExport = (module: Module, name: string) => {
    reached.add(module.file);
    const declaration = module.declarations.get(name);
    if (declaration !== undefined) {
      markStatement(module, declaration);
      return;
    }
    const reExport = module.reExports.get(name);
    if (reExport !== undefined) {
      keptStatements.add(reExport.statement);
      markTarget(resolve(module.file, reExport.spec), reExport.imported);
    }
  };
  const markLocal = (module: Module, name: string) => {
    const declaration = module.declarations.get(name);
    if (declaration !== undefined) {
      markStatement(module, declaration);
      return;
    }
    const binding = module.imports.get(name);
    if (binding === undefined) {
      return;
    }
    const used = usedImports.get(module.file) ?? new Set<string>();
    if (used.has(name)) {
      return;
    }
    used.add(name);
    usedImports.set(module.file, used);
    markTarget(resolve(module.file, binding.spec), binding.imported);
  };

  const index = modules.get("index.ts");
  if (index === undefined) {
    throw new Error("The example has no index.ts");
  }
  markExport(index, exportName);
  for (let job = work.shift(); job !== undefined; job = work.shift()) {
    job();
  }

  const files: Record<string, string> = {};
  for (const [file, text] of Object.entries(source.files)) {
    const module = modules.get(file);
    if (module === undefined) {
      files[file] = text;
      continue;
    }
    if (!reached.has(file)) {
      continue;
    }
    files[file] = tidy(
      rewrite(api, module, text, keptStatements, usedImports.get(file)),
    );
  }
  return { files, assets: keptAssets };
}

/** `module`'s text with only `kept` statements, and imports cut to the names `used`. */
function rewrite(
  api: Ts,
  module: Module,
  text: string,
  kept: ReadonlySet<ts.Statement>,
  used: ReadonlySet<string> = new Set(),
): string {
  const edits: Edit[] = [];
  const first = module.source.statements[0];
  const remove = (statement: ts.Statement) => {
    // A statement goes with its own comments and its lines, leaving the blank lines around it,
    // which `tidy` then makes one: a blank line between import groups stays. The first keeps
    // the file's own header comment.
    const comments =
      statement === first
        ? undefined
        : api.getLeadingCommentRanges(text, statement.getFullStart());
    let start = comments?.[0]?.pos ?? statement.getStart();
    while (start > 0 && (text[start - 1] === " " || text[start - 1] === "\t")) {
      start--;
    }
    let end = statement.getEnd();
    const newline = text.indexOf("\n", end);
    if (newline !== -1 && text.slice(end, newline).trim() === "") {
      end = newline + 1;
    }
    edits.push({ start, end, text: "" });
  };
  for (const statement of module.source.statements) {
    if (api.isImportDeclaration(statement)) {
      const clause = statement.importClause;
      if (clause === undefined) {
        continue;
      }
      const parts: string[] = [];
      let dropped = false;
      if (clause.name !== undefined) {
        if (used.has(clause.name.text)) {
          parts.push(clause.name.text);
        } else {
          dropped = true;
        }
      }
      const bindings = clause.namedBindings;
      if (bindings !== undefined && api.isNamespaceImport(bindings)) {
        if (used.has(bindings.name.text)) {
          parts.push(`* as ${bindings.name.text}`);
        } else {
          dropped = true;
        }
      } else if (bindings !== undefined) {
        const names = bindings.elements.filter((element) =>
          used.has(element.name.text),
        );
        dropped ||= names.length < bindings.elements.length;
        if (names.length > 0) {
          parts.push(
            `{ ${names.map((element) => element.getText()).join(", ")} }`,
          );
        }
      }
      if (parts.length === 0) {
        remove(statement);
      } else if (dropped) {
        const from = statement.moduleSpecifier.getText();
        const type =
          clause.phaseModifier === api.SyntaxKind.TypeKeyword ? "type " : "";
        let line = `import ${type}${parts.join(", ")} from ${from};`;
        if (
          line.length > 80 &&
          bindings !== undefined &&
          api.isNamedImports(bindings)
        ) {
          const names = bindings.elements.filter((element) =>
            used.has(element.name.text),
          );
          const head = parts.filter((part) => !part.startsWith("{"));
          line = `import ${type}${head.length > 0 ? `${head.join(", ")}, ` : ""}{\n${names
            .map((element) => `  ${element.getText()},\n`)
            .join("")}} from ${from};`;
        }
        edits.push({
          start: statement.getStart(),
          end: statement.getEnd(),
          text: line,
        });
      }
      continue;
    }
    const counts =
      api.isExportDeclaration(statement) ||
      declaredNames(api, statement).length > 0;
    if (counts && !kept.has(statement)) {
      remove(statement);
    }
  }
  return applyEdits(text, edits);
}

/** The example with only what `keep` names, and everything that reaches. */
export function pruneExample(
  api: Ts,
  source: FrameSource,
  exportName: string,
  keep: Keep,
): FrameSource {
  const files = { ...source.files };
  const index = files["index.ts"];
  const settings = files["settings.ts"];
  if (index === undefined) {
    throw new Error("The example has no index.ts");
  }
  const pruned = pruneLayouts(api, index, exportName, keep);
  files["index.ts"] = pruned.text;
  if (settings !== undefined) {
    files["settings.ts"] = pruneSettings(api, settings, pruned.variants);
  }
  return sweep(api, { files, assets: source.assets }, exportName);
}
