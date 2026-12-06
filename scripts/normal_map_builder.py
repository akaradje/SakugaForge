#!/usr/bin/env python3
"""
SakugaForge v13.0 : SakugaLight™ Hybrid Neural + Silhouette Anime Surface Normal Map Builder
--------------------------------------------------------------------------------------------
Generates broadcast-grade tangent-space 2D normal maps (`normal.png`) and soft ambient occlusion
maps (`ao_mask.png`) for transparent painted anime sprites (and full-body foreground layers).

Algorithm (specifically engineered for hand-painted 2D anime — ZERO noisy 3D bumps!):
  1. Macro Silhouette-Inflation Field (58%): smooth Euclidean distance-transform pillow relief
     gives faces, cheeks, shoulders, torso & sleeves crisp cylindrical/spherical 3D volume.
  2. Neural Depth Anything V2 Relief (32%): captures true 3D protrusions (nose bridge, glasses,
     overlapping bangs, extended arms) via cached ONNX FP16 on RTX DirectML / CPU.
  3. Edge-Masked Micro Clothing Relief (10%): captures soft fabric folds while explicitly
     suppressing dark anime black ink outlines so ink lines NEVER turn into fake ridges!
  4. Screen-space convention: +X right (R>128), +Y down (G>128), +Z toward camera (B>128).
  5. Optional `--merge-manifest` attaches `parts.normalMap` & `parts.aoMask` non-destructively
     into `remotion/drama/v7RigManifest.ts`.

Usage:
  python scripts/normal_map_builder.py --sprite public/cinema/knowledge-quantum-btc-2026/sprites/sun_crypto.png --merge-manifest
  python scripts/normal_map_builder.py --all-manifest
"""

import argparse
import json
import re
import sys
import time
from pathlib import Path

import cv2
import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
TS_MANIFEST_PATH = ROOT / "remotion" / "drama" / "v7RigManifest.ts"

sys.path.insert(0, str(Path(__file__).resolve().parent))


