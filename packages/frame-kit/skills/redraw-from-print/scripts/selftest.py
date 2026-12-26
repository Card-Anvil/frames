"""Check the scripts beside this one on made-up cards whose true frame is known.

usage: python selftest.py [--keep DIR]

Needs no scans and no network, and takes a few seconds. Exits 1 on a failure.
"""

import argparse
import json
import subprocess
import sys
import tempfile
from pathlib import Path

import cv2
import numpy as np

HERE = Path(__file__).parent
WIDTH, HEIGHT = 372, 520
BOX = np.array([[40, 330], [331, 330], [345, 350], [345, 480], [26, 480], [26, 350]], float)
failures = 0


def check(name: str, passed: bool, detail: object) -> None:
    global failures
    failures += not passed
    print(f"{'ok  ' if passed else 'FAIL'} {name}: {detail}")


def run(script: str, *args: object) -> subprocess.CompletedProcess[str]:
    return subprocess.run(
        [sys.executable, str(HERE / script), *map(str, args)],
        capture_output=True,
        text=True,
        stdin=subprocess.DEVNULL,
    )


def noise(rng: np.random.Generator, sigma: float) -> np.ndarray:
    field = cv2.GaussianBlur(rng.standard_normal((HEIGHT, WIDTH)).astype(np.float32), (0, 0), sigma)
    return field / field.std()


def filled(shape: np.ndarray, scale: int = 1) -> np.ndarray:
    """Drawn 8x and scaled down: OpenCV fills half a pixel past an outline."""
    up = 8 * scale
    mask = np.zeros((HEIGHT * up, WIDTH * up), np.uint8)
    cv2.fillPoly(mask, [np.round(((shape + 0.5) * up - 0.5) * 256).astype(np.int32)], 255, cv2.LINE_8, 8)
    small = cv2.resize(mask, (WIDTH * scale, HEIGHT * scale), interpolation=cv2.INTER_AREA)
    return small.astype(np.float32) / 255


