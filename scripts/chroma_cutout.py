#!/usr/bin/env python3
"""
AutoCartoon v6 — Broadcast-Grade Anime Chroma-Key Alpha Cutout & Spill Suppressor
Converts solid chroma-green (#00FF00) painted anime character illustrations into
razor-sharp transparent PNG sprites ready for Live2D-style compositing in Remotion.

Algorithm:
1. Samples corner/border green chroma key dynamically from the image
2. Computes HSV hue/saturation/value distance + green-dominance matte
3. Uses scipy connected-component flood-fill from image borders so ONLY exterior
   background & enclosed background gaps (like between arm & waist) are keyed cleanly
4. Applies broadcast-style green-spill desaturation on semi-transparent boundary pixels
   (eliminates green fringe halo completely against dark/warm anime backgrounds!)
5. Optionally trims transparent whitespace cleanly while keeping bottom anchored
   and consistent aspect padding for Remotion positioning.
"""

import argparse
import sys
from pathlib import Path

import numpy as np
from PIL import Image
from scipy import ndimage


def rgb_to_hsv_np(rgb: np.ndarray):
    r, g, b = rgb[..., 0], rgb[..., 1], rgb[..., 2]
    maxc = np.maximum(np.maximum(r, g), b)
    minc = np.minimum(np.minimum(r, g), b)
    delta = maxc - minc

    h = np.zeros_like(maxc)
    mask = delta > 1e-6
    rmask = mask & (maxc == r)
    gmask = mask & (maxc == g)
    bmask = mask & (maxc == b)

    h[rmask] = ((g[rmask] - b[rmask]) / delta[rmask]) % 6.0
    h[gmask] = ((b[gmask] - r[gmask]) / delta[gmask]) + 2.0
    h[bmask] = ((r[bmask] - g[bmask]) / delta[bmask]) + 4.0
    h = (h * 60.0) % 360.0

    s = np.where(maxc > 1e-6, delta / np.maximum(maxc, 1e-6), 0.0)
    v = maxc
    return h, s, v


