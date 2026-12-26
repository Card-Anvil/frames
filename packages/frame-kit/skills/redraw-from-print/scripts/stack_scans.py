"""Line up scans of cards that share a frame, and average the cards away.

usage: python stack_scans.py SCANS_DIR OUT_DIR [--turn] [--max-shift 12] [--clean 68]

Every image in SCANS_DIR must be the same size and show the same frame. Writes:
  median.png   the frame, with art and text averaged out where they differ
  clean.png    a higher percentile, which dark text never reaches: use it for
               the texture under text (not for art windows)
  spread.png   how much each pixel differs between cards, x4: dark is frame,
               bright is art. fields.npz holds it unscaled as `spread`
  stack.npy    the lined-up scans, card x height x width x BGR
  report.json  each scan's shift, and the scans left out
"""

import argparse
import json
import sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import cv2
import numpy as np

SUFFIXES = {".png", ".jpg", ".jpeg", ".webp"}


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
    args = parser.parse_args()

    if not args.scans.is_dir():
        sys.exit(f"not a folder: {args.scans}")
    files = sorted(p for p in args.scans.iterdir() if p.suffix.lower() in SUFFIXES)
    with ThreadPoolExecutor(6) as pool:
        loaded = list(pool.map(lambda p: cv2.imread(str(p), cv2.IMREAD_COLOR), files))
    unread = [p.name for p, image in zip(files, loaded) if image is None]
    images = [(p.name, image) for p, image in zip(files, loaded) if image is not None]
    if args.turn:
        images = [(n, cv2.rotate(i, cv2.ROTATE_90_CLOCKWISE)) for n, i in images]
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
    # More than once: the first average is soft, and later rounds line up on a sharper one.
    for _ in range(3):
        ready = [shifted(g, *shifts[n]) for n, g in zip(names, greys) if n not in doubted]
        target = edges(percentiles(np.stack(ready), [50])[0])

        def line_up(own: np.ndarray) -> tuple[tuple[float, float], float]:
            shift = find_shift(target, own, args.max_shift)
            return shift, float(np.corrcoef(shifted(own, *shift).ravel(), target.ravel())[0, 1])

        with ThreadPoolExecutor(6) as pool:
            found = dict(zip(names, pool.map(line_up, lines)))
        shifts = {name: shift for name, (shift, _) in found.items()}
        usual = float(np.median([agrees for _, agrees in found.values()]))
        if usual < 0.1:
            sys.exit("the scans don't line up: do they all show the same frame, the same way up?")
        doubted = {
            name: f"edges agree {agrees:.2f}, usually {usual:.2f}; shift {shift[0]:.1f}, {shift[1]:.1f}"
            for name, (shift, agrees) in found.items()
            if agrees < usual / 2 or max(map(abs, shift)) > args.max_shift - 0.5
        }
        if len(names) - len(doubted) < 3:
            sys.exit("fewer than 3 scans line up")
    left_out.update(doubted)

    stack = np.stack([shifted(i, *shifts[n]) for n, i in images if n not in doubted])
    low, median, clean, high = percentiles(stack, [25, 50, args.clean, 75])
    spread = (high - low).mean(-1)
    args.out.mkdir(parents=True, exist_ok=True)
    cv2.imwrite(str(args.out / "median.png"), np.round(median).astype(np.uint8))
    cv2.imwrite(str(args.out / "clean.png"), np.clip(np.round(clean), 0, 255).astype(np.uint8))
    cv2.imwrite(str(args.out / "spread.png"), np.clip(spread * 4, 0, 255).astype(np.uint8))
    np.savez_compressed(args.out / "fields.npz", median=median, clean=clean, spread=spread)
    np.save(args.out / "stack.npy", stack)
    report = {"used": len(stack), "left_out": left_out, "shifts": {n: np.round(v, 2).tolist() for n, v in shifts.items()}}
    (args.out / "report.json").write_text(json.dumps(report, indent=2), encoding="utf8")
    print(json.dumps({"used": len(stack), "left_out": left_out}))
    return 0


if __name__ == "__main__":
    sys.exit(main())
