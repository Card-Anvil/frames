---
name: redraw-from-print
description: >
  Use when a Card Anvil frame's art has to be made or corrected from printed Magic cards because no good template exists: redrawing a whole frame, such as a plane or scheme, at full resolution; rebuilding a texture, legendary crown, starfield, name bar or bevel that doesn't look like print; averaging Scryfall scans to take the art and text out; measuring a frame's outlines, colors or lighting from scans; or checking how closely frame art matches real cards. Not for exporting art a layered PSD already has (psd-import), placing text boxes (Frame Studio), or packaging frames (frame-kit validate/build).
metadata:
  purpose: >
    Make a frame's art from scans of printed cards: average the scans, trace the shapes, clean the textures, redraw at the frame's own resolution, and measure the result against print.
  type: core
  library: "@cardanvil/frame-kit"
  library_version: "0.19.0"
sources:
  - "Card-Anvil/frames:packages/frame-m15/src/planar/*.ts"
  - "Card-Anvil/frames:packages/frame-oversized/src/index.ts"
  - "Card-Anvil/frames:packages/frame-kit/src/schema/frame.ts"
---

# Redraw a frame from printed cards

Cards that share a frame differ only in their art and text. Line enough scans
up and average them, and what is left is the frame. A scan is only about 300
dots to an inch, though, so **the average is what you measure, not what you
ship**: trace its shapes as outlines, clean its texture, and draw both again at
the frame's own size.

## Before drawing anything

1. **Look for better art first.** Ask the user what they have. A texture from
   their own PSD at full size beats one rebuilt from scans, and keeps the frame
   matching their others. If a PSD already draws the frame, use the
   `psd-import` skill instead.
2. **Prove a texture is the right one.** Two textures can look alike and share
   nothing: M15's old crowns matched print's pattern at 0.02 to 0.10, and the
   right texture at 0.90 to 0.97. Score it with `compare.py` (below), never by
   eye alone. When searching a large texture for the part that was printed, try
   both mirror images, all four turns and a range of scales, and score a part
   whose place you know as a control.
3. **Decide which printing to match.** Frames change over the years, and
   Universes Beyond cards often have textures of their own. Never average two
   looks together. List the looks you found and ask the user which they want.

## Setup

Python 3.11 or later with `numpy`, `scipy` and `opencv-python-headless`;
`psd-tools` too if you make a PSD. Ask before installing. The scripts are in
this skill's `scripts/` folder; `--help` explains each. Check them first, which
needs no scans:

```bash
python scripts/selftest.py
```

Keep scans and working files outside the repository. Only the finished PNGs go
into the frame.

## Workflow

### 1. Collect scans

Get large PNGs of cards with the frame, from Scryfall for example. Space the API
requests a second apart, send a plain `User-Agent`, and put nothing about the
user in it.

- **How many:** 3 to 8 clean scans of a color give its texture where nothing is
  printed over it, such as a crown. Taking text and art out needs 40 or more.
- **Leave out** foils, blurry or low-resolution scans (`image_status` other than
  `highres_scan`), other languages where text matters, and any look you aren't
  matching.
- Keep two or three cards aside, in a folder of their own. They show how well
  print matches itself.

### 2. Average them

```bash
python scripts/stack_scans.py scans/ out/ --aside kept/     # --turn for a card read sideways
```

`--aside` lines up the cards you kept aside and writes them to `out/aside/`,
without averaging them in. Compare with those copies, never the raw scans: a
scan a few pixels off matches nothing.

Read `out/report.json`, then look at `median.png` at full size. Lines should be
crisp; doubled or soft ones mean two looks, or scans that didn't line up.
`spread.png` is dark where cards agree, which is the frame, and bright where
they don't, which is art. It separates frame from art better than color does.

### 3. Trace the shapes

Make a mask per shape from the average and `spread`, then trace it:

```bash
python scripts/outline.py title.png title.json --mirror 743 --over out/median.png check.png
```

- Trace every edge a layer needs: a line has an outer and an inner one.
- Most frames are their own mirror image. Find the axis by trying values a
  quarter pixel apart, and use `--mirror`, which halves the noise. Don't use it
  on a side that really differs.
- Look at `check.png`. The line should sit on the edge all the way round, with
  corners sharp where print's are. Raise `--slack` for a wobbly curve, and
  lower `--angle` for a missed corner.
- Check small corners closely. A curve of about 5 scan pixels' radius or more
  stays a curve; add `--slack 0.01` to follow it closely. A tighter one can't be
  told from a corner the scan blurred, and comes out sharp: for a shape with
  only round corners, use `--angle 180 --slack 0.01`. A corner cut off by 6 to 8
  pixels needs `--span 5 --angle 28`. A smaller cut can come out square or round
  whatever you set, so correct those points in the outline by hand.