def main() -> int:
    parser = argparse.ArgumentParser(
        description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter
    )
    parser.add_argument("--keep", type=Path, help="work here and leave the files")
    args = parser.parse_args()
    with tempfile.TemporaryDirectory() as temporary:
        work = args.keep or Path(temporary)
        scans, out = work / "scans", work / "out"
        scans.mkdir(parents=True, exist_ok=True)
        rng = np.random.default_rng(4)

        # The frame: a dark border, an art window and a mottled text box.
        box = filled(BOX)[..., None]
        mottle = (5 * noise(rng, 2.2))[..., None]
        window = np.zeros((HEIGHT, WIDTH, 1), np.float32)
        window[40:310, 26:346] = 1
        frame = np.full((HEIGHT, WIDTH, 3), 18, np.float32) * (1 - box) + (np.float32([180, 205, 214]) + mottle) * box

        # The cards: art and text of their own, a small shift, print noise.
        moved = {}
        for card in range(30):
            art = np.stack([110 + 45 * noise(rng, 12) for _ in range(3)], -1)
            image = frame * (1 - window) + art * window
            lines = int(rng.integers(3, 7))
            top = 405 - lines * 9
            for line in range(lines):
                x, end = 44 + int(rng.integers(0, 6)), rng.integers(200, 325)
                while x < end:
                    letter = int(rng.integers(2, 6))
                    y = top + line * 18
                    cv2.rectangle(image, (x, y), (x + letter, y + 8), (22, 22, 22), -1)
                    x += letter + int(rng.integers(3, 6))
            dx, dy = rng.uniform(-3, 3, 2)
            image = cv2.warpAffine(
                image, np.float32([[1, 0, dx], [0, 1, dy]]), (WIDTH, HEIGHT), borderMode=cv2.BORDER_REPLICATE
            )
            image += rng.normal(0, 4, image.shape)
            moved[f"{card:02}.png"] = (dx, dy)
            cv2.imwrite(str(scans / f"{card:02}.png"), np.clip(image, 0, 255).astype(np.uint8))
        cv2.imwrite(str(scans / "small.png"), np.zeros((100, 80, 3), np.uint8))

        done = run("stack_scans.py", scans, out)
        check("stack_scans runs", done.returncode == 0, done.stderr.strip()[-200:] or "yes")
        if done.returncode:
            return 1
        report = json.loads((out / "report.json").read_text(encoding="utf8"))
        check("odd-sized scan left out", list(report["left_out"]) == ["small.png"], report["left_out"])
        found = np.array([report["shifts"][n] for n in moved]) - np.array(list(moved.values()))
        error = np.abs(found - np.median(found, 0)).max()
        check("shifts found to a quarter pixel", error < 0.25, round(float(error), 3))
        offset = np.median(found, 0)

        # Closed again, or Windows won't let the temporary folder go.
        with np.load(out / "fields.npz") as saved:
            fields = {name: saved[name] for name in saved.files}
        inner = cv2.erode((box[..., 0] > 0.5).astype(np.uint8), np.ones((15, 15))) > 0
        art_spread, box_spread = np.median(fields["spread"][60:290, 50:320]), np.median(fields["spread"][455:470, 60:320])
        check("art varies, frame doesn't", art_spread > 5 * box_spread, [round(float(v), 1) for v in (art_spread, box_spread)])
        truth = cv2.warpAffine(
            frame, np.float32([[1, 0, -offset[0]], [0, 1, -offset[1]]]), (WIDTH, HEIGHT), borderMode=cv2.BORDER_REPLICATE
        )
        ghosts = {k: float(((truth - fields[k]).mean(-1)[inner] > 15).mean() * 100) for k in ("median", "clean")}
        check(
            "clean.png has less than half the text left in median.png",
            ghosts["clean"] < ghosts["median"] / 2,
            {k: f"{v:.2f}% of the box" for k, v in ghosts.items()},
        )

        # The box's outline, from a rough mask of the average.
        rough = np.clip((fields["clean"].mean(-1) - 18) / (199 - 18), 0, 1)
        rough[:318] = 0
        cv2.imwrite(str(work / "box.png"), np.round(rough * 255).astype(np.uint8))
        done = run("outline.py", work / "box.png", work / "box.json", "--angle", 28, "--over", out / "median.png", work / "check.png",
                   "--draw", work / "sheet.png", WIDTH * 4, HEIGHT * 4, 4, 4, 0, 0)
        check("outline runs", done.returncode == 0, done.stderr.strip()[-200:] or "yes")
        if done.returncode == 0:
            corners = json.loads(done.stdout)["corners"]
            check("outline has the box's 6 corners", len(corners) == 6, len(corners))
            sheet = cv2.imread(str(work / "sheet.png"), cv2.IMREAD_GRAYSCALE) > 127
            around = np.hypot(*np.diff(np.r_[BOX, BOX[:1]], axis=0).T).sum() * 4
            off = (sheet ^ (filled(BOX - offset, 4) > 0.5)).sum() / around / 4
            check("outline within a quarter of a scan pixel", off < 0.25, round(float(off), 3))

        # Art with the print's texture, and art as mottled with another one.
        cv2.imwrite(str(work / "mask.png"), inner.astype(np.uint8) * 255)
        cv2.imwrite(str(work / "right.png"), np.clip(truth, 0, 255).astype(np.uint8))
        other = (np.float32([180, 205, 224]) + (5 * noise(rng, 2.2))[..., None]) * box + frame * (1 - box)
        cv2.imwrite(str(work / "wrong.png"), np.clip(other, 0, 255).astype(np.uint8))
        scores = {}
        for name in ("right", "wrong"):
            done = run("compare.py", work / f"{name}.png", out / "clean.png", work / "mask.png", "--picture", work / f"{name}.jpg")
            check(f"compare runs on the {name} texture", done.returncode == 0, done.stderr.strip()[-200:] or "yes")
            scores[name] = json.loads(done.stdout) if done.returncode == 0 else {"match": 0, "by_chance": 0, "color": [0, 0, 0]}
        check("the right texture matches", scores["right"]["match"] > 0.8, scores["right"])
        check("the wrong one doesn't", scores["wrong"]["match"] < 0.3, scores["wrong"])
        red = scores["wrong"]["color"][0] - scores["right"]["color"][0]
        check("compare sees 10 levels too much red", 8 < red < 12, round(red, 1))

        empty = work / "empty"
        empty.mkdir(exist_ok=True)
        done = run("stack_scans.py", empty, out)
        check("no scans is an error", done.returncode != 0 and "at least 3" in done.stderr, done.stderr.strip())
    print(f"{failures} failed" if failures else "all passed")
    return 1 if failures else 0


if __name__ == "__main__":
    sys.exit(main())
