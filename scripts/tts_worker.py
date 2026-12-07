#!/usr/bin/env python3
"""
AutoCartoon Studio - Natural Thai TTS Worker (edge-tts + Breath Pauses + WordBoundary Timestamps)
Generates natural-sounding Thai voiceovers with real breath pauses between clauses
and extracts exact millisecond WordBoundary timestamps for zero-drift captions.
"""

import argparse
import asyncio
import json
import re
import subprocess
import sys
import tempfile
import wave
from pathlib import Path

try:
    import edge_tts
except ImportError:
    print(
        json.dumps(
            {"error": "edge-tts is not installed. Run: pip install edge-tts mutagen"},
            ensure_ascii=False,
        ),
        file=sys.stderr,
    )
    sys.exit(2)

try:
    from mutagen.mp3 import MP3
except ImportError:
    MP3 = None


def measure_duration_seconds(audio_path: str) -> float:
    p = Path(audio_path)
    if not p.exists() or p.stat().st_size == 0:
        return 0.0

    if p.suffix.lower() == ".mp3" and MP3 is not None:
        try:
            audio = MP3(audio_path)
            if audio.info and audio.info.length > 0:
                return float(audio.info.length)
        except Exception:
            pass

    if p.suffix.lower() == ".wav":
        try:
            with wave.open(audio_path, "rb") as wf:
                frames = wf.getnframes()
                rate = wf.getframerate()
                if rate > 0:
                    return frames / float(rate)
        except Exception:
            pass

    return max(1.0, p.stat().st_size / 6000.0)


def strip_inline_tags(text: str) -> str:
    cleaned = re.sub(r"<short pause>", "... ", text, flags=re.IGNORECASE)
    cleaned = re.sub(r"<[^>]+>", " ", cleaned)
    return " ".join(cleaned.strip().split())


def split_into_breath_clauses(text: str) -> list[tuple[str, float]]:
    """
    Splits long Thai documentary paragraphs into natural human breathing clauses
    (each with an appropriate trailing breath pause in seconds: 0.35s - 0.65s).
    """
    # Split on ellipsis (...), question marks, exclamation marks, or Thai clause spaces
    raw_parts = re.split(r"(\.\.\.|…|\?|!|\s{1,})", text)
    clauses: list[tuple[str, float]] = []
    buf = ""

    for part in raw_parts:
        if not part:
            continue
        if part in ("...", "…", "?", "!"):
            buf = (buf + part).strip()
            if len(buf) >= 12:
                pause = 0.62 if part in ("...", "…", "?") else 0.48
                clauses.append((buf, pause))
                buf = ""
        elif part.isspace():
            # Keep short words joined (e.g. English terms, "พ.ศ. 2541", "Sony a6700")
            if len(buf) >= 34 and not re.search(r"[A-Za-z0-9]$", buf):
                clauses.append((buf.strip(), 0.38))
                buf = ""
            else:
                buf += " "
        else:
            buf += part

    if buf.strip():
        clauses.append((buf.strip(), 0.0))

    # Avoid tiny orphan tail clauses (< 14 chars) by merging into previous clause
    merged: list[tuple[str, float]] = []
    for txt, pause in clauses:
        if merged and len(txt) < 14:
            prev_txt, _ = merged[-1]
            merged[-1] = (f"{prev_txt} {txt}", pause)
        else:
            merged.append((txt, pause))

    return merged if merged else [(text, 0.0)]


