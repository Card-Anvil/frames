"""Compare drawn art with the print it is meant to match, inside a mask.

usage: python compare.py ART.png PRINT.png MASK.png [--second PRINT2.png] [--picture OUT.jpg]
                         [--over BACKGROUND]

All are the scans' size and lined up: scale the art down to the scans first, and
use a mask that leaves out text, symbols and anything outside the frame. PRINT is
the median; PRINT2, one printed card that is not in PRINT, lined up with it by
`stack_scans.py --aside`, shows how well print matches itself, which is the most any art can score.
Art that is see-through inside the mask is refused, since its colors there never
show as they are: --over puts it on a background first, a picture its size or a
color as R,G,B. Prints JSON:
  color     mean difference per channel, art minus print, R G B, 0-255
  mottle    texture strength in the art and in print: well below print is flat
  match     how the texture's pattern correlates with print, 1 at best
  by_chance the same for the art moved off its place: a match near this is none
  ceiling   PRINT2 against PRINT
"""

import argparse
import json
import sys
from pathlib import Path

import cv2
import numpy as np


def read(path: Path, flag: int = cv2.IMREAD_COLOR) -> np.ndarray:
    # OpenCV itself can't open a path with accents on Windows.
    data = np.frombuffer(path.read_bytes(), np.uint8) if path.is_file() else np.empty(0, np.uint8)
    image = cv2.imdecode(data, flag) if data.size else None
    if image is None:
        sys.exit(f"can't read {path}")
    return image.astype(np.float32)


def background(over: str, shape: tuple[int, ...]) -> np.ndarray:
    """A plain color from R,G,B, or a picture the art's size."""
    parts = over.split(",")
    if len(parts) == 3 and all(p.strip().isdecimal() and int(p) < 256 for p in parts):
        return np.full(shape, [int(p) for p in parts[::-1]], np.float32)
    image = read(Path(over))
    if image.shape != shape:
        sys.exit("the background must be the art's size")
    return image


def read_art(path: Path, over: str | None) -> tuple[np.ndarray, np.ndarray]:
    """The art's colors, over the background if there is one, and where it is still see-through."""
    image = read(path, cv2.IMREAD_UNCHANGED)
    if image.ndim < 3 or image.shape[2] < 4:
        return read(path), np.zeros(image.shape[:2], bool)
    # 16-bit art is read as 8-bit everywhere else, so its alpha is scaled to match.
    full = 65535 if image.max() > 255 else 255
    color, alpha = image[..., :3] * (255 / full), image[..., 3:] / full
    if over is None:
        return color, alpha[..., 0] < 1
    return color * alpha + background(over, color.shape) * (1 - alpha), np.zeros(image.shape[:2], bool)


def write(path: Path, image: np.ndarray) -> None:
    """Make the folder too: OpenCV would only return False without it."""
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_bytes(cv2.imencode(path.suffix, image)[1].tobytes())


def texture(image: np.ndarray, inside: np.ndarray, sigma: float) -> np.ndarray:
    """Light and dark left once the tone around each pixel is taken out, in levels."""
    grey = image.mean(-1)
    known = inside.astype(np.float32)
    around = cv2.GaussianBlur(grey * known, (0, 0), sigma)
    weight = np.maximum(cv2.GaussianBlur(known, (0, 0), sigma), 1e-4)
    # The finest detail is print dots and scan noise, not the frame's texture.
    return cv2.GaussianBlur(grey, (0, 0), 0.8) - around / weight


def match(a: np.ndarray, b: np.ndarray, inside: np.ndarray) -> float:
    return float(np.corrcoef(a[inside], b[inside])[0, 1])


def main() -> int:
    parser = argparse.ArgumentParser(
        description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter
    )
    parser.add_argument("art", type=Path)
    parser.add_argument("print", type=Path)
    parser.add_argument("mask", type=Path)
    parser.add_argument("--second", type=Path)
    parser.add_argument("--sigma", type=float, default=8, help="texture coarser than this many px counts as tone")
    parser.add_argument("--picture", type=Path, help="art above print, 2x, for looking at")
    parser.add_argument("--over", metavar="BACKGROUND", help="what see-through art lies on: a picture its size, or R,G,B")
    args = parser.parse_args()

    (art, see_through), printed = read_art(args.art, args.over), read(args.print)
    inside = read(args.mask, cv2.IMREAD_GRAYSCALE) > 127
    if art.shape != printed.shape or inside.shape != printed.shape[:2]:
        sys.exit("the art, print and mask must be one size")
    if (see_through & inside).any():
        sys.exit(
            f"the art is see-through at {(see_through & inside).sum()} px inside the mask, where its colors don't show as "
            "they are: give --over a background, or mask those out"
        )
    # Clear of the mask's edge, where a hair's misplacement would swamp the texture.
    inside = cv2.erode(inside.astype(np.uint8), np.ones((5, 5))) > 0
    if inside.sum() < 500:
        sys.exit("the mask leaves too little to compare")

    ours, theirs = texture(art, inside, args.sigma), texture(printed, inside, args.sigma)
    chance = []
    for step in (7, 13, 21):
        for dy, dx in ((0, step), (step, 0), (0, -step), (-step, 0)):
            both = inside & np.roll(inside, (dy, dx), (0, 1))
            if both.sum() > 500:
                chance.append(match(np.roll(ours, (dy, dx), (0, 1)), theirs, both))
    result = {
        "color": (art[inside].mean(0) - printed[inside].mean(0))[::-1].round(1).tolist(),
        "mottle": {"art": round(float(ours[inside].std()), 2), "print": round(float(theirs[inside].std()), 2)},
        "match": round(match(ours, theirs, inside), 3),
        "by_chance": round(max(chance), 3) if chance else None,
    }
    if args.second:
        second = read(args.second)
        if second.shape != printed.shape:
            sys.exit("the second print must be the first one's size")
        result["ceiling"] = round(match(texture(second, inside, args.sigma), theirs, inside), 3)
    if args.picture:
        ys, xs = np.where(inside)
        crop = np.s_[ys.min() : ys.max() + 1, xs.min() : xs.max() + 1]
        gap = np.full((6, xs.max() + 1 - xs.min(), 3), 255, np.float32)
        both = np.vstack([art[crop], gap, printed[crop]]).astype(np.uint8)
        write(args.picture, cv2.resize(both, None, fx=2, fy=2, interpolation=cv2.INTER_CUBIC))
    print(json.dumps(result))
    return 0


if __name__ == "__main__":
    sys.exit(main())
