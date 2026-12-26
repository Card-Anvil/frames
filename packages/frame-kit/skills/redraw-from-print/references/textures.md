# Textures and light

How to get from an average of scans to a texture sharp enough to print, and how
to light it. Sizes are in scan pixels, about 300 to an inch, unless they say
sheet pixels.

## Take the text out

`clean.png` from `stack_scans.py` is a percentile above the middle, 68 by
default. Dark text is under it on most cards, so the stone or paper shows.

- Raise it if text still shows; lower it if the texture looks pale or washed
  out. For white text on a dark box, use one below the middle, such as 32.
- **A tinted band that moves from card to card**, such as a plane's chaos
  ability, darkens the average in steps. Find where each card's band starts,
  measure how much it darkens (its tone just inside over just outside, as a
  median of all cards), divide it out of each scan in `stack.npy`, and only then
  take the percentile.
- **What is in the same place on every card** never averages out: the start of
  each line of text, a set symbol, a word like "Plane". Mark those rectangles
  and fill them from texture beside them, at least 5 px soft at the edge. A
  hard-edged patch shows as a seam. Copy from a plain stretch, since a dark spot
  or crack that appears twice in one bar gives the patch away.

## Take the printing out

Print is made of dots, and averaging keeps them where presses line up.

1. Blur by about 1.15 px. That removes the dots and keeps the texture.
2. Split the result into large patches (blur of 60 and over), middling ones (14
   to 60), and detail (under 14).
3. Put them back at different strengths. Large patches are often one press's
   shading: keep a quarter or so. Keep the detail whole.
4. Enlarge with cubic, then sharpen gently at about 9 sheet pixels.
5. Add the detail a scan can't hold, drawn at sheet size: fine grain, and small
   pits if the stone has them. Keep it faint. Say it is invented.

Too much blur in step 1 is the usual reason for `mottle` under print's. Fix it
there; grain on top doesn't bring the pattern back.

Carry the texture past its mask by mirroring it over the edge of what you know,
so that no dark rim from the frame's line gets in. If a source texture is
slightly see-through at its edge, fill it first, or the edge shows as a seam.

## One texture or several

Print often uses one texture for every color, tinted. To find out, take each
color's average, remove its tone, and score the leftover patterns against each
other with `compare.py`, beside two cards of one color (the best you can get)
and a moved copy (chance). M15's crowns scored 0.85 to 0.93 between colors, and
only blue and green needed their own.

Where they share one, keep one grey texture and a color curve for each color,
from the texture's dark, middle and light tones to that color's in print. In a
PSD that is a texture layer with a clipped gradient map for each color. A flat
tint isn't enough: dark and light spots differ in hue as well as in lightness.

Some colors have no texture at all. M15's colorless crown and the older
Universes Beyond crowns are flat in print.

## Lines

Smooth a metal line's color **along** the line, never across it: across, it
loses its light and dark sides. Take the direction from the image's structure
tensor. Then fill the traced outline with that color, carried outward past the
edge, so that the redrawn edge is clean.

## Bevels, highlights and shadows

Measure them, by averaging the tone at each distance from the edge, on top,
bottom, left and right separately. Scan sharpening adds a halo of its own: a
Scryfall scan sees sheet pixels at 1200 DPI about as
`1.34 * blur(1.6) - 0.34 * blur(6.4)`. Put the drawing through that before
comparing it with a scan.

What print's M15-era frames turned out to have:

- **A highlight is a light grey line laid over the color**, not white in Screen
  mode. Screen brightens the color instead, and reads as too saturated.
- **Light comes from the top and a little to the right.** Edges facing up are
  light, and edges facing down or left are dark.
- **Bevels aren't all round.** M15's crown has none along its bottom edge.
- **Outer lines have a bevel on the art too:** a light edge above and a dark one
  below, just outside the line. A line drawn flat looks pasted on.
- **Inner shades are two falloffs added:** a wide faint one and a narrow strong
  one. One blur looks like a glow.

Draw them from the distance to the outline, with the direction of the nearest
edge deciding light or dark, so that they follow curves without a join.

## Stars and other small marks

Blurry stars can't be sharpened into real ones. Rebuild them:

1. Split the average into soft clouds, which enlarge well, and stars.
2. Fit each star's place, size and brightness through the scan's own blur.
3. **Keep only stars seen in several colors or printings.** Otherwise print dots
   and noise become stars.
4. Draw them again at sheet size, as sharp as the frame's other stars.

To score where a starfield sits, count the stars that line up, beside the count
at wrong positions: 59 of 60 against 6 is a match, and 10 of 20 against 9 isn't.

## Colors

Measure flat areas, as a median over the scans, and compare the same place in
the art. Differences between sets reach a few levels, so take one generation,
usually the newest. Check the middle and both ends of anything wide: a color
right in the middle can still drift toward the ends.
