#!/usr/bin/env python3
"""
SakugaForge v17.0 : SakugaAlive™ Neural-Geometric In-Scene Face & Living Motion Rig Builder
-------------------------------------------------------------------------------------------
Automatically detects character faces inside ANY painted 2D/2.5D anime cinema plate (9:16 or 16:9)
using MediaPipe 478-Point FaceLandmarker (with multi-scale CLAHE anime enhancement) and exports
sub-pixel anatomical landmarks (`alive_rig.json`) + visual QA proof (`alive_debug.jpg`) directly
into each plate's SakugaDepth pack directory.

Drives real-time WebGL2 GPU shader acting inside `SakugaDepthCanvas.tsx`:
  1. Audio-Driven Jaw Drop & 6-Viseme Lip-Sync Warp + Painterly Shaded Oral Cavity (zero sticker feel!)
  2. Organic Painted-Eyelid Blinking (warps real artist-painted upper eyelid & lashes downward!)
  3. Micro-Saccades, Eye Gaze Darts (`eyeDartTarget`) & Emotional Eyebrow Acting
  4. Prosody-Synced Head Micro-Nodding, Chest Breathing & Storm Hair/Coat Flutter

Usage:
  python scripts/alive_face_builder.py --input public/cinema/<slug>/frames/b06.png --out-dir public/cinema/<slug>/depth_packs/b06
  python scripts/alive_face_builder.py --episode episodes/locked-room-whistle-3am-ep1.json
"""

import argparse
import hashlib
import json
import math
import sys
import urllib.request
from pathlib import Path
from typing import Any

import cv2
import numpy as np

ROOT = Path(__file__).resolve().parent.parent
MODEL_DIR = ROOT / ".cache" / "sakuga_models" / "mediapipe"
MODEL_PATH = MODEL_DIR / "face_landmarker.task"
MODEL_URL = (
    "https://storage.googleapis.com/mediapipe-models/face_landmarker/"
    "face_landmarker/float16/1/face_landmarker.task"
)

# MediaPipe 478-landmark anatomical index sets
LEFT_EYE_OUTER = 33
LEFT_EYE_INNER = 133
LEFT_EYE_TOP = [159, 160, 158]
LEFT_EYE_BOT = [145, 144, 153]
LEFT_IRIS = [468, 469, 470, 471, 472]

RIGHT_EYE_INNER = 362
RIGHT_EYE_OUTER = 263
RIGHT_EYE_TOP = [386, 385, 387]
RIGHT_EYE_BOT = [374, 380, 373]
RIGHT_IRIS = [473, 474, 475, 476, 477]

MOUTH_LEFT = 61
MOUTH_RIGHT = 291
MOUTH_UPPER_OUTER = 0
MOUTH_UPPER_INNER = 13
MOUTH_LOWER_INNER = 14
MOUTH_LOWER_OUTER = 17

LEFT_BROW = [70, 63, 105, 66, 107]
RIGHT_BROW = [336, 296, 334, 293, 300]
FACE_TOP = 10
FACE_CHIN = 152
FACE_LEFT = 234
FACE_RIGHT = 454


def ensure_landmarker_model() -> Path:
    MODEL_DIR.mkdir(parents=True, exist_ok=True)
    if MODEL_PATH.exists() and MODEL_PATH.stat().st_size > 1_000_000:
        return MODEL_PATH
    print(f"[SakugaAlive] Downloading MediaPipe FaceLandmarker model -> {MODEL_PATH}...", file=sys.stderr)
    urllib.request.urlretrieve(MODEL_URL, str(MODEL_PATH))
    return MODEL_PATH


def sha256_file(path: Path) -> str:
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for chunk in iter(lambda: f.read(65536), b""):
            h.update(chunk)
    return h.hexdigest()