async def synthesize_single_segment(
    text: str,
    output_path: str,
    voice: str,
    rate: str,
    pitch: str,
    volume: str,
    retries: int = 6,
) -> tuple[float, list[dict]]:
    # Edge-TTS th-TH-PremwadeeNeural drops WebSocket (1006) on literal "..." / "…" or tiny bare fragments
    spoken_seg = re.sub(r"\.{2,}|…+", ", ", text).strip()
    spoken_seg = re.sub(r"\s*,\s*$", "", spoken_seg).strip()
    if not spoken_seg:
        spoken_seg = text.strip()
    last_err = None
    for attempt in range(1, retries + 1):
        try:
            use_voice = voice
            if voice == "th-TH-PremwadeeNeural" and attempt >= 3:
                use_voice = "en-US-AvaMultilingualNeural" if attempt <= 4 else "en-US-EmmaMultilingualNeural"
            use_rate = rate if attempt in (1, 3) else "+0%"
            use_pitch = pitch if attempt in (1, 3) else "+0Hz"
            use_boundary = (
                "WordBoundary"
                if attempt == 1 and use_voice != "th-TH-PremwadeeNeural"
                else "SentenceBoundary"
            )
            send_text = spoken_seg if attempt <= 3 else (spoken_seg.rstrip("!?., ") + ".")

            communicate = edge_tts.Communicate(
                text=send_text,
                voice=use_voice,
                rate=use_rate,
                pitch=use_pitch,
                volume=volume,
                boundary=use_boundary,
            )
            word_timings = []
            with open(output_path, "wb") as audio_file:
                async for chunk in communicate.stream():
                    ctype = chunk.get("type")
                    if ctype == "audio":
                        audio_file.write(chunk["data"])
                    elif ctype in ("WordBoundary", "SentenceBoundary"):
                        offset_sec = chunk.get("offset", 0) / 10_000_000.0
                        dur_sec = chunk.get("duration", 0) / 10_000_000.0
                        wtext = (chunk.get("text") or "").strip()
                        if wtext:
                            word_timings.append(
                                {
                                    "text": wtext,
                                    "startSec": round(offset_sec, 3),
                                    "endSec": round(offset_sec + max(0.06, dur_sec), 3),
                                }
                            )

            duration = measure_duration_seconds(output_path)
            if duration > 0:
                return duration, word_timings
        except Exception as exc:
            last_err = str(exc)
            if attempt < retries:
                await asyncio.sleep(1.0 * attempt)

    raise RuntimeError(f"TTS failed after {retries} retries: {last_err}")


def concat_segments_with_pauses(
    ffmpeg_path: str,
    segment_specs: list[tuple[str, float]],
    final_output: str,
) -> list[float]:
    """
    Concatenates MP3 clause segments with exact natural silence pauses using ffmpeg
    and returns actual start offsets (seconds) for each segment so WordBoundary timings stay 100% locked.
    """
    temp_dir = Path(segment_specs[0][0]).parent
    list_file = temp_dir / "concat.txt"
    entries: list[str] = []
    start_offsets: list[float] = []
    cursor = 0.0

    for idx, (seg_path, pause_sec) in enumerate(segment_specs):
        start_offsets.append(cursor)
        seg_dur = measure_duration_seconds(seg_path)
        norm_seg = seg_path.replace("\\", "/").replace("'", "'\\''")
        entries.append(f"file '{norm_seg}'")
        cursor += seg_dur

        if pause_sec > 0.05 and idx < len(segment_specs) - 1:
            sil_path = str(temp_dir / f"sil_{idx}.mp3")
            subprocess.run(
                [
                    ffmpeg_path,
                    "-y",
                    "-f",
                    "lavfi",
                    "-i",
                    "anullsrc=r=24000:cl=mono",
                    "-t",
                    f"{pause_sec:.3f}",
                    "-c:a",
                    "libmp3lame",
                    "-b:a",
                    "48k",
                    sil_path,
                ],
                check=True,
                stdout=subprocess.DEVNULL,
                stderr=subprocess.DEVNULL,
            )
            norm_sil = sil_path.replace("\\", "/").replace("'", "'\\''")
            entries.append(f"file '{norm_sil}'")
            cursor += measure_duration_seconds(sil_path)

    list_file.write_text("\n".join(entries), encoding="utf-8")
    subprocess.run(
        [
            ffmpeg_path,
            "-y",
            "-f",
            "concat",
            "-safe",
            "0",
            "-i",
            str(list_file),
            "-c:a",
            "libmp3lame",
            "-ar",
            "44100",
            "-ac",
            "1",
            "-b:a",
            "192k",
            final_output,
        ],
        check=True,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )
    return start_offsets


