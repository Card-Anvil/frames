/**
 * What frame-kit offers that the example leaves unused: every field, union option and keyed
 * record its schema declares, walked against the frame, so an option frame-kit adds fails
 * `example.test.ts` until the example shows it working. A field is counted wherever it is used:
 * `fontFamily` on one text box covers every text box. Two schemas that share a field (one built
 * from the other with `.extend` or `.pick`) share its mark.
 *
 * Reads zod's own definitions (`_zod.def`), as frame-kit's JSON Schema does.
 */

/** Fields the example deliberately leaves out, and why. */
const EXEMPT_FIELDS: Readonly<Record<string, string>> = {
  // Card Anvil's own fade suits the example, and apps older than contract 1.29 split crowns and
  // nicknames with it whatever the frame ships.
  rightHalf: "only for a blend that is not a plain fade",
  bannerReadAheadMasks: "deprecated: read-ahead Sagas use bannerTransformMasks",
  topPadding: "deprecated: planeswalker abilities fill their box",
  bottomPadding: "deprecated: planeswalker abilities fill their box",
  textFillThreshold: "deprecated: planeswalker abilities fill their box",
  // Added after the frame-kit the template pins (`template/package.json.tmpl`), which is the
  // oldest a frame from the example is offered to: there, a frame using it would not
  // type-check. Show each, and drop it here, once the template pins a frame-kit that has it.
  printSize: "only for a frame that isn't printed as a 63 x 88 mm card",
  hybrid: "newer than the frame-kit the template pins",
  backTallBoxes: "newer than the frame-kit the template pins",
  backTwoAbilityBoxes: "newer than the frame-kit the template pins",
  backTallMasks: "newer than the frame-kit the template pins",
  devoid: "newer than the frame-kit the template pins",
  devoidArt: "newer than the frame-kit the template pins",
  bandFade: "newer than the frame-kit the template pins",
  adventureTitleAndType: "newer than the frame-kit the template pins",
  tokenTitlePair: "newer than the frame-kit the template pins",
  tokenTitleNyx: "newer than the frame-kit the template pins",
  titleNyx: "newer than the frame-kit the template pins",
  sectionHeading: "newer than the frame-kit the template pins",
  heading: "newer than the frame-kit the template pins",
  reminderFontSize: "newer than the frame-kit the template pins",
  reminder: "newer than the frame-kit the template pins",
  dividerSpan: "newer than the frame-kit the template pins",
  align: "newer than the frame-kit the template pins",
  variants: "newer than the frame-kit the template pins",
  optionImages: "newer than the frame-kit the template pins",
  cardOnly: "newer than the frame-kit the template pins",
  tombstoneIcon: "newer than the frame-kit the template pins",
  uppercase: "newer than the frame-kit the template pins",
  fontWeight: "newer than the frame-kit the template pins",
  secondFace: "newer than the frame-kit the template pins",
  secondFaceRightHalf: "newer than the frame-kit the template pins",
  rulesParts: "newer than the frame-kit the template pins",
  partCost: "newer than the frame-kit the template pins",
  snow: "newer than the frame-kit the template pins",
  snowLand: "newer than the frame-kit the template pins",
  snowPt: "newer than the frame-kit the template pins",
  miracle: "newer than the frame-kit the template pins",
  spree: "newer than the frame-kit the template pins",
  draft: "newer than the frame-kit the template pins",
  fontStyle: "newer than the frame-kit the template pins",
  afterTitle: "newer than the frame-kit the template pins",
  companionInsert: "newer than the frame-kit the template pins",
  basicLandMark: "newer than the frame-kit the template pins",
  snowBasicLandMark: "newer than the frame-kit the template pins",
  snowTokenTitle: "newer than the frame-kit the template pins",
  backCrownConfig: "newer than the frame-kit the template pins",
  planarConfig: "newer than the frame-kit the template pins",
  turned: "newer than the frame-kit the template pins",
  handModifier: "newer than the frame-kit the template pins",
  lifeModifier: "newer than the frame-kit the template pins",
  flavor: "newer than the frame-kit the template pins",
  stretch: "newer than the frame-kit the template pins",
  condense: "newer than the frame-kit the template pins",
  lineSpacing: "newer than the frame-kit the template pins",
  justify: "newer than the frame-kit the template pins",
  keepColors: "newer than the frame-kit the template pins",
  borderColor: "newer than the frame-kit the template pins",
  matchBorder: "newer than the frame-kit the template pins",
  back: "newer than the frame-kit the template pins",
  stickerConfig: "newer than the frame-kit the template pins",
  titleEnd: "newer than the frame-kit the template pins",
  fromBottom: "newer than the frame-kit the template pins",
  beforeType: "newer than the frame-kit the template pins",
  artifactTag: "newer than the frame-kit the template pins",
  rulesCutout: "newer than the frame-kit the template pins",
  watermarkConfig: "newer than the frame-kit the template pins",
  attractionLights: "newer than the frame-kit the template pins",
  dungeonConfig: "newer than the frame-kit the template pins",
  minigameConfig: "newer than the frame-kit the template pins",
  tallBadgeScale: "newer than the frame-kit the template pins",
  badgeColor: "newer than the frame-kit the template pins",
  costFontSize: "newer than the frame-kit the template pins",
};