def sample_patch_rgb(img_rgb: np.ndarray, nx: float, ny: float, rad_px: int = 4) -> list[float]:
    h, w = img_rgb.shape[:2]
    cx = int(round(max(0, min(w - 1, nx * w))))
    cy = int(round(max(0, min(h - 1, ny * h))))
    x0, x1 = max(0, cx - rad_px), min(w, cx + rad_px + 1)
    y0, y1 = max(0, cy - rad_px), min(h, cy + rad_px + 1)
    patch = img_rgb[y0:y1, x0:x1]
    if patch.size == 0:
        return [0.45, 0.35, 0.30]
    med = np.median(patch.reshape(-1, 3), axis=0) / 255.0
    return [round(float(c), 4) for c in med]


def enhance_for_anime_detection(img_rgb: np.ndarray) -> np.ndarray:
    """Boosts shadow detail via CLAHE so dark storm/noir anime faces detect reliably."""
    lab = cv2.cvtColor(img_rgb, cv2.COLOR_RGB2LAB)
    l, a, b = cv2.split(lab)
    clahe = cv2.createCLAHE(clipLimit=2.4, tileGridSize=(8, 8))
    l2 = clahe.apply(l)
    merged = cv2.merge([l2, a, b])
    return cv2.cvtColor(merged, cv2.COLOR_LAB2RGB)


