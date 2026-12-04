#!/usr/bin/env python3
"""
SakugaForge v9.9 : Live2D v7 Rig Builder for Brand-New Knowledge-PQC Cast
Generates seamless Laplace-inpainted mouth_clean.png, articulated head/body
cutouts, eye_strip.png (Persona 5 / JJK Painted Eye Cut-In), and rig.json
for `khao_curious.png` and `cipher_smug.png`, and merges them cleanly into
`remotion/drama/v7RigManifest.ts` without modifying existing locked rigs.
"""

import json
import os
import re
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy import ndimage

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SPRITES_DIR = os.path.join(ROOT, "public", "cinema", "knowledge-pqc", "sprites")
OUT_ROOT = os.path.join(SPRITES_DIR, "v7_rig")
TS_MANIFEST_PATH = os.path.join(ROOT, "remotion", "drama", "v7RigManifest.ts")
SCRATCH = r"C:\Users\muean\.gemini\antigravity\brain\d04c0dfb-2e3a-41aa-aa07-76f799752ea9\scratch"


def rgb_to_hex(rgb):
    return "#{:02X}{:02X}{:02X}".format(
        int(np.clip(round(rgb[0]), 0, 255)),
        int(np.clip(round(rgb[1]), 0, 255)),
        int(np.clip(round(rgb[2]), 0, 255)),
    )


def sample_skin_color(arr: np.ndarray, cx_n: float, cy_n: float, rx_n: float, ry_n: float):
    h, w, _ = arr.shape
    cx, cy = int(cx_n * w), int(cy_n * h)
    rx, ry = max(8, int(rx_n * w)), max(8, int(ry_n * h))
    x0, x1 = max(0, cx - rx), min(w, cx + rx)
    y0, y1 = max(0, cy - ry), min(h, cy + ry)
    patch = arr[y0:y1, x0:x1]
    rgb = patch[:, :, :3].astype(np.float32)
    alpha = patch[:, :, 3]
    r, g, b = rgb[:, :, 0], rgb[:, :, 1], rgb[:, :, 2]
    lum = 0.299 * r + 0.587 * g + 0.114 * b
    skin_mask = (alpha > 200) & (lum > 118) & (lum < 245) & ((r - b) > 16) & (r > g - 4)
    if np.count_nonzero(skin_mask) < 20:
        skin_mask = (alpha > 200) & (lum > 105) & (lum < 245)
    pts = rgb[skin_mask]
    if len(pts) == 0:
        return (236, 194, 160), (192, 146, 114)
    med = np.percentile(pts, 50, axis=0)
    raw_shadow = np.percentile(pts, 18, axis=0)
    synth_shadow = med * np.array([0.82, 0.74, 0.69], dtype=np.float32)
    shadow = np.minimum(raw_shadow, med * 0.90) * 0.55 + synth_shadow * 0.45
    return tuple(med.tolist()), tuple(shadow.tolist())


def polygon_mask(w: int, h: int, pts_norm, feather: float = 1.4) -> np.ndarray:
    m = Image.new("L", (w, h), 0)
    d = ImageDraw.Draw(m)
    pts = [(x * w, y * h) for (x, y) in pts_norm]
    d.polygon(pts, fill=255)
    if feather > 0:
        m = m.filter(ImageFilter.GaussianBlur(radius=feather))
    return np.array(m, dtype=np.float32) / 255.0


def ellipse_mask(w: int, h: int, cx_n: float, cy_n: float, rx_n: float, ry_n: float) -> np.ndarray:
    m = Image.new("L", (w, h), 0)
    d = ImageDraw.Draw(m)
    cx, cy = cx_n * w, cy_n * h
    rx, ry = rx_n * w, ry_n * h
    d.ellipse([cx - rx, cy - ry, cx + rx, cy + ry], fill=255)
    return np.array(m, dtype=np.float32) / 255.0


