import type { Frame, ManaSymbolStyle } from "../schema/frame.js";

/** What of a layout the check reads. */
interface WithSymbols {
  manaSymbols?: ManaSymbolStyle | undefined;
}

/** What of a frame the check reads: its fonts, and its layouts' symbols. */
export interface SymbolFontFrame {
  fonts?: Frame["fonts"];
  config: {
    layouts: Partial<Record<string, WithSymbols>>;
    alternateLayouts?: Record<string, Partial<Record<string, WithSymbols>>>;
  };
}

/** A layout whose symbol font names a family the frame does not ship. */
export interface UnshippedSymbolFont {
  /** Property path to the font, e.g. `config.layouts.normal.manaSymbols.font.family`. */
  path: string;
  family: string;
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
  const layouts: [string, WithSymbols | undefined][] = [
    ...Object.entries(frame.config.layouts).map(
      ([name, layout]): [string, WithSymbols | undefined] => [
        `config.layouts.${name}`,
        layout,
      ],
    ),
    ...Object.entries(frame.config.alternateLayouts ?? {}).flatMap(
      ([variant, byLayout]) =>
        Object.entries(byLayout).map(
          ([name, layout]): [string, WithSymbols | undefined] => [
            `config.alternateLayouts.${variant}.${name}`,
            layout,
          ],
        ),
    ),
  ];
  return layouts.flatMap(([at, layout]) => {
    const family = layout?.manaSymbols?.font?.family;
    return family !== undefined && !shipped.has(family)
      ? [{ path: `${at}.manaSymbols.font.family`, family }]
      : [];
  });
}
