"""
Build step for Try It On (run once; outputs are committed so the site never needs Python).

    python3 -m venv scripts/tryon/.venv
    scripts/tryon/.venv/bin/pip install "rembg[cpu]" pillow numpy scipy scikit-image
    scripts/tryon/.venv/bin/python scripts/tryon/prepare.py

Reads the original photos in Tryon_assets/ (never changed) and writes to public/tryon/:
  <id>.png          cut-out with a transparent background
  <id>-shade.png    garments only: greyscale shading map, alpha = cut-out mask
  <id>-outline.png  garments only: line drawing for the picker
  tryon.json        files, sizes, crop offsets and fit anchors
and a preview sheet scripts/tryon/_check.png.
"""
from __future__ import annotations

import json
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as ndi

ROOT = Path(__file__).resolve().parents[2]
SRC = ROOT / "Tryon_assets"
OUT = ROOT / "public" / "tryon"
HERE = Path(__file__).resolve().parent

INK = (0x2A, 0x1A, 0x1D)
INTERIOR_LINES = 7  # "a few" strong interior lines, longest first
OUTLINE_H = 360  # outline drawings are made at this height so a 2 px line reads at thumbnail size

FORM = {"id": "dress-form", "src": "dress form.jpg"}
GARMENTS = [
    {"id": "a-line-dress", "src": "A line dress.jpg", "name": "A-line dress", "type": "dress"},
    {"id": "flowy-maxi-dress", "src": "flowy maxi dress.jpg", "name": "Flowy maxi dress", "type": "dress"},
    {"id": "slip-dress", "src": "Slip dress.jpg", "name": "Slip dress", "type": "dress"},
    {"id": "top-1", "src": "top1.jpg", "name": "Ruched cami top", "type": "top"},
    {"id": "top-2", "src": "top2.jpg", "name": "Bandeau top", "type": "top"},
    {"id": "top-3", "src": "top3.jpg", "name": "Corset top", "type": "top"},
    {"id": "midi-skirt", "src": "midi skirt.jpg", "name": "Midi skirt", "type": "skirt"},
]


# ── cut-out ──────────────────────────────────────────────────────────────────

_session = None


def rembg_mask(img: Image.Image) -> np.ndarray:
    """Soft foreground mask 0..1 from rembg (isnet-general-use)."""
    global _session
    from rembg import new_session, remove

    if _session is None:
        _session = new_session("isnet-general-use")
    m = remove(img, session=_session, only_mask=True)
    return np.asarray(m, dtype=np.float32) / 255.0


def clean_mask(m: np.ndarray) -> np.ndarray:
    """Drop specks, fill pin-holes, erode 1 px and feather 1 px so no background halo is left."""
    solid = m > 0.5
    lab, n = ndi.label(solid)
    if n > 1:
        sizes = ndi.sum(solid, lab, range(1, n + 1))
        keep = np.isin(lab, 1 + np.flatnonzero(sizes >= 0.02 * sizes.max()))
    else:
        keep = solid
    # fill tiny holes only (real gaps such as between straps stay open)
    holes = ndi.binary_fill_holes(keep) & ~keep
    hl, hn = ndi.label(holes)
    if hn:
        hs = ndi.sum(holes, hl, range(1, hn + 1))
        keep |= np.isin(hl, 1 + np.flatnonzero(hs < 60))
    # keep rembg's soft edge where it borders kept regions, then erode + feather
    soft = np.where(ndi.binary_dilation(keep, iterations=2), m, 0.0)
    soft = np.where(keep, np.maximum(soft, 0.0), soft)
    soft = ndi.grey_erosion(soft, size=(3, 3))  # 1 px
    soft = ndi.gaussian_filter(soft, 0.8)  # ~1 px feather
    soft[soft < 0.02] = 0
    return np.clip(soft, 0, 1)