/** Layouts the example does not draw, and why. Every other layout must be in it. */
export function skippedLayouts(all: readonly string[]): ReadonlySet<string> {
  return new Set([
    // No layout in Card Anvil routes a card here, or not yet in a way a frame can draw
    // differently from `normal`.
    "meld",
    "leveler",
    "mutate",
    "prototype",
    "emblem",
    "augment",
    "host",
    "reversible_card",
    // Card Anvil draws a double-faced token's faces with `token`.
    "double_faced_token",
    // Newer than the frame-kit the template pins.
    "planar",
    "scheme",
    "vanguard",
    "sticker_sheet",
    "conspiracy",
    "attraction",
    "contraption",
    "dungeon",
    "helper",
    "theme_card",
    "ring",
    "minigame",
    "art_series",
    "split_fuse",
    "room",
    // Card Anvil keys every Case under `case`.
    ...all.filter((layout) => layout.endsWith("_case")),
    // Only these crossings are cards that exist.
    ...all.filter(
      (layout) =>
        (layout.endsWith("_planeswalker") || layout.endsWith("_station")) &&
        ![
          "normal_planeswalker",
          "transform_planeswalker",
          "modal_dfc_planeswalker",
          "normal_station",
        ].includes(layout),
    ),
  ]);
}

/**
 * Asset keys Card Anvil never reads, by field. Every other key of an asset set (or any record
 * keyed by an enum) must be given in some field of that name.
 */
const UNREAD_KEYS: Readonly<Record<string, readonly string[]>> = {
  // frame-kit draws an artifact, colorless or vehicle land from `base.l`.
  land: ["a", "c", "v"],
  // A nyx vehicle draws `nyx.a`.
  nyx: ["v"],
  // Colored by the card's color identity, which is never "vehicle".
  base: ["v"],
  ub: ["v"],
  nickname: ["v"],
  nicknameUb: ["v"],
  nyxInsert: ["v"],
  nyxInsertUb: ["v"],
  banner: ["v"],
  bannerTransform: ["v"],
  flipside: ["v"],
  // A planeswalker is never a land or a vehicle.
  tall: ["l", "v"],
};

/** Records keyed by layout, where a key is a choice rather than a gap. */
const EXEMPT_RECORD_FIELDS = new Set([
  "layouts",
  "alternateLayouts",
  // Which colors need different art bounds is the frame's call.
  "colorArtOverrides",
]);

/** A zod schema's definition: its kind, and the parts the walk reads, checked as they're read. */
interface Def {
  readonly type: string;
  readonly [part: string]: unknown;
}

/** As much of a zod schema as the walk reads. */
interface Schema {
  readonly _zod: { readonly def: Def };
  safeParse(value: unknown): { readonly success: boolean };
}

const isRecord = (value: unknown): value is Readonly<Record<string, unknown>> =>
  typeof value === "object" && value !== null;

function isSchema(value: unknown): value is Schema {
  return (
    isRecord(value) &&
    typeof value.safeParse === "function" &&
    isRecord(value._zod) &&
    isRecord(value._zod.def) &&
    typeof value._zod.def.type === "string"
  );
}