def compute_anime_normal_and_ao(
    rgba_u8: np.ndarray,
    external_depth: np.ndarray | None = None,
    strength: float = 2.6,
) -> tuple[np.ndarray, np.ndarray]:
    """
    Computes clean tangent-space anime surface normals (RGB uint8) + ambient occlusion (L uint8)
    from any RGBA transparent character sprite or foreground cutout layer.
    """
    h, w = rgba_u8.shape[:2]
    rgb = rgba_u8[..., :3]
    alpha = rgba_u8[..., 3].astype(np.float32) / 255.0
    fg_mask = (alpha > 0.15).astype(np.uint8)

    if np.count_nonzero(fg_mask) < 64:
        flat_n = np.zeros((h, w, 3), dtype=np.uint8)
        flat_n[..., 0] = 128
        flat_n[..., 1] = 128
        flat_n[..., 2] = 255
        flat_ao = np.full((h, w), 255, dtype=np.uint8)
        return flat_n, flat_ao

    # --- 1. Macro Silhouette-Inflation Height Field (smooth cylindrical anime volume!) ---
    dist = cv2.distanceTransform(fg_mask, cv2.DIST_L2, 5).astype(np.float32)
    # Cap radius proportionally to character width so torso doesn't dome overly compared to head/arms
    char_scale = max(24.0, float(np.percentile(dist[fg_mask > 0], 96)))
    norm_d = np.clip(dist / char_scale, 0.0, 1.0)
    # Spherical pillow profile: steep near silhouette edge (gives gorgeous rim wrap!), smooth across face
    z_macro = np.sqrt(np.clip(1.0 - (1.0 - norm_d) ** 2, 0.0, 1.0))
    # Multi-scale Gaussian smooth removes distance-transform medial axis ridges completely!
    sig_big = max(5.0, min(w, h) * 0.014)
    z_macro = cv2.GaussianBlur(z_macro, (0, 0), sigmaX=sig_big, sigmaY=sig_big)

    # --- 2. Neural Depth Anything V2 Relief (3D nose, glasses, bangs, overlapping arms) ---
    if external_depth is not None:
        z_neural = external_depth.astype(np.float32)
    else:
        from depth_pack_builder import infer_depth_map
        # Composite onto neutral studio backdrop before depth inference so transparent edge is clean
        bg_gray = np.full((h, w, 3), 122, dtype=np.float32)
        comp_rgb = np.clip(
            rgb.astype(np.float32) * alpha[..., None] + bg_gray * (1.0 - alpha[..., None]), 0, 255
        ).astype(np.uint8)
        z_neural, _, _ = infer_depth_map(comp_rgb)

    # Normalize neural depth strictly inside character pixels and smooth out high-freq ripples
    fg_vals = z_neural[fg_mask > 0]
    n_lo, n_hi = float(np.percentile(fg_vals, 5)), float(np.percentile(fg_vals, 96))
    z_neural_norm = np.clip((z_neural - n_lo) / max(n_hi - n_lo, 1e-4), 0.0, 1.0) * fg_mask
    z_neural_smooth = cv2.GaussianBlur(z_neural_norm, (0, 0), sigmaX=max(3.5, min(w, h) * 0.008))

    # --- 3. Ink-Suppressed Micro Clothing / Hair Fold Relief ---
    luma = cv2.cvtColor(rgb, cv2.COLOR_RGB2GRAY).astype(np.float32) / 255.0
    # Detect dark anime ink outlines (luma < 0.22 with sharp local gradient) and mask them out!
    grad_mag = cv2.magnitude(cv2.Sobel(luma, cv2.CV_32F, 1, 0, ksize=3), cv2.Sobel(luma, cv2.CV_32F, 0, 1, ksize=3))
    is_ink = ((luma < 0.24) & (grad_mag > 0.16)).astype(np.uint8)
    is_ink = cv2.dilate(is_ink, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (5, 5)))
    luma_no_ink = cv2.inpaint(
        np.clip(luma * 255.0, 0, 255).astype(np.uint8), is_ink * 255, inpaintRadius=4, flags=cv2.INPAINT_TELEA
    ).astype(np.float32) / 255.0
    z_micro = cv2.GaussianBlur(luma_no_ink, (0, 0), sigmaX=max(2.5, min(w, h) * 0.005)) * fg_mask

    # --- 4. Fuse Height Field & Compute Screen-Space Normals (+X right, +Y down, +Z camera) ---
    z_fused = (0.58 * z_macro + 0.32 * z_neural_smooth + 0.10 * z_micro) * fg_mask
    # Final gentle polish so normal transitions are silky across cel faces
    z_fused = cv2.GaussianBlur(z_fused, (0, 0), sigmaX=max(2.0, min(w, h) * 0.004))

    # Scale derivatives relative to image size so lighting strength is resolution-independent!
    scale_ref = min(w, h) / 480.0
    dz_dx = cv2.Sobel(z_fused, cv2.CV_32F, 1, 0, ksize=5) / 32.0 * scale_ref
    dz_dy = cv2.Sobel(z_fused, cv2.CV_32F, 0, 1, ksize=5) / 32.0 * scale_ref

    nx = -dz_dx * strength
    ny = -dz_dy * strength
    nz = np.ones_like(nx, dtype=np.float32)

    inv_len = 1.0 / np.sqrt(nx * nx + ny * ny + nz * nz + 1e-8)
    nx *= inv_len
    ny *= inv_len
    nz *= inv_len

    # Fill exterior transparent pixels cleanly with flat forward normal (0, 0, 1) -> (128, 128, 255)
    valid = (alpha > 0.05).astype(np.float32)
    nx = nx * valid
    ny = ny * valid
    nz = nz * valid + (1.0 - valid)

    normal_rgb = np.dstack([
        np.clip((nx * 0.5 + 0.5) * 255.0, 0, 255),
        np.clip((ny * 0.5 + 0.5) * 255.0, 0, 255),
        np.clip((nz * 0.5 + 0.5) * 255.0, 0, 255),
    ]).astype(np.uint8)

    # --- 5. Soft Anime Ambient Occlusion Mask (crevices under chin, collar, overlapping hair) ---
    # Local concavity: where fused depth sits slightly deeper than wide neighborhood average
    z_wide = cv2.GaussianBlur(z_fused, (0, 0), sigmaX=max(10.0, min(w, h) * 0.028))
    concavity = np.clip((z_wide - z_fused) * 2.8, 0.0, 0.55)
    ao_f = np.clip(1.0 - concavity * fg_mask, 0.48, 1.0)
    ao_u8 = np.clip(ao_f * 255.0, 0, 255).astype(np.uint8)

    return normal_rgb, ao_u8


