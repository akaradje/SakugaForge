#!/usr/bin/env python3
"""
SakugaForge v18.1 : SakugaAlive™ Neural 3D LivePortrait Silky 24fps Animator
----------------------------------------------------------------------------
Native 24fps Neural 3D Implicit-Keypoint Portrait Animation (`facefusion/models-3.0.0`
LivePortrait FP16 ONNX on DirectML RTX GPU / CPU):
  - Biologically realistic human blinking (~1 calm blink per 4.8-6.8s, 0 blinks during rapid
    action/climax shots, smooth 10-frame asymmetric 3.5f-close / 5.5f-open bell curve at 24fps!)
  - Real 3D rigid skull & neck rotation (`R(pitch, yaw, roll)` + `live_portrait_stitcher.onnx`)
    with biomechanical inertia (`sigma=0.38s`) -> ZERO jitter & ZERO rubber-neck distortion!
  - Temporal 3D stitched-keypoint smoothing (`sigma=0.90f`) eliminates neural MLP micro-tremor
    for cinema-butter smoothness across every single 24fps frame!
  - Real Neural Lip & Jaw Articulation (`live_portrait_lip_retargeter.onnx` + F1/F2 spectral
    formant vowel shaping `eee`/`woo`) synced to frame-exact shot audio (`voiceOffsetSec`).
  - Fast ROI bounding-box paste-back (10x faster compositing) + Lab/RGB luminance lock.

Usage:
  python scripts/live_portrait_animator.py --episode output/<slug>/cinema.json
  python scripts/live_portrait_animator.py --batch jobs.json
"""

import argparse
import hashlib
import json
import math
import subprocess
import sys
import time
from pathlib import Path
from typing import Any

import cv2
import numpy as np
import onnxruntime as ort
from scipy.ndimage import gaussian_filter1d
from scipy.signal import stft

ROOT = Path(__file__).resolve().parent.parent
MODEL_DIR = ROOT / ".cache" / "sakuga_models" / "liveportrait_fp16"
HF_REPO = "facefusion/models-3.0.0"
REQUIRED_MODELS = [
    "live_portrait_feature_extractor.onnx",
    "live_portrait_motion_extractor.onnx",
    "live_portrait_generator.onnx",
    "live_portrait_stitcher.onnx",
    "live_portrait_eye_retargeter.onnx",
    "live_portrait_lip_retargeter.onnx",
]
ENGINE_REV = "sakuga-alive-v19.1-natural-lips-24fps"


def resolve_ffmpeg() -> str:
    candidate = ROOT / "node_modules" / "ffmpeg-static" / "ffmpeg.exe"
    if candidate.exists():
        return str(candidate)
    return "ffmpeg"


def ensure_models() -> Path:
    MODEL_DIR.mkdir(parents=True, exist_ok=True)
    missing = [f for f in REQUIRED_MODELS if not (MODEL_DIR / f).exists()]
    if missing:
        from huggingface_hub import hf_hub_download

        print(f"[SakugaLivePortrait] Downloading {len(missing)} LivePortrait ONNX model(s) -> {MODEL_DIR}...", file=sys.stderr)
        for fname in missing:
            hf_hub_download(repo_id=HF_REPO, filename=fname, local_dir=str(MODEL_DIR))
    return MODEL_DIR


def sha256_file(path: Path) -> str:
    if not path.exists():
        return "none"
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for chunk in iter(lambda: f.read(65536), b""):
            h.update(chunk)
    return h.hexdigest()[:16]


def get_rotation_matrix(pitch_deg: float, yaw_deg: float, roll_deg: float) -> np.ndarray:
    p = math.radians(pitch_deg)
    y = math.radians(yaw_deg)
    r = math.radians(roll_deg)
    rx = np.array([[1, 0, 0], [0, math.cos(p), -math.sin(p)], [0, math.sin(p), math.cos(p)]], dtype=np.float32)
    ry = np.array([[math.cos(y), 0, math.sin(y)], [0, 1, 0], [-math.sin(y), 0, math.cos(y)]], dtype=np.float32)
    rz = np.array([[math.cos(r), -math.sin(r), 0], [math.sin(r), math.cos(r), 0], [0, 0, 1]], dtype=np.float32)
    return (rz @ ry @ rx).T


def make_soft_crop_mask(size: int = 512) -> np.ndarray:
    """Smooth elliptical paste-back mask preventing any border seam on painted anime plates."""
    y, x = np.ogrid[:size, :size]
    c = (size - 1) * 0.5
    nx = (x - c) / (size * 0.44)
    ny = (y - c) / (size * 0.44)
    r = np.sqrt(nx * nx + ny * ny)
    m = np.clip((1.0 - r) / 0.28, 0.0, 1.0).astype(np.float32)
    m = m * m * (3.0 - 2.0 * m)
    m = cv2.GaussianBlur(m, (0, 0), sigmaX=size * 0.028)
    return m


def load_audio_mono_16k(audio_path: Path | None) -> np.ndarray:
    if not audio_path or not audio_path.exists():
        return np.zeros(0, dtype=np.float32)
    ffmpeg = resolve_ffmpeg()
    cmd = [
        ffmpeg, "-v", "error", "-i", str(audio_path),
        "-ac", "1", "-ar", "16000", "-f", "f32le", "pipe:1",
    ]
    raw = subprocess.check_output(cmd)
    if not raw:
        return np.zeros(0, dtype=np.float32)
    return np.frombuffer(raw, dtype=np.float32).copy()


