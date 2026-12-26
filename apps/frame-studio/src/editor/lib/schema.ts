/**
 * Reading the frame's JSON Schema (`/api/schema`, the input view with shared parts as `$ref`s)
 * for the forms that edit every field the canvas doesn't: what a path holds, which fields an
 * object could have but doesn't, and what to write when one is added.
 */

export interface JsonSchema {
  readonly type?: string | readonly string[];
  readonly properties?: Readonly<Record<string, JsonSchema>>;
  readonly required?: readonly string[];
  readonly items?: JsonSchema;
  readonly additionalProperties?: JsonSchema | boolean;
  readonly propertyNames?: JsonSchema;
  readonly enum?: readonly unknown[];
  readonly const?: unknown;
  readonly anyOf?: readonly JsonSchema[];
  readonly oneOf?: readonly JsonSchema[];
  readonly allOf?: readonly JsonSchema[];
  readonly $ref?: string;
  readonly $defs?: Readonly<Record<string, JsonSchema>>;
  readonly description?: string;
  readonly default?: unknown;
  readonly minimum?: number;
  readonly exclusiveMinimum?: number;
  readonly minLength?: number;
  readonly maximum?: number;
  /** frame-kit's mark on a field that holds an image or font file. */
  readonly cardAnvilAsset?: boolean;
}

/** What a form shows for a schema. */
export type FieldKind =
  | "asset"
  | "enum"
  | "string"
  | "number"
  | "boolean"
  | "object"
  | "record"
  | "array"
  | "unknown";

const typeOf = (schema: JsonSchema): string | undefined => {
  const { type } = schema;
  if (type === undefined || typeof type === "string") {
    return type;
  }
  return type.find((name) => name !== "null");
};

/** `schema` with its `$ref` followed and an `allOf` merged into one. */
export function resolve(root: JsonSchema, schema: JsonSchema): JsonSchema {
  let current = schema;
  for (let depth = 0; current.$ref !== undefined && depth < 32; depth++) {
    const ref = current.$ref;
    const { $ref: _ref, ...rest } = current;
    const target =
      ref === "#"
        ? root
        : ref.startsWith("#/$defs/")
          ? root.$defs?.[ref.slice("#/$defs/".length)]
          : undefined;
    if (!target) {
      return rest;
    }
    current = { ...target, ...rest };
  }
  if (current.allOf && current.allOf.length > 0) {
    const parts = current.allOf.map((part) => resolve(root, part));
    const { allOf: _allOf, ...rest } = current;
    return parts.reduce<JsonSchema>(
      (merged, part) => ({
        ...merged,
        ...part,
        properties: { ...merged.properties, ...part.properties },
        required: [...(merged.required ?? []), ...(part.required ?? [])],
      }),
      rest,
    );
  }
  return current;
}

/** A union's members, resolved, without `null`. A schema that isn't a union is its own one. */
export function variants(root: JsonSchema, schema: JsonSchema): JsonSchema[] {
  const resolved = resolve(root, schema);
  const members = resolved.anyOf ?? resolved.oneOf;
  if (!members) {
    return [resolved];
  }
  return members
    .flatMap((member) => variants(root, member))
    .filter((member) => typeOf(member) !== "null");
}

/** The kind of value `schema` describes, before any union is narrowed. */
export function kindOf(root: JsonSchema, schema: JsonSchema): FieldKind {
  const [only, ...others] = variants(root, schema);
  if (!only) {
    return "unknown";
  }
  if (others.length > 0) {
    // A union of strings and string constants reads as one list of choices.
    return choices(root, schema) ? "enum" : "unknown";
  }
  if (only.cardAnvilAsset === true) {
    return "asset";
  }
  if (only.enum !== undefined || only.const !== undefined) {
    return "enum";
  }
  switch (typeOf(only)) {
    case "string":
      return "string";
    case "number":
    case "integer":
      return "number";
    case "boolean":
      return "boolean";
    case "array":
      return "array";
    case "object":
      return only.properties ? "object" : "record";
    default:
      return "unknown";
  }
}

/** The values an enum, a constant, or a union of them allows; undefined for anything else. */
export function choices(
  root: JsonSchema,
  schema: JsonSchema,
): readonly (string | number | boolean)[] | undefined {
  const found: (string | number | boolean)[] = [];
  for (const member of variants(root, schema)) {
    const values =
      member.enum ?? (member.const === undefined ? undefined : [member.const]);
    if (!values) {
      return undefined;
    }
    for (const value of values) {
      if (
        typeof value === "string" ||
        typeof value === "number" ||
        typeof value === "boolean"
      ) {
        found.push(value);
      }
    }
  }
  return found.length > 0 ? found : undefined;
}