def build_sprite_normal_pack(sprite_abs: Path, out_dir: Path | None = None, force: bool = False) -> dict:
    t0 = time.time()
    rel_from_public = sprite_abs.resolve().relative_to((ROOT / "public").resolve()).as_posix()
    name = sprite_abs.stem

    if out_dir is None:
        out_dir = sprite_abs.parent / "v7_rig" / name
    out_dir.mkdir(parents=True, exist_ok=True)

    normal_path = out_dir / "normal.png"
    ao_path = out_dir / "ao_mask.png"

    rel_normal = normal_path.resolve().relative_to((ROOT / "public").resolve()).as_posix()
    rel_ao = ao_path.resolve().relative_to((ROOT / "public").resolve()).as_posix()

    if not force and normal_path.exists() and ao_path.exists():
        return {
            "spriteKey": rel_from_public,
            "normalMap": rel_normal,
            "aoMask": rel_ao,
            "cached": True,
            "elapsedMs": 0,
        }

    im = Image.open(sprite_abs).convert("RGBA")
    rgba = np.asarray(im, dtype=np.uint8)
    normal_rgb, ao_u8 = compute_anime_normal_and_ao(rgba)

    Image.fromarray(normal_rgb, mode="RGB").save(normal_path, "PNG", optimize=True)
    Image.fromarray(ao_u8, mode="L").save(ao_path, "PNG", optimize=True)

    elapsed_ms = int(round((time.time() - t0) * 1000))
    return {
        "spriteKey": rel_from_public,
        "normalMap": rel_normal,
        "aoMask": rel_ao,
        "cached": False,
        "elapsedMs": elapsed_ms,
    }


def merge_normals_into_manifest(updates: list[dict]):
    content = TS_MANIFEST_PATH.read_text(encoding="utf-8")
    m = re.search(r"export const V7_SPRITE_RIGS: Record<string, V7SpriteRigEntry> = (\{[\s\S]*?\n\});", content)
    if not m:
        raise RuntimeError("Could not locate V7_SPRITE_RIGS in v7RigManifest.ts")

    manifest = json.loads(m.group(1))
    updated_count = 0
    for item in updates:
        key = item["spriteKey"]
        if key in manifest:
            manifest[key]["parts"]["normalMap"] = item["normalMap"]
            manifest[key]["parts"]["aoMask"] = item["aoMask"]
            updated_count += 1

    updated_json = json.dumps(manifest, indent=2)
    new_content = content[: m.start(1)] + updated_json + content[m.end(1) :]
    TS_MANIFEST_PATH.write_text(new_content, encoding="utf-8")
    print(f"MERGED_NORMALS: updated {updated_count} rigs in {TS_MANIFEST_PATH}")


def main():
    parser = argparse.ArgumentParser(description="SakugaForge v13.0 SakugaLight™ Anime Normal Map Builder")
    parser.add_argument("--sprite", type=Path, help="Single transparent PNG sprite path under public/")
    parser.add_argument("--all-manifest", action="store_true", help="Build normal maps for ALL sprites in v7RigManifest.ts")
    parser.add_argument("--merge-manifest", action="store_true", help="Non-destructively update v7RigManifest.ts with normalMap & aoMask")
    parser.add_argument("--force", action="store_true", help="Force rebuild ignoring existing normal.png")
    args = parser.parse_args()

    targets: list[Path] = []
    if args.all_manifest:
        content = TS_MANIFEST_PATH.read_text(encoding="utf-8")
        m = re.search(r"export const V7_SPRITE_RIGS: Record<string, V7SpriteRigEntry> = (\{[\s\S]*?\n\});", content)
        if not m:
            raise RuntimeError("Could not parse V7_SPRITE_RIGS")
        manifest = json.loads(m.group(1))
        for rel_key in manifest.keys():
            p = ROOT / "public" / rel_key
            if p.exists():
                targets.append(p)
    elif args.sprite:
        targets.append(args.sprite.resolve())
    else:
        parser.print_help()
        raise SystemExit(1)

    results = []
    for sp in targets:
        res = build_sprite_normal_pack(sp, force=args.force)
        results.append(res)
        tag = "CACHED" if res["cached"] else f"BUILT ({res['elapsedMs']}ms)"
        print(f"NORMAL_MAP [{tag}]: {res['spriteKey']} -> {res['normalMap']}")

    if args.merge_manifest or args.all_manifest:
        merge_normals_into_manifest(results)


if __name__ == "__main__":
    main()
