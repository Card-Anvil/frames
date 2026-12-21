import { type FrameFace, faceStandIns } from "./faces.js";
import plantinItalic from "./fonts/PlantinMTProRgIt.woff2?url";
import beleren from "./fonts/beleren-b.ttf?url";
import belerenSmallCaps from "./fonts/beleren-bsc.ttf?url";

/**
 * The faces the studio can draw with — one per single-line box the renderer
 * has: Beleren for the name and type line, Beleren Small Caps for P/T, and
 * Plantin MT Pro italic for a nickname title, unless a box names a font of
 * its own. See `boxFont` in `metrics.ts` for which box takes which.
 *
 * Weights and styles match `fonts.css`, because measuring against the wrong
 * face is how an overflow warning ends up lying.
 */
const FACES = [
  { family: "Beleren", url: beleren, weight: "bold", style: "normal" },
  {
    family: "Beleren Small Caps",
    url: belerenSmallCaps,
    weight: "bold",
    style: "normal",
  },
  {
    family: "Plantin MT Pro",
    url: plantinItalic,
    weight: "normal",
    style: "italic",
  },
] as const;

export const AVAILABLE_FAMILIES: readonly string[] = FACES.map(
  (face) => face.family,
);

/** Fallback when a box names a family the studio does not have. */
export const FALLBACK_FAMILY = "serif";

let ready: Promise<void> | undefined;

/**
 * Loads the vendored faces once, and resolves when they are measurable.
 *
 * Canvas text measurement silently falls back to a system font if you measure
 * before the face has landed, which would make every wrap and overflow
 * decision subtly wrong. Everything that measures waits on this.
 */
export function loadFonts(): Promise<void> {
  ready ??= (async () => {
    await Promise.all(
      FACES.map(async ({ family, url, weight, style }) => {
        const face = new FontFace(family, `url(${url})`, { weight, style });
        document.fonts.add(await face.load());
      }),
    );
    await document.fonts.ready;
  })();
  return ready;
}

/** The face a box's family draws with: the frame's own, the studio's, or the fallback. */
export function resolveFamily(requested: string): {
  family: string;
  substituted: boolean;
} {
  const own = frameFamilies.get(requested);
  if (own !== undefined) {
    return { family: own, substituted: false };
  }
  return AVAILABLE_FAMILIES.includes(requested)
    ? { family: requested, substituted: false }
    : { family: FALLBACK_FAMILY, substituted: true };
}

export type { FrameFace } from "./faces.js";

/** The frame's own families, by the name its boxes use, to the name they're loaded under. */
let frameFamilies = new Map<string, string>();
const loadedFaces = new Map<string, Promise<void>>();

/**
 * Loads a frame's own fonts, each under a name of its own, so a frame's "Beleren" is its file
 * and not the studio's, as in Card Anvil, and with Card Anvil's stand-ins for the bold and italic
 * faces a font doesn't ship (`faceStandIns`). Once they have loaded, `resolveFamily` names them.
 */
export async function loadFrameFonts(
  slug: string,
  fonts: readonly FrameFace[],
): Promise<void> {
  const families = new Map<string, string>();
  await Promise.all(
    faceStandIns(fonts).map(
      async ({ family, src, weight = "normal", style = "normal" }) => {
        const scoped = `frame ${slug} ${family}`;
        families.set(family, scoped);
        const key = `${scoped}|${src}|${weight}|${style}`;
        let loading = loadedFaces.get(key);
        if (!loading) {
          loading = new FontFace(scoped, `url("${src}")`, { weight, style })
            .load()
            .then((face) => {
              document.fonts.add(face);
            })
            .catch(() => {
              // A font the browser can't read draws as the fallback, as it would in the app.
            });
          loadedFaces.set(key, loading);
        }
        await loading;
      },
    ),
  );
  frameFamilies = families;
}

/** The families a box can name: the frame's own, then the studio's. */
export function knownFamilies(): string[] {
  return [...new Set([...frameFamilies.keys(), ...AVAILABLE_FAMILIES])];
}