- Something printed over an edge, such as a security stamp, needs taking out of
  the mask first.

### 4. Work out where the scan is on the sheet

The frame's canvas is the printed sheet **with bleed**, 3264 × 4440 by default,
so a scan is not simply a quarter of it. Fit scale and offset, across and down
separately, from edges you know in both. For Scryfall's 745 × 1040 PNGs on
M15's sheet that gave `x = 4.021 * scan_x + 137.9` and
`y = 3.996 * scan_y + 148.3`. Different scale across and down is normal. The
card's size comes from the frame's `printSize`, or is 63 × 88 mm.

### 5. Clean the texture and measure the light

Read [textures and light](references/textures.md) before making any texture,
color, starfield or bevel. It says how to take out text, print dots and seams,
when colors share a texture, and what print's bevels are made of.

### 6. Draw it at the frame's size

Draw each layer from the outlines at the final size, with one script that takes
the size as an argument. **Draw again for another size; never enlarge or shrink
finished art.** Then a second size, a fix or a PSD costs one more run.

Keep these as separate layers: border, each box's texture, inner shades,
bevels, shadows on the art, and lines. Save the stacked frame and one mask per
part. A frame needs the masks its layouts name, usually `border`, `noBorder`,
`title`, `type`, `titleAndType`, `rules` and `pinlines`.

Leave out what the app draws: text, mana, set and chaos symbols, and collector
lines. `outline.py --draw` fills an outline on the sheet with a smooth edge.

### 7. Compare with print

Scale the art down to the scans the way a scan would see it, then:

```bash
python scripts/compare.py art.png out/median.png mask.png --second out/aside/card.png --picture look.jpg
```

See-through art, such as a text box, is refused inside the mask: its own colors
never show. Pass `--over BACKGROUND`, a picture its size or `R,G,B`, to score it
as it looks over that.

Run it for each part and color, and fix the worst first:

| Result                           | Meaning                                              |
| -------------------------------- | ---------------------------------------------------- |
| `match` near `ceiling`           | The texture is right and in the right place          |
| `match` near `by_chance`         | The wrong texture, or the right one moved or flipped |
| `mottle` well under print's      | Too soft: the averaging or cleaning took the texture |
| `color` off by more than about 5 | Fix the color before judging anything else           |

Two numbers need reading with care. Averaging softens texture, so score the
single cards in `out/aside/` as the art too: their middle `mottle` is what to
aim for, not the average's. And shading along a bar's edge repeats wherever you
move it, which raises `by_chance` to about 0.5, so read `match` against
`ceiling` there.

Then look: ours beside print at one scale, whole card and close up. Numbers
miss seams, repeated marks, halos and a wrong bevel. Last, render real cards in Card
Anvil and compare those. Check that lines of text break where print breaks them.

### 8. Hand over

- Show the user the comparison, and say what was guessed: parts always covered
  by text, colors with no clean card to measure, and looks you left out.
- Offer a layered PSD. Make it from the same layers, and read it back and stack
  it to prove it equals the PNG. `psd-tools` keeps a layer's transparency as a
  layer mask, so apply the mask when you check.
- Keep the scripts, outlines and layers with the user's frame sources.

## Common mistakes

- **Shipping an enlarged average.** It is soft, and carries print dots and
  traces of text. Its shapes must be redrawn and its texture cleaned.
- **Trusting a scan's alignment because the script ran.** Rows of text can line
  up better one line off than the frame does in place. `stack_scans.py` guards
  against it by looking only within `--max-shift`, so keep that below a line of
  text, and check `median.png`.
- **A hard black and white mask.** It puts an edge up to half a scan pixel off,
  two on the sheet. Leave the mask grey where the edge crosses a pixel.
- **Changing a shape while fixing a texture.** Keep the old file's size,
  position and transparency exactly, so it drops in, unless the user agreed to
  a new shape. Then check them by script.
- **Forgetting who else uses the art.** Search the packages for the file: other
  layouts and frames import it, and will change too.
- **Judging one color.** White hides a wrong bevel, and black a wrong texture.
  Look at every color, and at two-color cards, where a seam shows.

## Completion

- `selftest.py` passes, and every scan in `report.json` is used or explained.
- Each part's `match` is near its `ceiling`, or the user knows why it isn't.
- You looked at the finished art beside print, at full size, in every color.
- `frame-kit validate` passes, and real cards were rendered in Card Anvil.
- No scan, stack or PSD is in the commit.
