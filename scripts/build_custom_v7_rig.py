#!/usr/bin/env python3
"""
SakugaForge v10.0 : Reusable Fresh-Cast Live2D v7 Articulated Rig Builder CLI
-----------------------------------------------------------------------------
Builds a complete Live2D v7 rig for ANY new transparent PNG sprite (after chroma_cutout.py):
  - eye_strip.png (Persona 5 / JJK Painted Eye Cut-In)
  - mouth_clean.png (Seamless Laplace-inpainted mouth-erased skin patch for 5-viseme lip-sync)
  - Optional head.png + body.png (for independent head-tilt secondary motion)
  - rig.json + non-destructive merge into remotion/drama/v7RigManifest.ts

Usage:
  python scripts/build_custom_v7_rig.py --spec path/to/rig_spec.json
  python scripts/build_custom_v7_rig.py --debug-grid public/cinema/<series>/sprites/<char>.png --out grid.jpg
"""

import argparse
import json
import os
import re
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy import ndimage

ROOT = Path(__file__).resolve().parent.parent
TS_MANIFEST_PATH = ROOT / "remotion" / "drama" / "v7RigManifest.ts"


def rgb_to_hex(rgb):
    return "#{:02X}{:02X}{:02X}".format(
        int(np.clip(round(rgb[0]), 0, 255)),
        int(np.clip(round(rgb[1]), 0, 255)),
        int(np.clip(round(rgb[2]), 0, 255)),
    )


def save_debug_grid(sprite_path: Path, out_path: Path, full_body: bool = False):
    """Draws normalized [0.00..1.00] coordinate grid over sprite for exact eye/mouth/body calibration."""
    im = Image.open(sprite_path).convert("RGBA")
    bg = Image.new("RGBA", im.size, (32, 36, 44, 255))
    comp = Image.alpha_composite(bg, im).convert("RGB")
    w, h = comp.size
    draw = ImageDraw.Draw(comp)
    for i in range(1, 20):
        x = int(w * i / 20.0)
        y = int(h * i / 20.0)
        color = (255, 220, 60) if i % 2 == 0 else (120, 220, 255)
        draw.line([(x, 0), (x, h)], fill=color, width=1)
        draw.line([(0, y), (w, y)], fill=color, width=1)
        draw.text((x + 2, 4), f"{i*5:02d}", fill=color)
        draw.text((4, y + 2), f"{i*5:02d}", fill=color)
    crop = comp if full_body else comp.crop((0, 0, w, int(h * 0.55)))
    out_path.parent.mkdir(parents=True, exist_ok=True)
    crop.save(out_path, "JPEG", quality=92)
    print(f"SAVED_DEBUG_GRID: {out_path} (sprite={w}x{h}, full_body={full_body})")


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
    skin_mask = (alpha > 200) & (lum > 118) & (lum < 248) & ((r - b) > 12) & (r > g - 6)
    if np.count_nonzero(skin_mask) < 20:
        skin_mask = (alpha > 200) & (lum > 105) & (lum < 248)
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
        & (lum < 248)
        & ((r - b) > 12)
        & (~roi_mask)
        & (~near_dark_ink)
    )
    if np.count_nonzero(is_clean_skin) < 30:
        is_clean_skin = (roi_alpha > 200) & (lum > 130) & (lum < 248) & (~roi_mask)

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