def create_seamless_mouth_clean(arr: np.ndarray, me: dict) -> Image.Image:
    h, w, _ = arr.shape
    raw_mask = ellipse_mask(w, h, me["cx"], me["cy"], me["rx"], me["ry"]) > 0.5
    fg = arr[:, :, 3] > 200
    mask = raw_mask & fg
    ys, xs = np.where(mask)
    if len(ys) == 0:
        return Image.fromarray(np.zeros((h, w, 4), dtype=np.uint8), mode="RGBA")

    pad = 26
    y0, y1 = max(0, int(ys.min()) - pad), min(h, int(ys.max()) + pad + 1)
    x0, x1 = max(0, int(xs.min()) - pad), min(w, int(xs.max()) + pad + 1)

    roi_rgb = arr[y0:y1, x0:x1, :3].astype(np.float32)
    roi_alpha = arr[y0:y1, x0:x1, 3]
    roi_mask = mask[y0:y1, x0:x1].copy()

    r, g, b = roi_rgb[:, :, 0], roi_rgb[:, :, 1], roi_rgb[:, :, 2]
    lum = 0.299 * r + 0.587 * g + 0.114 * b
    dark_ink = (roi_alpha > 100) & (lum < 140)
    near_dark_ink = ndimage.binary_dilation(dark_ink, iterations=2)
    is_clean_skin = (
        (roi_alpha > 200)
        & (lum > 148)
        & (lum < 245)
        & ((r - b) > 16)
        & (~roi_mask)
        & (~near_dark_ink)
    )
    if np.count_nonzero(is_clean_skin) < 30:
        is_clean_skin = (roi_alpha > 200) & (lum > 130) & (lum < 245) & (~roi_mask)

    _, nearest_idx = ndimage.distance_transform_edt(~is_clean_skin, return_indices=True)
    clean_bg = roi_rgb[nearest_idx[0], nearest_idx[1]]

    u = clean_bg.copy()
    fixed = is_clean_skin
    u[fixed] = roi_rgb[fixed]

    solve_mask = roi_mask | (ndimage.binary_dilation(roi_mask, iterations=1) & (~fixed))
    solve_mask[0, :] = False
    solve_mask[-1, :] = False
    solve_mask[:, 0] = False
    solve_mask[:, -1] = False

    yy, xx = np.indices(solve_mask.shape)
    red_m = solve_mask & (((yy + xx) % 2) == 0)
    black_m = solve_mask & (((yy + xx) % 2) == 1)
    omega = 1.65

    for _ in range(320):
        avg_r = 0.25 * (u[:-2, 1:-1] + u[2:, 1:-1] + u[1:-1, :-2] + u[1:-1, 2:])
        rm = red_m[1:-1, 1:-1]
        u[1:-1, 1:-1][rm] = (1.0 - omega) * u[1:-1, 1:-1][rm] + omega * avg_r[rm]

        avg_b = 0.25 * (u[:-2, 1:-1] + u[2:, 1:-1] + u[1:-1, :-2] + u[1:-1, 2:])
        bm = black_m[1:-1, 1:-1]
        u[1:-1, 1:-1][bm] = (1.0 - omega) * u[1:-1, 1:-1][bm] + omega * avg_b[bm]

    alpha_mask = ndimage.binary_dilation(roi_mask, iterations=1).astype(np.float32)
    alpha_soft = ndimage.gaussian_filter(alpha_mask, sigma=1.35)
    alpha_soft = np.where(roi_mask, 1.0, alpha_soft)
    alpha_soft = np.where(alpha_soft < 0.03, 0.0, alpha_soft)
    alpha_soft *= (roi_alpha > 180).astype(np.float32)

    out_arr = np.zeros((h, w, 4), dtype=np.uint8)
    out_arr[y0:y1, x0:x1, :3] = np.clip(np.round(u), 0, 255).astype(np.uint8)
    out_arr[y0:y1, x0:x1, 3] = np.clip(np.round(alpha_soft * 255.0), 0, 255).astype(np.uint8)
    return Image.fromarray(out_arr, mode="RGBA")


