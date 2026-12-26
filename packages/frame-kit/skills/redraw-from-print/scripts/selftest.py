"""Check the scripts beside this one on made-up cards whose true frame is known.

usage: python selftest.py [--keep DIR]      DIR must be new or empty

Needs no scans and no network, and takes under a minute. Exits 1 on a failure.
"""

import argparse
import json
import shutil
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
        errors="replace",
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


def workplace(keep: Path | None, temporary: str) -> Path:
    """Never a folder in use: `scans` and `out` are the names a real job gives its own."""
    if keep and keep.exists() and any(keep.iterdir()):
        sys.exit(f"--keep needs a new or empty folder, and {keep} has files in it")
    return keep or Path(temporary)


def stray(shape: np.ndarray, outline: np.ndarray) -> float:
    """The furthest any point of `shape` is from the outline, in px."""
    edge = np.round(np.r_[outline, outline[:1]] * 256).astype(np.float32)
    return max(abs(cv2.pointPolygonTest(edge, (float(x), float(y)), True)) for x, y in shape * 256) / 256


def main() -> int:
    parser = argparse.ArgumentParser(
        description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter
    )
    parser.add_argument("--keep", type=Path, help="work in this new or empty folder, and leave the files")
    args = parser.parse_args()
    with tempfile.TemporaryDirectory() as temporary:
        work = workplace(args.keep, temporary)
        scans, out = work / "scans", work / "out"
        scans.mkdir(parents=True)
        aside = work / "aside"
        aside.mkdir()
        try:
            workplace(work, temporary)
            check("--keep refuses a folder in use", False, "it didn't")
        except SystemExit as refused:
            check("--keep refuses a folder in use", True, refused)
        rng = np.random.default_rng(4)

        # The frame: a dark border, an art window and a mottled text box.
        box = filled(BOX)[..., None]
        mottle = (5 * noise(rng, 2.2))[..., None]
        window = np.zeros((HEIGHT, WIDTH, 1), np.float32)
        window[40:310, 26:346] = 1
        frame = np.full((HEIGHT, WIDTH, 3), 18, np.float32) * (1 - box) + (np.float32([180, 205, 214]) + mottle) * box

        # The cards: art and text of their own, a small shift, print noise. The last
        # two are kept aside.
        moved, kept = {}, {}
        for card in range(32):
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
            dx, dy = rng.uniform(-3, 3, 2) if card < 30 else (3.0, -2.5)
            image = cv2.warpAffine(
                image, np.float32([[1, 0, dx], [0, 1, dy]]), (WIDTH, HEIGHT), borderMode=cv2.BORDER_REPLICATE
            )
            image += rng.normal(0, 4, image.shape)
            folder, places = (scans, moved) if card < 30 else (aside, kept)
            places[f"{card:02}.png"] = (dx, dy)
            cv2.imwrite(str(folder / f"{card:02}.png"), np.clip(image, 0, 255).astype(np.uint8))
        # Card names have accents, and OpenCV can't open those on Windows.
        moved["D\u00fbl.png"] = moved.pop("29.png")
        (scans / "29.png").rename(scans / "D\u00fbl.png")
        # Scans that must be left out. The blank one's agreement isn't a number.
        cv2.imwrite(str(scans / "small.png"), np.zeros((100, 80, 3), np.uint8))
        cv2.imwrite(str(scans / "blank.png"), np.zeros((HEIGHT, WIDTH, 3), np.uint8))
        for name in ("other1.png", "other2.png"):
            other = np.stack([110 + 45 * noise(rng, 5) for _ in range(3)], -1)
            cv2.imwrite(str(scans / name), np.clip(other, 0, 255).astype(np.uint8))

        done = run("stack_scans.py", scans, out, "--aside", aside)
        check("stack_scans runs", done.returncode == 0, done.stderr.strip()[-200:] or "yes")
        if done.returncode:
            return 1
        report = json.loads((out / "report.json").read_text(encoding="utf8"))
        strangers = ["blank.png", "other1.png", "other2.png", "small.png"]
        check("only the odd scans left out", sorted(report["left_out"]) == strangers, json.dumps(report["left_out"]))
        check("cards kept aside aren't averaged in", report["used"] == 30, report["used"])
        found = np.array([report["shifts"].get(n, (99, 99)) for n in moved]) - np.array(list(moved.values()))
        error = np.abs(found - np.median(found, 0)).max()
        check("shifts found to a quarter pixel", error < 0.25, round(float(error), 3))
        offset = np.median(found, 0)
        found = np.array([report["aside"].get(n, (99, 99)) for n in kept]) - np.array(list(kept.values())) - offset
        check("cards kept aside lined up too", np.abs(found).max() < 0.25, round(float(np.abs(found).max()), 3))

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

        # A shape with one corner keeps its tip, and small round corners stay round.
        turn = np.linspace(0, 2 * np.pi, 360, endpoint=False)
        round_end = np.c_[180 + 60 * np.cos(turn), 300 + 60 * np.sin(turn)]
        tip = np.array([[180.3, 180.4]])
        ring = np.c_[8 * np.cos(turn), 8 * np.sin(turn)]
        bar = np.concatenate([ring + at for at in ([60, 200], [300, 200], [60, 260], [300, 260])])
        for name, points, wanted, sure in (
            ("one sharp tip", np.concatenate([tip, round_end]), 1, tip),
            ("corners of 8 px radius", bar, 0, ring[180:270] + [60, 200]),
        ):
            shape = cv2.convexHull(points.astype(np.float32))[:, 0].astype(float)
            soft = cv2.GaussianBlur(filled(shape), (0, 0), 0.8)
            cv2.imwrite(str(work / "shape.png"), np.round(soft * 255).astype(np.uint8))
            done = run("outline.py", work / "shape.png", work / "shape.json")
            corners = json.loads(done.stdout)["corners"] if done.returncode == 0 else None
            off = stray(sure, np.array(json.loads((work / "shape.json").read_text(encoding="utf8")))) if corners is not None else 99
            check(f"outline of {name}", corners is not None and len(corners) == wanted and off < 1.5, [corners, round(off, 2)])

        # A solid block, and a thin comb with more outline but less area: the block is the shape.
        pair = np.zeros((HEIGHT, WIDTH), np.uint8)
        pair[60:200, 60:200] = 255
        pair[300:304, 20:350] = 255
        for x in range(20, 350, 12):
            pair[304:400, x : x + 3] = 255
        cv2.imwrite(str(work / "pair.png"), pair)
        done = run("outline.py", work / "pair.png", work / "pair.json")
        traced = np.array(json.loads((work / "pair.json").read_text(encoding="utf8"))) if done.returncode == 0 else np.zeros((1, 2))
        check("outline takes the largest area, not the longest edge", 190 < traced[:, 1].max() < 210, traced.max(0).tolist())
        check("and warns about the other shape", "left out another shape" in done.stderr, done.stderr.strip())
        pair[220:] = 0
        pair[300:303, 100:103] = 255
        cv2.imwrite(str(work / "pair.png"), pair)
        done = run("outline.py", work / "pair.png", work / "pair.json")
        check("but not about a speck", done.returncode == 0 and not done.stderr, done.stderr.strip() or "quiet")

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

        # The right art made see-through, with its colors raised so that over grey it looks the same.
        look = cv2.imread(str(work / "right.png")).astype(np.float32)
        alpha = np.where(inner, 0.8, 1.0)[..., None]
        clear = np.dstack([np.clip((look - 200 * (1 - alpha)) / alpha, 0, 255), alpha * 255])
        cv2.imwrite(str(work / "clear.png"), np.round(clear).astype(np.uint8))
        cv2.imwrite(str(work / "grey.png"), np.full((HEIGHT, WIDTH, 3), 200, np.uint8))
        rest = (work / "clear.png", out / "clean.png", work / "mask.png")
        done = run("compare.py", *rest)
        check("compare refuses see-through art", done.returncode != 0 and "see-through" in done.stderr, done.stderr.strip())
        for over in ("200,200,200", work / "grey.png"):
            done = run("compare.py", *rest, "--over", over)
            laid = json.loads(done.stdout) if done.returncode == 0 else {"match": 0, "color": [99]}
            near = np.abs(np.subtract(laid["color"], scores["right"]["color"])).max() if done.returncode == 0 else 99
            check(f"and scores it over {Path(str(over)).name}", near < 1 and abs(laid["match"] - scores["right"]["match"]) < 0.02, laid)
        cv2.imwrite(str(work / "holed.png"), np.dstack([look, np.where(inner, 255, 0)]).astype(np.uint8))
        done = run("compare.py", work / "holed.png", *rest[1:])
        check("art see-through only outside the mask is fine", done.returncode == 0, done.stderr.strip() or "yes")

        # A card kept aside shows how well print matches itself, once it is lined up.
        # Below the text, which differs from card to card.
        below = np.zeros((HEIGHT, WIDTH), np.uint8)
        below[452:474, 36:336] = 255
        cv2.imwrite(str(work / "below.png"), below)
        ceilings = {}
        for name, folder in (("lined up", out / "aside"), ("as scanned", aside)):
            done = run("compare.py", work / "right.png", out / "median.png", work / "below.png", "--second", folder / "30.png")
            ceilings[name] = json.loads(done.stdout)["ceiling"] if done.returncode == 0 else 0
        check("a card kept aside gives the ceiling", ceilings["lined up"] > max(0.6, ceilings["as scanned"] + 0.1), ceilings)

        # Accents in every path, and folders that aren't there yet.
        named = work / "nov\u00e1"
        named.mkdir()
        for name in ("box.png", "right.png", "mask.png"):
            shutil.copy(work / name, named / name)
        shutil.copy(out / "median.png", named / "median.png")
        wanted = [named / "a" / "check.png", named / "b" / "sheet.png", named / "c" / "look.jpg"]
        run("outline.py", named / "box.png", named / "box.json", "--over", named / "median.png", wanted[0],
            "--draw", wanted[1], WIDTH, HEIGHT, 1, 1, 0, 0)
        run("compare.py", named / "right.png", named / "median.png", named / "mask.png", "--picture", wanted[2])
        missing = [p.name for p in wanted if not p.is_file()]
        check("pictures written to new folders with accents", not missing, missing or "yes")

        empty = work / "empty"
        empty.mkdir()
        done = run("stack_scans.py", empty, out)
        check("no scans is an error", done.returncode != 0 and "at least 3" in done.stderr, done.stderr.strip())
    print(f"{failures} failed" if failures else "all passed")
    return 1 if failures else 0


if __name__ == "__main__":
    sys.exit(main())
