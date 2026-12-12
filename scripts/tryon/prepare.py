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

It also builds one seamless fabric tile per material from that material's own photo
(public/materials/<id>_hero.jpg, the photo the material page shows):
  fabric/<id>.jpg   768x768 tile: flattest part of the photo, lighting flattened, seamless
  fabric/fabric.json average colour, sheen, tile scale and the crop used (for the loupe)
and a preview sheet scripts/tryon/_fabric_check.png. A wrong automatic crop can be
overridden in scripts/tryon/fabric-crops.json: { "<id>": { "x": .., "y": .., "size": .. } }.

    prepare.py            everything
    prepare.py garments   garments and form only
    prepare.py fabrics    fabric tiles only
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


# ── fabric tiles ─────────────────────────────────────────────────────────────

MATERIALS_JSON = ROOT / "data" / "materials.json"
PHOTOS = ROOT / "public" / "materials"
FABRIC_OUT = OUT / "fabric"
TILE = 768
WINDOW = 0.40  # crop side as a share of the photo's shorter side
MARGIN = 0.06  # keep away from the photo's edges (watermarks, vignetting)

# Sheen 0-0.6: lustrous/fluid fabrics shine, matte ones do not. Taken from the brief,
# then from the drape field in materials.json for anything the brief does not name.
SHEEN = {
    "tencel": 0.35, "cupro": 0.5, "modal": 0.4, "viscose": 0.35, "mulberry-silk": 0.55,
    "banana": 0.3,
    "linen": 0.0, "hemp": 0.0, "handloom-cotton": 0.03, "khadi": 0.03, "eri-silk": 0.05, "lotus": 0.03,
}
SHEEN_BY_DRAPE = {"fluid": 0.35, "soft": 0.08, "medium": 0.05, "crisp": 0.0, "structured": 0.0}
# Tile size multiplier on screen (the tile is 14% of the form's height times this).
# The photos are close-ups, so at 1.0 a weave reads several times too large on a garment;
# these bring it near a believable size while keeping it visible. Coarse weaves stay a bit
# larger than medium ones, fine smooth fabrics a bit smaller.
TILE_SCALE_DEFAULT = 0.5
TILE_SCALE = {
    "handloom-cotton": 0.6, "khadi": 0.6, "hemp": 0.6, "banana": 0.6, "lotus": 0.6,
    "tencel": 0.42, "cupro": 0.42, "modal": 0.42, "viscose": 0.42, "mulberry-silk": 0.4,
}