def extract_face_rig(lms: list[Any], img_rgb: np.ndarray, offset_x: float = 0.0, offset_y: float = 0.0, scale_x: float = 1.0, scale_y: float = 1.0) -> dict[str, Any]:
    def pt(idx: int) -> tuple[float, float]:
        lm = lms[idx]
        return (offset_x + float(lm.x) * scale_x, offset_y + float(lm.y) * scale_y)

    def avg_pt(indices: list[int]) -> tuple[float, float]:
        pts = [pt(i) for i in indices if i < len(lms)]
        return (
            sum(p[0] for p in pts) / max(1, len(pts)),
            sum(p[1] for p in pts) / max(1, len(pts)),
        )

    # Sample reliable face skin color from illuminated cheekbones/nose-bridge (NEVER hits black eyebrows or glasses!)
    def sample_clean_eyelid_skin(eye_cx: float, eye_cy: float, eye_rx: float, eye_ry: float, fallback_skin: list[float]) -> list[float]:
        candidates = [
            sample_patch_rgb(img_rgb, eye_cx, min(0.98, eye_cy + eye_ry * 2.2), rad_px=5),  # upper cheek right under eye
            sample_patch_rgb(img_rgb, eye_cx, max(0.02, eye_cy - eye_ry * 0.85), rad_px=3), # immediate upper lid margin
            fallback_skin,
        ]
        # Pick the warmest/brightest real skin patch so black eyebrows, bangs, or dark lashes NEVER contaminate eyelid tone!
        best = max(candidates, key=lambda c: 0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2])
        # Subtle recessed eyelid shading (0.91x of cheekbone brightness)
        return [round(max(0.14, min(0.95, ch * 0.91)), 4) for ch in best]

    # Sample baseline clean cheek/nose skin before building eyes
    p_nose = pt(4)
    cheek_l = sample_patch_rgb(img_rgb, pt(234)[0] * 0.35 + p_nose[0] * 0.65, p_nose[1], rad_px=6)
    cheek_r = sample_patch_rgb(img_rgb, pt(454)[0] * 0.35 + p_nose[0] * 0.65, p_nose[1], rad_px=6)
    base_face_skin = cheek_l if (cheek_l[0] + cheek_l[1] + cheek_l[2]) >= (cheek_r[0] + cheek_r[1] + cheek_r[2]) else cheek_r

    # Eye helper
    def build_eye(outer_i: int, inner_i: int, top_is: list[int], bot_is: list[int], iris_is: list[int]) -> dict[str, Any]:
        p_out = pt(outer_i)
        p_in = pt(inner_i)
        p_top = avg_pt(top_is)
        p_bot = avg_pt(bot_is)
        cx = 0.5 * (p_out[0] + p_in[0])
        cy = 0.5 * (p_top[1] + p_bot[1])
        # Normalized horizontal & vertical radii in UV space
        dx = p_in[0] - p_out[0]
        dy = p_in[1] - p_out[1]
        rx = max(0.008, 0.56 * math.hypot(dx, dy))
        ry = max(0.004, 0.62 * abs(p_bot[1] - p_top[1]))
        # Guard anime stylized tall eyes cleanly while keeping realistic lid travel
        ry = max(ry, rx * 0.24)
        tilt = math.atan2(dy, dx) if dx >= 0 else math.atan2(-dy, -dx)

        if len(lms) > max(iris_is):
            icx, icy = pt(iris_is[0])
            ir_pts = [pt(i) for i in iris_is[1:]]
            iris_r = sum(math.hypot(p[0] - icx, p[1] - icy) for p in ir_pts) / max(1, len(ir_pts))
        else:
            icx, icy, iris_r = cx, cy, min(rx * 0.45, ry * 0.85)

        # Clean luminous skin color harmonized with scene lighting (zero black-eyebrow bleed!)
        upper_lid_rgb = sample_clean_eyelid_skin(cx, cy, rx, ry, base_face_skin)
        # Crisp natural ink lash line tint
        lash_rgb = [round(c * 0.16, 4) for c in upper_lid_rgb]

        return {
            "cx": round(cx, 5),
            "cy": round(cy, 5),
            "rx": round(rx, 5),
            "ry": round(ry, 5),
            "tiltRad": round(tilt, 4),
            "irisCx": round(icx, 5),
            "irisCy": round(icy, 5),
            "irisR": round(max(0.003, iris_r), 5),
            "upperLidRgb": upper_lid_rgb,
            "lashRgb": lash_rgb,
        }

    left_eye = build_eye(LEFT_EYE_OUTER, LEFT_EYE_INNER, LEFT_EYE_TOP, LEFT_EYE_BOT, LEFT_IRIS)
    right_eye = build_eye(RIGHT_EYE_INNER, RIGHT_EYE_OUTER, RIGHT_EYE_TOP, RIGHT_EYE_BOT, RIGHT_IRIS)

    # Mouth geometry & artist-matched colors
    ml = pt(MOUTH_LEFT)
    mr = pt(MOUTH_RIGHT)
    mu_out = pt(MOUTH_UPPER_OUTER)
    mu_in = pt(MOUTH_UPPER_INNER)
    md_in = pt(MOUTH_LOWER_INNER)
    md_out = pt(MOUTH_LOWER_OUTER)

    mcx = 0.5 * (ml[0] + mr[0])
    mcy = 0.5 * (mu_in[1] + md_in[1])
    mdx = mr[0] - ml[0]
    mdy = mr[1] - ml[1]
    mrx = max(0.012, 0.52 * math.hypot(mdx, mdy))
    mry = max(0.006, 0.56 * abs(md_out[1] - mu_out[1]))
    mtilt = math.atan2(mdy, mdx) if mdx >= 0 else math.atan2(-mdy, -mdx)

    lip_rgb = sample_patch_rgb(img_rgb, mcx, md_out[1], rad_px=3)
    skin_rgb = sample_patch_rgb(img_rgb, mcx, min(0.99, md_out[1] + mry * 1.4), rad_px=5)
    # Natural shaded dark crimson-umber mouth interior harmonized with scene lighting!
    luma_ref = max(0.18, 0.299 * skin_rgb[0] + 0.587 * skin_rgb[1] + 0.114 * skin_rgb[2])
    cavity_rgb = [
        round(min(0.26, 0.16 * luma_ref + 0.045), 4),
        round(min(0.11, 0.055 * luma_ref + 0.015), 4),
        round(min(0.11, 0.06 * luma_ref + 0.018), 4),
    ]
    teeth_rgb = [
        round(min(0.92, 0.55 + 0.35 * luma_ref), 4),
        round(min(0.89, 0.52 + 0.33 * luma_ref), 4),
        round(min(0.85, 0.48 + 0.30 * luma_ref), 4),
    ]

    # Head oval & brow centers
    p_top = pt(FACE_TOP)
    p_chin = pt(FACE_CHIN)
    p_fl = pt(FACE_LEFT)
    p_fr = pt(FACE_RIGHT)
    hcx = 0.5 * (p_fl[0] + p_fr[0])
    hcy = 0.5 * (p_top[1] + p_chin[1])
    hrx = max(0.04, 0.62 * abs(p_fr[0] - p_fl[0]))
    hry = max(0.05, 0.66 * abs(p_chin[1] - p_top[1]))
    lb_cx, lb_cy = avg_pt(LEFT_BROW)
    rb_cx, rb_cy = avg_pt(RIGHT_BROW)

    return {
        "score": round(hrx * hry * 100.0, 3),
        "head": {
            "cx": round(hcx, 5),
            "cy": round(hcy, 5),
            "rx": round(hrx, 5),
            "ry": round(hry, 5),
            "chinY": round(p_chin[1], 5),
            "neckY": round(min(0.98, p_chin[1] + hry * 0.42), 5),
        },
        "leftEye": left_eye,
        "rightEye": right_eye,
        "mouth": {
            "cx": round(mcx, 5),
            "cy": round(mcy, 5),
            "rx": round(mrx, 5),
            "ry": round(mry, 5),
            "tiltRad": round(mtilt, 4),
            "lipRgb": lip_rgb,
            "skinRgb": skin_rgb,
            "cavityRgb": cavity_rgb,
            "teethRgb": teeth_rgb,
        },
        "brows": {
            "leftCx": round(lb_cx, 5),
            "leftCy": round(lb_cy, 5),
            "rightCx": round(rb_cx, 5),
            "rightCy": round(rb_cy, 5),
        },
    }