/** Whether `value` is what `schema` describes, near enough to pick a union's member by. */
function fits(root: JsonSchema, schema: JsonSchema, value: unknown): boolean {
  const resolved = resolve(root, schema);
  if (resolved.const !== undefined) {
    return resolved.const === value;
  }
  if (resolved.enum) {
    return resolved.enum.includes(value);
  }
  const type = typeOf(resolved);
  if (Array.isArray(value)) {
    return type === "array";
  }
  if (value !== null && typeof value === "object") {
    if (type !== "object") {
      return false;
    }
    // A discriminated member: its constant property must match.
    return Object.entries(resolved.properties ?? {}).every(
      ([key, property]) => {
        const constant = resolve(root, property).const;
        return (
          constant === undefined ||
          (value as Record<string, unknown>)[key] === constant
        );
      },
    );
  }
  if (typeof value === "number") {
    return type === "number" || type === "integer";
  }
  return type === typeof value;
}

/** The member of a union `value` is: the first that fits it, else the first. */
export function narrow(
  root: JsonSchema,
  schema: JsonSchema,
  value: unknown,
): JsonSchema {
  const members = variants(root, schema);
  return (
    (value === undefined
      ? undefined
      : members.find((member) => fits(root, member, value))) ??
    members[0] ??
    {}
  );
}

/** The schema for `key` inside a value `schema` describes, holding `value`. */
export function childSchema(
  root: JsonSchema,
  schema: JsonSchema,
  value: unknown,
  key: string,
): JsonSchema | undefined {
  const here = narrow(root, schema, value);
  if (typeOf(here) === "array") {
    return here.items;
  }
  const property = here.properties?.[key];
  if (property) {
    return property;
  }
  return typeof here.additionalProperties === "object"
    ? here.additionalProperties
    : undefined;
}

/** The schema at `path` from the frame's root, following the values on the way. */
export function schemaAt(
  root: JsonSchema,
  frame: unknown,
  path: readonly string[],
): JsonSchema | undefined {
  let schema: JsonSchema | undefined = root;
  let value: unknown = frame;
  for (const key of path) {
    if (!schema) {
      return undefined;
    }
    schema = childSchema(root, schema, value, key);
    value =
      value !== null && typeof value === "object"
        ? (value as Record<string, unknown>)[key]
        : undefined;
  }
  return schema;
}

/** An object's fields it could have but doesn't, in the schema's order. */
export function missingFields(
  root: JsonSchema,
  schema: JsonSchema,
  value: unknown,
): string[] {
  const here = narrow(root, schema, value);
  const present =
    value !== null && typeof value === "object" ? Object.keys(value) : [];
  return Object.keys(here.properties ?? {}).filter(
    (key) => !present.includes(key),
  );
}

/** The keys a record may take: an enum's, or undefined when any string will do. */
export function recordKeys(
  root: JsonSchema,
  schema: JsonSchema,
): readonly string[] | undefined {
  const here = narrow(root, schema, undefined);
  if (!here.propertyNames) {
    return undefined;
  }
  return choices(root, here.propertyNames)?.map(String);
}

/** Whether `key` must be there: an object's required field. */
export function isRequired(
  root: JsonSchema,
  schema: JsonSchema,
  value: unknown,
  key: string,
): boolean {
  return narrow(root, schema, value).required?.includes(key) ?? false;
}

/** A value of the kind JSON allows: what a form starts a new field with. */
export type StarterValue =
  | string
  | number
  | boolean
  | readonly StarterValue[]
  | { readonly [key: string]: StarterValue };

/**
 * What a new field starts as: its default, the first choice, an empty string, zero, false, an
 * empty list, or an object holding just what it requires. Undefined for what has no sensible
 * start, such as a file, which a form asks for instead.
 */
export function starterValue(
  root: JsonSchema,
  schema: JsonSchema,
  depth = 0,
): StarterValue | undefined {
  const here = narrow(root, schema, undefined);
  if (
    here.default !== undefined &&
    (typeof here.default === "string" ||
      typeof here.default === "number" ||
      typeof here.default === "boolean")
  ) {
    return here.default;
  }
  if (depth > 8) {
    return undefined;
  }
  switch (kindOf(root, schema)) {
    case "enum": {
      const first = choices(root, schema)?.[0];
      return first;
    }
    case "string":
      return "";
    case "number":
      if (here.minimum !== undefined && here.minimum > 0) {
        return here.minimum;
      }
      // Zero itself is refused: the next whole number above the limit is not.
      return here.exclusiveMinimum !== undefined && here.exclusiveMinimum >= 0
        ? Math.floor(here.exclusiveMinimum) + 1
        : 0;
    case "boolean":
      return false;
    case "array":
      return [];
    case "record":
      return {};
    case "object": {
      const entries: [string, StarterValue][] = [];
      for (const key of here.required ?? []) {
        const property = here.properties?.[key];
        const value = property
          ? starterValue(root, property, depth + 1)
          : undefined;
        if (value === undefined) {
          return undefined;
        }
        entries.push([key, value]);
      }
      return Object.fromEntries(entries);
    }
    default:
      return undefined;
  }
}