async def synthesize_one(
    text: str,
    output_path: str,
    voice: str = "th-TH-NiwatNeural",
    rate: str = "+0%",
    pitch: str = "+0Hz",
    volume: str = "+0%",
    humanize_pauses: bool = False,
    ffmpeg_path: str = "",
    retries: int = 6,
) -> dict:
    Path(output_path).parent.mkdir(parents=True, exist_ok=True)
    clean_text = strip_inline_tags(text)
    if not clean_text:
        clean_text = "..."

    # Documentary mode: synthesize clause-by-clause with real human breathing pauses
    # (Skip clause splitting for PremwadeeNeural which rejects short clauses; gracefully fall back to full text on any error)
    if humanize_pauses and ffmpeg_path and len(clean_text) > 55 and voice != "th-TH-PremwadeeNeural":
        clauses = split_into_breath_clauses(clean_text)
        if len(clauses) >= 2:
            try:
                with tempfile.TemporaryDirectory(prefix="tts_clauses_") as tmp:
                    seg_specs: list[tuple[str, float]] = []
                    seg_timings: list[list[dict]] = []
                    for idx, (clause_text, pause_sec) in enumerate(clauses):
                        seg_file = str(Path(tmp) / f"seg_{idx:02d}.mp3")
                        _, timings = await synthesize_single_segment(
                            text=clause_text,
                            output_path=seg_file,
                            voice=voice,
                            rate=rate,
                            pitch=pitch,
                            volume=volume,
                            retries=retries,
                        )
                        seg_specs.append((seg_file, pause_sec))
                        seg_timings.append(timings)

                    offsets = concat_segments_with_pauses(ffmpeg_path, seg_specs, output_path)
                    merged_timings: list[dict] = []
                    for base_offset, timings in zip(offsets, seg_timings):
                        for t in timings:
                            merged_timings.append(
                                {
                                    "text": t["text"],
                                    "startSec": round(base_offset + t["startSec"], 3),
                                    "endSec": round(base_offset + t["endSec"], 3),
                                }
                            )

                    duration = measure_duration_seconds(output_path)
                    return {
                        "output": output_path,
                        "duration": round(duration, 3),
                        "voice": voice,
                        "timings": merged_timings,
                        "ok": True,
                    }
            except Exception:
                pass

    duration, word_timings = await synthesize_single_segment(
        text=clean_text,
        output_path=output_path,
        voice=voice,
        rate=rate,
        pitch=pitch,
        volume=volume,
        retries=retries,
    )
    return {
        "output": output_path,
        "duration": round(duration, 3),
        "voice": voice,
        "timings": word_timings,
        "ok": True,
    }


async def run_batch(manifest_path: str) -> list:
    with open(manifest_path, "r", encoding="utf-8") as f:
        items = json.load(f)

    semaphore = asyncio.Semaphore(2)

    async def process_item(item: dict) -> dict:
        async with semaphore:
            res = await synthesize_one(
                text=item["text"],
                output_path=item["output"],
                voice=item.get("voice", "th-TH-NiwatNeural"),
                rate=item.get("rate", "+0%"),
                pitch=item.get("pitch", "+0Hz"),
                volume=item.get("volume", "+0%"),
                humanize_pauses=bool(item.get("humanizePauses", False)),
                ffmpeg_path=item.get("ffmpegPath", ""),
            )
            await asyncio.sleep(0.25)
            return {
                "sceneId": item.get("sceneId", ""),
                **res,
            }

    tasks = [process_item(item) for item in items]
    return list(await asyncio.gather(*tasks))


def main():
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8")

    parser = argparse.ArgumentParser(description="AutoCartoon Studio TTS Worker")
    parser.add_argument("--batch", type=str, help="Path to batch JSON manifest")
    parser.add_argument("--text", type=str, help="Single text to synthesize")
    parser.add_argument("--output", type=str, help="Output MP3 path")
    parser.add_argument("--voice", type=str, default="th-TH-NiwatNeural")
    parser.add_argument("--rate", type=str, default="+0%")
    parser.add_argument("--pitch", type=str, default="+0Hz")
    parser.add_argument("--volume", type=str, default="+0%")
    args = parser.parse_args()

    if args.batch:
        results = asyncio.run(run_batch(args.batch))
        print(json.dumps({"ok": True, "results": results}, ensure_ascii=False))
    elif args.text and args.output:
        res = asyncio.run(
            synthesize_one(
                text=args.text,
                output_path=args.output,
                voice=args.voice,
                rate=args.rate,
                pitch=args.pitch,
                volume=args.volume,
            )
        )
        print(json.dumps(res, ensure_ascii=False))
    else:
        parser.error("Provide either --batch <manifest.json> or both --text and --output")


if __name__ == "__main__":
    main()
