/** A type line cut at its em dash. */
export interface TypeLineParts {
  /** What comes before the dash, such as "Legendary Creature". */
  types: string;
  /** What comes after it, such as "Elf Druid". */
  subtypes: string;
}

/**
 * A type line's types and subtypes, either side of its first em dash, without
 * the spaces around it. Undefined when it has no dash, or nothing on one side
 * of it: such a line is drawn as written.
 */
export function splitTypeLine(typeLine: string): TypeLineParts | undefined {
  const at = typeLine.indexOf("—");
  if (at < 0) {
    return undefined;
  }
  const types = typeLine.slice(0, at).trimEnd();
  const subtypes = typeLine.slice(at + 1).trimStart();
  return types && subtypes ? { types, subtypes } : undefined;
}

/** One image of a layout's `typeLineDash`, with the width it is drawn at. */
interface TypeLineDashImageWidth {
  /** The image's own `x`: from where the dash would start. */
  x: number;
  width: number;
}

/**
 * How much of the line a `typeLineDash` takes, from where the dash would
 * start: as far as the image reaching furthest right.
 */
export function typeLineDashWidth(
  images: readonly TypeLineDashImageWidth[],
): number {
  return Math.max(0, ...images.map((image) => image.x + image.width));
}

/** The widths a type line drawn with a `typeLineDash` is laid out from. */
export interface TypeLineDashMetrics {
  /** Where the line starts: the type box's left edge. */
  left: number;
  typesWidth: number;
  /** The width of a space, set either side of the dash. */
  spaceWidth: number;
  /** See `typeLineDashWidth`. */
  dashWidth: number;
  subtypesWidth: number;
}

/** Where the parts of a type line drawn with a `typeLineDash` go. */
export interface TypeLineDashLayout {
  /** Where the dash starts, which each image's `x` is from. */
  dashX: number;
  /** Where the subtypes start. */
  subtypesX: number;
  /** The whole line's width, from `left`. */
  width: number;
}

/**
 * Lays out a type line with a `typeLineDash` in place of its em dash: the
 * types, a space, the dash, a space, the subtypes. The dash starts on a whole
 * px, as the types rarely end on one, so a hard-edged image stays sharp.
 */
export function layOutTypeLineDash({
  left,
  typesWidth,
  spaceWidth,
  dashWidth,
  subtypesWidth,
}: TypeLineDashMetrics): TypeLineDashLayout {
  const dashX = Math.round(left + typesWidth + spaceWidth);
  const subtypesX = dashX + dashWidth + spaceWidth;
  return { dashX, subtypesX, width: subtypesX + subtypesWidth - left };
}