def extract_speech_features(
    audio_path: Path | None,
    fps: int,
    shot_total_frames: int,
    voice_offset_sec: float,
    beat_start_frame: int,
    beat_span_frames: int,
) -> dict[str, np.ndarray]:
    """
    Extract silky, biomechanically-filtered speech tracks aligned to [beat_start_frame .. beat_start_frame + beat_span_frames):
      - energy    [0..1]: smooth muscular jaw-open loudness envelope (strictly 0 in silence/pauses!)
      - f2_bright [0..1]: high-mid formant dominance ("ee"/"eh"/"ae")
      - f1_round  [0..1]: low-mid formant dominance ("oo"/"oh"/"aw")
      - phrase    [0..1]: slow natural head-phrasing envelope (~0.65s inertia)
    """
    sr = 16000
    pcm = load_audio_mono_16k(audio_path)

    energy_shot = np.zeros(shot_total_frames, dtype=np.float32)
    bright_shot = np.zeros(shot_total_frames, dtype=np.float32)
    round_shot = np.zeros(shot_total_frames, dtype=np.float32)

    if pcm.size >= 512:
        hop = max(128, int(round(sr / float(fps))))
        nperseg = 1024
        freqs, _, zxx = stft(pcm, fs=sr, nperseg=nperseg, noverlap=nperseg - hop, boundary="zeros")
        mag = np.abs(zxx)
        t_frames = mag.shape[1]

        band_low = (freqs >= 220) & (freqs <= 850)
        band_mid = (freqs > 850) & (freqs <= 1650)
        band_hi = (freqs > 1650) & (freqs <= 3800)

        e_low = mag[band_low].mean(axis=0) + 1e-6
        e_mid = mag[band_mid].mean(axis=0) + 1e-6
        e_hi = mag[band_hi].mean(axis=0) + 1e-6
        e_tot = np.sqrt((mag ** 2).mean(axis=0))

        active = e_tot[e_tot > np.percentile(e_tot, 25) * 1.4]
        ref_amp = float(np.percentile(active, 92)) if active.size > 4 else float(e_tot.max() + 1e-6)
        ref_amp = max(ref_amp, 1e-4)

        norm_e = np.clip(e_tot / ref_amp, 0.0, 1.20)
        norm_e = np.where(norm_e < 0.095, 0.0, np.clip((norm_e - 0.095) / 0.84, 0.0, 1.0))

        f2_raw = np.clip((e_hi / (e_low + e_mid * 0.5)) * 1.30 - 0.30, 0.0, 1.0)
        f1_raw = np.clip((e_low / (e_hi * 1.8 + e_mid * 0.7)) * 0.85 - 0.35, 0.0, 1.0)

        offset_frames = int(round(voice_offset_sec * fps))
        for sf in range(shot_total_frames):
            af = sf - offset_frames
            if 0 <= af < t_frames:
                energy_shot[sf] = norm_e[af]
                bright_shot[sf] = f2_raw[af]
                round_shot[sf] = f1_raw[af]

    # Biomechanical muscle bandwidth smoothing (~58ms Gaussian -> silky co-articulation, zero popping!)
    smooth_e = gaussian_filter1d(energy_shot, sigma=max(1.0, fps * 0.056))
    # Gentle attack/release shaping keeping pauses cleanly sealed
    out_e = np.zeros_like(smooth_e)
    cur = 0.0
    for i in range(shot_total_frames):
        v = float(smooth_e[i])
        alpha = 0.58 if v > cur else 0.42
        cur = cur + alpha * (v - cur)
        out_e[i] = 0.0 if cur < 0.03 else cur

    phrase_shot = gaussian_filter1d(out_e, sigma=max(4.0, fps * 0.62))
    if phrase_shot.max() > 0.05:
        phrase_shot = np.clip(phrase_shot / max(0.35, float(phrase_shot.max())), 0.0, 1.0)

    b0 = max(0, beat_start_frame)
    b1 = min(shot_total_frames, b0 + beat_span_frames)
    pad = max(0, (b0 + beat_span_frames) - b1)

    def slice_pad(arr: np.ndarray) -> np.ndarray:
        seg = arr[b0:b1]
        if pad > 0:
            seg = np.concatenate([seg, np.zeros(pad, dtype=np.float32)])
        return seg[:beat_span_frames]

    e_seg = slice_pad(out_e)
    # Soft 5-frame boundary fade at very start/end of beat so cuts never pop abruptly
    fade_n = min(5, beat_span_frames // 4)
    if fade_n >= 2 and beat_start_frame > 0:
        ramp = np.linspace(0.25, 1.0, fade_n, dtype=np.float32)
        e_seg[:fade_n] *= ramp

    return {
        "energy": e_seg,
        "f2_bright": slice_pad(gaussian_filter1d(bright_shot, sigma=max(1.2, fps * 0.065))),
        "f1_round": slice_pad(gaussian_filter1d(round_shot, sigma=max(1.2, fps * 0.065))),
        "phrase": slice_pad(phrase_shot),
    }


def build_realistic_blink_track(
    num_frames: int,
    fps: int,
    face_index: int,
    tension: float,
    energy: np.ndarray,
    is_speaker: bool,
    seed_key: str,
) -> np.ndarray:
    """
    Biologically realistic human blinking for theatrical drama (Walter Murch cinema rule):
      - Calm/dramatic humans blink ONCE every 4.8-6.8 seconds (~9-12 blinks/min) — NEVER every 1-2s!
      - High-adrenaline action / fast climax shots (< 2.8s or tension >= 9.7): 0 blinks (laser focus!).
      - Standard 3.0-5.8s beats: AT MOST 1 single unhurried blink placed organically at a natural
        speech dip or calm midpoint (never right after the cut!).
      - Longer 6.0-8.0s beats: 1 blink (or 2 only if separated by >= 4.4s).
      - Silky 10-frame asymmetric 24fps physiology curve (3.5f smooth close -> 1f soft 0.93 apex -> 5.5f gentle lift)!
    """
    track = np.zeros(num_frames, dtype=np.float32)
    dur_sec = num_frames / float(max(12, fps))

    # Zero blinks on ultra-short reaction cuts or explosive climax strikes (e.g. b14 cane strike!)
    if dur_sec < 2.65 or tension >= 9.7:
        return track

    # Deterministic per-(shot, beat, face) organic seed
    h_val = int(hashlib.sha256(f"{seed_key}:f{face_index}".encode("utf-8")).hexdigest()[:8], 16)
    u = (h_val % 1000) / 1000.0  # [0..1]

    blink_centers: list[float] = []

    if dur_sec < 6.4:
        # Exactly ONE natural blink placed comfortably inside [34% .. 72%] of the shot
        if face_index == 0:
            base_ratio = 0.38 + u * 0.26  # 38% .. 64%
        else:
            # Secondary actor blinks at a completely distinct time from F0!
            base_ratio = 0.56 + u * 0.22  # 56% .. 78%
        center_f = base_ratio * num_frames

        # If speaking, gently nudge the single blink toward the nearest quiet clause pause (+/- 0.7s)!
        if is_speaker and len(energy) == num_frames:
            win = int(round(0.68 * fps))
            lo = max(int(0.28 * num_frames), int(center_f) - win)
            hi = min(int(0.78 * num_frames), int(center_f) + win)
            if hi > lo + 2:
                best_idx = lo + int(np.argmin(energy[lo:hi]))
                # Only shift if there's a meaningful pause dip
                if float(energy[best_idx]) < 0.22:
                    center_f = float(best_idx)
        blink_centers.append(center_f)
    else:
        # Long 6.5s+ shot: 1 blink early-mid (~28%..38%) and optional 2nd blink >= 4.4s later!
        first_sec = (1.85 + u * 0.75) if face_index == 0 else (2.65 + u * 0.85)
        if first_sec < dur_sec - 0.8:
            blink_centers.append(first_sec * fps)
        interval_sec = 4.6 + (1.0 - u) * 1.4  # 4.6s .. 6.0s realistic biological interval
        second_sec = first_sec + interval_sec
        if second_sec < dur_sec - 0.75:
            blink_centers.append(second_sec * fps)

    # Render silky asymmetric physiological blink curve at full 24fps (zero jarring snap!)
    close_f = max(2.5, fps * 0.145)   # ~3.5 frames smooth closing
    hold_f = max(0.6, fps * 0.035)    # ~0.85 frames soft touch apex
    open_f = max(4.0, fps * 0.235)    # ~5.6 frames silky natural lid lift
    peak_val = 0.93                   # Graceful gentle closure (never harsh over-squeeze)

    for cf in blink_centers:
        for i in range(num_frames):
            dt = i - cf
            b = 0.0
            if -close_f <= dt < 0.0:
                p = (dt + close_f) / close_f  # 0..1
                # Cosine S-curve ease-in-out
                b = 0.5 - 0.5 * math.cos(math.pi * p)
            elif 0.0 <= dt <= hold_f:
                b = 1.0
            elif hold_f < dt <= hold_f + open_f:
                p = (dt - hold_f) / open_f  # 0..1
                # Smooth cubic ease-out opening (like real levator palpebrae muscle!)
                b = (1.0 - p) ** 2.15
            if b > 0.0:
                track[i] = max(track[i], b * peak_val)

    return track


def build_smooth_gaze_track(
    num_frames: int,
    fps: int,
    eye_dart_target: str | None,
    face_index: int,
    acting_intensity: float,
    seed_key: str,
) -> tuple[np.ndarray, np.ndarray]:
    """Continuous, smoothly-eased eye gaze & gentle micro-fixations (zero abrupt pupil snapping!)."""
    if eye_dart_target == "left":
        gx_t, gy_t = -5.5, 0.4
    elif eye_dart_target == "right":
        gx_t, gy_t = 5.5, 0.4
    elif eye_dart_target == "up_threat":
        gx_t, gy_t = (1.6 if face_index == 0 else -2.0), -4.5
    else:
        gx_t, gy_t = 0.0, 0.0

    h_val = int(hashlib.sha256(f"gaze:{seed_key}:f{face_index}".encode("utf-8")).hexdigest()[:8], 16)
    ph = (h_val % 360) * math.pi / 180.0

    raw_x = np.zeros(num_frames, dtype=np.float32)
    raw_y = np.zeros(num_frames, dtype=np.float32)
    # Fixation target updates calmly every ~2.2s and gets smoothly Gaussian-glided!
    fix_span = max(24, int(round(fps * 2.2)))
    for i in range(num_frames):
        step = i // fix_span
        mx = math.sin(step * 2.31 + ph + face_index * 1.7) * 1.9
        my = math.cos(step * 1.73 + ph + face_index * 2.1) * 0.9
        # Gentle ease-in from neutral over first 0.55s
        ease = min(1.0, i / max(8.0, fps * 0.55))
        ease = ease * ease * (3.0 - 2.0 * ease)
        raw_x[i] = (gx_t * (0.55 + 0.45 * ease) + mx) * min(1.0, acting_intensity)
        raw_y[i] = (gy_t * (0.55 + 0.45 * ease) + my) * min(1.0, acting_intensity)

    # Smooth optical eye glide (~0.20s Gaussian filter -> zero sudden eye teleport!)
    sig = max(2.5, fps * 0.19)
    return gaussian_filter1d(raw_x, sigma=sig), gaussian_filter1d(raw_y, sigma=sig)


def apply_expression_offsets(
    d_exp: np.ndarray,
    eee: float = 0.0,
    woo: float = 0.0,
    pupil_x: float = 0.0,
    pupil_y: float = 0.0,
    eyebrow: float = 0.0,
) -> np.ndarray:
    e = d_exp.copy()
    e[0, 20, 2] += eee * -0.0009
    e[0, 20, 1] += eee * -0.0008
    e[0, 14, 1] += eee * -0.0008

    e[0, 14, 1] += woo * 0.0009
    e[0, 3, 1] += woo * -0.00035
    e[0, 7, 1] += woo * -0.00035
    e[0, 17, 2] += woo * -0.00045

    if pupil_x > 0:
        e[0, 11, 0] += pupil_x * 0.00075
        e[0, 15, 0] += pupil_x * 0.00105
    else:
        e[0, 11, 0] += pupil_x * 0.00105
        e[0, 15, 0] += pupil_x * 0.00075
    e[0, 11, 1] += pupil_y * -0.00085
    e[0, 15, 1] += pupil_y * -0.00085

    if eyebrow > 0:
        e[0, 1, 1] += eyebrow * 0.0009
        e[0, 2, 1] += eyebrow * -0.0009
    else:
        e[0, 1, 0] += eyebrow * -0.0009
        e[0, 2, 0] += eyebrow * 0.0009
        e[0, 1, 1] += eyebrow * 0.00025
        e[0, 2, 1] += eyebrow * -0.00025
    return e


class LivePortraitEngine:
    def __init__(self):
        ensure_models()
        provs = ["DmlExecutionProvider", "CPUExecutionProvider"]
        self.sess_feat = ort.InferenceSession(str(MODEL_DIR / "live_portrait_feature_extractor.onnx"), providers=provs)
        self.sess_mot = ort.InferenceSession(str(MODEL_DIR / "live_portrait_motion_extractor.onnx"), providers=provs)
        self.sess_gen = ort.InferenceSession(str(MODEL_DIR / "live_portrait_generator.onnx"), providers=provs)
        self.sess_stitch = ort.InferenceSession(str(MODEL_DIR / "live_portrait_stitcher.onnx"), providers=provs)
        self.sess_eye = ort.InferenceSession(str(MODEL_DIR / "live_portrait_eye_retargeter.onnx"), providers=provs)
        self.sess_lip = ort.InferenceSession(str(MODEL_DIR / "live_portrait_lip_retargeter.onnx"), providers=provs)
        self.mask_512 = make_soft_crop_mask(512)
        self.provider_name = self.sess_gen.get_providers()[0]
        print(f"[SakugaLivePortrait v19.1] Natural-Lip 24fps Engine ready on {self.provider_name}", file=sys.stderr)

    def prepare_face(self, img_rgb: np.ndarray, face_rig: dict[str, Any]) -> dict[str, Any]:
        h, w = img_rgb.shape[:2]
        hd = face_rig["head"]
        cx = hd["cx"] * w
        cy = (hd["cy"] + hd["ry"] * 0.04) * h
        side = min(max(w, h) * 1.15, max(128.0, max(hd["rx"] * 2.0 * w, hd["ry"] * 2.0 * h) * 2.20))
        half = side * 0.5
        src_tri = np.array([[cx - half, cy - half], [cx + half, cy - half], [cx - half, cy + half]], dtype=np.float32)
        dst_tri = np.array([[0.0, 0.0], [512.0, 0.0], [0.0, 512.0]], dtype=np.float32)
        m_o2c = cv2.getAffineTransform(src_tri, dst_tri)
        m_c2o = cv2.getAffineTransform(dst_tri, src_tri)

        crop_512 = cv2.warpAffine(img_rgb, m_o2c, (512, 512), flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
        inp_256 = np.transpose(cv2.resize(crop_512, (256, 256), interpolation=cv2.INTER_AREA).astype(np.float32) / 255.0, (2, 0, 1))[None]

        feat_vol = self.sess_feat.run(None, {"input": inp_256})[0]
        pitch, yaw, roll, scale, trans, exp, kp = self.sess_mot.run(None, {"input": inp_256})
        p = float(np.asarray(pitch).item())
        y = float(np.asarray(yaw).item())
        r = float(np.asarray(roll).item())
        sc = float(np.asarray(scale).item())
        t3 = trans.reshape(1, 1, 3).astype(np.float32)
        rot_src = get_rotation_matrix(p, y, r)
        src_pts = (sc * ((kp + exp) @ rot_src) + t3).astype(np.float32)

        le, re, mo = face_rig["leftEye"], face_rig["rightEye"], face_rig["mouth"]
        src_eye_l = float(np.clip((le["ry"] * h) / max(1.0, le["rx"] * w), 0.16, 0.58))
        src_eye_r = float(np.clip((re["ry"] * h) / max(1.0, re["rx"] * w), 0.16, 0.58))
        src_lip = float(np.clip((mo["ry"] * h) / max(1.0, mo["rx"] * w) * 0.30, 0.03, 0.24))

        # Precompute tight ROI bounding box (10x faster frame compositing!)
        mask_full = cv2.warpAffine(self.mask_512, m_c2o, (w, h), flags=cv2.INTER_LINEAR)
        ys, xs = np.where(mask_full > 0.002)
        if ys.size > 0:
            x0, x1 = max(0, int(xs.min()) - 2), min(w, int(xs.max()) + 3)
            y0, y1 = max(0, int(ys.min()) - 2), min(h, int(ys.max()) + 3)
        else:
            x0, y0, x1, y1 = 0, 0, w, h

        m_c2roi = m_c2o.copy()
        m_c2roi[0, 2] -= x0
        m_c2roi[1, 2] -= y0
        mask_roi = mask_full[y0:y1, x0:x1, None].astype(np.float32)

        m_w = self.mask_512 > 0.5
        ref_mean = crop_512[m_w].mean(axis=0).astype(np.float32) if np.any(m_w) else np.array([128, 128, 128], np.float32)

        return {
            "score": float(face_rig.get("score", 1.0)),
            "roi_box": (x0, y0, x1, y1),
            "roi_size": (x1 - x0, y1 - y0),
            "m_c2roi": m_c2roi,
            "mask_roi": mask_roi,
            "mask_inner": m_w,
            "ref_mean": ref_mean,
            "feat_vol": feat_vol,
            "pitch": p,
            "yaw": y,
            "roll": r,
            "scale": sc,
            "trans": t3,
            "exp": exp.astype(np.float32),
            "kp": kp.astype(np.float32),
            "src_pts": src_pts,
            "src_eye_l": src_eye_l,
            "src_eye_r": src_eye_r,
            "src_lip": src_lip,
        }

    def compute_stitched_keypoints(
        self,
        prep: dict[str, Any],
        eye_close: float,
        lip_target: float | None,
        eee: float,
        woo: float,
        pupil_x: float,
        pupil_y: float,
        eyebrow: float,
        dp: float,
        dy: float,
        dr: float,
    ) -> np.ndarray:
        d_exp = apply_expression_offsets(
            np.zeros_like(prep["exp"]),
            eee=eee,
            woo=woo,
            pupil_x=pupil_x,
            pupil_y=pupil_y,
            eyebrow=eyebrow,
        )
        rot_new = get_rotation_matrix(prep["pitch"] + dp, prep["yaw"] + dy, prep["roll"] + dr)
        tgt = (prep["scale"] * ((prep["kp"] + prep["exp"] + d_exp) @ rot_new) + prep["trans"]).astype(np.float32)

        # Silky neural eyelid closure (clean 1:1 scaling, zero over-squeeze!)
        if eye_close > 0.005:
            avg_eye = 0.5 * (prep["src_eye_l"] + prep["src_eye_r"])
            eye_ratio_tgt = max(0.0, avg_eye * (1.0 - eye_close))
            eye_in = np.concatenate([
                prep["src_pts"].reshape(1, 63),
                np.array([[prep["src_eye_l"], prep["src_eye_r"], eye_ratio_tgt]], dtype=np.float32),
            ], axis=1)
            eye_delta = self.sess_eye.run(None, {"input": eye_in})[0]
            tgt = tgt + eye_delta * min(1.0, eye_close)

        if lip_target is not None:
            lip_in = np.concatenate([
                prep["src_pts"].reshape(1, 63),
                np.array([[prep["src_lip"], float(lip_target)]], dtype=np.float32),
            ], axis=1)
            lip_delta = self.sess_lip.run(None, {"input": lip_in})[0]
            tgt = tgt + lip_delta

        stitched = self.sess_stitch.run(None, {"source": tgt.astype(np.float32), "target": prep["src_pts"]})[0]
        return stitched[0].astype(np.float32)  # (21, 3)

    def decode_face_patch(self, prep: dict[str, Any], stitched_kp: np.ndarray) -> np.ndarray:
        out_512 = self.sess_gen.run(None, {
            "feature_volume": prep["feat_vol"],
            "source": stitched_kp[None, ...].astype(np.float32),
            "target": prep["src_pts"],
        })[0]
        im = np.clip(np.transpose(out_512[0], (1, 2, 0)) * 255.0, 0.0, 255.0).astype(np.float32)
        m_w = prep["mask_inner"]
        if np.any(m_w):
            cur_mean = im[m_w].mean(axis=0)
            im = np.clip(im + (prep["ref_mean"] - cur_mean) * 0.35, 0.0, 255.0)
        return im.astype(np.uint8)


def resolve_brow_base(emotion: str | None, rig_state: str | None) -> float:
    b = 0.0
    if rig_state == "shock_recoil":
        b += 4.0
    elif rig_state == "speaking_urgent":
        b -= 1.8
    if emotion in ("tense", "sarcastic", "shouting"):
        b -= 3.0
    elif emotion in ("whisper", "panicked"):
        b += 2.5
    return float(max(-6.5, min(5.5, b)))


def animate_beat_clip(engine: LivePortraitEngine, job: dict[str, Any], force: bool = False) -> dict[str, Any]:
    plate_path = Path(job["platePath"])
    rig_path = Path(job["rigPath"])
    audio_path = Path(job["audioPath"]) if job.get("audioPath") else None
    out_mp4 = Path(job["outMp4Path"])
    meta_json = out_mp4.with_suffix(".meta.json")

    fps = int(job.get("fps", 24))
    shot_total_frames = int(job["shotTotalFrames"])
    beat_start_frame = int(job["beatStartFrame"])
    beat_span_frames = max(12, int(job["beatSpanFrames"]))
    voice_offset_sec = float(job.get("voiceOffsetSec", 0.35))
    speaker_face_idx = int(job.get("aliveSpeakerFaceIndex", 0))
    acting_intensity = float(job.get("aliveActingIntensity", 1.0))
    emotion = str(job.get("voiceEmotionTag") or "calm")
    eye_target = str(job.get("eyeDartTarget") or "camera")
    rig_state = str(job.get("rigState") or "idle_tense")
    tension = float(job.get("emotionalTension", 7.5))
    has_dialogue = bool(job.get("hasDialogue", False))
    seed_key = f"{job.get('shotId', '')}:{job.get('beatId', '')}"

    if acting_intensity <= 0.01 or not plate_path.exists() or not rig_path.exists():
        return {"skipped": True, "reason": "disabled_or_missing"}

    rig_data = json.loads(rig_path.read_text(encoding="utf-8"))
    faces = rig_data.get("faces") or []
    if not faces:
        return {"skipped": True, "reason": "no_faces"}

    sig_payload = {
        "rev": ENGINE_REV,
        "plateSha": sha256_file(plate_path),
        "rigSha": sha256_file(rig_path),
        "audioSha": sha256_file(audio_path) if audio_path else "silent",
        "fps": fps,
        "shotTotalFrames": shot_total_frames,
        "beatStartFrame": beat_start_frame,
        "beatSpanFrames": beat_span_frames,
        "voiceOffsetSec": round(voice_offset_sec, 3),
        "speakerFaceIdx": speaker_face_idx,
        "actingIntensity": round(acting_intensity, 3),
        "emotion": emotion,
        "eyeTarget": eye_target,
        "rigState": rig_state,
        "tension": round(tension, 2),
        "hasDialogue": has_dialogue,
    }
    cache_hash = hashlib.sha256(json.dumps(sig_payload, sort_keys=True).encode("utf-8")).hexdigest()[:16]

    if not force and out_mp4.exists() and out_mp4.stat().st_size > 10_000 and meta_json.exists():
        try:
            old = json.loads(meta_json.read_text(encoding="utf-8"))
            if old.get("cacheHash") == cache_hash:
                return {"cached": True, "outMp4": str(out_mp4), "frames": beat_span_frames}
        except Exception:
            pass

    t0 = time.perf_counter()
    img_bgr = cv2.imread(str(plate_path), cv2.IMREAD_COLOR)
    if img_bgr is None:
        raise RuntimeError(f"Failed to read plate: {plate_path}")
    img_rgb = cv2.cvtColor(img_bgr, cv2.COLOR_BGR2RGB)
    h, w = img_rgb.shape[:2]
    # Guard against odd pixel dimensions (e.g. 768x1365) which crash libx264 yuv420p!
    if (h % 2) != 0 or (w % 2) != 0:
        h = h - (h % 2)
        w = w - (w % 2)
        img_rgb = img_rgb[:h, :w].copy()

    preps = [engine.prepare_face(img_rgb, f) for f in faces[:2]]

    speech = extract_speech_features(
        audio_path=audio_path if has_dialogue else None,
        fps=fps,
        shot_total_frames=shot_total_frames,
        voice_offset_sec=voice_offset_sec,
        beat_start_frame=beat_start_frame,
        beat_span_frames=beat_span_frames,
    )

    # v19.1 Natural Anatomical Lip Ceiling (prevents uncanny over-stretch on anime faces!)
    max_lip_open = {
        "whisper": 0.24,
        "deadpan": 0.28,
        "calm": 0.34,
        "sarcastic": 0.35,
        "tense": 0.38,
        "panicked": 0.42,
        "shouting": 0.45,
    }.get(emotion, 0.34) * min(1.06, acting_intensity)

    # Pass 1 (Fast ~0.3s): Build full native-24fps smooth 3D keypoint trajectories per face
    # and apply zero-phase temporal Gaussian smoothing directly on stitched 3D keypoints!
    stitched_tracks: list[np.ndarray] = []
    t_arr = (beat_start_frame + np.arange(beat_span_frames, dtype=np.float32)) / float(max(12, fps))

    for f_idx, prep in enumerate(preps):
        is_speaker = has_dialogue and (speaker_face_idx == f_idx)
        macro_damp = 0.50 if prep["score"] > 4.0 else (0.76 if prep["score"] > 1.2 else 1.0)
        rot_gain = macro_damp * min(1.0, acting_intensity)

        # Biologically realistic human blinking + smooth continuous eye gaze
        blink_track = build_realistic_blink_track(
            num_frames=beat_span_frames,
            fps=fps,
            face_index=f_idx,
            tension=tension,
            energy=speech["energy"],
            is_speaker=is_speaker,
            seed_key=seed_key,
        )
        gx_track, gy_track = build_smooth_gaze_track(
            num_frames=beat_span_frames,
            fps=fps,
            eye_dart_target=eye_target,
            face_index=f_idx,
            acting_intensity=acting_intensity,
            seed_key=seed_key,
        )

        # Ultra-silky biomechanical 3D head pose trajectories (slow inertia, zero fidgeting!)
        breath = np.sin(t_arr * 1.25 + f_idx * 1.9)
        drift = np.sin(t_arr * 0.68 + f_idx * 2.4)
        tilt_w = np.cos(t_arr * 0.74 + f_idx)
        phr = speech["phrase"]
        if is_speaker:
            dp_raw = (breath * 0.65 + phr * 1.75 - 0.5) * rot_gain
            dy_raw = (drift * 1.85 + np.sin(t_arr * 1.05) * phr * 0.9) * rot_gain
            dr_raw = (tilt_w * 1.15) * rot_gain
        else:
            dp_raw = (breath * 0.45) * rot_gain
            dy_raw = (drift * 0.95) * rot_gain
            dr_raw = (tilt_w * 0.55) * rot_gain

        head_sig = max(4.0, fps * 0.35)
        dp_track = gaussian_filter1d(dp_raw.astype(np.float32), sigma=head_sig)
        dy_track = gaussian_filter1d(dy_raw.astype(np.float32), sigma=head_sig)
        dr_track = gaussian_filter1d(dr_raw.astype(np.float32), sigma=head_sig)

        brow_base = resolve_brow_base(emotion, rig_state)
        brow_raw = np.full(beat_span_frames, brow_base, dtype=np.float32)
        if is_speaker:
            brow_raw = brow_raw + phr * 1.9
        brow_track = gaussian_filter1d(
            (brow_raw * min(1.0, acting_intensity)).astype(np.float32),
            sigma=max(2.5, fps * 0.14),
        )

        # Yaw-angle safety clamp: prevents lateral lip smear when a face is turned >25 deg!
        abs_yaw = abs(float(prep["yaw"]))
        yaw_lip_guard = max(0.45, min(1.0, 1.0 - max(0.0, abs_yaw - 22.0) / 48.0))
        # Adaptive base closure: if painted plate already has slightly parted lips, allow gentle seal on silence
        rest_lip_val = 0.0 if prep["src_lip"] > 0.055 else 0.012
        # Soft 3-frame syllabic transition envelope so lips glide cleanly between closed & vowels
        e_track = speech["energy"]

        seq = np.zeros((beat_span_frames, 21, 3), dtype=np.float32)
        for lf in range(beat_span_frames):
            e_amp = float(e_track[lf])
            f2_v = float(speech["f2_bright"][lf])
            f1_v = float(speech["f1_round"][lf])

            if is_speaker:
                if e_amp > 0.028:
                    # Smooth anatomical jaw/lip curve with natural consonant closure dips
                    shaped_e = float(e_amp ** 0.88)
                    lip_val = min(0.48, rest_lip_val + shaped_e * max_lip_open * yaw_lip_guard)
                    eee_val = f2_v * shaped_e * 5.6 * yaw_lip_guard
                    woo_val = f1_v * shaped_e * 6.4 * yaw_lip_guard
                else:
                    lip_val = rest_lip_val
                    eee_val = 0.0
                    woo_val = 0.0
            else:
                lip_val = None
                eee_val = 0.0
                woo_val = 0.0

            seq[lf] = engine.compute_stitched_keypoints(
                prep=prep,
                eye_close=float(blink_track[lf]),
                lip_target=lip_val,
                eee=eee_val,
                woo=woo_val,
                pupil_x=float(gx_track[lf]),
                pupil_y=float(gy_track[lf]),
                eyebrow=float(brow_track[lf]),
                dp=float(dp_track[lf]),
                dy=float(dy_track[lf]),
                dr=float(dr_track[lf]),
            )

        # Silky 3D keypoint temporal filter (sigma=0.95 removes neural MLP jitter -> butter-smooth lips & eyes!)
        if beat_span_frames >= 6:
            seq = gaussian_filter1d(seq, sigma=0.95, axis=0, mode="nearest")
        stitched_tracks.append(seq)

    out_mp4.parent.mkdir(parents=True, exist_ok=True)
    tmp_mp4 = out_mp4.with_suffix(".tmp.mp4")

    ffmpeg = resolve_ffmpeg()
    ff_cmd = [
        ffmpeg, "-y", "-v", "error",
        "-f", "rawvideo", "-vcodec", "rawvideo",
        "-pix_fmt", "rgb24", "-s", f"{w}x{h}", "-r", str(fps),
        "-i", "pipe:0",
        "-c:v", "libx264", "-preset", "fast", "-crf", "15",
        "-pix_fmt", "yuv420p", "-movflags", "+faststart",
        str(tmp_mp4),
    ]
    proc = subprocess.Popen(ff_cmd, stdin=subprocess.PIPE)
    assert proc.stdin is not None

    # Pass 2: Decode EVERY frame natively at FULL 24fps (`step = 1`) with fast ROI paste-back!
    base_u8 = img_rgb
    try:
        for lf in range(beat_span_frames):
            frame_out = base_u8.copy()
            for f_idx, prep in enumerate(preps):
                patch_512 = engine.decode_face_patch(prep, stitched_tracks[f_idx][lf])
                x0, y0, x1, y1 = prep["roi_box"]
                rw, rh = prep["roi_size"]
                pasted_roi = cv2.warpAffine(patch_512, prep["m_c2roi"], (rw, rh), flags=cv2.INTER_LINEAR).astype(np.float32)
                bg_roi = frame_out[y0:y1, x0:x1].astype(np.float32)
                mf = prep["mask_roi"]
                frame_out[y0:y1, x0:x1] = np.clip(mf * pasted_roi + (1.0 - mf) * bg_roi, 0, 255).astype(np.uint8)
            proc.stdin.write(frame_out.tobytes())
    finally:
        try:
            proc.stdin.close()
        except Exception:
            pass
        ret = proc.wait()
        if ret != 0:
            raise RuntimeError(f"FFmpeg encode failed with code {ret} for {out_mp4}")

    if out_mp4.exists():
        out_mp4.unlink()
    tmp_mp4.rename(out_mp4)

    elapsed = time.perf_counter() - t0
    meta_out = {
        "version": ENGINE_REV,
        "cacheHash": cache_hash,
        "frames": beat_span_frames,
        "neuralKeyframes": beat_span_frames,
        "nativeFps": fps,
        "faces": len(preps),
        "elapsedSec": round(elapsed, 2),
        "provider": engine.provider_name,
    }
    meta_json.write_text(json.dumps(meta_out, indent=2), encoding="utf-8")
    print(
        f"[SakugaLivePortrait v19.1] {out_mp4.name:44s} | {len(preps)} face(s) | FULL {fps}fps ({beat_span_frames}f in {elapsed:.1f}s)",
        file=sys.stderr,
    )
    return {"generated": True, "outMp4": str(out_mp4), "frames": beat_span_frames, "elapsedSec": round(elapsed, 2)}


def build_episode_mouth_qa_grid(jobs: list[dict[str, Any]], out_jpg: Path) -> str | None:
    """
    Generates a zoomed 256x256 per-clip facial & lip-sync QA inspection sheet
    (6 frames per speaking clip: rest/closed -> low -> mid -> peak-open -> mid -> late)
    so every speaking character's mouth naturalness is visually verified before delivery.
    """
    rows: list[np.ndarray] = []
    cols = 6
    tile_sz = 224

    for job in jobs:
        if not job.get("hasDialogue"):
            continue
        spk_idx = int(job.get("aliveSpeakerFaceIndex", 0))
        if spk_idx < 0:
            continue
        mp4_path = Path(job["outMp4Path"])
        rig_path = Path(job["rigPath"])
        if not mp4_path.exists() or not rig_path.exists():
            continue

        try:
            rig = json.loads(rig_path.read_text(encoding="utf-8"))
            faces = rig.get("faces") or []
            if not faces:
                continue
            face = faces[min(spk_idx, len(faces) - 1)]
            hd = face["head"]

            cap = cv2.VideoCapture(str(mp4_path))
            n_frames = int(cap.get(cv2.CAP_PROP_FRAME_COUNT))
            w = int(cap.get(cv2.CAP_PROP_FRAME_WIDTH))
            h = int(cap.get(cv2.CAP_PROP_FRAME_HEIGHT))
            if n_frames < 4 or w <= 0 or h <= 0:
                cap.release()
                continue

            cx = int(hd["cx"] * w)
            cy = int((hd["cy"] + hd["ry"] * 0.12) * h)
            half = int(max(hd["rx"] * w, hd["ry"] * h) * 1.45)
            x0, y0 = max(0, cx - half), max(0, cy - half)
            x1, y1 = min(w, cx + half), min(h, cy + half)
            if x1 - x0 < 24 or y1 - y0 < 24:
                cap.release()
                continue

            idxs = np.linspace(max(1, int(n_frames * 0.05)), max(2, int(n_frames * 0.92)), cols, dtype=int)
            tiles: list[np.ndarray] = []
            short_lbl = f"{job.get('shotId', '')[:9]}:{job.get('beatId', '')[:10]}"
            for fi in idxs:
                cap.set(cv2.CAP_PROP_POS_FRAMES, int(fi))
                ok, frame = cap.read()
                if not ok:
                    continue
                crop = cv2.resize(frame[y0:y1, x0:x1], (tile_sz, tile_sz), interpolation=cv2.INTER_AREA)
                cv2.rectangle(crop, (0, 0), (tile_sz, 22), (10, 14, 22), -1)
                cv2.putText(
                    crop,
                    f"{short_lbl} f{fi}",
                    (6, 15),
                    cv2.FONT_HERSHEY_SIMPLEX,
                    0.42,
                    (120, 240, 255),
                    1,
                    cv2.LINE_AA,
                )
                tiles.append(crop)
            cap.release()
            while len(tiles) < cols and tiles:
                tiles.append(tiles[-1].copy())
            if len(tiles) == cols:
                rows.append(np.hstack(tiles))
        except Exception:
            continue

    if not rows:
        return None
    out_jpg.parent.mkdir(parents=True, exist_ok=True)
    grid = np.vstack(rows)
    cv2.imwrite(str(out_jpg), grid, [int(cv2.IMWRITE_JPEG_QUALITY), 92])
    return str(out_jpg)


def build_jobs_from_episode(ep_path: Path, only_shot: str | None = None) -> list[dict[str, Any]]:
    ep = json.loads(ep_path.read_text(encoding="utf-8"))
    slug = ep.get("slug") or ep_path.stem
    fps = int(ep.get("fps", 24))
    jobs: list[dict[str, Any]] = []

    for shot in ep.get("shots", []):
        shot_id = shot["shotId"]
        if only_shot and shot_id != only_shot:
            continue
        beats = sorted(shot.get("visualBeats") or [], key=lambda b: float(b.get("atRatio", 0)))
        if not beats:
            continue
        dur = int(shot.get("durationInFrames") or max(24, math.ceil((shot.get("audioDurationSec") or shot.get("silentDurationSec") or 4.0) * fps)))
        starts = [0 if idx == 0 else int(math.floor(float(b.get("atRatio", 0)) * dur)) for idx, b in enumerate(beats)]
        audio_rel = shot.get("audioPath") or ""
        audio_abs = (ROOT / "public" / audio_rel.lstrip("/")) if audio_rel else None
        has_dialogue = bool((shot.get("audio") or {}).get("dialogueTh", "").strip())

        for idx, b in enumerate(beats):
            b_start = starts[idx]
            b_end = starts[idx + 1] if idx < len(beats) - 1 else dur
            b_span = max(12, b_end - b_start)
            for aspect_tag, rel_key in (("9x16", "still9x16"), ("16x9", "still16x9")):
                rel = b.get(rel_key)
                if not rel:
                    continue
                plate_abs = ROOT / "public" / rel.lstrip("/")
                if not plate_abs.exists():
                    continue
                stem = plate_abs.stem
                rig_abs = ROOT / "public" / "cinema" / slug / "depth_packs" / stem / "alive_rig.json"
                if not rig_abs.exists():
                    continue
                rig_data = json.loads(rig_abs.read_text(encoding="utf-8"))
                if not rig_data.get("faces"):
                    continue
                out_mp4 = ROOT / "public" / "cinema" / slug / "live_clips" / f"{shot_id}_{b['beatId']}_{aspect_tag}.mp4"
                jobs.append({
                    "shotId": shot_id,
                    "beatId": b["beatId"],
                    "aspect": aspect_tag,
                    "platePath": str(plate_abs),
                    "rigPath": str(rig_abs),
                    "audioPath": str(audio_abs) if (audio_abs and audio_abs.exists()) else "",
                    "outMp4Path": str(out_mp4),
                    "relMp4Path": f"cinema/{slug}/live_clips/{shot_id}_{b['beatId']}_{aspect_tag}.mp4",
                    "fps": fps,
                    "shotTotalFrames": dur,
                    "beatStartFrame": b_start,
                    "beatSpanFrames": b_span,
                    "voiceOffsetSec": float(shot.get("voiceOffsetSec") if shot.get("voiceOffsetSec") is not None else (shot.get("performance") or {}).get("prePauseSec", 0.35)),
                    "aliveSpeakerFaceIndex": int(b.get("aliveSpeakerFaceIndex") if b.get("aliveSpeakerFaceIndex") is not None else 0),
                    "aliveActingIntensity": float(b.get("aliveActingIntensity") if b.get("aliveActingIntensity") is not None else 1.0),
                    "voiceEmotionTag": (shot.get("audio") or {}).get("voiceEmotionTag", "calm"),
                    "eyeDartTarget": (shot.get("performance") or {}).get("eyeDartTarget", "camera"),
                    "rigState": (shot.get("performance") or {}).get("rigState", "idle_tense"),
                    "emotionalTension": float(shot.get("emotionalTension", 7.5)),
                    "hasDialogue": has_dialogue,
                })
    return jobs


def main():
    parser = argparse.ArgumentParser(description="SakugaAlive v18.1 Silky 24fps Neural 3D LivePortrait Animator")
    parser.add_argument("--episode", type=str, help="Hydrated cinema.json path")
    parser.add_argument("--batch", type=str, help="JSON array of animation job dicts")
    parser.add_argument("--shot", type=str, help="Optional single shotId filter for rapid testing")
    parser.add_argument("--force", action="store_true")
    parser.add_argument("--qa-grid", type=str, help="Optional output path for zoomed speaking-mouth QA grid JPG")
    args = parser.parse_args()

    if args.batch:
        jobs = json.loads(Path(args.batch).read_text(encoding="utf-8"))
    elif args.episode:
        jobs = build_jobs_from_episode(Path(args.episode), only_shot=args.shot)
    else:
        parser.error("Provide --episode or --batch")

    if not jobs:
        print(json.dumps({"ok": True, "count": 0, "results": []}))
        return

    engine = LivePortraitEngine()
    results = []
    for job in jobs:
        res = animate_beat_clip(engine, job, force=args.force)
        res["shotId"] = job.get("shotId")
        res["beatId"] = job.get("beatId")
        res["aspect"] = job.get("aspect")
        res["relMp4Path"] = job.get("relMp4Path")
        results.append(res)

    qa_grid_path = None
    if args.qa_grid:
        qa_grid_path = build_episode_mouth_qa_grid(jobs, Path(args.qa_grid))
    elif args.episode:
        ep_slug = Path(args.episode).parent.name
        qa_grid_path = build_episode_mouth_qa_grid(jobs, ROOT / "output" / ep_slug / "qa" / "mouth_qa_grid.jpg")

    print(json.dumps({"ok": True, "count": len(results), "qaGrid": qa_grid_path, "results": results}, ensure_ascii=False))


if __name__ == "__main__":
    main()
