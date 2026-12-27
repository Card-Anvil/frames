import type { Frame } from "../schema/frame.js";

/** The setting whose value names one of a frame's styles in `alternateLayouts`. */
const STYLE_SETTING = "frameVariant";

/** `settings` with the style setting offering only `options`. */
function withStyles(
  settings: Frame["templateSettings"],
  defaultValue: string,
  options: string[],
): Frame["templateSettings"] {
  const style = settings?.[STYLE_SETTING];
  return {
    ...settings,
    [STYLE_SETTING]: {
      ...(style?.type === "select"
        ? style
        : { type: "select", label: "Style" }),
      defaultValue,
      options,
    },
  };
}

/**
 * The settings of a variant with a `config` of its own: its own, or the frame's
 * with only the styles its `config` has, since it can't draw the others.
 */
function settingsOf(
  frame: Frame,
  { alternateLayouts }: Frame["config"],
  own: Frame["templateSettings"],
): Frame["templateSettings"] {
  const style = frame.templateSettings?.[STYLE_SETTING];
  if (own || style?.type !== "select") {
    return own ?? frame.templateSettings;
  }
  return withStyles(
    frame.templateSettings,
    style.defaultValue,
    style.options.filter(
      (option) =>
        option === style.defaultValue ||
        option === "normal" ||
        alternateLayouts?.[option] !== undefined,
    ),
  );
}

/**
 * The layouts of `frame`'s style `key`, each with the settings of the frame's own
 * layout for the same cards: an alternate shares its layout's, so it need not
 * repeat them, and here it is the layout.
 */
function layoutsOfStyle(frame: Frame, key: string): Frame["config"]["layouts"] {
  const { layouts, alternateLayouts } = frame.config;
  return Object.fromEntries(
    Object.entries(alternateLayouts?.[key] ?? {}).map(([name, layout]) => {
      const base = layouts[name as keyof typeof layouts];
      const templateSettings = {
        ...base?.templateSettings,
        ...layout.templateSettings,
      };
      return [
        name,
        Object.keys(templateSettings).length > 0
          ? { ...layout, templateSettings }
          : layout,
      ];
    }),
  );
}

/**
 * The id of the frame a variant is, from its bundle's and its key. No bundle's id
 * has a slash, so it is never another frame's; nor is it a file's name.
 */
export function variantFrameId(frameId: string, key: string): string {
  return `${frameId}/${key}`;
}

/**
 * The frames one frame is: itself, and each of its `variants` as a frame with a
 * name, a picture and layouts of its own, by the variant's key.
 *
 * One with a `config` is drawn with that and has the settings that go with it.
 * One without is a style, and has only the layouts its style was drawn for. The
 * frame's own don't stand in for the rest, nor does an alternate for a set or a
 * frame effect, which the style came before. So an app that asks a frame which
 * cards it can draw gets the right answer, and one whose style has no layout this
 * build knows is left out. All still have the style setting, with only the styles each has left in
 * it: a `when` that asks for the style holds as it did, and a setting with one
 * option is none to show.
 *
 * Every call makes the frames anew, so an app that tells frames apart by the
 * object splits each once. A card or a setting saved before may name the style
 * on the frame itself, which no longer has it: read it as the variant's, whose id
 * is `variantFrameId`.
 */
export function splitVariants(frame: Frame): {
  frame: Frame;
  variants: Record<string, Frame>;
} {
  const { variants, ...own } = frame;
  if (!variants || Object.keys(variants).length === 0) {
    return { frame, variants: {} };
  }
  const { alternateLayouts, ...config } = frame.config;
  const style = frame.templateSettings?.[STYLE_SETTING];
  /** Whether `name` is a style that is now a frame, and no longer this one's. */
  const isTaken = (name: string) =>
    variants[name] !== undefined && variants[name].config === undefined;

  return {
    frame: {
      ...own,
      config: {
        ...config,
        alternateLayouts: Object.fromEntries(
          Object.entries(alternateLayouts ?? {}).filter(
            ([name]) => !isTaken(name),
          ),
        ),
      },
      ...(style?.type === "select" && {
        templateSettings: withStyles(
          frame.templateSettings,
          style.defaultValue,
          style.options.filter((option) => !isTaken(option)),
        ),
      }),
    },
    variants: Object.fromEntries(
      Object.entries(variants).flatMap(([key, variant]): [string, Frame][] => {
        const drawn = variant.config
          ? {
              config: variant.config,
              templateSettings: settingsOf(
                frame,
                variant.config,
                variant.templateSettings,
              ),
            }
          : {
              config: { ...config, layouts: layoutsOfStyle(frame, key) },
              templateSettings: withStyles(frame.templateSettings, key, [key]),
            };
        return Object.keys(drawn.config.layouts).length === 0
          ? []
          : [
              [
                key,
                {
                  ...own,
                  name: variant.name,
                  description: variant.description ?? frame.description,
                  previewImage: variant.previewImage,
                  tags: variant.tags ?? frame.tags,
                  ...drawn,
                },
              ],
            ];
      }),
    ),
  };
}