def bbox(alpha: np.ndarray, pad: int = 2) -> tuple[int, int, int, int]:
    ys, xs = np.nonzero(alpha > 0.02)
    h, w = alpha.shape
    return (max(0, xs.min() - pad), max(0, ys.min() - pad), min(w, xs.max() + 1 + pad), min(h, ys.max() + 1 + pad))


def luminance(rgb: np.ndarray) -> np.ndarray:
    return (0.2126 * rgb[..., 0] + 0.7152 * rgb[..., 1] + 0.0722 * rgb[..., 2]) / 255.0


# ── shade + outline ──────────────────────────────────────────────────────────


def shade_map(rgb: np.ndarray, alpha: np.ndarray) -> np.ndarray:
    # a 3 px median first: these photos are JPEGs and the contrast stretch below
    # would otherwise turn their 8x8 block noise into blotches
    lum = ndi.median_filter(luminance(rgb), size=3)
    inside = alpha > 0.5
    lo, hi = np.percentile(lum[inside], [2, 98])
    gain = 0.65 / max(hi - lo, 1e-3)
    s = 0.35 + (lum - lo) * gain
    s = np.clip(s, 0.35, 1.0)
    # Light 1.5 px smoothing. Photos with only ~25 grey levels on the garment get
    # stretched 5-7x, which turns each level into a visible contour band and prints the photo's own fabric grain; those get 5 px
    # (their folds are broad, so they survive).
    sigma = 1.5 if gain < 4.5 else 5.0
    # blur without letting the background bleed in at the edge (normalised blur)
    w = ndi.gaussian_filter(alpha, sigma)
    s = ndi.gaussian_filter(s * alpha, sigma) / np.maximum(w, 1e-4)
    return np.clip(s, 0.35, 1.0)


def outline_drawing(shade: np.ndarray, alpha: np.ndarray) -> Image.Image:
    from skimage.feature import canny
    from skimage.morphology import remove_small_objects, skeletonize

    h, w = alpha.shape
    sc = OUTLINE_H / h
    size = (max(1, round(w * sc)), OUTLINE_H)
    a = np.asarray(Image.fromarray((alpha * 255).astype(np.uint8)).resize(size, Image.LANCZOS)) / 255.0
    s = np.asarray(Image.fromarray((shade * 255).astype(np.uint8)).resize(size, Image.LANCZOS)) / 255.0

    solid = a > 0.2  # low threshold so thin straps survive the downscale
    edge = solid & ~ndi.binary_erosion(solid)
    # a few strong interior lines (seams, pleats, ruching), kept well inside the edge
    inner = ndi.binary_erosion(a > 0.5, iterations=9)
    e = canny(s, sigma=3.0, low_threshold=0.04, high_threshold=0.10) & inner
    e = remove_small_objects(e, min_size=int(OUTLINE_H * 0.09), connectivity=2)
    # keep only long, fairly straight strokes (seams, pleats); drop squiggles and blobs
    e = skeletonize(e)
    lab, n = ndi.label(e, structure=np.ones((3, 3)))
    keep = []
    for i, sl in enumerate(ndi.find_objects(lab), start=1):
        span = np.hypot(sl[0].stop - sl[0].start, sl[1].stop - sl[1].start)
        px = (lab[sl] == i).sum()
        if span >= OUTLINE_H * 0.13 and px / span < 1.08:
            keep.append(i)
    e = np.isin(lab, keep)
    lab, n = ndi.label(e, structure=np.ones((3, 3)))
    if n > INTERIOR_LINES:
        sizes = ndi.sum(e, lab, range(1, n + 1))
        e = np.isin(lab, 1 + np.argsort(sizes)[-INTERIOR_LINES:])
    lines = skeletonize(edge | e)
    lines = ndi.binary_dilation(lines, iterations=1)  # ~2 px
    lines = ndi.gaussian_filter(lines.astype(np.float32), 0.5)
    lines = np.clip(lines * 1.6, 0, 1)

    rgba = np.zeros((*lines.shape, 4), np.uint8)
    rgba[..., :3] = INK
    rgba[..., 3] = (lines * 255).astype(np.uint8)
    im = Image.fromarray(rgba)
    return im.crop(im.getbbox())


