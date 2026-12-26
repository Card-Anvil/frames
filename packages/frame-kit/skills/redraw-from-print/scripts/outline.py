"""Trace a rough mask as a smooth outline, and draw it sharp at any size.

usage: python outline.py MASK.png OUT.json [--mirror X] [--over MEDIAN.png CHECK.png]
                         [--draw OUT.png WIDTH HEIGHT SCALE_X SCALE_Y LEFT TOP]

MASK.png is white inside the shape, at the scans' size. Leave it grey where the
edge crosses a pixel, for example by scaling the average from the tone outside
to the tone inside: a hard mask can be half a pixel off. OUT.json is the outline
as [x, y] points in scan pixels, corners kept as corners. Only the shape with
the largest area is traced: a warning names any other sizable one.
  --mirror X  average the shape with its own mirror image about x = X
  --over      draw the outline on a picture at the scans' size, 3x, to check it
  --draw      fill it on a WIDTH x HEIGHT sheet, where the scan's top left corner
              is at (LEFT, TOP) and a scan pixel is SCALE_X x SCALE_Y
"""

import argparse
import json
import sys
from pathlib import Path

import cv2
import numpy as np
from scipy import ndimage as nd
from scipy.interpolate import splev, splprep

UP = 4
# A shape left out is worth a warning from this share of the largest one's area.
SIZABLE = 0.05


def read(path: Path, flag: int = cv2.IMREAD_COLOR) -> np.ndarray | None:
    """An image, or None. OpenCV itself can't open a path with accents on Windows."""
    try:
        data = np.frombuffer(path.read_bytes(), np.uint8)
    except OSError:
        return None
    return cv2.imdecode(data, flag) if data.size else None


def write(path: Path, image: np.ndarray) -> None:
    """Make the folder too: OpenCV would only return False without it."""
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_bytes(cv2.imencode(path.suffix, image)[1].tobytes())


def trace(mask: np.ndarray) -> np.ndarray:
    """The largest outline in a soft mask, to a fraction of a pixel."""
    big = cv2.resize(mask, None, fx=UP, fy=UP, interpolation=cv2.INTER_LINEAR)
    big = cv2.GaussianBlur(big, (0, 0), UP * 0.8)
    found = cv2.findContours((big > 0.5).astype(np.uint8), cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)[0]
    if not found:
        sys.exit("the mask is empty")
    # By area: a thin or ragged scrap can have more points than the shape itself.
    sizes = [cv2.contourArea(one) / UP**2 for one in found]
    largest = int(np.argmax(sizes))
    for i, size in enumerate(sizes):
        if i != largest and size > max(sizes[largest] * SIZABLE, 20):
            x, y, width, height = (round(v / UP) for v in cv2.boundingRect(found[i]))
            print(
                f"warning: left out another shape of {size:.0f} px, {width} x {height} at ({x}, {y}); "
                f"the one traced is {sizes[largest]:.0f} px. Mask one shape at a time",
                file=sys.stderr,
            )
    points = found[largest][:, 0].astype(float)
    # That runs through the outermost pixels' middles; the edge is where the mask crosses half.
    down, across = np.gradient(big)
    x, y = points.astype(int).T
    slope = np.stack([across[y, x], down[y, x]], 1)
    steep = np.maximum((slope**2).sum(1, keepdims=True), 1e-4)
    points -= np.clip((big[y, x, None] - 0.5) * slope / steep, -1, 1)
    return (points + 0.5) / UP - 0.5


def corners(outline: np.ndarray, span: float, angle: float) -> tuple[np.ndarray, np.ndarray]:
    """The outline resampled twice a pixel, and where it turns more than `angle` over `span` px.

    A true corner makes most of its turn within 4 px of itself, even blurred by the
    scan. A curve of 5 px radius or more spreads it out, and is left as a curve.
    """
    closed = np.r_[outline, outline[:1]]
    along = np.r_[0, np.cumsum(np.hypot(*np.diff(closed, axis=0).T))]
    steps = np.linspace(0, along[-1], int(along[-1] * 2), endpoint=False)
    points = np.c_[np.interp(steps, along, closed[:, 0]), np.interp(steps, along, closed[:, 1])]

    def turns(reach: int) -> np.ndarray:
        before = points - np.roll(points, reach, 0)
        after = np.roll(points, -reach, 0) - points
        cross = before[:, 0] * after[:, 1] - before[:, 1] * after[:, 0]
        return np.degrees(np.abs(np.arctan2(cross, (before * after).sum(1))))

    reach = int(span * 2)
    turn = turns(reach)
    peak = nd.maximum_filter1d(turn, 2 * reach + 1, mode="wrap")
    # The two peaks can sit a few pixels apart, so look for the close one nearby.
    close = nd.maximum_filter1d(turns(min(reach, 8)), 21, mode="wrap")
    return points, np.where((turn == peak) & (turn > angle) & (close > 0.66 * turn))[0]


