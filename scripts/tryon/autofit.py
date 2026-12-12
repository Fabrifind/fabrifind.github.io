"""
First-guess fit nudges for every dress and top in public/tryon/tryon.json.

The renderer fits a garment by its shoulder (strap) width x 1.04 and its neck point.
That puts straps at the form's shoulder tips and the garment too high, so this finds,
per garment, the nudge (scale, y) where:
  - straps or shoulder seams rest on the form's shoulder surface
    (strapless tops instead line their waist up with the form's waist), and
  - the garment's body width best matches the form's width x ease between bust and waist.
Writes the nudges back with "tuned": true so prepare.py keeps them. Fine-tune in ?fit=1.

    scripts/tryon/.venv/bin/python scripts/tryon/autofit.py
"""
import json
from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "public" / "tryon"
EASE = {"a-line-dress": 1.04, "flowy-maxi-dress": 1.03, "slip-dress": 1.02, "top-1": 1.02, "top-2": 1.02, "top-3": 1.02}
STRAPLESS = {"top-3"}


def mask(file):
    return np.asarray(Image.open(OUT / file))[..., 3] > 127


def extent(m, y):
    xs = np.flatnonzero(m[y]) if 0 <= y < m.shape[0] else []
    return (xs[0], xs[-1]) if len(xs) else None


def main():
    data = json.loads((OUT / "tryon.json").read_text())
    F = mask(data["form"]["file"])
    fa = data["form"]["anchors"]
    fsw = np.hypot(fa["shoulderR"][0] - fa["shoulderL"][0], fa["shoulderR"][1] - fa["shoulderL"][1])
    fH = F.shape[0]
    top_y = np.array([np.argmax(F[:, x]) if F[:, x].any() else fH for x in range(F.shape[1])])
    sy, wy = fa["shoulderL"][1], fa["waistL"][1]
    widths = np.array([(e[1] - e[0] + 1) if (e := extent(F, y)) else 0 for y in range(fH)])
    # hips: widest row between the waist and where the torso narrows into the stand
    below = np.flatnonzero(widths[wy:] < 0.3 * widths.max())
    torso_end = wy + (int(below[0]) if len(below) else 0)
    hip_y = wy + int(np.argmax(widths[wy:torso_end]))
    print("form hips at", hip_y, "torso ends", torso_end)
    fw = {y: widths[y] for y in range(fH)}

    for g in data["garments"]:
        if g["type"] == "skirt":
            continue
        G = mask(g["file"])
        # Below 55% of the way from shoulders to waist the renderer hides the form outside the
        # garment (cloth covers the hips), so only the bust can show gaps: fit the bust.
        rows = range(int(sy + 0.3 * (wy - sy)), int(sy + 0.62 * (wy - sy)) + 1)
        a = g["anchors"]
        gsw = np.hypot(a["shoulderR"][0] - a["shoulderL"][0], a["shoulderR"][1] - a["shoulderL"][1])
        base = fsw * 1.04 / gsw
        nu, nv = a["neck"]
        best = None
        for k in np.arange(0.45, 1.6, 0.005):
            s = base * k
            X = lambda u: fa["neck"][0] + (u - nu) * s
            Y0 = lambda v: fa["neck"][1] + (v - nv) * s
            if g["id"] in STRAPLESS:
                dy = wy - Y0(a["waistL"][1])
            else:
                dys = []
                for p in ("shoulderL", "shoulderR"):
                    x = int(round(X(a[p][0])))
                    x = min(max(x, 0), F.shape[1] - 1)
                    dys.append(top_y[x] - Y0(a[p][1]))
                dy = float(np.mean(dys)) + 2
            err, n = 0.0, 0
            for y in rows:
                v = int(round(nv + (y - dy - fa["neck"][1]) / s))
                e = extent(G, v)
                if not e or not fw[y]:
                    continue
                d = (e[1] - e[0] + 1) * s - fw[y] * EASE[g["id"]]
                # narrower than the form shows the black form at the sides: much worse than a little ease
                # below the waist a flared skirt standing away from the form is right; only gaps count
                err += (d * (4 if d < 0 else 0 if y > wy else 1)) ** 2
                n += 1
            if n < 8:
                continue
            err /= n
            if best is None or err < best[0]:
                best = (err, k, dy)
        err, k, dy = best
        g["nudge"] = {"x": 0, "y": round(dy * 100 / fH, 2), "scale": round(float(k), 3)}
        g["tuned"] = True
        print(f"{g['id']:18s} scale {k:.3f}  y {dy * 100 / fH:+.2f}%  width rms {np.sqrt(err):.1f}px")
    (OUT / "tryon.json").write_text(json.dumps(data, indent=2) + "\n")