SPECS = {
    "khao_curious": {
        "file": "khao_curious.png",
        "facing": "right",
        "mouthStyle": "smug",
        "leftEye": {"cx": 0.510, "cy": 0.228, "w": 0.068, "h": 0.032},
        "rightEye": {"cx": 0.614, "cy": 0.232, "w": 0.056, "h": 0.030},
        "hasGlasses": False,
        "hasPaintedSweat": False,
        "mouth": {"cx": 0.556, "cy": 0.292, "w": 0.072, "h": 0.022, "baseOpen": True, "tiltDeg": 2.0},
        "mouthErase": {"cx": 0.556, "cy": 0.292, "rx": 0.050, "ry": 0.020},
        "neckPivot": {"x": 0.525, "y": 0.345},
        "maxHeadRotDeg": 5.5,
        "eyeStripBox": [0.39, 0.192, 0.69, 0.265],
        "headPoly": [
            (0.30, 0.04), (0.76, 0.04), (0.76, 0.25), (0.67, 0.295),
            (0.61, 0.328), (0.555, 0.340), (0.48, 0.320), (0.42, 0.285),
            (0.34, 0.255),
        ],
        "bodyCutPoly": [
            (0.28, 0.04), (0.78, 0.04), (0.78, 0.25), (0.67, 0.290),
            (0.60, 0.312), (0.54, 0.318), (0.46, 0.298), (0.39, 0.270),
            (0.32, 0.245),
        ],
    },
    "cipher_smug": {
        "file": "cipher_smug.png",
        "facing": "left",
        "mouthStyle": "smug",
        "leftEye": {"cx": 0.392, "cy": 0.264, "w": 0.056, "h": 0.020},
        "rightEye": {"cx": 0.478, "cy": 0.254, "w": 0.064, "h": 0.020},
        "hasGlasses": True,
        "hasPaintedSweat": False,
        "mouth": {"cx": 0.458, "cy": 0.323, "w": 0.076, "h": 0.022, "baseOpen": False, "tiltDeg": -7.0},
        "mouthErase": {"cx": 0.462, "cy": 0.323, "rx": 0.043, "ry": 0.017},
        "neckPivot": {"x": 0.515, "y": 0.370},
        "maxHeadRotDeg": 0.0,
        "eyeStripBox": [0.31, 0.220, 0.60, 0.295],
        "headPoly": None,
        "bodyCutPoly": None,
    },
}