def is_anatomically_valid(rig: dict[str, Any]) -> bool:
    hd = rig["head"]
    le = rig["leftEye"]
    re = rig["rightEye"]
    m = rig["mouth"]
    # Reject tiny hallucinations or clamped-minimum eye blobs (e.g. door bolts / architectural hardware)
    if hd["rx"] < 0.024 or hd["ry"] < 0.019:
        return False
    if le["rx"] <= 0.0085 or re["rx"] <= 0.0085 or le["ry"] <= 0.0045 or re["ry"] <= 0.0045:
        return False
    if hd["rx"] > 0.65 or hd["ry"] > 0.65:
        return False
    # Eyes must sit horizontally separated and above the mouth
    eye_dist = abs(re["cx"] - le["cx"])
    if eye_dist < hd["rx"] * 0.25:
        return False
    avg_eye_y = 0.5 * (le["cy"] + re["cy"])
    if m["cy"] <= avg_eye_y + hd["ry"] * 0.14:
        return False
    # Mouth width shouldn't exceed head width
    if m["rx"] > hd["rx"] * 0.72:
        return False
    return True


def detect_faces_multiscale(img_rgb: np.ndarray, landmarker: Any) -> list[dict[str, Any]]:
    import mediapipe as mp

    h, w = img_rgb.shape[:2]
    enhanced = enhance_for_anime_detection(img_rgb)
    # Gamma-lifted variant helps backlit storm silhouettes (e.g. Aswin in front of lightning window)
    lut = np.array([min(255, int(((i / 255.0) ** 0.72) * 255.0)) for i in range(256)], dtype=np.uint8)
    gamma_lifted = cv2.LUT(enhanced, lut)
    detected: list[dict[str, Any]] = []

    def run_on_crop(
        crop_rgb: np.ndarray,
        ox: float,
        oy: float,
        sx: float,
        sy: float,
        source_priority: int,
        upscale: float = 1.0,
    ):
        work = crop_rgb
        if upscale > 1.05:
            ch, cw = crop_rgb.shape[:2]
            work = cv2.resize(
                crop_rgb,
                (int(cw * upscale), int(ch * upscale)),
                interpolation=cv2.INTER_CUBIC,
            )
        mp_img = mp.Image(image_format=mp.ImageFormat.SRGB, data=np.ascontiguousarray(work))
        res = landmarker.detect(mp_img)
        if not res.face_landmarks:
            return
        for lms in res.face_landmarks:
            rig = extract_face_rig(lms, img_rgb, ox, oy, sx, sy)
            if not is_anatomically_valid(rig):
                continue
            # Reject detections whose mouth/chin got clipped by the tile bottom edge
            if oy + sy < 0.99 and rig["head"]["chinY"] > (oy + sy) - 0.015:
                continue
            rig["_prio"] = source_priority
            hcx, hcy = rig["head"]["cx"], rig["head"]["cy"]
            hr = max(rig["head"]["rx"], rig["head"]["ry"])
            dup_idx = -1
            for i, existing in enumerate(detected):
                er = max(existing["head"]["rx"], existing["head"]["ry"])
                dist = math.hypot(existing["head"]["cx"] - hcx, existing["head"]["cy"] - hcy)
                # Radius-aware deduplication so giant close-up faces never double-detect across crops!
                if dist < max(0.075, 0.75 * max(hr, er)):
                    dup_idx = i
                    break
            if dup_idx >= 0:
                # Prefer full-frame (higher priority) over partial tile crops
                if source_priority > detected[dup_idx].get("_prio", 0):
                    detected[dup_idx] = rig
            else:
                detected.append(rig)

    # Pass 1: Full image (original + shadow-enhanced + backlit-gamma) — highest unclipped priority!
    run_on_crop(img_rgb, 0.0, 0.0, 1.0, 1.0, source_priority=3)
    run_on_crop(enhanced, 0.0, 0.0, 1.0, 1.0, source_priority=3)
    run_on_crop(gamma_lifted, 0.0, 0.0, 1.0, 1.0, source_priority=2)

    # If a giant hero close-up already dominates the frame (score > 4.5), skip zoomed sub-tiles
    # to avoid partial chin-clipped duplicates on macro close-ups.
    has_macro_closeup = any(f["score"] > 4.5 for f in detected)
    if not has_macro_closeup:
        # Pass 2: Medium portrait regions
        tiles = [
            (0.0, 0.0, 1.0, 0.65),
            (0.0, 0.15, 0.65, 0.65),
            (0.35, 0.15, 0.65, 0.65),
            (0.15, 0.05, 0.70, 0.55),
        ]
        for ox, oy, sx, sy in tiles:
            x0, y0 = int(ox * w), int(oy * h)
            x1, y1 = int((ox + sx) * w), int((oy + sy) * h)
            if x1 - x0 < 120 or y1 - y0 < 120:
                continue
            run_on_crop(enhanced[y0:y1, x0:x1], ox, oy, sx, sy, source_priority=1)

        # Pass 3: 2x-upscaled focused portrait tiles for distant / secondary / backlit faces
        # (catches Rin in b12 background, Aswin atop stairs in b04, Phakin dynamic action in b14)
        focused_tiles = [
            (0.22, 0.10, 0.56, 0.36),  # upper-center portrait (stairs / standing tall)
            (0.00, 0.18, 0.52, 0.42),  # mid-left character
            (0.48, 0.18, 0.52, 0.42),  # mid-right character
            (0.24, 0.28, 0.52, 0.38),  # center action character
            (0.54, 0.32, 0.46, 0.36),  # right doorway secondary character (e.g. Rin in b12)
            (0.62, 0.36, 0.36, 0.24),  # tight right-mid secondary character
            (0.00, 0.32, 0.46, 0.36),  # left doorway secondary character
            (0.02, 0.36, 0.36, 0.24),  # tight left-mid secondary character
        ]
        for ox, oy, sx, sy in focused_tiles:
            x0, y0 = int(ox * w), int(oy * h)
            x1, y1 = int((ox + sx) * w), int((oy + sy) * h)
            if x1 - x0 < 100 or y1 - y0 < 100:
                continue
            run_on_crop(gamma_lifted[y0:y1, x0:x1], ox, oy, sx, sy, source_priority=1, upscale=1.8)

    # Strip internal priority field and sort prominent foreground speaking faces first
    for f in detected:
        f.pop("_prio", None)
    detected.sort(key=lambda f: f["score"], reverse=True)
    return detected[:2]


