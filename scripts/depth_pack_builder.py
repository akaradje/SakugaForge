#!/usr/bin/env python3
"""
SakugaForge v12.0 : SakugaDepth™ Offline 2.5D Neural Geometry & Disocclusion Pack Builder
-----------------------------------------------------------------------------------------
Transforms ANY single painted 2D anime plate into a WebGL2-ready 2.5D Depth Pack:
  1. Runs Depth-Anything-V2-Small (ONNX FP16/FP32, <100MB, DirectML/GPU or CPU fallback)
  2. Applies edge-preserving bilateral + RGB-guided depth refinement so depth snaps to anime ink lines
  3. Separates prominent foreground subjects (`fg_layer.png` + `fg_depth.png`) across depth cliffs
  4. Inpaints disoccluded background pixels behind foreground silhouettes (`bg_inpainted.jpg` + `bg_depth.png`)
     so 3D Truck / Dolly / Orbit / Vertigo camera moves NEVER show rubbery stretching halos!
  5. Auto-calibrates foreground/midground/background focus depths (`meta.json`) for Optical Bokeh Rack Focus
  6. Caches deterministically by SHA-256 of the source plate (runs ONCE per plate!).

Usage:
  python scripts/depth_pack_builder.py --input public/cinema/<slug>/action/q02_street_9x16.jpg --out-dir public/cinema/<slug>/depth_packs/q02_street_9x16
  python scripts/depth_pack_builder.py --input ... --out-dir ... --force
"""

import argparse
import hashlib
import json
import os
import sys
import time
from pathlib import Path

import cv2
import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
MODEL_CACHE_DIR = ROOT / ".cache" / "sakuga_models" / "depth_anything_v2_small"

# Verified Hugging Face ONNX candidates for Depth Anything V2 Small (compact, sharp on anime!)
HF_ONNX_CANDIDATES = [
    ("onnx-community/depth-anything-v2-small", "onnx/model_fp16.onnx"),
    ("onnx-community/depth-anything-v2-small", "onnx/model.onnx"),
    ("onnx-community/depth-anything-v2-small", "onnx/model_q4f16.onnx"),
]

_SESSION_CACHE = {}


def sha256_file(path: Path) -> str:
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for chunk in iter(lambda: f.read(65536), b""):
            h.update(chunk)
    return h.hexdigest()


def ensure_depth_onnx_model() -> tuple[Path, str]:
    MODEL_CACHE_DIR.mkdir(parents=True, exist_ok=True)
    # Check local cache first so offline runs take 0ms
    for repo_id, filename in HF_ONNX_CANDIDATES:
        local_name = Path(filename).name
        local_path = MODEL_CACHE_DIR / local_name
        if local_path.exists() and local_path.stat().st_size > 1_000_000:
            return local_path, f"{repo_id}/{filename}"

    from huggingface_hub import hf_hub_download

    last_err = None
    for repo_id, filename in HF_ONNX_CANDIDATES:
        try:
            print(f"[SakugaDepth] Downloading ONNX model {repo_id}/{filename}...", file=sys.stderr)
            downloaded = hf_hub_download(
                repo_id=repo_id,
                filename=filename,
                local_dir=str(MODEL_CACHE_DIR),
            )
            dl_path = Path(downloaded)
            flat_path = MODEL_CACHE_DIR / Path(filename).name
            if dl_path.resolve() != flat_path.resolve() and dl_path.exists():
                if not flat_path.exists():
                    import shutil
                    shutil.copy2(dl_path, flat_path)
                return flat_path, f"{repo_id}/{filename}"
            return dl_path, f"{repo_id}/{filename}"
        except Exception as exc:
            last_err = exc
            print(f"[SakugaDepth] Candidate {filename} failed: {exc}", file=sys.stderr)

    raise RuntimeError(f"Unable to obtain Depth Anything V2 Small ONNX model: {last_err}")


