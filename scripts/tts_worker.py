#!/usr/bin/env python3
"""
AutoCartoon Studio - Expressive Thai TTS Worker (edge-tts + Word Timestamps + mutagen)
Generates natural Thai voiceovers with per-character age/emotion prosody (rate, pitch, volume)
and extracts exact word/sentence timing boundaries for TikTok Kinetic Captions.
"""

import argparse
import asyncio
import json
import sys
import wave
from pathlib import Path

try:
    import edge_tts
except ImportError:
    print(
        json.dumps(
            {
                "error": "edge-tts is not installed. Run: pip install edge-tts mutagen"
            },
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

    return max(1.2, p.stat().st_size / 6000.0)


def strip_inline_tags(text: str) -> str:
    """Remove Gemini-style <breath>/<short pause> inline tags for edge-tts compatibility."""
    import re
    cleaned = re.sub(r"<short pause>", "... ", text, flags=re.IGNORECASE)
    cleaned = re.sub(r"<[^>]+>", " ", cleaned)
    return " ".join(cleaned.strip().split())


async def synthesize_one(
    text: str,
    output_path: str,
    voice: str = "th-TH-NiwatNeural",
    rate: str = "+10%",
    pitch: str = "+0Hz",
    volume: str = "+0%",
    retries: int = 3,
) -> dict:
    Path(output_path).parent.mkdir(parents=True, exist_ok=True)
    clean_text = strip_inline_tags(text)
    if not clean_text:
        clean_text = "..."

    last_err = None
    for attempt in range(1, retries + 1):
        try:
            # On retry 2+, fall back cleanly to ultra-reliable voices & neutral prosody
            use_voice = voice
            if attempt >= 2 and voice == "th-TH-PremwadeeNeural":
                use_voice = "en-US-AvaMultilingualNeural"
            elif attempt == retries and voice != "th-TH-NiwatNeural":
                use_voice = "th-TH-NiwatNeural"
            use_rate = rate if attempt == 1 else ("+6%" if attempt == 2 else "+0%")
            use_pitch = pitch if attempt == 1 else "+0Hz"

            communicate = edge_tts.Communicate(
                text=clean_text,
                voice=use_voice,
                rate=use_rate,
                pitch=use_pitch,
                volume=volume,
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
                                    "endSec": round(offset_sec + max(0.08, dur_sec), 3),
                                }
                            )

            duration = measure_duration_seconds(output_path)
            if duration > 0:
                return {
                    "output": output_path,
                    "duration": round(duration, 3),
                    "voice": voice,
                    "timings": word_timings,
                    "ok": True,
                }
        except Exception as exc:
            last_err = str(exc)
            if attempt < retries:
                await asyncio.sleep(1.0 * attempt)

    raise RuntimeError(f"TTS failed after {retries} retries: {last_err}")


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
                rate=item.get("rate", "+10%"),
                pitch=item.get("pitch", "+0Hz"),
                volume=item.get("volume", "+0%"),
            )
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
    parser.add_argument("--rate", type=str, default="+10%")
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