def chroma_key_anime_sprite(
    input_path: Path,
    output_path: Path,
    target_height: int = 1280,
) -> dict:
    img = Image.open(input_path).convert("RGB")
    arr = np.asarray(img, dtype=np.float32) / 255.0
    h_img, w_img, _ = arr.shape

    h, s, v = rgb_to_hsv_np(arr)
    r, g, b = arr[..., 0], arr[..., 1], arr[..., 2]
    max_rb = np.maximum(r, b)
    green_excess = g - max_rb

    # Estimate dominant key hue from image corners (fallback 120 deg pure green)
    border_strip = np.concatenate(
        [
            arr[:20, :20].reshape(-1, 3),
            arr[:20, -20:].reshape(-1, 3),
            arr[-20:, :20].reshape(-1, 3),
            arr[-20:, -20:].reshape(-1, 3),
        ],
        axis=0,
    )
    bh, bs, bv = rgb_to_hsv_np(border_strip)
    key_hue = float(np.median(bh)) if np.median(bs) > 0.35 else 120.0

    # Angular hue distance to key_hue
    hue_diff = np.abs(((h - key_hue + 180.0) % 360.0) - 180.0)

    # Hard background mask: clearly green chroma background
    is_bg_strong = (hue_diff < 36.0) & (s > 0.32) & (v > 0.25) & (green_excess > 0.14)
    # Soft boundary mask: anti-aliased edge pixels blending green into dark anime ink
    is_bg_soft = (hue_diff < 46.0) & (s > 0.16) & (v > 0.12) & (green_excess > 0.04)

    # Connected component protection: keep exterior regions touching any image edge
    # plus clean large green gaps (>= 0.15% of image area, e.g. space between elbow & torso)
    labeled, num_features = ndimage.label(is_bg_strong)
    border_labels = set()
    border_labels.update(np.unique(labeled[0, :]).tolist())
    border_labels.update(np.unique(labeled[-1, :]).tolist())
    border_labels.update(np.unique(labeled[:, 0]).tolist())
    border_labels.update(np.unique(labeled[:, -1]).tolist())
    border_labels.discard(0)

    comp_sizes = ndimage.sum(is_bg_strong, labeled, range(1, num_features + 1)) if num_features > 0 else []
    min_gap_area = 36

    bg_region = np.zeros_like(is_bg_strong, dtype=bool)
    for comp_id in range(1, num_features + 1):
        if comp_id in border_labels or (comp_sizes[comp_id - 1] >= min_gap_area):
            bg_region |= labeled == comp_id

    # Dilate bg_region slightly (3px) to catch soft edge transition pixels only along real outline
    edge_band = ndimage.binary_dilation(bg_region, iterations=3) & (~bg_region) & is_bg_soft

    # Compute continuous alpha matte [0..1]
    alpha = np.ones((h_img, w_img), dtype=np.float32)
    alpha[bg_region] = 0.0

    # Smooth proportional ramp on anti-aliased edge_band
    if np.any(edge_band):
        edge_strength = np.clip((green_excess[edge_band] - 0.02) / 0.16, 0.0, 1.0)
        alpha[edge_band] = 1.0 - edge_strength

    # Subtle 0.7px Gaussian feather on alpha followed by crisp cleanup to remove any green micro-specks
    alpha = ndimage.gaussian_filter(alpha, sigma=0.65)
    alpha = np.where(alpha < 0.08, 0.0, np.where(alpha > 0.96, 1.0, alpha))

    # Broadcast-grade Green-Spill Desaturation near edges and across slightly green-tinted anti-aliased ink!
    near_edge = ndimage.binary_dilation(alpha < 0.95, iterations=4)
    out_rgb = arr.copy()
    spill_mask = near_edge & (out_rgb[..., 1] > np.maximum(out_rgb[..., 0], out_rgb[..., 2]))
    if np.any(spill_mask):
        # Clamp green channel cleanly to max(R, B) along silhouette fringes (standard VFX despill!)
        rb_avg = 0.5 * (out_rgb[..., 0] + out_rgb[..., 2])
        rb_max = np.maximum(out_rgb[..., 0], out_rgb[..., 2])
        despilled_g = np.minimum(out_rgb[..., 1], 0.75 * rb_max + 0.25 * rb_avg)
        out_rgb[..., 1] = np.where(spill_mask, despilled_g, out_rgb[..., 1])

    # Zero out RGB in fully transparent pixels (prevents bilinear green bleed during browser scaling!)
    transparent = alpha <= 0.01
    out_rgb[transparent] = 0.0

    rgba = np.dstack(
        [
            np.clip(out_rgb * 255.0, 0, 255).astype(np.uint8),
            np.clip(alpha * 255.0, 0, 255).astype(np.uint8),
        ]
    )

    # Smart trim to foreground bounding box + clean balanced padding (keeps bottom firmly anchored!)
    fg_mask = alpha > 0.2
    ys, xs = np.where(fg_mask)
    if len(ys) > 0 and len(xs) > 0:
        y0, y1 = int(ys.min()), int(ys.max()) + 1
        x0, x1 = int(xs.min()), int(xs.max()) + 1
        pad_x = int((x1 - x0) * 0.06)
        pad_top = int((y1 - y0) * 0.05)
        y0 = max(0, y0 - pad_top)
        x0 = max(0, x0 - pad_x)
        x1 = min(w_img, x1 + pad_x)
        # Keep bottom edge snug so waist-up sprites ground cleanly on stage/desk
        y1 = min(h_img, y1 + 4)
        rgba = rgba[y0:y1, x0:x1]

    out_img = Image.fromarray(rgba, mode="RGBA")
    if target_height > 0 and out_img.height > target_height:
        ratio = target_height / float(out_img.height)
        new_w = max(1, int(round(out_img.width * ratio)))
        out_img = out_img.resize((new_w, target_height), Image.Resampling.LANCZOS)

    output_path.parent.mkdir(parents=True, exist_ok=True)
    out_img.save(output_path, format="PNG", optimize=True)
    return {
        "input": str(input_path),
        "output": str(output_path),
        "width": out_img.width,
        "height": out_img.height,
        "keyHue": round(key_hue, 1),
        "transparentPct": round(float(np.mean(rgba[..., 3] < 20) * 100.0), 1),
    }


def main():
    parser = argparse.ArgumentParser(description="AutoCartoon v6 Chroma-Key Anime Sprite Cutout")
    parser.add_argument("input", type=Path, help="Input image path (.jpg/.png on chroma green)")
    parser.add_argument("output", type=Path, help="Output transparent PNG path")
    parser.add_argument("--height", type=int, default=1280, help="Max output height in pixels")
    args = parser.parse_args()

    info = chroma_key_anime_sprite(args.input, args.output, target_height=args.height)
    print(f"OK: {info['output']} ({info['width']}x{info['height']}, keyHue={info['keyHue']}, bgCut={info['transparentPct']}%)")


if __name__ == "__main__":
    main()