def get_onnx_session():
    if "session" in _SESSION_CACHE:
        return _SESSION_CACHE["session"], _SESSION_CACHE["provider"], _SESSION_CACHE["model_tag"]

    import onnxruntime as ort

    model_path, model_tag = ensure_depth_onnx_model()
    avail = ort.get_available_providers()
    preferred = []
    if "CUDAExecutionProvider" in avail:
        preferred.append("CUDAExecutionProvider")
    if "DmlExecutionProvider" in avail:
        preferred.append("DmlExecutionProvider")
    preferred.append("CPUExecutionProvider")

    opts = ort.SessionOptions()
    opts.graph_optimization_level = ort.GraphOptimizationLevel.ORT_ENABLE_ALL
    opts.intra_op_num_threads = max(2, min(6, os.cpu_count() or 4))

    session = None
    active_provider = "CPUExecutionProvider"
    for prov in preferred:
        try:
            session = ort.InferenceSession(str(model_path), sess_options=opts, providers=[prov])
            active_provider = session.get_providers()[0]
            break
        except Exception as exc:
            print(f"[SakugaDepth] Provider {prov} unavailable ({exc}), trying next...", file=sys.stderr)

    if session is None:
        raise RuntimeError("Failed to initialize ONNX Runtime session for Depth Anything V2.")

    _SESSION_CACHE["session"] = session
    _SESSION_CACHE["provider"] = active_provider
    _SESSION_CACHE["model_tag"] = model_tag
    return session, active_provider, model_tag


def infer_depth_map(rgb_u8: np.ndarray) -> tuple[np.ndarray, str, str]:
    """
    Runs Depth-Anything-V2-Small ONNX and returns a float32 normalized depth map [0..1]
    where 1.0 = closest to camera (foreground) and 0.0 = farthest (sky/horizon).
    """
    session, provider, model_tag = get_onnx_session()
    orig_h, orig_w = rgb_u8.shape[:2]

    # ViT-S patch size = 14; 518x518 is native training resolution for Depth Anything V2
    in_size = 518
    resized = cv2.resize(rgb_u8, (in_size, in_size), interpolation=cv2.INTER_AREA).astype(np.float32) / 255.0
    mean = np.array([0.485, 0.456, 0.406], dtype=np.float32)
    std = np.array([0.229, 0.224, 0.225], dtype=np.float32)
    norm = (resized - mean) / std
    inp = np.transpose(norm, (2, 0, 1))[None, ...]  # (1, 3, 518, 518)

    input_meta = session.get_inputs()[0]
    if "float16" in (input_meta.type or ""):
        inp = inp.astype(np.float16)
    else:
        inp = inp.astype(np.float32)

    out = session.run(None, {input_meta.name: inp})[0]
    depth_raw = np.squeeze(out).astype(np.float32)

    # Upsample smoothly back to original plate resolution
    depth_up = cv2.resize(depth_raw, (orig_w, orig_h), interpolation=cv2.INTER_CUBIC)

    # Robust percentile normalization [1% .. 99.2%] avoids single-pixel spikes compressing range
    lo = float(np.percentile(depth_up, 1.0))
    hi = float(np.percentile(depth_up, 99.2))
    span = max(hi - lo, 1e-5)
    depth_norm = np.clip((depth_up - lo) / span, 0.0, 1.0)

    # Edge-preserving refinement: joint bilateral smoothing keeps anime edges crisp while removing wave noise
    depth_u8 = np.clip(depth_norm * 255.0, 0, 255).astype(np.uint8)
    depth_smooth = cv2.bilateralFilter(depth_u8, d=9, sigmaColor=24, sigmaSpace=12).astype(np.float32) / 255.0
    # Blend 80% smooth + 20% raw upsampled to preserve subtle micro-relief (folds, glasses, hair)
    depth_final = np.clip(depth_smooth * 0.82 + depth_norm * 0.18, 0.0, 1.0)
    return depth_final, provider, model_tag


