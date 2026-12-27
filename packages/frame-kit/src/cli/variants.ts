import type {
  FrameVariant,
  Frame,
  TemplateSettingsConfig,
} from "../schema/frame.js";

import { DFC_ICON_EFFECTS } from "../schema/frameAssets.js";

/** What is wrong with one of a frame's `variants`. */
export interface VariantProblem {
  /** Property path to the variant, e.g. `variants.extended`. */
  path: string;
  message: string;
}

/** What of a layout the check reads. */
interface WithSettings {
  templateSettings?: TemplateSettingsConfig | undefined;
}

/** What of a frame the check reads. */
export interface VariantFrame extends Pick<
  Frame,
  "name" | "variants" | "templateSettings"
> {
  config: {
    layouts: Partial<Record<string, WithSettings>>;
    alternateLayouts?: Record<string, object | undefined> | undefined;
  };
}

/** A variant's key as it is in the names of the files a release has for it. */
export function variantSlug(key: string): string {
  return key.toLowerCase().replace(/[ _]/g, "-");
}

/** Whether an alternate called `key` draws cards by itself, for their effect. */
function isEffect(key: string): boolean {
  return DFC_ICON_EFFECTS.some((effect) => effect === key);
}

/** Whether one of a layout's own settings names the alternate `key`. */
function isNamedByLayout({ config }: VariantFrame, key: string): boolean {
  return Object.values(config.layouts).some((layout) =>
    Object.entries(layout?.templateSettings ?? {}).some(([name, setting]) =>
      setting.type === "select"
        ? setting.options.includes(key)
        : setting.type === "boolean" && name === key,
    ),
  );
}

/**
 * The `variants` that can't be frames of their own.
 *
 * The schema can't see these, as each is about the variant and the rest of the
 * frame: the style it is for, and the names of the others beside it in a list.
 */
export function variantProblems(frame: VariantFrame): VariantProblem[] {
  const style = frame.templateSettings?.frameVariant;
  const names = new Set([frame.name]);
  const slugs = new Set<string>();
  /** What is wrong with a variant that is one of the frame's styles. */
  const styleProblems = (key: string, variant: FrameVariant): string[] => {
    const messages: string[] = [];
    const layouts = frame.config.alternateLayouts?.[key];
    if (!layouts || Object.keys(layouts).length === 0) {
      messages.push(
        `has no layouts: \`config.alternateLayouts\` has none under "${key}", ` +
          `and it has no \`config\` of its own.`,
      );
    }
    if (style?.type !== "select" || !style.options.includes(key)) {
      messages.push(
        `is not an option of the \`frameVariant\` setting. Add "${key}" to ` +
          `it, where apps older than contract 1.43 offer the style.`,
      );
    } else if (style.defaultValue === key) {
      messages.push(
        `is the style the frame itself starts in, so it can't be a frame ` +
          `beside it.`,
      );
    }
    if (isNamedByLayout(frame, key)) {
      messages.push(
        `is also what one of a layout's own settings names, which would no ` +
          `longer find it on the frame.`,
      );
    }
    if (isEffect(key)) {
      messages.push(
        `is also what draws the cards with that frame effect, which would no ` +
          `longer find it on the frame.`,
      );
    }
    if (variant.templateSettings) {
      messages.push(
        `has \`templateSettings\` but no \`config\`. A style has the frame's ` +
          `settings, so these would never show.`,
      );
    }
    return messages;
  };

  /** What is wrong with a variant that has a `config` of its own. */
  const configProblems = (
    key: string,
    config: NonNullable<FrameVariant["config"]>,
  ): string[] => {
    const messages: string[] = [];
    if (Object.keys(config.layouts).length === 0) {
      messages.push(`has no layouts in its \`config\`.`);
    }
    if (
      frame.config.alternateLayouts?.[key] ||
      (style?.type === "select" && style.options.includes(key))
    ) {
      messages.push(
        `has a \`config\` of its own and the name of one of the frame's ` +
          `styles. Rename it, or leave out the \`config\` to list the style.`,
      );
    }
    return messages;
  };

  return Object.entries(frame.variants ?? {}).flatMap(([key, variant]) => {
    const { name } = variant;
    const messages = variant.config
      ? configProblems(key, variant.config)
      : styleProblems(key, variant);
    if (names.has(name)) {
      messages.push(`is called "${name}", as another of the frame's is.`);
    }
    if (slugs.has(variantSlug(key))) {
      messages.push(`differs from another variant only in how it is written.`);
    }
    names.add(name);
    slugs.add(variantSlug(key));
    return messages.map((message) => ({ path: `variants.${key}`, message }));
  });
}