def flattest_window(rgb: np.ndarray) -> dict:
    """Square window (WINDOW of the shorter side) with the fewest folds, edges, shadows and props.

    Folds show up as brightness change at every scale above the weave, so the score is the
    spread of a lightly blurred brightness (weave removed, folds kept) inside the window,
    plus how far the window's colour is from the photo's typical fabric colour (floors,
    spools and hands are a different colour)."""
    h, w = rgb.shape[:2]
    size = int(min(h, w) * WINDOW)
    weave = max(2.0, min(h, w) / 250)
    lum = ndi.gaussian_filter(luminance(rgb), weave)
    chroma = rgb / np.maximum(rgb.sum(-1, keepdims=True), 1)
    med = np.median(chroma.reshape(-1, 3), 0)
    cdist = np.linalg.norm(chroma - med, axis=-1)

    def integ(a):
        return np.pad(a, ((1, 0), (1, 0))).cumsum(0).cumsum(1)

    I1, I2, IC = integ(lum), integ(lum * lum), integ(cdist)
    m = int(min(h, w) * MARGIN)
    best = None
    step = max(2, size // 24)
    n = size * size
    for y in range(m, h - m - size + 1, step):
        for x in range(m, w - m - size + 1, step):
            def box(I):
                return I[y + size, x + size] - I[y, x + size] - I[y + size, x] + I[y, x]
            mean = box(I1) / n
            var = max(box(I2) / n - mean * mean, 0)
            score = np.sqrt(var) / max(mean, 0.05) + 3 * box(IC) / n
            if best is None or score < best[0]:
                best = (score, x, y)
    return {"x": int(best[1]), "y": int(best[2]), "size": size}


def flatten_lighting(crop: np.ndarray, sigma: float | None = None, avg: np.ndarray | None = None) -> np.ndarray:
    """Divide out the photo's own shading so only weave, colour and fibre texture remain.
    Default blur radius is 1/6 of the crop (sigma = size/12)."""
    sigma = sigma or crop.shape[0] / 6 / 2
    blur = np.stack([ndi.gaussian_filter(crop[..., c], sigma, mode="reflect") for c in range(3)], -1)
    if avg is None:
        avg = crop.reshape(-1, 3).mean(0)
    return np.clip(crop / np.maximum(blur, 1) * avg, 0, 255)


def make_seamless(t: np.ndarray) -> np.ndarray:
    """Half-offset copies blended with sin^2/cos^2 weights: every copy has zero weight at its
    own seam, so the result wraps with no seam and no mirror pattern. Blending lowers local
    contrast, so the detail is scaled back up by 1/sqrt(sum of squared weights)."""
    n = t.shape[0]
    a = np.sin(np.pi * (np.arange(n) + 0.5) / n) ** 2
    wx, wy = a[None, :], a[:, None]
    mean = t.reshape(-1, 3).mean(0)
    d = t - mean
    h = n // 2
    parts = [
        (d, wy * wx),
        (np.roll(d, h, 1), wy * (1 - wx)),
        (np.roll(d, h, 0), (1 - wy) * wx),
        (np.roll(np.roll(d, h, 0), h, 1), (1 - wy) * (1 - wx)),
    ]
    acc = sum(p * w[..., None] for p, w in parts)
    norm = np.sqrt(sum(w ** 2 for _, w in parts))[..., None]
    return np.clip(mean + acc / norm, 0, 255)


def build_fabrics() -> None:
    FABRIC_OUT.mkdir(parents=True, exist_ok=True)
    crops_file = HERE / "fabric-crops.json"
    overrides = json.loads(crops_file.read_text()) if crops_file.exists() else {}
    overrides = {k: v for k, v in overrides.items() if not k.startswith("_")}
    mats = json.loads(MATERIALS_JSON.read_text())["materials"]
    out: dict = {}
    skipped: list[str] = []
    sheet_rows = []
    for m in mats:
        mid = m["id"]
        photo = PHOTOS / f"{mid}_hero.jpg"
        if not photo.exists():
            skipped.append(mid)
            continue
        im = Image.open(photo).convert("RGB")
        rgb = np.asarray(im, dtype=np.float32)
        crop_box = overrides.get(mid) or flattest_window(rgb)
        x, y, size = crop_box["x"], crop_box["y"], crop_box["size"]
        if crop_box.get("rotate"):
            # straighten a weave photographed on a slant: rotate a larger square about the
            # crop's centre, then take the middle
            big = int(size * 1.5)
            cx, cy = x + size // 2, y + size // 2
            region = im.crop((cx - big // 2, cy - big // 2, cx - big // 2 + big, cy - big // 2 + big))
            region = region.rotate(crop_box["rotate"], resample=Image.BICUBIC)
            o = (big - size) // 2
            crop = np.asarray(region, dtype=np.float32)[o : o + size, o : o + size]
        else:
            crop = rgb[y : y + size, x : x + size]
        avg = crop.reshape(-1, 3).mean(0)
        if crop_box.get("matchPhoto", True):
            # Flat patches usually sit in shade, so the crop's own average reads greyer and
            # darker than the fabric looks in its photo. Use the photo's lit-fabric colour
            # (pixels between its 50th and 90th brightness percentile) so the tile matches it.
            hh, ww = rgb.shape[:2]
            mg = int(min(hh, ww) * MARGIN)
            px = rgb[mg:hh - mg, mg:ww - mg].reshape(-1, 3)
            lum = luminance(px)
            lo, hi = np.percentile(lum, [50, 90])  # lit fabric, not shadows or highlights
            avg = px[(lum >= lo) & (lum <= hi)].mean(0)
        flat = flatten_lighting(crop, crop_box.get("flatten"), avg)
        tile = make_seamless(flat)
        tile_im = Image.fromarray(tile.astype(np.uint8)).resize((TILE, TILE), Image.LANCZOS)
        tile_im.save(FABRIC_OUT / f"{mid}.jpg", quality=88, optimize=True)
        drape = (m.get("lenses", {}).get("basic", {}).get("drape") or "").lower()
        sheen = SHEEN.get(mid)
        if sheen is None:
            sheen = next((v for k, v in SHEEN_BY_DRAPE.items() if k in drape), 0.05)
        out[mid] = {
            "file": f"{mid}.jpg",
            "name": m["name"],
            "photo": f"materials/{mid}_hero.jpg",
            "photoSize": [im.width, im.height],
            "crop": {"x": x, "y": y, "size": size, "manual": mid in overrides, **({"rotate": crop_box["rotate"]} if crop_box.get("rotate") else {})},
            "color": "#%02x%02x%02x" % tuple(int(round(c)) for c in avg),
            "sheen": sheen,
            "tileScale": TILE_SCALE.get(mid, TILE_SCALE_DEFAULT),
        }
        sheet_rows.append((mid, im, crop_box, Image.fromarray(crop.astype(np.uint8)), tile_im))
        print("fabric", mid, crop_box, "upscale x%.1f" % (TILE / size))
    (FABRIC_OUT / "fabric.json").write_text(json.dumps({"tileSize": TILE, "materials": out}, indent=2) + "\n")
    fabric_sheet(sheet_rows)
    if skipped:
        print("SKIPPED (no photo):", ", ".join(skipped))


def fabric_sheet(rows) -> None:
    H = 300
    lines = []
    for mid, im, box, crop, tile in rows:
        sc = H / im.height
        ph = im.resize((round(im.width * sc), H), Image.LANCZOS)
        d = ImageDraw.Draw(ph)
        d.rectangle([box["x"] * sc, box["y"] * sc, (box["x"] + box["size"]) * sc, (box["y"] + box["size"]) * sc], outline=(255, 0, 60), width=3)
        d.text((6, 6), mid, fill=(255, 0, 60))
        c = crop.resize((H, H), Image.LANCZOS)
        t = tile.resize((H // 3 + 1, H // 3 + 1), Image.LANCZOS)
        tiled = Image.new("RGB", (H, H))
        for i in range(3):
            for j in range(3):
                tiled.paste(t, (i * (H // 3), j * (H // 3)))
        big = tile.resize((H, H), Image.LANCZOS)
        row = Image.new("RGB", (ph.width + 3 * H + 30, H), "white")
        row.paste(ph, (0, 0)); row.paste(c, (ph.width + 10, 0)); row.paste(big, (ph.width + H + 20, 0))
        row.paste(tiled, (ph.width + 2 * H + 30, 0))
        lines.append(row)
    W = max(r.width for r in lines)
    sheet = Image.new("RGB", (W * 2 + 20, ((len(lines) + 1) // 2) * (H + 10)), "white")
    for i, r in enumerate(lines):
        sheet.paste(r, ((i % 2) * (W + 20), (i // 2) * (H + 10)))
    sheet.save(HERE / "_fabric_check.png")


def build_garments() -> None:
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


def main() -> None:
    import sys

    what = sys.argv[1] if len(sys.argv) > 1 else "all"
    if what in ("all", "garments"):
        build_garments()
    if what in ("all", "fabrics"):
        build_fabrics()


if __name__ == "__main__":
    main()