def draw_debug_overlay(img_bgr: np.ndarray, faces: list[dict[str, Any]], out_path: Path) -> None:
    vis = img_bgr.copy()
    h, w = vis.shape[:2]

    for idx, f in enumerate(faces):
        hd = f["head"]
        cv2.ellipse(
            vis,
            (int(hd["cx"] * w), int(hd["cy"] * h)),
            (int(hd["rx"] * w), int(hd["ry"] * h)),
            0, 0, 360, (255, 0, 220), 2, cv2.LINE_AA
        )
        for eye_key in ("leftEye", "rightEye"):
            e = f[eye_key]
            cv2.ellipse(
                vis,
                (int(e["cx"] * w), int(e["cy"] * h)),
                (max(2, int(e["rx"] * w)), max(2, int(e["ry"] * h))),
                math.degrees(e["tiltRad"]), 0, 360, (255, 255, 0), 2, cv2.LINE_AA
            )
            cv2.circle(
                vis,
                (int(e["irisCx"] * w), int(e["irisCy"] * h)),
                max(2, int(e["irisR"] * w)), (0, 255, 120), 2, cv2.LINE_AA
            )
        m = f["mouth"]
        cv2.ellipse(
            vis,
            (int(m["cx"] * w), int(m["cy"] * h)),
            (max(3, int(m["rx"] * w)), max(2, int(m["ry"] * h))),
            math.degrees(m["tiltRad"]), 0, 360, (0, 60, 255), 2, cv2.LINE_AA
        )
        cv2.putText(
            vis,
            f"F{idx} (s={f['score']:.2f})",
            (max(8, int((hd["cx"] - hd["rx"]) * w)), max(28, int((hd["cy"] - hd["ry"]) * h) - 8)),
            cv2.FONT_HERSHEY_SIMPLEX, 0.75, (0, 255, 255), 2, cv2.LINE_AA
        )

    out_path.parent.mkdir(parents=True, exist_ok=True)
    cv2.imwrite(str(out_path), vis, [cv2.IMWRITE_JPEG_QUALITY, 86])