def smooth(points: np.ndarray, at: np.ndarray, slack: float) -> list[np.ndarray]:
    """One spline between each pair of corners, or one all the way round."""
    if len(at) == 0:
        curve, _ = splprep(np.r_[points, points[:1]].T, s=slack * len(points), per=1)
        return [np.array(splev(np.linspace(0, 1, len(points) * 2), curve)).T]
    runs = []
    for i, start in enumerate(at):
        end = at[(i + 1) % len(at)]
        index = np.arange(start, end + 1) if end > start else np.r_[start : len(points), 0 : end + 1]
        run = points[index]
        if len(run) > 14:
            # A scan rounds the corner itself off, so fit without its last pixels.
            trim = min(5, len(run) // 5)
            run = run[trim:-trim]
            curve, _ = splprep(run.T, s=slack * len(run), k=3)
            run = np.array(splev(np.linspace(0, 1, len(run) * 2), curve)).T
        runs.append(run)
    return runs


def join(runs: list[np.ndarray]) -> np.ndarray:
    """Run neighbours on to where they meet, which puts the sharp corner back.

    With one corner, the only run meets itself there.
    """
    out = []
    for run, following in zip(runs, runs[1:] + runs[:1]):
        end, heading = run[-1], run[-1] - run[max(-9, -len(run))]
        start, back = following[0], following[0] - following[min(8, len(following) - 1)]
        middle = (end + start) / 2
        meeting = middle
        lines = np.c_[heading, -back]
        if abs(np.linalg.det(lines)) > 1e-6:
            crossing = end + heading * np.linalg.solve(lines, start - end)[0]
            if np.hypot(*(crossing - middle)) < 8:
                meeting = crossing
        out += [run, meeting[None]]
    return np.concatenate(out)


def fill(outline: np.ndarray, width: int, height: int, scale: tuple[float, float], at: tuple[float, float]) -> np.ndarray:
    """The outline filled at sheet size, drawn 2x with fractional points so its edge is smooth."""
    big = np.zeros((height * 2, width * 2), np.uint8)
    # OpenCV counts from the middle of a pixel, and 8 binary places of one.
    points = ((outline + 0.5) * scale + at) * 2 - 0.5
    cv2.fillPoly(big, [np.round(points * 256).astype(np.int32)], 255, cv2.LINE_AA, 8)
    return cv2.resize(big, (width, height), interpolation=cv2.INTER_AREA)


def main() -> int:
    parser = argparse.ArgumentParser(
        description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter
    )
    parser.add_argument("mask", type=Path)
    parser.add_argument("out", type=Path)
    parser.add_argument("--mirror", type=float, metavar="X")
    parser.add_argument("--angle", type=float, default=38, help="a turn sharper than this is a corner, in degrees; 180 for none")
    parser.add_argument("--span", type=float, default=9, help="how far each side of a point the turn is measured, in px")
    parser.add_argument("--slack", type=float, default=0.1, help="how far the curve may stray, in px squared")
    parser.add_argument("--over", nargs=2, metavar=("PICTURE", "CHECK"))
    parser.add_argument("--draw", nargs=7, metavar=("OUT", "WIDTH", "HEIGHT", "SCALE_X", "SCALE_Y", "LEFT", "TOP"))
    args = parser.parse_args()

    mask = read(args.mask, cv2.IMREAD_GRAYSCALE)
    if mask is None:
        sys.exit(f"can't read {args.mask}")
    soft = mask.astype(np.float32) / 255
    if args.mirror is not None:
        flip = np.float32([[-1, 0, 2 * args.mirror], [0, 1, 0]])
        soft = (soft + cv2.warpAffine(soft, flip, soft.shape[::-1])) / 2
    points, at = corners(trace(soft), args.span, args.angle)
    runs = smooth(points, at, args.slack)
    outline = join(runs) if len(at) else runs[0]
    args.out.write_text(json.dumps(outline.round(3).tolist()), encoding="utf8")

    if args.over:
        picture = read(Path(args.over[0]))
        if picture is None or picture.shape[:2] != mask.shape:
            sys.exit(f"{args.over[0]} must be a picture the mask's size")
        picture = cv2.resize(picture, None, fx=3, fy=3, interpolation=cv2.INTER_CUBIC)
        line = np.round(((outline + 0.5) * 3 - 0.5) * 8).astype(np.int32)
        cv2.polylines(picture, [line], True, (255, 0, 255), 1, cv2.LINE_AA, 3)
        write(Path(args.over[1]), picture)
    if args.draw:
        width, height = int(args.draw[1]), int(args.draw[2])
        sx, sy, left, top = map(float, args.draw[3:])
        write(Path(args.draw[0]), fill(outline, width, height, (sx, sy), (left, top)))
    print(json.dumps({"points": len(outline), "corners": points[at].round(1).tolist()}))
    return 0


if __name__ == "__main__":
    sys.exit(main())