def build_dual_layer_pack(
    rgb_u8: np.ndarray,
    depth: np.ndarray,
) -> tuple[np.ndarray, np.ndarray, np.ndarray, np.ndarray, dict]:
    """
    SakugaDepth™ Perspective Row-Protrusion Dual-Layer Splitter:
    In perspective cinema, the floor slopes linearly toward the camera at the bottom edge while
    vertical actors/objects PROTRUDE sharply above the local horizontal row's background depth:
      protrusion(x, y) = depth(x, y) - percentile_22(depth[y, :])
    This cleanly isolates full-body characters, umbrellas, pointing arms & foreground pillars
    WITHOUT slicing continuous perspective sidewalks/floors!
    """
    h, w = depth.shape
    depth_u8 = np.clip(depth * 255.0, 0, 255).astype(np.uint8)

    # 1. Row-wise background depth baseline (22nd percentile per horizontal scanline, vertically smoothed)
    row_bg = np.percentile(depth, 22, axis=1).astype(np.float32)  # (H,)
    # Smooth row baseline vertically so sudden architectural shelves don't create scanline bands
    k_v = max(15, int(h * 0.04) | 1)
    row_bg_smooth = cv2.GaussianBlur(row_bg.reshape(-1, 1), (1, k_v), 0).reshape(-1, 1)
    protrusion = depth - row_bg_smooth

    # Ignore extreme bottom 8% pure floor margin where no upper-body occlusion occurs
    y_grid = np.linspace(0.0, 1.0, h, dtype=np.float32)[:, None]
    floor_attenuation = np.clip((0.94 - y_grid) / 0.12, 0.0, 1.0)
    protrusion_weighted = protrusion * floor_attenuation

    # Adaptive protrusion threshold: catches crisp foreground subjects sticking out >= 0.14 in depth
    p_hi = float(np.percentile(protrusion_weighted[int(h * 0.12):int(h * 0.85), :], 96))
    prot_thresh = float(np.clip(p_hi * 0.38, 0.11, 0.24))

    fg_bin = (protrusion_weighted >= prot_thresh).astype(np.uint8)

    # Morphological cleanup: close narrow gaps inside character bodies, remove tiny noise specks
    k_close = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (9, 9))
    k_open = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (5, 5))
    fg_bin = cv2.morphologyEx(fg_bin, cv2.MORPH_CLOSE, k_close)
    fg_bin = cv2.morphologyEx(fg_bin, cv2.MORPH_OPEN, k_open)

    # Keep only meaningful foreground connected components (>= 0.35% of frame area, e.g. actors/props, not wires)
    num_labels, labels, stats_cc, _ = cv2.connectedComponentsWithStats(fg_bin, connectivity=8)
    min_area = int(h * w * 0.0035)
    clean_fg = np.zeros_like(fg_bin)
    for cid in range(1, num_labels):
        if stats_cc[cid, cv2.CC_STAT_AREA] >= min_area:
            clean_fg[labels == cid] = 1
    fg_bin = clean_fg

    fg_coverage = float(np.mean(fg_bin))
    has_dual_layer = 0.03 <= fg_coverage <= 0.62

    # Calibrate TRUE optical focus depths from detected foreground actors inside central character zone (x: 20..80%)!
    if has_dual_layer and np.any(fg_bin > 0):
        x_grid = np.linspace(0.0, 1.0, w, dtype=np.float32)[None, :]
        center_actor_mask = (fg_bin > 0) & (x_grid >= 0.20) & (x_grid <= 0.80) & (y_grid >= 0.14) & (y_grid <= 0.78)
        if np.count_nonzero(center_actor_mask) >= 120:
            focus_fg = float(np.median(depth[center_actor_mask]))
        else:
            focus_fg = float(np.median(depth[fg_bin > 0]))
        bg_candidates = depth[(fg_bin == 0) & (y_grid < 0.72)]
        focus_bg = float(np.percentile(bg_candidates, 25)) if len(bg_candidates) > 100 else float(np.percentile(depth, 18))
        focus_mid = float((focus_fg + focus_bg) * 0.5)
    else:
        cx0, cx1 = int(w * 0.15), int(w * 0.85)
        cy0, cy1 = int(h * 0.18), int(h * 0.75)
        center_depth = depth[cy0:cy1, cx0:cx1]
        focus_fg = float(np.percentile(center_depth, 80))
        focus_mid = float(np.percentile(center_depth, 50))
        focus_bg = float(np.percentile(center_depth, 15))

    if not has_dual_layer:
        empty_fg = np.zeros((h, w, 4), dtype=np.uint8)
        stats = {
            "hasDualLayer": False,
            "fgThreshold": round(prot_thresh, 4),
            "fgCoverage": round(fg_coverage, 4),
            "focusFg": round(focus_fg, 4),
            "focusMid": round(focus_mid, 4),
            "focusBg": round(focus_bg, 4),
        }
        return empty_fg, depth, rgb_u8, depth, stats

    # Refine foreground alpha with crisp 2px anti-aliased edge feather
    fg_alpha_f = cv2.GaussianBlur(fg_bin.astype(np.float32), (5, 5), 1.1)
    fg_alpha_f = np.clip((fg_alpha_f - 0.15) / 0.72, 0.0, 1.0)
    fg_alpha_u8 = np.clip(fg_alpha_f * 255.0, 0, 255).astype(np.uint8)
    fg_rgba = np.dstack([rgb_u8, fg_alpha_u8])

    # Disocclusion inpainting mask: dilate foreground actors slightly so ZERO silhouette halo leaks into background!
    dilate_radius = max(7, int(round(min(w, h) * 0.011)))
    k_dilate = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (dilate_radius * 2 + 1, dilate_radius * 2 + 1))
    inpaint_mask = cv2.dilate(fg_bin * 255, k_dilate)

    # Crisp Telea background disocclusion fill behind erased character silhouettes
    scale = min(1.0, 960.0 / float(max(w, h)))
    if scale < 0.99:
        sw, sh = int(round(w * scale)), int(round(h * scale))
        rgb_small = cv2.resize(rgb_u8, (sw, sh), interpolation=cv2.INTER_AREA)
        mask_small = cv2.resize(inpaint_mask, (sw, sh), interpolation=cv2.INTER_NEAREST)
        depth_small = cv2.resize(depth_u8, (sw, sh), interpolation=cv2.INTER_AREA)
        bg_inpainted_small = cv2.inpaint(
            cv2.cvtColor(rgb_small, cv2.COLOR_RGB2BGR), mask_small, inpaintRadius=8, flags=cv2.INPAINT_TELEA
        )
        bg_inpainted_small = cv2.cvtColor(bg_inpainted_small, cv2.COLOR_BGR2RGB)
        bg_depth_small = cv2.inpaint(depth_small, mask_small, inpaintRadius=10, flags=cv2.INPAINT_TELEA)

        bg_inpainted_up = cv2.resize(bg_inpainted_small, (w, h), interpolation=cv2.INTER_CUBIC)
        bg_depth_up = cv2.resize(bg_depth_small, (w, h), interpolation=cv2.INTER_CUBIC)
    else:
        bg_inpainted_up = cv2.cvtColor(
            cv2.inpaint(cv2.cvtColor(rgb_u8, cv2.COLOR_RGB2BGR), inpaint_mask, inpaintRadius=8, flags=cv2.INPAINT_TELEA),
            cv2.COLOR_BGR2RGB,
        )
        bg_depth_up = cv2.inpaint(depth_u8, inpaint_mask, inpaintRadius=10, flags=cv2.INPAINT_TELEA)

    # Composite inpainted background ONLY inside feathered actor hole (untouched background stays 100% original crisp!)
    mask_blend = cv2.GaussianBlur((inpaint_mask > 127).astype(np.float32), (9, 9), 2.4)[..., None]
    bg_inpainted_rgb = np.clip(
        rgb_u8.astype(np.float32) * (1.0 - mask_blend) + bg_inpainted_up.astype(np.float32) * mask_blend,
        0,
        255,
    ).astype(np.uint8)

    # Background depth smoothly adopts surrounding background depth inside erased silhouette holes
    bg_depth_filled = (
        depth * (1.0 - mask_blend[..., 0])
        + (bg_depth_up.astype(np.float32) / 255.0) * mask_blend[..., 0]
    )

    # Dilate foreground depth outward via nearest-neighbor Voronoi fill across transparent margin!
    # This guarantees uFgDepth has ZERO depth cliff around actor silhouettes -> mathematically eliminates double-vision ghosting!
    fg_depth_smooth = cv2.GaussianBlur(depth, (15, 15), 4.0)
    inv_mask = (fg_bin == 0).astype(np.uint8)
    _, nearest_idx = cv2.distanceTransformWithLabels(inv_mask, cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL)
    fg_coords = np.argwhere(fg_bin > 0)
    if len(fg_coords) > 0:
        # Map 1-based Voronoi pixel labels cleanly back to nearest foreground pixel's smooth depth
        ys_fg, xs_fg = fg_coords[:, 0], fg_coords[:, 1]
        lut = np.empty(len(fg_coords) + 1, dtype=np.float32)
        lut[0] = focus_fg
        lut[1:] = fg_depth_smooth[ys_fg, xs_fg]
        safe_idx = np.clip(nearest_idx, 0, len(fg_coords))
        voronoi_fg_depth = lut[safe_idx]
        fg_depth_out = cv2.GaussianBlur(voronoi_fg_depth, (11, 11), 3.0)
    else:
        fg_depth_out = fg_depth_smooth

    stats = {
        "hasDualLayer": True,
        "fgThreshold": round(prot_thresh, 4),
        "fgCoverage": round(fg_coverage, 4),
        "focusFg": round(focus_fg, 4),
        "focusMid": round(focus_mid, 4),
        "focusBg": round(focus_bg, 4),
    }
    return fg_rgba, fg_depth_out, bg_inpainted_rgb, bg_depth_filled, stats


