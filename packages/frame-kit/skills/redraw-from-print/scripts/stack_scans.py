"""Line up scans of cards that share a frame, and average the cards away.

usage: python stack_scans.py SCANS_DIR OUT_DIR [--turn] [--max-shift 12] [--clean 68]
                             [--aside CARDS_DIR]

Every image in SCANS_DIR must be the same size and show the same frame. Writes:
  median.png   the frame, with art and text averaged out where they differ
  clean.png    a higher percentile, which dark text never reaches: use it for
               the texture under text (not for art windows)
  spread.png   how much each pixel differs between cards, x4: dark is frame,
               bright is art. fields.npz holds it unscaled as `spread`
  stack.npy    the lined-up scans, card x height x width x BGR
  report.json  each scan's shift, and the scans left out
  aside/       with --aside: the cards in CARDS_DIR, lined up with median.png but
               not averaged into it, for scoring print against itself
"""

import argparse
import json
import sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import cv2
import numpy as np

SUFFIXES = {".png", ".jpg", ".jpeg", ".webp"}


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


def edges(image: np.ndarray) -> np.ndarray:
    """Line up on edges: the art's own light and dark would pull a plain match."""
    grey = image if image.ndim == 2 else cv2.cvtColor(image, cv2.COLOR_BGR2GRAY)
    return cv2.Laplacian(cv2.GaussianBlur(grey.astype(np.float32), (0, 0), 2), cv2.CV_32F)


def find_shift(target: np.ndarray, image: np.ndarray, limit: int) -> tuple[float, float]:
    """How far `image` is right of and below `target`, at most `limit` px each way.

    Phase correlation, looking for its peak near no shift only: over the whole
    card, rows of text can line up better one line off than the frame does in place.
    """
    height, width = target.shape
    window = cv2.createHanningWindow((width, height), cv2.CV_32F)
    cross = np.fft.rfft2(image * window) * np.conj(np.fft.rfft2(target * window))
    surface = np.fft.irfft2(cross / (np.abs(cross) + 1e-6), s=(height, width))
    reach = limit + 2
    near = np.roll(surface, (reach, reach), (0, 1))[: 2 * reach + 1, : 2 * reach + 1]
    y, x = np.unravel_index(np.argmax(near[2:-2, 2:-2]), (2 * limit + 1, 2 * limit + 1))
    at = np.array([x + 2 - reach, y + 2 - reach], float)
    # Then to a fraction of a pixel, by least squares on what is left over. Pixels
    # that disagree badly are art or text, and count for little.
    slope = np.stack([cv2.Sobel(target, cv2.CV_32F, 1, 0) / 8, cv2.Sobel(target, cv2.CV_32F, 0, 1) / 8])
    for _ in range(6):
        left_over = shifted(image, *at) - target
        trust = 1 / (1 + (left_over / (2 * np.median(np.abs(left_over)) + 1e-6)) ** 2)
        weighted = (slope * trust).reshape(2, -1)
        flat = slope.reshape(2, -1)
        step = np.linalg.solve(weighted @ flat.T + np.eye(2) * 1e-6, weighted @ left_over.ravel())
        at -= np.clip(step, -1, 1)
        if np.abs(step).max() < 0.01:
            break
    return float(at[0]), float(at[1])


def shifted(image: np.ndarray, dx: float, dy: float) -> np.ndarray:
    height, width = image.shape[:2]
    return cv2.warpAffine(
        image,
        np.float32([[1, 0, dx], [0, 1, dy]]),
        (width, height),
        flags=cv2.INTER_CUBIC | cv2.WARP_INVERSE_MAP,
        borderMode=cv2.BORDER_REPLICATE,
    )


def percentiles(stack: np.ndarray, wanted: list[float]) -> np.ndarray:
    """Percentiles over the cards, a strip at a time so the stack isn't copied whole."""
    height = stack.shape[1]
    starts = range(0, height, 64)
    with ThreadPoolExecutor(8) as pool:
        strips = pool.map(
            lambda y: np.percentile(stack[:, y : y + 64], wanted, axis=0).astype(np.float32),
            starts,
        )
        return np.concatenate(list(strips), axis=1)