def build_alive_rig_for_plate(plate_path: Path, out_dir: Path, landmarker: Any, force: bool = False) -> dict[str, Any]:
    out_dir.mkdir(parents=True, exist_ok=True)
    rig_path = out_dir / "alive_rig.json"
    override_path = out_dir / "alive_override.json"
    debug_path = out_dir / "alive_debug.jpg"
    plate_sha = sha256_file(plate_path)

    if not force and rig_path.exists() and not override_path.exists():
        try:
            existing = json.loads(rig_path.read_text(encoding="utf-8"))
            if existing.get("version") == "17.0" and existing.get("plateSha256") == plate_sha:
                return existing
        except Exception:
            pass

    img_bgr = cv2.imread(str(plate_path), cv2.IMREAD_COLOR)
    if img_bgr is None:
        raise RuntimeError(f"Cannot read image: {plate_path}")
    img_rgb = cv2.cvtColor(img_bgr, cv2.COLOR_BGR2RGB)
    h, w = img_rgb.shape[:2]

    if override_path.exists():
        faces = json.loads(override_path.read_text(encoding="utf-8")).get("faces", [])
    else:
        faces = detect_faces_multiscale(img_rgb, landmarker)

    payload = {
        "version": "17.0",
        "plate": str(plate_path.name),
        "plateSha256": plate_sha,
        "width": w,
        "height": h,
        "faceCount": len(faces),
        "faces": faces,
    }
    rig_path.write_text(json.dumps(payload, indent=2), encoding="utf-8")
    draw_debug_overlay(img_bgr, faces, debug_path)

    # Also update depth pack meta.json so SakugaDepthCanvas knows alive_rig.json exists immediately!
    # Auto-guard macro close-ups OR faces sliced mid-face by fg_layer depth cutout (prevents forehead/chin seams & one-eye blinks!)
    meta_path = out_dir / "meta.json"
    if meta_path.exists():
        try:
            meta = json.loads(meta_path.read_text(encoding="utf-8"))
            meta.setdefault("files", {})["aliveRig"] = "alive_rig.json"
            meta["aliveFaceCount"] = len(faces)
            split_face_detected = any(f.get("score", 0) > 4.0 for f in faces)
            fg_layer_path = out_dir / "fg_layer.png"
            if not split_face_detected and faces and fg_layer_path.exists():
                fg_rgba = cv2.imread(str(fg_layer_path), cv2.IMREAD_UNCHANGED)
                if fg_rgba is not None and fg_rgba.ndim == 3 and fg_rgba.shape[2] == 4:
                    fh, fw = fg_rgba.shape[:2]
                    alpha_ch = fg_rgba[:, :, 3]
                    for f in faces:
                        pts_check = [
                            (f["leftEye"]["cx"], f["leftEye"]["cy"]),
                            (f["rightEye"]["cx"], f["rightEye"]["cy"]),
                            (f["mouth"]["cx"], f["mouth"]["cy"]),
                            (f["head"]["cx"], f["head"]["chinY"]),
                            (f["head"]["cx"], max(0.02, f["head"]["cy"] - f["head"]["ry"] * 0.55)),
                        ]
                        alphas = [
                            int(alpha_ch[max(0, min(fh - 1, int(py * fh))), max(0, min(fw - 1, int(px * fw)))])
                            for px, py in pts_check
                        ]
                        if max(alphas) > 180 and min(alphas) < 85:
                            split_face_detected = True
                            break
            if split_face_detected:
                meta["hasDualLayer"] = False
                meta["faceSeamGuard"] = True
            meta_path.write_text(json.dumps(meta, indent=2), encoding="utf-8")
        except Exception:
            pass

    return payload


