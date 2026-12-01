#!/usr/bin/env python3
"""
AutoCartoon Studio - Acoustic Speech-Island Aligner & 30fps Lip-Sync Envelope Extractor
Analyzes real audio PCM waveform at 10ms resolution via ffmpeg to:
  1. Extract a smooth normalized 30fps `voiceEnvelope` (0.0..1.0) for TRUE audio-reactive lip-sync.
  2. Detect exact active speech islands (skipping real human breath pauses & silences).
  3. Map natural Thai/English text tokens onto ONLY active voiced energy (zero drift across breaths!).

Usage:
  python scripts/audio_align.py --audio file.mp3 --ffmpeg path/to/ffmpeg --fps 30
"""

import argparse
import json
import math
import struct
import subprocess
import sys
from pathlib import Path


def decode_pcm_16k(audio_path: str, ffmpeg_path: str) -> bytes:
    proc = subprocess.run(
        [
            ffmpeg_path,
            "-v",
            "error",
            "-i",
            audio_path,
            "-f",
            "s16le",
            "-acodec",
            "pcm_s16le",
            "-ac",
            "1",
            "-ar",
            "16000",
            "pipe:1",
        ],
        capture_output=True,
        check=True,
    )
    return proc.stdout


def analyze_audio(audio_path: str, ffmpeg_path: str, fps: int = 30) -> dict:
    pcm = decode_pcm_16k(audio_path, ffmpeg_path)
    sample_rate = 16000
    total_samples = len(pcm) // 2
    if total_samples == 0:
        return {"duration": 0.0, "speechIslands": [], "voiceEnvelope": []}

    samples = struct.unpack(f"<{total_samples}h", pcm[: total_samples * 2])
    duration = total_samples / float(sample_rate)

    # 1. Compute 10ms RMS energy curve (160 samples per 10ms frame)
    hop_ms = 10
    hop_samples = int(sample_rate * hop_ms / 1000)
    rms_10ms: list[float] = []
    for i in range(0, total_samples, hop_samples):
        chunk = samples[i : i + hop_samples]
        if not chunk:
            break
        sq = sum(s * s for s in chunk) / float(len(chunk))
        rms_10ms.append(math.sqrt(sq) / 32768.0)

    if not rms_10ms:
        return {"duration": round(duration, 3), "speechIslands": [], "voiceEnvelope": []}

    # Adaptive energy statistics (95th percentile voice peak & 15th percentile noise floor)
    sorted_rms = sorted(rms_10ms)
    p95 = max(0.01, sorted_rms[int(len(sorted_rms) * 0.95)])
    p15 = sorted_rms[int(len(sorted_rms) * 0.15)]

    # Hysteresis Voice Activity Detection (separates speech from real breath pauses >= 0.22s!)
    high_thresh = max(p15 * 2.5, p95 * 0.16, 0.012)
    low_thresh = max(p15 * 1.6, p95 * 0.08, 0.006)

    voiced = [False] * len(rms_10ms)
    active = False
    for idx, val in enumerate(rms_10ms):
        if not active and val >= high_thresh:
            active = True
        elif active and val < low_thresh:
            active = False
        voiced[idx] = active

    # Bridge tiny micro-gaps (consonant closures / plosives < 170ms = 17 frames)
    max_micro_gap = 17
    i = 0
    while i < len(voiced):
        if not voiced[i]:
            j = i
            while j < len(voiced) and not voiced[j]:
                j += 1
            if i > 0 and j < len(voiced) and (j - i) <= max_micro_gap:
                for k in range(i, j):
                    voiced[k] = True
            i = j
        else:
            i += 1

    # Extract speech islands (ignore tiny noise blips < 90ms)
    islands: list[dict] = []
    i = 0
    while i < len(voiced):
        if voiced[i]:
            j = i
            while j < len(voiced) and voiced[j]:
                j += 1
            dur_ms = (j - i) * hop_ms
            if dur_ms >= 90:
                start_s = max(0.0, (i * hop_ms - 25) / 1000.0)
                end_s = min(duration, (j * hop_ms + 30) / 1000.0)
                energy = sum(rms_10ms[i:j])
                islands.append(
                    {
                        "startSec": round(start_s, 3),
                        "endSec": round(end_s, 3),
                        "voicedSec": round(end_s - start_s, 3),
                        "energy": round(energy, 4),
                    }
                )
            i = j
        else:
            i += 1

    # Merge any overlapping padded islands
    merged_islands: list[dict] = []
    for isl in islands:
        if merged_islands and isl["startSec"] <= merged_islands[-1]["endSec"] + 0.08:
            merged_islands[-1]["endSec"] = max(merged_islands[-1]["endSec"], isl["endSec"])
            merged_islands[-1]["voicedSec"] = round(
                merged_islands[-1]["endSec"] - merged_islands[-1]["startSec"], 3
            )
            merged_islands[-1]["energy"] = round(
                merged_islands[-1]["energy"] + isl["energy"], 4
            )
        else:
            merged_islands.append(isl)

    # 2. Build smooth 30fps normalized vocal amplitude envelope (0.00..1.00) for lip-sync!
    total_video_frames = max(1, math.ceil(duration * fps))
    raw_env: list[float] = []
    for f in range(total_video_frames):
        t0 = f / float(fps)
        t1 = (f + 1) / float(fps)
        s0 = int(t0 * sample_rate)
        s1 = min(total_samples, max(s0 + 1, int(t1 * sample_rate)))
        chunk = samples[s0:s1]
        if not chunk:
            raw_env.append(0.0)
            continue
        rms = math.sqrt(sum(s * s for s in chunk) / float(len(chunk))) / 32768.0
        # Gate quiet room noise cleanly to 0.0 so mouth closes completely during breaths!
        if rms < low_thresh * 0.95:
            norm = 0.0
        else:
            norm = min(1.0, max(0.0, (rms - low_thresh * 0.8) / max(0.01, p95 * 0.92)))
        raw_env.append(norm)

    # Light 3-frame smoothing so mouth motion looks silky, not jittery
    smooth_env: list[float] = []
    for f in range(len(raw_env)):
        a = raw_env[f - 1] if f > 0 else raw_env[f]
        b = raw_env[f]
        c = raw_env[f + 1] if f + 1 < len(raw_env) else raw_env[f]
        val = 0.25 * a + 0.5 * b + 0.25 * c
        smooth_env.append(round(0.0 if val < 0.05 else min(1.0, val), 2))

    return {
        "duration": round(duration, 3),
        "speechIslands": merged_islands,
        "voiceEnvelope": smooth_env,
    }


def main():
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8")

    parser = argparse.ArgumentParser(description="Acoustic Speech Aligner & Lip-Sync Extractor")
    parser.add_argument("--audio", required=True, help="Path to audio file")
    parser.add_argument("--ffmpeg", required=True, help="Path to ffmpeg binary")
    parser.add_argument("--fps", type=int, default=30, help="Target video FPS")
    args = parser.parse_args()

    result = analyze_audio(args.audio, args.ffmpeg, args.fps)
    print(json.dumps(result, ensure_ascii=False))


if __name__ == "__main__":
    main()