def main() -> int:
    parser = argparse.ArgumentParser(
        description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter
    )
    parser.add_argument("scans", type=Path)
    parser.add_argument("out", type=Path)
    parser.add_argument("--turn", action="store_true", help="turn each scan 90 degrees clockwise first")
    parser.add_argument("--max-shift", type=int, default=12, help="how far off a scan may be, in px")
    parser.add_argument("--clean", type=float, default=68, help="percentile for clean.png")
    parser.add_argument("--aside", type=Path, metavar="CARDS_DIR", help="cards to line up but not average in")
    args = parser.parse_args()

    def load(folder: Path) -> tuple[list[tuple[str, np.ndarray]], list[str]]:
        """The images in a folder, turned if asked, and the names of any that can't be read."""
        if not folder.is_dir():
            sys.exit(f"not a folder: {folder}")
        files = sorted(p for p in folder.iterdir() if p.suffix.lower() in SUFFIXES)
        with ThreadPoolExecutor(6) as pool:
            loaded = list(pool.map(read, files))
        images = [(p.name, image) for p, image in zip(files, loaded) if image is not None]
        if args.turn:
            images = [(n, cv2.rotate(i, cv2.ROTATE_90_CLOCKWISE)) for n, i in images]
        return images, [p.name for p, image in zip(files, loaded) if image is None]

    images, unread = load(args.scans)
    kept, kept_unread = load(args.aside) if args.aside else ([], [])
    if len(images) < 3:
        sys.exit(f"need at least 3 readable scans, found {len(images)}")
    # The commonest size wins; one odd scan shouldn't decide it.
    sizes = [i.shape for _, i in images]
    size = max(set(sizes), key=sizes.count)
    left_out = {n: f"size {i.shape[1]}x{i.shape[0]}" for n, i in images if i.shape != size}
    left_out.update({n: "unreadable" for n in unread})
    images = [(n, i) for n, i in images if i.shape == size]
    if len(images) < 3:
        sys.exit("fewer than 3 scans share a size")

    names = [name for name, _ in images]
    greys = [cv2.cvtColor(image, cv2.COLOR_BGR2GRAY) for _, image in images]
    lines = [edges(grey) for grey in greys]
    shifts = {name: (0.0, 0.0) for name in names}
    doubted: dict[str, str] = {}

    def line_up(target: np.ndarray, own: np.ndarray) -> tuple[tuple[float, float], float]:
        shift = find_shift(target, own, args.max_shift)
        # A blank scan agrees with nothing, which comes out as NaN and would spoil the median.
        with np.errstate(invalid="ignore"):
            agrees = np.corrcoef(shifted(own, *shift).ravel(), target.ravel())[0, 1]
        return shift, float(np.nan_to_num(agrees))

    def doubt(shift: tuple[float, float], agrees: float, usual: float) -> str | None:
        if agrees >= usual / 2 and max(map(abs, shift)) <= args.max_shift - 0.5:
            return None
        return f"edges agree {agrees:.2f}, usually {usual:.2f}; shift {shift[0]:.1f}, {shift[1]:.1f}"

    # More than once: the first average is soft, and later rounds line up on a sharper one.
    for _ in range(3):
        ready = [shifted(g, *shifts[n]) for n, g in zip(names, greys) if n not in doubted]
        target = edges(percentiles(np.stack(ready), [50])[0])
        with ThreadPoolExecutor(6) as pool:
            found = dict(zip(names, pool.map(lambda own: line_up(target, own), lines)))
        shifts = {name: shift for name, (shift, _) in found.items()}
        usual = float(np.median([agrees for _, agrees in found.values()]))
        if usual < 0.1:
            sys.exit("the scans don't line up: do they all show the same frame, the same way up?")
        doubted = {n: why for n, (shift, agrees) in found.items() if (why := doubt(shift, agrees, usual))}
        if len(names) - len(doubted) < 3:
            sys.exit("fewer than 3 scans line up")
    left_out.update(doubted)

    stack = np.stack([shifted(i, *shifts[n]) for n, i in images if n not in doubted])
    low, median, clean, high = percentiles(stack, [25, 50, args.clean, 75])
    spread = (high - low).mean(-1)
    write(args.out / "median.png", np.round(median).astype(np.uint8))
    write(args.out / "clean.png", np.clip(np.round(clean), 0, 255).astype(np.uint8))
    write(args.out / "spread.png", np.clip(spread * 4, 0, 255).astype(np.uint8))
    np.savez_compressed(args.out / "fields.npz", median=median, clean=clean, spread=spread)
    np.save(args.out / "stack.npy", stack)

    # The cards kept aside, lined up with the finished average.
    aside: dict[str, list[float]] = {}
    left_out.update({f"aside/{n}": "unreadable" for n in kept_unread})
    target = edges(median)
    for name, image in kept:
        if image.shape != size:
            left_out[f"aside/{name}"] = f"size {image.shape[1]}x{image.shape[0]}"
            continue
        shift, agrees = line_up(target, edges(image))
        if why := doubt(shift, agrees, usual):
            left_out[f"aside/{name}"] = why
            continue
        write(args.out / "aside" / f"{Path(name).stem}.png", shifted(image, *shift))
        aside[name] = np.round(shift, 2).tolist()

    report = {"used": len(stack), "left_out": left_out, "shifts": {n: np.round(v, 2).tolist() for n, v in shifts.items()}, "aside": aside}
    (args.out / "report.json").write_text(json.dumps(report, indent=2), encoding="utf8")
    print(json.dumps({"used": len(stack), "aside": len(aside), "left_out": left_out}))
    return 0


if __name__ == "__main__":
    sys.exit(main())
