import type { Frame, ManaSymbolStyle } from "../schema/frame.js";

/** What of a layout the check reads. */
interface WithSymbols {
  manaSymbols?: ManaSymbolStyle | undefined;
}

/** What of a `config` the check reads. */
interface WithLayouts {
  layouts: Partial<Record<string, WithSymbols>>;
  alternateLayouts?:
    | Record<string, Partial<Record<string, WithSymbols>>>
    | undefined;
}

/** What of a frame the check reads: its fonts, and its layouts' symbols. */
export interface SymbolFontFrame {
  fonts?: Frame["fonts"];
  config: WithLayouts;
  variants?: Record<string, { config?: WithLayouts | undefined }> | undefined;
}

/** A layout whose symbol font names a family the frame does not ship. */
export interface UnshippedSymbolFont {
  /** Property path to the font, e.g. `config.layouts.normal.manaSymbols.font.family`. */
  path: string;
  family: string;
}

/** Every layout in a `config`, by its property path. */
function layoutsIn(
  config: WithLayouts,
  at: string,
): [string, WithSymbols | undefined][] {
  const named = (
    layouts: Partial<Record<string, WithSymbols>>,
    path: string,
  ): [string, WithSymbols | undefined][] =>
    Object.entries(layouts).map(([name, layout]) => [
      `${path}.${name}`,
      layout,
    ]);
  return [
    ...named(config.layouts, `${at}.layouts`),
    ...Object.entries(config.alternateLayouts ?? {}).flatMap(
      ([variant, layouts]) =>
        named(layouts, `${at}.alternateLayouts.${variant}`),
    ),
  ];
}

/**
 * Every layout's `manaSymbols.font` that names a family missing from the
 * frame's `fonts`.
 *
 * The schema cannot see this, as it checks a layout without the frame
 * around it. An app draws such a font's layers, `o` and `w` and the rest, in
 * whatever font the name finds, so the card shows letters where its symbols
 * go. A text box naming a family the frame does not ship is fine, as it
 * means the app's own font of that name, but the app has no symbol fonts.
 */
export function unshippedSymbolFonts(
  frame: SymbolFontFrame,
): UnshippedSymbolFont[] {
  const shipped = new Set((frame.fonts ?? []).map((font) => font.family));
  const layouts = [
    ...layoutsIn(frame.config, "config"),
    ...Object.entries(frame.variants ?? {}).flatMap(([key, { config }]) =>
      config ? layoutsIn(config, `variants.${key}.config`) : [],
    ),
  ];
  return layouts.flatMap(([at, layout]) => {
    const family = layout?.manaSymbols?.font?.family;
    return family !== undefined && !shipped.has(family)
      ? [{ path: `${at}.manaSymbols.font.family`, family }]
      : [];
  });
}