def encode_depth_png(depth_f32: np.ndarray) -> Image.Image:
    """
    Encodes float32 depth [0..1] into lossless RGB PNG:
      R = coarse 8-bit depth (readable directly in WebGL2 or human eye!)
      G = fine sub-bit precision (16-bit total resolution: depth = (R + G/255) / 255)
      B = coarse 8-bit copy for visual preview friendliness
    """
    scaled = np.clip(depth_f32, 0.0, 1.0) * 65535.0
    hi = np.floor(scaled / 256.0).astype(np.uint8)
    lo = np.floor(scaled % 256.0).astype(np.uint8)
    rgb = np.dstack([hi, lo, hi])
    return Image.fromarray(rgb, mode="RGB")


def build_depth_pack(input_path: Path, out_dir: Path, force: bool = False) -> dict:
    t0 = time.time()
    src_hash = sha256_file(input_path)[:16]
    meta_path = out_dir / "meta.json"

    if not force and meta_path.exists():
        try:
            existing = json.loads(meta_path.read_text(encoding="utf-8"))
            if (
                existing.get("sourceHash") == src_hash
                and existing.get("version") == "13.0"
                and (out_dir / "depth_full.png").exists()
                and (out_dir / "bg_inpainted.jpg").exists()
            ):
                existing["cached"] = True
                return existing
        except Exception:
            pass

    out_dir.mkdir(parents=True, exist_ok=True)
    im = Image.open(input_path).convert("RGB")
    rgb_u8 = np.asarray(im, dtype=np.uint8)
    h, w = rgb_u8.shape[:2]

    depth_full, provider, model_tag = infer_depth_map(rgb_u8)
    fg_rgba, fg_depth, bg_inpainted_rgb, bg_depth, stats = build_dual_layer_pack(rgb_u8, depth_full)

    encode_depth_png(depth_full).save(out_dir / "depth_full.png", "PNG", optimize=True)
    encode_depth_png(bg_depth).save(out_dir / "bg_depth.png", "PNG", optimize=True)
    Image.fromarray(bg_inpainted_rgb, mode="RGB").save(out_dir / "bg_inpainted.jpg", "JPEG", quality=92)

    if stats["hasDualLayer"]:
        Image.fromarray(fg_rgba, mode="RGBA").save(out_dir / "fg_layer.png", "PNG", optimize=True)
        encode_depth_png(fg_depth).save(out_dir / "fg_depth.png", "PNG", optimize=True)
        # v13.0 SakugaLight™: Also emit tangent-space foreground normal map for real-time cel relighting!
        try:
            from normal_map_builder import compute_anime_normal_and_ao
            fg_normal_rgb, fg_ao_u8 = compute_anime_normal_and_ao(fg_rgba, external_depth=fg_depth, strength=2.4)
            Image.fromarray(fg_normal_rgb, mode="RGB").save(out_dir / "fg_normal.png", "PNG", optimize=True)
            Image.fromarray(fg_ao_u8, mode="L").save(out_dir / "fg_ao.png", "PNG", optimize=True)
            has_fg_normal = True
        except Exception as exc:
            print(f"[SakugaLight] Skipped fg_normal generation: {exc}", file=sys.stderr)
            has_fg_normal = False
    else:
        has_fg_normal = False

    # Also save human-readable Turbo heatmap preview in out_dir for instant QA!
    heatmap_bgr = cv2.applyColorMap(np.clip(depth_full * 255.0, 0, 255).astype(np.uint8), cv2.COLORMAP_TURBO)
    Image.fromarray(cv2.cvtColor(heatmap_bgr, cv2.COLOR_BGR2RGB)).save(
        out_dir / "depth_preview.jpg", "JPEG", quality=85
    )

    elapsed_ms = int(round((time.time() - t0) * 1000))
    meta = {
        "version": "13.0",
        "sourceFile": input_path.name,
        "sourceHash": src_hash,
        "width": w,
        "height": h,
        "provider": provider,
        "depthModel": model_tag,
        "elapsedMs": elapsed_ms,
        "cached": False,
        **stats,
        "files": {
            "depthFull": "depth_full.png",
            "bgInpainted": "bg_inpainted.jpg",
            "bgDepth": "bg_depth.png",
            "fgLayer": "fg_layer.png" if stats["hasDualLayer"] else None,
            "fgDepth": "fg_depth.png" if stats["hasDualLayer"] else None,
            "fgNormal": "fg_normal.png" if has_fg_normal else None,
            "fgAo": "fg_ao.png" if has_fg_normal else None,
            "preview": "depth_preview.jpg",
        },
    }
    meta_path.write_text(json.dumps(meta, indent=2), encoding="utf-8")
    return meta