def build_rig_from_spec(spec: dict):
    rel_sprite = spec["spriteRelPath"].replace("\\", "/").lstrip("/")
    src_path = ROOT / "public" / rel_sprite
    if not src_path.exists():
        raise FileNotFoundError(f"Sprite not found: {src_path}")

    name = spec["name"]
    sprites_dir = src_path.parent
    out_dir = sprites_dir / "v7_rig" / name
    out_dir.mkdir(parents=True, exist_ok=True)
    rel_base = f"{Path(rel_sprite).parent.as_posix()}/v7_rig/{name}"

    img = Image.open(src_path).convert("RGBA")
    w, h = img.size
    arr = np.array(img)
    parts = {}

    ex0, ey0, ex1, ey1 = spec["eyeStripBox"]
    eye_crop = img.crop((int(ex0 * w), int(ey0 * h), int(ex1 * w), int(ey1 * h)))
    eye_crop.save(out_dir / "eye_strip.png", "PNG")
    parts["eyeStrip"] = f"{rel_base}/eye_strip.png"

    mouth_clean = create_seamless_mouth_clean(arr, spec["mouthErase"])
    mouth_clean.save(out_dir / "mouth_clean.png", "PNG")
    parts["mouthClean"] = f"{rel_base}/mouth_clean.png"

    # v13.0 SakugaLight™: Automatically bake tangent-space normal map + AO mask for new cast rigs!
    try:
        from normal_map_builder import compute_anime_normal_and_ao
        norm_rgb, ao_u8 = compute_anime_normal_and_ao(arr)
        Image.fromarray(norm_rgb, mode="RGB").save(out_dir / "normal.png", "PNG", optimize=True)
        Image.fromarray(ao_u8, mode="L").save(out_dir / "ao_mask.png", "PNG", optimize=True)
        parts["normalMap"] = f"{rel_base}/normal.png"
        parts["aoMask"] = f"{rel_base}/ao_mask.png"
    except Exception as exc:
        print(f"WARN_NORMAL_MAP ({name}): {exc}")

    # v14.0 SakugaMotion™: Automatically bake 2D Delaunay skeletal mesh rig for new cast!
    try:
        from build_v8_skeleton_rig import build_mesh_rig_for_sprite
        np_hint = (spec["neckPivot"]["x"], spec["neckPivot"]["y"]) if spec.get("neckPivot") else None
        is_fb = spec.get("spriteCrop") == "full_body"
        m_res = build_mesh_rig_for_sprite(src_path, full_body=is_fb, neck_pivot_hint=np_hint, force=True)
        parts["meshRig"] = m_res["meshRig"]
    except Exception as exc:
        print(f"WARN_MESH_RIG ({name}): {exc}")

    if spec.get("headPoly") and spec.get("bodyCutPoly"):
        hmask = polygon_mask(w, h, spec["headPoly"], feather=1.4)
        bcut = polygon_mask(w, h, spec["bodyCutPoly"], feather=1.4)

        head_arr = arr.copy()
        head_arr[:, :, 3] = np.clip(head_arr[:, :, 3].astype(np.float32) * hmask, 0, 255).astype(np.uint8)
        Image.fromarray(head_arr, mode="RGBA").save(out_dir / "head.png", "PNG")

        body_arr = arr.copy()
        body_arr[:, :, 3] = np.clip(body_arr[:, :, 3].astype(np.float32) * (1.0 - bcut), 0, 255).astype(np.uint8)
        Image.fromarray(body_arr, mode="RGBA").save(out_dir / "body.png", "PNG")

        parts["head"] = f"{rel_base}/head.png"
        parts["body"] = f"{rel_base}/body.png"
    else:
        parts["head"] = None
        parts["body"] = rel_sprite

    m_skin, m_shad = sample_skin_color(arr, spec["mouth"]["cx"], spec["mouth"]["cy"] + 0.025, 0.055, 0.030)
    e_skin, e_shad = sample_skin_color(arr, spec["leftEye"]["cx"], spec["leftEye"]["cy"] - 0.024, 0.055, 0.022)

    entry = {
        "name": name,
        "width": w,
        "height": h,
        "aspect": round(w / float(h), 4),
        "facing": spec.get("facing", "right"),
        "mouthStyle": spec.get("mouthStyle", "smug"),
        "spriteCrop": spec.get("spriteCrop", "waist_up"),
        "parts": parts,
        "neckPivot": spec["neckPivot"],
        "maxHeadRotDeg": spec.get("maxHeadRotDeg", 5.0 if parts["head"] else 0.0),
        "ponytailPivot": None,
        "gestureArmPivot": None,
        "leftEye": spec["leftEye"],
        "rightEye": spec["rightEye"],
        "hasGlasses": bool(spec.get("hasGlasses", False)),
        "hasPaintedSweat": bool(spec.get("hasPaintedSweat", False)),
        "mouth": spec["mouth"],
        "colors": {
            "mouthSkin": rgb_to_hex(m_skin),
            "mouthShadow": rgb_to_hex(m_shad),
            "eyeSkin": rgb_to_hex(e_skin),
            "eyeShadow": rgb_to_hex(e_shad),
        },
    }

    with open(out_dir / "rig.json", "w", encoding="utf-8") as f:
        json.dump(entry, f, indent=2)
    print(f"BUILT_V7_RIG: {name} ({rel_sprite}) | mouthSkin={entry['colors']['mouthSkin']} head={parts['head'] is not None}")
    return rel_sprite, entry


def merge_into_ts_manifest(new_entries: dict):
    content = TS_MANIFEST_PATH.read_text(encoding="utf-8")
    m = re.search(r"export const V7_SPRITE_RIGS: Record<string, V7SpriteRigEntry> = (\{[\s\S]*?\n\});", content)
    if not m:
        raise RuntimeError("Could not parse V7_SPRITE_RIGS block in v7RigManifest.ts")
    existing = json.loads(m.group(1))
    existing.update(new_entries)
    updated_json = json.dumps(existing, indent=2)
    new_content = content[: m.start(1)] + updated_json + content[m.end(1) :]
    TS_MANIFEST_PATH.write_text(new_content, encoding="utf-8")
    print(f"MERGED_MANIFEST: +{len(new_entries)} rigs into {TS_MANIFEST_PATH} (total={len(existing)})")


def main():
    parser = argparse.ArgumentParser(description="SakugaForge v10.0 Reusable Fresh-Cast Live2D v7 Rig Builder")
    parser.add_argument("--spec", type=Path, help="JSON file containing list of rig specs (or single rig spec object)")
    parser.add_argument("--debug-grid", type=Path, help="Generate normalized coordinate grid preview for sprite calibration")
    parser.add_argument("--full-body", action="store_true", help="Show full-height coordinate grid for full-body sprites")
    parser.add_argument("--out", type=Path, help="Output JPEG path for --debug-grid")
    args = parser.parse_args()

    if args.debug_grid:
        out_path = args.out or args.debug_grid.with_suffix(".grid.jpg")
        save_debug_grid(args.debug_grid, out_path, full_body=args.full_body)
        return

    if not args.spec:
        parser.print_help()
        raise SystemExit(1)

    raw = json.loads(args.spec.read_text(encoding="utf-8"))
    specs = raw if isinstance(raw, list) else [raw]
    merged = {}
    for spec in specs:
        key, entry = build_rig_from_spec(spec)
        merged[key] = entry
    merge_into_ts_manifest(merged)


if __name__ == "__main__":
    main()
