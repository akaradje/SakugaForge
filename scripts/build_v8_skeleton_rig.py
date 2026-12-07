#!/usr/bin/env python3
"""
SakugaForge v14.0 : SakugaMotion™ 2D Skeletal Mesh Auto-Rigger (Waist-Up & Full-Body)
-------------------------------------------------------------------------------------
Converts ANY transparent painted anime character PNG into a GPU-ready 2D Skeletal Mesh Rig:
  1. Detects 8 hierarchical anime bones (`root`, `spine`, `chest`, `head`, `arm_l`, `forearm_l`,
     `arm_r`, `forearm_r`) using alpha-silhouette contour geometry + v7Rig neckPivot anchors.
  2. Generates a clean 2D Delaunay Triangle Mesh covering the exact padded character silhouette.
  3. Computes smooth region-aware Linear Blend Skinning (LBS) top-4 bone weights per vertex
     so shoulders, elbows, torso, and head bend smoothly with ZERO cardboard cutout seams.
  4. Saves compact `mesh_rig.json` + visual `skeleton_debug.jpg` and optionally merges
     `parts.meshRig` non-destructively into `remotion/drama/v7RigManifest.ts`.

Usage:
  python scripts/build_v8_skeleton_rig.py --all-manifest
  python scripts/build_v8_skeleton_rig.py --sprite public/cinema/.../sun_fullbody.png --full-body
"""

import argparse
import json
import math
import re
import time
from pathlib import Path

import cv2
import numpy as np
from PIL import Image, ImageDraw
from scipy.spatial import Delaunay

ROOT = Path(__file__).resolve().parent.parent
TS_MANIFEST_PATH = ROOT / "remotion" / "drama" / "v7RigManifest.ts"


def point_to_segment_dist(px: np.ndarray, py: np.ndarray, ax: float, ay: float, bx: float, by: float) -> np.ndarray:
    abx, aby = bx - ax, by - ay
    ab2 = abx * abx + aby * aby
    if ab2 < 1e-8:
        return np.hypot(px - ax, py - ay)
    t = np.clip(((px - ax) * abx + (py - ay) * aby) / ab2, 0.0, 1.0)
    cx = ax + t * abx
    cy = ay + t * aby
    return np.hypot(px - cx, py - cy)


def row_span(mask: np.ndarray, y_norm: float) -> tuple[float, float] | None:
    h, w = mask.shape
    y = int(np.clip(round(y_norm * (h - 1)), 0, h - 1))
    y0, y1 = max(0, y - 4), min(h, y + 5)
    xs = np.where(np.any(mask[y0:y1, :] > 0, axis=0))[0]
    if len(xs) < 6:
        return None
    return float(xs[0]) / w, float(xs[-1]) / w