def create_landmarker():
    import mediapipe as mp
    from mediapipe.tasks import python as mp_python
    from mediapipe.tasks.python import vision

    model_path = ensure_landmarker_model()
    base_options = mp_python.BaseOptions(model_asset_path=str(model_path))
    options = vision.FaceLandmarkerOptions(
        base_options=base_options,
        output_face_blendshapes=False,
        output_facial_transformation_matrixes=False,
        num_faces=3,
        min_face_detection_confidence=0.20,
        min_face_presence_confidence=0.20,
        min_tracking_confidence=0.20,
    )
    return vision.FaceLandmarker.create_from_options(options)


def main():
    parser = argparse.ArgumentParser(description="SakugaAlive v17.0 Neural-Geometric Face Rig Builder")
    parser.add_argument("--input", type=str, help="Single input plate image path")
    parser.add_argument("--out-dir", type=str, help="Target depth pack output dir")
    parser.add_argument("--episode", type=str, help="Episode JSON path to auto-bake all character plates")
    parser.add_argument("--batch", type=str, help="JSON array of {input, outDir} jobs")
    parser.add_argument("--force", action="store_true")
    args = parser.parse_args()

    jobs: list[tuple[Path, Path]] = []
    if args.input and args.out_dir:
        jobs.append((Path(args.input), Path(args.out_dir)))
    elif args.batch:
        raw = json.loads(Path(args.batch).read_text(encoding="utf-8"))
        for item in raw:
            jobs.append((Path(item["input"]), Path(item["outDir"])))
    elif args.episode:
        ep = json.loads(Path(args.episode).read_text(encoding="utf-8"))
        slug = ep.get("slug") or Path(args.episode).stem
        seen: set[str] = set()
        for shot in ep.get("shots", []):
            for beat in shot.get("visualBeats", []) or []:
                for rel_key in ("still9x16", "still16x9"):
                    rel = beat.get(rel_key)
                    if not rel or rel in seen:
                        continue
                    seen.add(rel)
                    abs_plate = ROOT / "public" / rel.lstrip("/")
                    if not abs_plate.exists():
                        continue
                    stem = abs_plate.stem
                    out_dir = ROOT / "public" / "cinema" / slug / "depth_packs" / stem
                    jobs.append((abs_plate, out_dir))
    else:
        parser.error("Provide --input/--out-dir, --episode, or --batch")

    landmarker = create_landmarker()
    summary = []
    for plate_p, out_d in jobs:
        res = build_alive_rig_for_plate(plate_p, out_d, landmarker, force=args.force)
        summary.append({"plate": plate_p.name, "faces": res["faceCount"]})
        print(f"[SakugaAlive] {plate_p.name:36s} -> {res['faceCount']} face(s) rigged", file=sys.stderr)

    print(json.dumps({"ok": True, "count": len(summary), "results": summary}, ensure_ascii=False))


if __name__ == "__main__":
    main()