# ── anchors ──────────────────────────────────────────────────────────────────


def row_extent(solid: np.ndarray, y: int) -> tuple[int, int] | None:
    xs = np.flatnonzero(solid[y])
    return (int(xs[0]), int(xs[-1])) if xs.size else None


def garment_anchors(alpha: np.ndarray, kind: str) -> dict:
    solid = alpha > 0.5
    ys = np.flatnonzero(solid.any(axis=1))
    top, bot = int(ys[0]), int(ys[-1])
    H = bot - top + 1
    out: dict = {}
    if kind == "skirt":
        band = range(top, top + max(2, int(H * 0.03)))
        L = min((row_extent(solid, y)[0], y) for y in band if row_extent(solid, y))
        R = max((row_extent(solid, y)[1], y) for y in band if row_extent(solid, y))
        out["waistL"] = [L[0], L[1]]
        out["waistR"] = [R[0], R[1]]
        return out
    band = range(top, top + max(2, int(H * 0.08)))
    L = min((row_extent(solid, y)[0], y) for y in band if row_extent(solid, y))
    R = max((row_extent(solid, y)[1], y) for y in band if row_extent(solid, y))
    out["neck"] = [round((L[0] + R[0]) / 2), round((L[1] + R[1]) / 2)]
    out["shoulderL"] = [L[0], L[1]]
    out["shoulderR"] = [R[0], R[1]]
    widths = solid.sum(axis=1)
    best = None
    for y in range(top + int(H * 0.25), top + int(H * 0.5) + 1):
        ex = row_extent(solid, y)
        if widths[y] < 0.5 * widths.max():  # strap rows, not the body
            continue
        if ex and (best is None or ex[1] - ex[0] < best[1] - best[0]):
            best = (ex[0], ex[1], y)
    if best:
        out["waistL"] = [best[0], best[2]]
        out["waistR"] = [best[1], best[2]]
    return out


def form_anchors(alpha: np.ndarray) -> dict:
    solid = alpha > 0.5
    widths = np.array([(e[1] - e[0] + 1) if (e := row_extent(solid, y)) else 0 for y in range(solid.shape[0])])
    wmax = widths.max()
    torso_rows = np.flatnonzero(widths > 0.3 * wmax)
    # the torso is the first long run of wide rows (the stand's feet are wide too, further down)
    runs = np.split(torso_rows, np.flatnonzero(np.diff(torso_rows) > 1) + 1)
    torso = max(runs, key=len)
    t0, t1 = int(torso[0]), int(torso[-1])
    # top of the torso below the neck cap: where the body widens into the shoulders
    neck_y = t0
    ex = row_extent(solid, neck_y)
    cx = (ex[0] + ex[1]) / 2
    T = t1 - t0 + 1
    up = range(t0, t0 + int(T * 0.3))
    sy = max(up, key=lambda y: widths[y])
    sL, sR = row_extent(solid, sy)
    wy = min(range(t0 + int(T * 0.3), t0 + int(T * 0.8)), key=lambda y: widths[y])
    wL, wR = row_extent(solid, wy)
    return {
        "neck": [round(cx), neck_y],
        "shoulderL": [sL, sy],
        "shoulderR": [sR, sy],
        "waistL": [wL, wy],
        "waistR": [wR, wy],
    }


# ── main ─────────────────────────────────────────────────────────────────────