def detect_anime_skeleton(
    alpha_u8: np.ndarray,
    full_body: bool = False,
    neck_pivot_hint: tuple[float, float] | None = None,
) -> list[dict]:
    """
    Detects 8 hierarchical anime bones in normalized sprite coordinates [0..1, 0..1]:
      0: root      (grounded floor/waist base)
      1: spine     (lower torso -> mid chest)
      2: chest     (mid chest -> neck base)
      3: head      (neck base -> crown)
      4: arm_l     (left shoulder -> left elbow)
      5: forearm_l (left elbow -> left wrist/hand)
      6: arm_r     (right shoulder -> right elbow)
      7: forearm_r (right elbow -> right wrist/hand)
    """
    h, w = alpha_u8.shape
    mask = (alpha_u8 > 24).astype(np.uint8)
    ys, xs = np.where(mask > 0)
    if len(ys) < 100:
        raise RuntimeError("Sprite has insufficient opaque pixels for skeleton rigging.")

    top_y = float(ys.min()) / h
    bot_y = float(ys.max()) / h
    body_h = max(0.2, bot_y - top_y)

    # 1. Neck pivot: use calibrated v7Rig neckPivot if available, else find silhouette waist/neck pinch
    if neck_pivot_hint is not None:
        neck_x, neck_y = float(neck_pivot_hint[0]), float(neck_pivot_hint[1])
    else:
        # Search upper 14%..42% (full_body: 12%..30%) for narrowest horizontal neck pinch
        search_lo = top_y + body_h * (0.13 if full_body else 0.24)
        search_hi = top_y + body_h * (0.28 if full_body else 0.48)
        best_w = 99.0
        neck_y = (search_lo + search_hi) * 0.5
        neck_x = 0.5
        for yf in np.linspace(search_lo, search_hi, 32):
            sp = row_span(mask, float(yf))
            if sp is not None:
                sw = sp[1] - sp[0]
                if sw < best_w:
                    best_w = sw
                    neck_y = float(yf)
                    neck_x = (sp[0] + sp[1]) * 0.5

    head_top_y = max(top_y + 0.02, neck_y - body_h * (0.14 if full_body else 0.28))

    # 2. Spine & Root anchors
    if full_body:
        hip_y = min(bot_y - 0.12, neck_y + body_h * 0.34)
        root_y = min(bot_y - 0.02, 0.96)
        chest_y = neck_y + (hip_y - neck_y) * 0.34
        spine_y = neck_y + (hip_y - neck_y) * 0.72
    else:
        root_y = min(bot_y - 0.02, 0.97)
        chest_y = neck_y + (root_y - neck_y) * 0.28
        spine_y = neck_y + (root_y - neck_y) * 0.65

    chest_span = row_span(mask, chest_y) or (0.2, 0.8)
    spine_span = row_span(mask, spine_y) or chest_span
    root_span = row_span(mask, min(0.95, root_y)) or spine_span

    cx_chest = (chest_span[0] + chest_span[1]) * 0.5
    cx_spine = (spine_span[0] + spine_span[1]) * 0.5
    cx_root = (root_span[0] + root_span[1]) * 0.5
    torso_w = max(0.18, chest_span[1] - chest_span[0])

    # 3. Shoulders, Elbows & Wrists (detect extended/pointing arms cleanly!)
    sh_y = chest_y
    sh_lx = max(0.06, cx_chest - torso_w * 0.33)
    sh_rx = min(0.94, cx_chest + torso_w * 0.33)

    # Scan strictly at/below shoulder band for protruding hands (NEVER above shoulder line where bob/long hair sits!)
    arm_band_y0 = int(max(0, round((sh_y - 0.01) * h)))
    arm_band_y1 = int(min(h, round((spine_y + body_h * (0.18 if full_body else 0.30)) * h)))
    band_ys, band_xs = np.where(mask[arm_band_y0:arm_band_y1, :] > 0)

    # Left arm extremity (minimum X in arm band)
    if len(band_xs) > 20:
        left_idx = int(np.argmin(band_xs))
        ext_lx = float(band_xs[left_idx]) / w
        ext_ly = float(band_ys[left_idx] + arm_band_y0) / h
        right_idx = int(np.argmax(band_xs))
        ext_rx = float(band_xs[right_idx]) / w
        ext_ry = float(band_ys[right_idx] + arm_band_y0) / h
    else:
        ext_lx, ext_ly = max(0.05, sh_lx - 0.10), spine_y + 0.14
        ext_rx, ext_ry = min(0.95, sh_rx + 0.10), spine_y + 0.14

    # If left arm clearly extends outward (pointing/gesturing), aim forearm to extremity; else relaxed sleeve
    if (sh_lx - ext_lx) > torso_w * 0.28:
        wr_lx, wr_ly = ext_lx + 0.02, ext_ly
        el_lx = (sh_lx + wr_lx) * 0.5
        el_ly = (sh_y + wr_ly) * 0.5 + 0.02
    else:
        el_lx = max(0.06, chest_span[0] + torso_w * 0.09)
        el_ly = min(root_y - 0.05, sh_y + body_h * (0.17 if full_body else 0.34))
        wr_lx = max(0.05, el_lx - 0.02)
        wr_ly = min(root_y - 0.02, el_ly + body_h * (0.15 if full_body else 0.24))

    if (ext_rx - sh_rx) > torso_w * 0.28:
        wr_rx, wr_ry = ext_rx - 0.02, ext_ry
        el_rx = (sh_rx + wr_rx) * 0.5
        el_ry = (sh_y + wr_ry) * 0.5 + 0.02
    else:
        el_rx = min(0.94, chest_span[1] - torso_w * 0.09)
        el_ry = min(root_y - 0.05, sh_y + body_h * (0.17 if full_body else 0.34))
        wr_rx = min(0.95, el_rx + 0.02)
        wr_ry = min(root_y - 0.02, el_ry + body_h * (0.15 if full_body else 0.24))

    bones = [
        {"id": 0, "name": "root",      "parent": -1, "x": round(cx_root, 4),  "y": round(root_y, 4),  "tx": round(cx_spine, 4), "ty": round(spine_y, 4)},
        {"id": 1, "name": "spine",     "parent": 0,  "x": round(cx_spine, 4), "y": round(spine_y, 4), "tx": round(cx_chest, 4), "ty": round(chest_y, 4)},
        {"id": 2, "name": "chest",     "parent": 1,  "x": round(cx_chest, 4), "y": round(chest_y, 4), "tx": round(neck_x, 4),   "ty": round(neck_y, 4)},
        {"id": 3, "name": "head",      "parent": 2,  "x": round(neck_x, 4),   "y": round(neck_y, 4),  "tx": round(neck_x, 4),   "ty": round(head_top_y, 4)},
        {"id": 4, "name": "arm_l",     "parent": 2,  "x": round(sh_lx, 4),    "y": round(sh_y, 4),    "tx": round(el_lx, 4),    "ty": round(el_ly, 4)},
        {"id": 5, "name": "forearm_l", "parent": 4,  "x": round(el_lx, 4),    "y": round(el_ly, 4),   "tx": round(wr_lx, 4),    "ty": round(wr_ly, 4)},
        {"id": 6, "name": "arm_r",     "parent": 2,  "x": round(sh_rx, 4),    "y": round(sh_y, 4),    "tx": round(el_rx, 4),    "ty": round(el_ry, 4)},
        {"id": 7, "name": "forearm_r", "parent": 6,  "x": round(el_rx, 4),    "y": round(el_ry, 4),   "tx": round(wr_rx, 4),    "ty": round(wr_ry, 4)},
    ]
    return bones