/** A schema `def` holds as `part`, if it holds one. */
function part(def: Def, name: string): Schema | undefined {
  const value = def[name];
  return isSchema(value) ? value : undefined;
}

/** The schemas `def` holds in a list as `name`. */
function parts(def: Def, name: string): Schema[] {
  const value = def[name];
  return Array.isArray(value) ? value.filter(isSchema) : [];
}

/** An object schema's fields. */
function shapeOf(def: Def): [string, Schema][] {
  const shape = def.shape;
  return isRecord(shape)
    ? Object.entries(shape).flatMap(([name, field]) =>
        isSchema(field) ? [[name, field] as [string, Schema]] : [],
      )
    : [];
}

const QUALIFIERS = new Set([
  "optional",
  "nullable",
  "readonly",
  "default",
  "prefault",
  "nonoptional",
  "catch",
]);

/** Unwraps the schemas that only qualify another one. */
function unwrap(schema: Schema): Schema {
  let current = schema;
  for (;;) {
    const def = current._zod.def;
    const getter = def.getter;
    const next =
      def.type === "lazy" && typeof getter === "function"
        ? (getter as () => unknown)()
        : def.type === "pipe"
          ? def.in
          : QUALIFIERS.has(def.type)
            ? def.innerType
            : undefined;
    if (!isSchema(next)) {
      return current;
    }
    current = next;
  }
}

const PRIMITIVE = new Set([
  "string",
  "number",
  "boolean",
  "literal",
  "enum",
  "null",
  "undefined",
]);

const isPrimitive = (schema: Schema) =>
  PRIMITIVE.has(unwrap(schema)._zod.def.type);

function mark<K, V>(map: Map<K, Set<V>>, key: K, value: V): void {
  const set = map.get(key) ?? new Set<V>();
  set.add(value);
  map.set(key, set);
}

/** An enum schema's values. */
function enumValues(schema: Schema): string[] {
  const entries = schema._zod.def.entries;
  return isRecord(entries) ? Object.values(entries).map(String) : [];
}

/**
 * Every option `root`, a zod schema, declares that `frame`, a plain copy of a frame, leaves
 * unused; empty when it uses them all. `layouts` is frame-kit's list of layout names.
 */