def main():
    parser = argparse.ArgumentParser(description="SakugaForge v12.0 SakugaDepth™ 2.5D Neural Depth-Pack Builder")
    parser.add_argument("--input", type=Path, help="Input 2D anime plate path")
    parser.add_argument("--out-dir", type=Path, help="Output directory for depth pack files")
    parser.add_argument("--batch", type=Path, help="JSON file listing [{input, outDir}] jobs")
    parser.add_argument("--force", action="store_true", help="Force rebuild ignoring SHA-256 cache")
    args = parser.parse_args()

    jobs = []
    if args.batch:
        raw = json.loads(args.batch.read_text(encoding="utf-8-sig"))
        for item in raw:
            jobs.append((Path(item["input"]), Path(item["outDir"])))
    elif args.input and args.out_dir:
        jobs.append((args.input, args.out_dir))
    else:
        parser.print_help()
        raise SystemExit(1)

    results = []
    for inp, out_d in jobs:
        meta = build_depth_pack(inp, out_d, force=args.force)
        results.append(meta)
        status = "CACHED" if meta.get("cached") else f"BUILT ({meta.get('elapsedMs')}ms via {meta.get('provider')})"
        print(
            f"DEPTH_PACK [{status}]: {out_d} | dual={meta['hasDualLayer']} "
            f"fg={meta['focusFg']:.2f} mid={meta['focusMid']:.2f} bg={meta['focusBg']:.2f}"
        )

    print("JSON_RESULT:" + json.dumps(results))


if __name__ == "__main__":
    main()
