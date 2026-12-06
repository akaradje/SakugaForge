#!/usr/bin/env python3
"""
SakugaForge v12.0 : AI Director's Eye — Local OpenCV Visual Motion Telemetry & Contact Sheet Builder
----------------------------------------------------------------------------------------------------
1. Scans a rendered MP4 video at 2 fps using OpenCV to measure visual motion entropy per second.
2. Detects Visual Dead-Zones (continuous low-motion stretches >= 2.8s where retention drops!).
3. Extracts 1 crisp representative frame per shot (aligned to cinema.json shot timeline) and
   assembles an annotated Director's Contact Sheet JPEG ready for Multimodal Vision QA.

Usage:
  python scripts/motion_entropy_analyzer.py --video output/<slug>/final_9x16.mp4 --meta output/<slug>/cinema.json --out-sheet output/<slug>/director_contact_sheet.jpg
"""

import argparse
import json
import math
from pathlib import Path

import cv2
import numpy as np
from PIL import Image, ImageDraw


def analyze_video(video_path: Path, meta_path: Path | None, out_sheet: Path) -> dict:
    cap = cv2.VideoCapture(str(video_path))
    if not cap.isOpened():
        raise RuntimeError(f"Cannot open video: {video_path}")

    fps = cap.get(cv2.CAP_PROP_FPS) or 24.0
    total_frames = int(cap.get(cv2.CAP_PROP_FRAME_COUNT) or 0)
    duration_sec = total_frames / max(fps, 1.0)
    width = int(cap.get(cv2.CAP_PROP_FRAME_WIDTH) or 0)
    height = int(cap.get(cv2.CAP_PROP_FRAME_HEIGHT) or 0)

    # 1. Sample 2 frames/sec to compute continuous visual motion energy
    sample_interval = max(1, int(round(fps * 0.5)))
    prev_small = None
    motion_samples = []  # (time_sec, energy)

    frame_idx = 0
    while True:
        ret, frame = cap.read()
        if not ret:
            break
        if frame_idx % sample_interval == 0:
            gray = cv2.cvtColor(frame, cv2.COLOR_BGR2GRAY)
            small = cv2.resize(gray, (160, 284 if height > width else 90), interpolation=cv2.INTER_AREA).astype(np.float32)
            t_sec = frame_idx / fps
            if prev_small is not None:
                diff = float(np.mean(np.abs(small - prev_small)))
                motion_samples.append((round(t_sec, 2), round(diff, 3)))
            prev_small = small
        frame_idx += 1

    # 2. Detect visual dead zones (>= 2.8s below motion threshold 1.15 luma diff)
    dead_zones = []
    dead_thresh = 1.15
    run_start = None
    run_vals = []
    for t_sec, energy in motion_samples:
        if energy < dead_thresh:
            if run_start is None:
                run_start = t_sec
                run_vals = [energy]
            else:
                run_vals.append(energy)
        else:
            if run_start is not None:
                dur = t_sec - run_start
                if dur >= 2.8:
                    dead_zones.append({
                        "startSec": round(run_start, 2),
                        "endSec": round(t_sec, 2),
                        "durationSec": round(dur, 2),
                        "meanMotion": round(float(np.mean(run_vals)), 3),
                        "noteTh": f"ช่วงวินาทีที่ {run_start:.1f}-{t_sec:.1f} ภาพนิ่งต่อเนื่อง {dur:.1f} วิ (แรงขยับเฉลี่ย {float(np.mean(run_vals)):.2f})",
                    })
                run_start = None
                run_vals = []
    if run_start is not None and motion_samples:
        end_t = motion_samples[-1][0]
        dur = end_t - run_start
        if dur >= 2.8:
            dead_zones.append({
                "startSec": round(run_start, 2),
                "endSec": round(end_t, 2),
                "durationSec": round(dur, 2),
                "meanMotion": round(float(np.mean(run_vals)), 3),
                "noteTh": f"ช่วงวินาทีที่ {run_start:.1f}-{end_t:.1f} ภาพนิ่งต่อเนื่อง {dur:.1f} วิ (แรงขยับเฉลี่ย {float(np.mean(run_vals)):.2f})",
            })

    # 3. Determine shot midpoints from cinema.json (or uniform 10-tile grid fallback)
    shot_targets = []
    if meta_path and meta_path.exists():
        proj = json.loads(meta_path.read_text(encoding="utf-8-sig"))
        proj_fps = proj.get("fps") or fps
        cur_frame = 0
        for idx, sh in enumerate(proj.get("shots", [])):
            dur_f = int(sh.get("durationInFrames") or round((sh.get("audioDurationSec") or 4.0) * proj_fps))
            mid_sec = (cur_frame + dur_f * 0.52) / max(proj_fps, 1.0)
            mid_sec = min(max(0.2, mid_sec), max(0.3, duration_sec - 0.2))
            shot_targets.append({
                "shotId": sh.get("shotId", f"s{idx+1:02d}"),
                "startSec": round(cur_frame / max(proj_fps, 1.0), 2),
                "endSec": round((cur_frame + dur_f) / max(proj_fps, 1.0), 2),
                "midSec": round(mid_sec, 2),
                "sceneMode": (sh.get("dramaStage") or {}).get("sceneMode", "illustrated"),
            })
            cur_frame += dur_f
    else:
        n_tiles = min(12, max(6, int(round(duration_sec / 8.0))))
        for i in range(n_tiles):
            mid_sec = (i + 0.5) * (duration_sec / n_tiles)
            shot_targets.append({
                "shotId": f"t{i+1:02d}",
                "startSec": round(i * (duration_sec / n_tiles), 2),
                "endSec": round((i + 1) * (duration_sec / n_tiles), 2),
                "midSec": round(mid_sec, 2),
                "sceneMode": "unknown",
            })

    # 4. Build annotated Director's Contact Sheet (crisp grid up to 4 columns)
    tiles = []
    is_vert = height > width
    tile_w = 300 if is_vert else 420
    tile_h = int(round(tile_w * (height / max(width, 1))))

    for st in shot_targets:
        target_frame = int(round(st["midSec"] * fps))
        cap.set(cv2.CAP_PROP_POS_FRAMES, min(max(0, target_frame), max(0, total_frames - 1)))
        ok, bgr = cap.read()
        if not ok:
            continue
        rgb = cv2.cvtColor(bgr, cv2.COLOR_BGR2RGB)
        pil_tile = Image.fromarray(rgb).resize((tile_w, tile_h), Image.Resampling.LANCZOS)

        # Compute shot mean motion energy from motion_samples
        s_vals = [e for (t, e) in motion_samples if st["startSec"] <= t <= st["endSec"]]
        shot_motion = round(float(np.mean(s_vals)), 2) if s_vals else 0.0
        st["meanMotion"] = shot_motion

        # Stamp minimal crisp header banner on tile for Vision Critic identification
        draw = ImageDraw.Draw(pil_tile)
        draw.rectangle([0, 0, tile_w, 30], fill=(12, 18, 28))
        badge_color = (248, 113, 113) if shot_motion < 1.25 else (52, 211, 153)
        draw.text((8, 7), f"{st['shotId'].upper()} | {st['midSec']:.1f}s | M:{shot_motion:.1f}", fill=badge_color)
        tiles.append(pil_tile)

    cap.release()

    if tiles:
        cols = min(4, len(tiles))
        rows = math.ceil(len(tiles) / cols)
        pad = 12
        sheet_w = cols * tile_w + (cols + 1) * pad
        sheet_h = rows * tile_h + (rows + 1) * pad
        sheet = Image.new("RGB", (sheet_w, sheet_h), (8, 12, 20))
        for idx, tile in enumerate(tiles):
            r = idx // cols
            c = idx % cols
            x = pad + c * (tile_w + pad)
            y = pad + r * (tile_h + pad)
            sheet.paste(tile, (x, y))
        out_sheet.parent.mkdir(parents=True, exist_ok=True)
        sheet.save(out_sheet, "JPEG", quality=88)

    all_energies = [e for (_, e) in motion_samples]
    result = {
        "videoPath": str(video_path),
        "contactSheetPath": str(out_sheet),
        "width": width,
        "height": height,
        "fps": round(fps, 2),
        "durationSec": round(duration_sec, 2),
        "meanMotionEnergy": round(float(np.mean(all_energies)), 3) if all_energies else 0.0,
        "deadZones": dead_zones,
        "shots": shot_targets,
    }
    print("JSON_RESULT:" + json.dumps(result, ensure_ascii=False))
    return result


def main():
    parser = argparse.ArgumentParser(description="SakugaForge v12.0 AI Director's Eye Motion & Contact Sheet Analyzer")
    parser.add_argument("--video", type=Path, required=True, help="Rendered MP4 video path")
    parser.add_argument("--meta", type=Path, help="Optional hydrated cinema.json timeline path")
    parser.add_argument("--out-sheet", type=Path, required=True, help="Output JPEG contact sheet path")
    args = parser.parse_args()
    analyze_video(args.video, args.meta, args.out_sheet)


if __name__ == "__main__":
    main()