export function unusedOptions(
  root: unknown,
  frame: unknown,
  layouts: readonly string[],
): string[] {
  if (!isSchema(root)) {
    throw new Error("unusedOptions walks a zod schema");
  }
  const usedFields = new Map<Schema, Set<string>>();
  const usedOptions = new Map<Schema, Set<number>>();
  const usedKeys = new Map<Schema, Set<string>>();

  const walk = (schema: Schema, value: unknown, fieldName: string): void => {
    if (value === undefined || value === null) {
      return;
    }
    const inner = unwrap(schema);
    const def = inner._zod.def;
    const element = part(def, "element");
    const left = part(def, "left");
    const right = part(def, "right");
    const valueType = part(def, "valueType");
    if (def.type === "object" && isRecord(value)) {
      for (const [name, field] of shapeOf(def)) {
        if (value[name] !== undefined) {
          mark(usedFields, field, name);
          walk(field, value[name], name);
        }
      }
    } else if (def.type === "array" && Array.isArray(value) && element) {
      for (const item of value) {
        walk(element, item, fieldName);
      }
    } else if (def.type === "tuple" && Array.isArray(value)) {
      parts(def, "items").forEach((item, index) => {
        walk(item, value[index], fieldName);
      });
    } else if (def.type === "union") {
      const options = parts(def, "options");
      const index = options.findIndex(
        (option) => option.safeParse(value).success,
      );
      const option = options[index];
      if (option !== undefined) {
        mark(usedOptions, inner, index);
        walk(option, value, fieldName);
      }
    } else if (def.type === "intersection" && left && right) {
      walk(left, value, fieldName);
      walk(right, value, fieldName);
    } else if (def.type === "record" && isRecord(value) && valueType) {
      for (const [key, item] of Object.entries(value)) {
        mark(usedKeys, inner, `${fieldName}\u0000${key}`);
        walk(valueType, item, fieldName);
      }
    }
  };
  walk(root, frame, "");

  // Every field, union and enum-keyed record reachable from the root, with a path to each.
  const fields: { name: string; field: Schema; path: string }[] = [];
  const unions: { union: Schema; path: string }[] = [];
  const records: {
    name: string;
    record: Schema;
    keys: readonly string[];
    path: string;
  }[] = [];
  const seen = new Set<Schema>();
  const visit = (schema: Schema, path: string): void => {
    const inner = unwrap(schema);
    if (seen.has(inner)) {
      return;
    }
    seen.add(inner);
    const def = inner._zod.def;
    const element = part(def, "element");
    const catchall = part(def, "catchall");
    const left = part(def, "left");
    const right = part(def, "right");
    const valueType = part(def, "valueType");
    if (def.type === "object") {
      for (const [name, field] of shapeOf(def)) {
        fields.push({ name, field, path: `${path}.${name}` });
        const record = unwrap(field);
        const keyType = part(record._zod.def, "keyType");
        if (record._zod.def.type === "record" && keyType !== undefined) {
          const keys = unwrap(keyType);
          if (keys._zod.def.type === "enum") {
            records.push({
              name,
              record,
              keys: enumValues(keys),
              path: `${path}.${name}`,
            });
          }
        }
        // What only a field left out holds is left out with it.
        if (!(name in EXEMPT_FIELDS)) {
          visit(field, `${path}.${name}`);
        }
      }
      if (catchall) {
        visit(catchall, `${path}.*`);
      }
    } else if (def.type === "array" && element) {
      visit(element, `${path}[]`);
    } else if (def.type === "tuple") {
      parts(def, "items").forEach((item, index) => {
        visit(item, `${path}[${String(index)}]`);
      });
    } else if (def.type === "union") {
      const options = parts(def, "options");
      if (options.some((option) => !isPrimitive(option))) {
        unions.push({ union: inner, path });
      }
      options.forEach((option, index) => {
        visit(option, `${path}|${String(index)}`);
      });
    } else if (def.type === "intersection" && left && right) {
      visit(left, path);
      visit(right, path);
    } else if (def.type === "record" && valueType) {
      visit(valueType, `${path}{}`);
    }
  };
  visit(root, "frame");

  const problems: string[] = [];
  // A field shared by several schemas is reported once, at its first path.
  const reported = new Map<Schema, Set<string>>();
  for (const { name, field, path } of fields) {
    if (
      name in EXEMPT_FIELDS ||
      usedFields.get(field)?.has(name) === true ||
      reported.get(field)?.has(name) === true
    ) {
      continue;
    }
    mark(reported, field, name);
    problems.push(`unused field: ${path}`);
  }
  for (const { union, path } of unions) {
    const used = usedOptions.get(union) ?? new Set<number>();
    parts(union._zod.def, "options").forEach((option, index) => {
      if (!used.has(index) && !isPrimitive(option)) {
        problems.push(`unused union option ${String(index)}: ${path}`);
      }
    });
  }
  const checked = new Map<Schema, Set<string>>();
  for (const { name, record, keys, path } of records) {
    if (
      name in EXEMPT_FIELDS ||
      EXEMPT_RECORD_FIELDS.has(name) ||
      checked.get(record)?.has(name) === true
    ) {
      continue;
    }
    mark(checked, record, name);
    const used = usedKeys.get(record) ?? new Set<string>();
    const unread = UNREAD_KEYS[name] ?? [];
    const missing = keys.filter(
      (key) => !unread.includes(key) && !used.has(`${name}\u0000${key}`),
    );
    if (missing.length > 0) {
      problems.push(`unused keys ${missing.join(", ")}: ${path}`);
    }
  }

  const config = isRecord(frame) && isRecord(frame.config) ? frame.config : {};
  const drawn = new Set(
    Object.keys(isRecord(config.layouts) ? config.layouts : {}),
  );
  const skipped = skippedLayouts(layouts);
  for (const layout of layouts) {
    if (drawn.has(layout) && skipped.has(layout)) {
      problems.push(`layout ${layout} is drawn but listed as skipped`);
    }
    if (!drawn.has(layout) && !skipped.has(layout)) {
      problems.push(`missing layout: ${layout}`);
    }
  }
  return problems;
}