def build_triangulated_mesh_and_weights(
    alpha_u8: np.ndarray,
    bones: list[dict],
    full_body: bool = False,
    grid_cols: int = 18,
    grid_rows: int = 26,
) -> tuple[list[float], list[int], list[int], list[float]]:
    h, w = alpha_u8.shape
    # Pad mask generously (~0.9% min dim, >=6px) so thin wispy hair strands & anti-aliased edges NEVER notch
    dil_r = max(6, int(round(min(w, h) * 0.009)))
    mask = cv2.dilate((alpha_u8 > 10).astype(np.uint8), cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (dil_r * 2 + 1, dil_r * 2 + 1)))

    pts = []
    # 1. Uniform interior grid points inside padded silhouette
    for r in range(grid_rows + 1):
        vf = r / float(grid_rows)
        yi = int(np.clip(round(vf * (h - 1)), 0, h - 1))
        for c in range(grid_cols + 1):
            uf = c / float(grid_cols)
            xi = int(np.clip(round(uf * (w - 1)), 0, w - 1))
            if mask[yi, xi] > 0:
                pts.append((uf, vf))

    # 2. Dense boundary contour points so silhouette outlines & wispy ponytail tips stay 100% enclosed
    contours, _ = cv2.findContours(mask, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
    for cnt in contours:
        if cv2.contourArea(cnt) < 40:
            continue
        peri = cv2.arcLength(cnt, True)
        step = max(1, int(round(len(cnt) / max(36.0, peri / (min(w, h) * 0.024)))))
        for i in range(0, len(cnt), step):
            x, y = cnt[i][0]
            pts.append((float(x) / (w - 1), float(y) / (h - 1)))

    # Deduplicate points closer than 0.011 normalized units
    pts_arr = np.array(pts, dtype=np.float32)
    keep = []
    for p in pts_arr:
        if not keep:
            keep.append(p)
            continue
        prev = np.array(keep, dtype=np.float32)
        if float(np.min(np.hypot(prev[:, 0] - p[0], prev[:, 1] - p[1]))) > 0.011:
            keep.append(p)
    verts = np.array(keep, dtype=np.float32)

    tri = Delaunay(verts)
    valid_tris = []
    for simplex in tri.simplices:
        a, b, c_pt = verts[simplex[0]], verts[simplex[1]], verts[simplex[2]]
        cx = float((a[0] + b[0] + c_pt[0]) / 3.0)
        cy = float((a[1] + b[1] + c_pt[1]) / 3.0)
        xi = int(np.clip(round(cx * (w - 1)), 0, w - 1))
        yi = int(np.clip(round(cy * (h - 1)), 0, h - 1))

        # Reject long exterior gap bridges (e.g. between arm & waist) while preserving narrow wispy hair tips!
        max_edge = max(
            float(np.hypot(b[0] - a[0], b[1] - a[1])),
            float(np.hypot(c_pt[0] - b[0], c_pt[1] - b[1])),
            float(np.hypot(a[0] - c_pt[0], a[1] - c_pt[1])),
        )
        if max_edge > 0.14:
            continue

        m1 = (a + b) * 0.5
        m2 = (b + c_pt) * 0.5
        m3 = (c_pt + a) * 0.5
        edges_inside = sum(
            mask[int(np.clip(round(m[1] * (h - 1)), 0, h - 1)), int(np.clip(round(m[0] * (w - 1)), 0, w - 1))] > 0
            for m in (m1, m2, m3)
        )
        centroid_inside = mask[yi, xi] > 0
        if (centroid_inside and (edges_inside >= 1 or max_edge < 0.085)) or (edges_inside >= 2 and max_edge < 0.095):
            valid_tris.extend([int(simplex[0]), int(simplex[1]), int(simplex[2])])

    # Compute smooth region-aware LBS weights (top 4 bones per vertex)
    vx = verts[:, 0]
    vy = verts[:, 1]
    n_verts = len(verts)
    n_bones = len(bones)
    raw_w = np.zeros((n_verts, n_bones), dtype=np.float32)

    neck_y = bones[3]["y"]
    spine_y = bones[1]["y"]
    sh_y = bones[4]["y"]
    sh_lx = bones[4]["x"]
    sh_rx = bones[6]["x"]

    for bi, b in enumerate(bones):
        d = point_to_segment_dist(vx, vy, b["x"], b["y"], b["tx"], b["ty"])
        w_b = 1.0 / np.power(d + 0.042, 3.4)

        # Region affinity prevents cross-bleeding (head stays 100% rigid with facialOverlay; arms NEVER pull bob hair!)
        if b["name"] == "head":
            w_b *= np.where(vy <= neck_y + 0.01, 4.5, np.exp(-((vy - neck_y) / 0.04) ** 2))
        elif b["name"] in ("arm_l", "forearm_l"):
            w_b *= np.where(vx < sh_lx + 0.04, 1.5, 0.02)
            w_b *= np.clip((vy - (sh_y - 0.005)) / 0.06, 0.0, 1.0)
        elif b["name"] in ("arm_r", "forearm_r"):
            w_b *= np.where(vx > sh_rx - 0.04, 1.5, 0.02)
            w_b *= np.clip((vy - (sh_y - 0.005)) / 0.06, 0.0, 1.0)
        elif b["name"] == "root":
            if full_body:
                # Pin legs & shoes firmly to bone 0 (root) below hip line so feet NEVER slide!
                w_b *= np.where(vy >= spine_y + 0.05, 6.5, 0.8)
            else:
                w_b *= np.where(vy >= spine_y + 0.06, 2.6, 0.65)
        raw_w[:, bi] = w_b

    # HARD-LOCK all head/face/jaw vertices (above neck pivot) 100% to bone 3 (head)
    # so V8FacialAnimationLayer (mouth_clean + mouth + eyelids) tracks jawline 1:1 with ZERO cheek drift!
    rigid_head_mask = vy <= (neck_y - 0.008)
    raw_w[rigid_head_mask, :] = 0.0
    raw_w[rigid_head_mask, 3] = 1.0

    # Normalize & pick top-4 bones per vertex
    bone_indices_flat: list[int] = []
    bone_weights_flat: list[float] = []
    for i in range(n_verts):
        row = raw_w[i]
        top4 = np.argsort(row)[::-1][:4]
        vals = row[top4]
        s = float(np.sum(vals))
        vals = vals / max(s, 1e-8)
        for k in range(4):
            bone_indices_flat.append(int(top4[k]))
            bone_weights_flat.append(round(float(vals[k]), 4))

    verts_flat = [round(float(val), 5) for pair in verts for val in pair]
    return verts_flat, valid_tris, bone_indices_flat, bone_weights_flat


def save_skeleton_debug(sprite_abs: Path, bones: list[dict], verts_flat: list[float], indices: list[int], out_jpg: Path):
    im = Image.open(sprite_abs).convert("RGBA")
    bg = Image.new("RGBA", im.size, (18, 24, 36, 255))
    comp = Image.alpha_composite(bg, im).convert("RGB")
    w, h = comp.size
    draw = ImageDraw.Draw(comp)

    # Subtle mesh wireframe
    for i in range(0, len(indices), 3):
        i0, i1, i2 = indices[i], indices[i + 1], indices[i + 2]
        p0 = (verts_flat[i0 * 2] * w, verts_flat[i0 * 2 + 1] * h)
        p1 = (verts_flat[i1 * 2] * w, verts_flat[i1 * 2 + 1] * h)
        p2 = (verts_flat[i2 * 2] * w, verts_flat[i2 * 2 + 1] * h)
        draw.line([p0, p1, p2, p0], fill=(56, 189, 248), width=1)

    # Bright anatomical bone hierarchy
    colors = {
        "root": (250, 204, 21),
        "spine": (251, 146, 60),
        "chest": (52, 211, 153),
        "head": (244, 114, 182),
        "arm_l": (96, 165, 250),
        "forearm_l": (147, 197, 253),
        "arm_r": (167, 139, 250),
        "forearm_r": (216, 180, 254),
    }
    for b in bones:
        c = colors.get(b["name"], (255, 255, 255))
        x0, y0 = b["x"] * w, b["y"] * h
        x1, y1 = b["tx"] * w, b["ty"] * h
        draw.line([(x0, y0), (x1, y1)], fill=c, width=5)
        draw.ellipse([x0 - 7, y0 - 7, x0 + 7, y0 + 7], fill=c, outline=(10, 14, 24), width=2)
        draw.ellipse([x1 - 5, y1 - 5, x1 + 5, y1 + 5], fill=(255, 255, 255), outline=c, width=2)
        draw.text((x0 + 9, y0 - 6), b["name"], fill=c)

    out_jpg.parent.mkdir(parents=True, exist_ok=True)
    comp.save(out_jpg, "JPEG", quality=90)


def build_mesh_rig_for_sprite(
    sprite_abs: Path,
    full_body: bool = False,
    neck_pivot_hint: tuple[float, float] | None = None,
    force: bool = False,
) -> dict:
    t0 = time.time()
    rel_from_public = sprite_abs.resolve().relative_to((ROOT / "public").resolve()).as_posix()
    name = sprite_abs.stem
    out_dir = sprite_abs.parent / "v7_rig" / name
    out_dir.mkdir(parents=True, exist_ok=True)
    mesh_path = out_dir / "mesh_rig.json"
    debug_path = out_dir / "skeleton_debug.jpg"
    rel_mesh = mesh_path.resolve().relative_to((ROOT / "public").resolve()).as_posix()

    if not force and mesh_path.exists():
        return {"spriteKey": rel_from_public, "meshRig": rel_mesh, "cached": True, "elapsedMs": 0}

    im = Image.open(sprite_abs).convert("RGBA")
    arr = np.asarray(im, dtype=np.uint8)
    h, w = arr.shape[:2]
    alpha = arr[..., 3]

    bones = detect_anime_skeleton(alpha, full_body=full_body, neck_pivot_hint=neck_pivot_hint)
    verts_flat, indices, bone_indices, bone_weights = build_triangulated_mesh_and_weights(
        alpha, bones, full_body=full_body
    )

    payload = {
        "version": "14.0",
        "name": name,
        "width": w,
        "height": h,
        "spriteCrop": "full_body" if full_body else "waist_up",
        "vertexCount": len(verts_flat) // 2,
        "triangleCount": len(indices) // 3,
        "bones": bones,
        "vertices": verts_flat,
        "indices": indices,
        "boneIndices": bone_indices,
        "boneWeights": bone_weights,
    }
    mesh_path.write_text(json.dumps(payload), encoding="utf-8")
    save_skeleton_debug(sprite_abs, bones, verts_flat, indices, debug_path)

    elapsed_ms = int(round((time.time() - t0) * 1000))
    return {
        "spriteKey": rel_from_public,
        "meshRig": rel_mesh,
        "triangles": payload["triangleCount"],
        "vertices": payload["vertexCount"],
        "cached": False,
        "elapsedMs": elapsed_ms,
    }


def merge_mesh_rigs_into_manifest(updates: list[dict]):
    content = TS_MANIFEST_PATH.read_text(encoding="utf-8")
    m = re.search(r"export const V7_SPRITE_RIGS: Record<string, V7SpriteRigEntry> = (\{[\s\S]*?\n\});", content)
    if not m:
        raise RuntimeError("Could not parse V7_SPRITE_RIGS")
    manifest = json.loads(m.group(1))
    n = 0
    for item in updates:
        key = item["spriteKey"]
        if key in manifest:
            manifest[key]["parts"]["meshRig"] = item["meshRig"]
            n += 1
    new_content = content[: m.start(1)] + json.dumps(manifest, indent=2) + content[m.end(1) :]
    TS_MANIFEST_PATH.write_text(new_content, encoding="utf-8")
    print(f"MERGED_MESH_RIGS: updated {n} rigs in {TS_MANIFEST_PATH}")


def main():
    parser = argparse.ArgumentParser(description="SakugaForge v14.0 SakugaMotion™ 2D Skeletal Mesh Auto-Rigger")
    parser.add_argument("--sprite", type=Path, help="Single transparent PNG sprite under public/")
    parser.add_argument("--full-body", action="store_true", help="Use full-body head-to-shoes skeleton proportions")
    parser.add_argument("--all-manifest", action="store_true", help="Build skeletal mesh rigs for ALL rigs in v7RigManifest.ts")
    parser.add_argument("--merge-manifest", action="store_true", help="Non-destructively attach parts.meshRig in v7RigManifest.ts")
    parser.add_argument("--force", action="store_true", help="Force rebuild ignoring existing mesh_rig.json")
    args = parser.parse_args()

    results = []
    if args.all_manifest:
        content = TS_MANIFEST_PATH.read_text(encoding="utf-8")
        m = re.search(r"export const V7_SPRITE_RIGS: Record<string, V7SpriteRigEntry> = (\{[\s\S]*?\n\});", content)
        manifest = json.loads(m.group(1))
        for rel_key, entry in manifest.items():
            p = ROOT / "public" / rel_key
            if not p.exists():
                continue
            np_hint = (entry["neckPivot"]["x"], entry["neckPivot"]["y"]) if entry.get("neckPivot") else None
            is_fb = entry.get("spriteCrop") == "full_body"
            res = build_mesh_rig_for_sprite(p, full_body=is_fb, neck_pivot_hint=np_hint, force=args.force)
            results.append(res)
            tag = "CACHED" if res["cached"] else f"BUILT ({res['elapsedMs']}ms | {res.get('triangles')} tris)"
            print(f"MESH_RIG [{tag}]: {rel_key} -> {res['meshRig']}")
        merge_mesh_rigs_into_manifest(results)
    elif args.sprite:
        res = build_mesh_rig_for_sprite(args.sprite.resolve(), full_body=args.full_body, force=args.force)
        results.append(res)
        print(f"MESH_RIG: {res}")
        if args.merge_manifest:
            merge_mesh_rigs_into_manifest(results)
    else:
        parser.print_help()
        raise SystemExit(1)


if __name__ == "__main__":
    main()