def build_rig(name: str, spec: dict):
    src_path = os.path.join(SPRITES_DIR, spec["file"])
    img = Image.open(src_path).convert("RGBA")
    w, h = img.size
    arr = np.array(img)
    out_dir = os.path.join(OUT_ROOT, name)
    os.makedirs(out_dir, exist_ok=True)

    rel_base = f"cinema/knowledge-pqc/sprites/v7_rig/{name}"
    parts = {}

    # 1. Eye strip cut-in (Persona 5 / JJK painted eye slash!)
    ex0, ey0, ex1, ey1 = spec["eyeStripBox"]
    eye_crop = img.crop((int(ex0 * w), int(ey0 * h), int(ex1 * w), int(ey1 * h)))
    eye_crop.save(os.path.join(out_dir, "eye_strip.png"), "PNG")
    parts["eyeStrip"] = f"{rel_base}/eye_strip.png"

    # 2. Seamless Laplace mouth_clean.png
    mouth_clean = create_seamless_mouth_clean(arr, spec["mouthErase"])
    mouth_clean.save(os.path.join(out_dir, "mouth_clean.png"), "PNG")
    parts["mouthClean"] = f"{rel_base}/mouth_clean.png"

    # Save visual check of mouth_clean over base sprite in scratch/
    check_comp = Image.alpha_composite(Image.new("RGBA", (w, h), (22, 24, 30, 255)), img)
    check_comp = Image.alpha_composite(check_comp, mouth_clean)
    check_comp.crop((int(w * 0.25), int(h * 0.14), int(w * 0.78), int(h * 0.42))).convert("RGB").save(
        os.path.join(SCRATCH, f"check_mouth_clean_{name}.jpg"), "JPEG", quality=92
    )

    # 3. Articulated head & body split (when headPoly defined)
    if spec["headPoly"] is not None:
        hmask = polygon_mask(w, h, spec["headPoly"], feather=1.4)
        bcut = polygon_mask(w, h, spec["bodyCutPoly"], feather=1.4)

        head_arr = arr.copy()
        head_arr[:, :, 3] = np.clip(head_arr[:, :, 3].astype(np.float32) * hmask, 0, 255).astype(np.uint8)
        Image.fromarray(head_arr, mode="RGBA").save(os.path.join(out_dir, "head.png"), "PNG")

        body_arr = arr.copy()
        body_arr[:, :, 3] = np.clip(body_arr[:, :, 3].astype(np.float32) * (1.0 - bcut), 0, 255).astype(np.uint8)
        Image.fromarray(body_arr, mode="RGBA").save(os.path.join(out_dir, "body.png"), "PNG")

        parts["head"] = f"{rel_base}/head.png"
        parts["body"] = f"{rel_base}/body.png"
    else:
        parts["head"] = None
        parts["body"] = f"cinema/knowledge-pqc/sprites/{spec['file']}"

    # 4. Sample skin & shadow colors
    m_skin, m_shad = sample_skin_color(arr, spec["mouth"]["cx"], spec["mouth"]["cy"] + 0.025, 0.055, 0.030)
    e_skin, e_shad = sample_skin_color(arr, spec["leftEye"]["cx"], spec["leftEye"]["cy"] - 0.024, 0.055, 0.022)

    entry = {
        "name": name,
        "width": w,
        "height": h,
        "aspect": round(w / float(h), 4),
        "facing": spec["facing"],
        "mouthStyle": spec["mouthStyle"],
        "parts": parts,
        "neckPivot": spec["neckPivot"],
        "maxHeadRotDeg": spec["maxHeadRotDeg"],
        "ponytailPivot": None,
        "gestureArmPivot": None,
        "leftEye": spec["leftEye"],
        "rightEye": spec["rightEye"],
        "hasGlasses": spec["hasGlasses"],
        "hasPaintedSweat": spec["hasPaintedSweat"],
        "mouth": spec["mouth"],
        "colors": {
            "mouthSkin": rgb_to_hex(m_skin),
            "mouthShadow": rgb_to_hex(m_shad),
            "eyeSkin": rgb_to_hex(e_skin),
            "eyeShadow": rgb_to_hex(e_shad),
        },
    }

    with open(os.path.join(out_dir, "rig.json"), "w", encoding="utf-8") as f:
        json.dump(entry, f, indent=2)
    print(f"Built Live2D v7 rig: {name} | mouthSkin={entry['colors']['mouthSkin']} head={parts['head'] is not None}")
    return f"cinema/knowledge-pqc/sprites/{spec['file']}", entry


def merge_into_ts_manifest(new_entries: dict):
    content = open(TS_MANIFEST_PATH, "r", encoding="utf-8").read()
    m = re.search(r"export const V7_SPRITE_RIGS: Record<string, V7SpriteRigEntry> = (\{[\s\S]*?\n\});", content)
    if not m:
        raise RuntimeError("Could not parse V7_SPRITE_RIGS block in v7RigManifest.ts")
    existing = json.loads(m.group(1))
    existing.update(new_entries)
    updated_json = json.dumps(existing, indent=2)
    new_content = content[: m.start(1)] + updated_json + content[m.end(1) :]
    with open(TS_MANIFEST_PATH, "w", encoding="utf-8") as f:
        f.write(new_content)
    print(f"Merged {len(new_entries)} new rigs into {TS_MANIFEST_PATH} (total={len(existing)})")


if __name__ == "__main__":
    merged = {}
    for name, spec in SPECS.items():
        key, entry = build_rig(name, spec)
        merged[key] = entry
    merge_into_ts_manifest(merged)