if __name__ == "__main__" and __import__("sys").argv[-1] != "sheet":
    main()


def place(form, g, fs=1.0):
    """The renderer's placement (src/tryon/render.ts), in form pixels."""
    fa, a, n = form["anchors"], g["anchors"], g["nudge"]
    d = lambda p, q: np.hypot(q[0] - p[0], q[1] - p[1])
    if g["type"] == "skirt":
        s = d(fa["waistL"], fa["waistR"]) * 1.06 / d(a["waistL"], a["waistR"])
        frm = ((a["waistL"][0] + a["waistR"][0]) / 2, (a["waistL"][1] + a["waistR"][1]) / 2)
        to = ((fa["waistL"][0] + fa["waistR"][0]) / 2, (fa["waistL"][1] + fa["waistR"][1]) / 2)
    else:
        s = d(fa["shoulderL"], fa["shoulderR"]) * 1.04 / d(a["shoulderL"], a["shoulderR"])
        frm, to = a["neck"], fa["neck"]
    s *= n["scale"]
    unit = form["size"][1] / 100
    return to[0] + n["x"] * unit - frm[0] * s, to[1] + n["y"] * unit - frm[1] * s, s


def fit_sheet():
    """Each garment on the form at 2x: black = form showing, so gaps are easy to see."""
    data = json.loads((OUT / "tryon.json").read_text())
    form = data["form"]
    fimg = Image.open(OUT / form["file"]).convert("RGBA")
    K = 2.0
    W, H = int(form["size"][0] * K * 2.6), int(form["size"][1] * K * 1.0)
    tiles = []
    for g in data["garments"]:
        bg = Image.new("RGBA", (W, H), (226, 205, 212, 255))
        ox = (W - form["size"][0] * K) / 2
        bg.alpha_composite(fimg.resize((int(form["size"][0] * K), int(form["size"][1] * K))), (int(ox), 0))
        gx, gy, s = place(form, g)
        gi = Image.open(OUT / g["file"]).convert("RGBA")
        gw, gh = int(gi.width * s * K), int(gi.height * s * K)
        layer = gi.resize((max(1, gw), max(1, gh)), Image.LANCZOS)
        canvas = Image.new("RGBA", (W, H), (0, 0, 0, 0))
        canvas.paste(layer, (int(ox + gx * K), int(gy * K)))
        # hide the form outside the garment below 55% shoulder→waist (render.ts formLayer)
        fa = form["anchors"]
        from_y = (fa["shoulderL"][1] + 0.55 * (fa["waistL"][1] - fa["shoulderL"][1])) * K
        if g["type"] == "skirt":
            from_y = gy * K
        fl = np.array(bg)
        ga = np.array(canvas)[..., 3] > 128
        base = np.array(Image.new("RGBA", (W, H), (226, 205, 212, 255)))
        widest = 0
        for y in range(int(from_y), H):
            xs = np.flatnonzero(ga[y])
            if not len(xs):
                continue
            widest = max(widest, xs[-1] - xs[0])
            if g["type"] == "top" and xs[-1] - xs[0] < widest * 0.92:
                break
            fl[y, : xs[0]] = base[y, : xs[0]]
            fl[y, xs[-1] + 1 :] = base[y, xs[-1] + 1 :]
        bg = Image.fromarray(fl)
        bg.alpha_composite(canvas)
        tiles.append(bg.crop((0, 0, W, int(H * 0.75))))
    sheet = Image.new("RGB", (W * len(tiles), tiles[0].height), "white")
    for i, t in enumerate(tiles):
        sheet.paste(t.convert("RGB"), (i * W, 0))
    sheet.save(Path(__file__).resolve().parent / "_fit_check.png")


if __name__ == "__main__" and __import__("sys").argv[-1] == "sheet":
    fit_sheet()