def process(item: dict, garment: bool) -> dict:
    src = Image.open(SRC / item["src"]).convert("RGB")
    rgb_full = np.asarray(src, dtype=np.float32)
    alpha_full = clean_mask(rembg_mask(src))
    x0, y0, x1, y1 = bbox(alpha_full)
    rgb = rgb_full[y0:y1, x0:x1]
    alpha = alpha_full[y0:y1, x0:x1]
    h, w = alpha.shape

    cut = np.dstack([rgb, alpha * 255]).astype(np.uint8)
    Image.fromarray(cut, "RGBA").save(OUT / f"{item['id']}.png", optimize=True)
    rec = {
        "file": f"{item['id']}.png",
        "size": [w, h],
        "crop": {"x": int(x0), "y": int(y0), "sourceSize": [src.width, src.height]},
    }
    if garment:
        s = shade_map(rgb, alpha)
        g = (s * 255).astype(np.uint8)
        Image.fromarray(np.dstack([g, g, g, (alpha * 255).astype(np.uint8)]), "RGBA").save(
            OUT / f"{item['id']}-shade.png", optimize=True
        )
        outline_drawing(s, alpha).save(OUT / f"{item['id']}-outline.png", optimize=True)
        rec = {
            "id": item["id"],
            "name": item["name"],
            "type": item["type"],
            **rec,
            "shade": f"{item['id']}-shade.png",
            "outline": f"{item['id']}-outline.png",
            "anchors": garment_anchors(alpha, item["type"]),
            "nudge": {"x": 0, "y": 0, "scale": 1},
        }
    else:
        rec["anchors"] = form_anchors(alpha)
    print("done", item["id"], w, h)
    return rec


def check_sheet(manifest: dict) -> None:
    H = 420
    tiles = []
    entries = [("dress-form", manifest["form"], None)] + [
        (g["id"], g, g["outline"]) for g in manifest["garments"]
    ]
    for gid, rec, outline in entries:
        cut = Image.open(OUT / rec["file"])
        sc = H / cut.height
        cw = round(cut.width * sc)
        cut_s = cut.resize((cw, H), Image.LANCZOS)
        ow = 0
        if outline:
            o = Image.open(OUT / outline)
            osc = H * 0.8 / o.height
            o = o.resize((round(o.width * osc), round(H * 0.8)), Image.LANCZOS)
            ow = o.width
        tile = Image.new("RGB", (cw + ow + 50, H + 40), (128, 128, 128))
        tile.paste(cut_s, (10, 10), cut_s)
        d = ImageDraw.Draw(tile)
        for k, (ax, ay) in rec["anchors"].items():
            px, py = 10 + ax * sc, 10 + ay * sc
            col = (230, 40, 80) if "waist" in k else (40, 200, 255)
            d.ellipse([px - 4, py - 4, px + 4, py + 4], outline=col, width=2)
        if outline:
            ob = Image.new("RGB", o.size, (250, 247, 244))
            ob.paste(o, (0, 0), o)
            tile.paste(ob, (cw + 30, 10 + (H - o.height) // 2))
        d.text((10, H + 18), gid, fill=(255, 255, 255))
        tiles.append(tile)
    # two rows
    half = (len(tiles) + 1) // 2
    rows = [tiles[:half], tiles[half:]]
    W = max(sum(t.width for t in r) for r in rows)
    sheet = Image.new("RGB", (W, sum(max(t.height for t in r) for r in rows)), (128, 128, 128))
    y = 0
    for r in rows:
        x = 0
        for t in r:
            sheet.paste(t, (x, y))
            x += t.width
        y += max(t.height for t in r)
    sheet.save(HERE / "_check.png")


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    form = process(FORM, garment=False)
    garments = [process(g, garment=True) for g in GARMENTS]
    manifest = {"form": form, "garments": garments}
    # keep any hand-tuned anchors / nudges already in tryon.json
    existing = OUT / "tryon.json"
    if existing.exists():
        old = json.loads(existing.read_text())
        tuned = {g["id"]: g for g in old.get("garments", [])}
        for g in garments:
            t = tuned.get(g["id"])
            if t and t.get("tuned"):
                g["anchors"], g["nudge"], g["tuned"] = t["anchors"], t["nudge"], True
        if old.get("form", {}).get("tuned"):
            form["anchors"], form["tuned"] = old["form"]["anchors"], True
    existing.write_text(json.dumps(manifest, indent=2) + "\n")
    check_sheet(manifest)
    print("wrote", existing)


if __name__ == "__main__":
    main()
