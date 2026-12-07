#!/usr/bin/env python3
"""
SakugaForge v16.0 : SakugaScoop™ Real-Photo & Entity Dossier Fetcher
--------------------------------------------------------------------
Fetches verified, high-resolution, legally-clean real-world photographs for news & documentary
episodes from Wikipedia REST API v1 and Wikimedia Commons (with automatic OpenCV face-centered
focal-point detection so portraits NEVER get their heads cropped in 9:16 or 16:9 broadcast frames!).

Usage:
  python scripts/fetch_news_media.py --slug knowledge-mancity-958-pages --batch batch.json
  python scripts/fetch_news_media.py --slug knowledge-mancity-958-pages --id mancini --query "Roberto Mancini"
"""

import argparse
import hashlib
import io
import json
import re
import sys
import time
import urllib.parse
import urllib.request
from pathlib import Path

import cv2
import numpy as np
from PIL import Image, ImageOps

ROOT = Path(__file__).resolve().parent.parent
USER_AGENT = "SakugaForgeScoop/16.0 (https://github.com/akaradje/SakugaForge; news-visual-research)"

BAD_FILENAME_KEYWORDS = (
    "flag_of",
    "flag ",
    "coat_of_arms",
    "emblem",
    "logo",
    "signature",
    "autograph",
    "map",
    "locator",
    "diagram",
    "icon",
    "crest",
    "seal_of",
    "symbol",
    "blank",
    "placeholder",
    "kit_body",
    "kit_shorts",
)


def http_get_json(url: str, timeout: int = 18) -> dict | list | None:
    req = urllib.request.Request(url, headers={"User-Agent": USER_AGENT, "Accept": "application/json"})
    try:
        with urllib.request.urlopen(req, timeout=timeout) as resp:
            return json.loads(resp.read().decode("utf-8", errors="replace"))
    except Exception as exc:
        print(f"WARN_HTTP_JSON ({url[:90]}): {exc}", file=sys.stderr)
        return None


def http_get_bytes(url: str, timeout: int = 24) -> bytes | None:
    req = urllib.request.Request(url, headers={"User-Agent": USER_AGENT})
    try:
        with urllib.request.urlopen(req, timeout=timeout) as resp:
            return resp.read()
    except Exception as exc:
        print(f"WARN_HTTP_BYTES ({url[:90]}): {exc}", file=sys.stderr)
        return None


def is_usable_photo_url(url: str, title: str = "") -> bool:
    low = (url + " " + title).lower()
    if any(ext in low for ext in (".svg", ".gif", ".ogv", ".webm", ".pdf", ".tif", ".tiff")):
        return False
    if any(bad in low for bad in BAD_FILENAME_KEYWORDS):
        return False
    return True


def fetch_wikipedia_summary(title: str) -> dict | None:
    encoded = urllib.parse.quote(title.replace(" ", "_"), safe="")
    url = f"https://en.wikipedia.org/api/rest_v1/page/summary/{encoded}"
    data = http_get_json(url)
    if isinstance(data, dict) and data.get("type") not in ("disambiguation", "https://mediawiki.org/wiki/HyperSwitch/errors/not_found"):
        return data
    return None


def search_wikipedia_titles(query: str, limit: int = 5) -> list[str]:
    q = urllib.parse.quote(query)
    url = f"https://en.wikipedia.org/w/api.php?action=opensearch&search={q}&limit={limit}&namespace=0&format=json"
    data = http_get_json(url)
    if isinstance(data, list) and len(data) >= 2 and isinstance(data[1], list):
        return [str(t) for t in data[1] if t]
    return []


def search_commons_photos(query: str, limit: int = 10) -> list[dict]:
    q = urllib.parse.quote(query)
    url = (
        "https://commons.wikimedia.org/w/api.php?action=query"
        "&generator=search&gsrnamespace=6"
        f"&gsrsearch={q}&gsrlimit={limit}"
        "&prop=imageinfo&iiprop=url|size|mime|extmetadata&iiurlwidth=1400&format=json"
    )
    data = http_get_json(url)
    if not isinstance(data, dict):
        return []
    pages = (data.get("query") or {}).get("pages") or {}
    candidates = []
    for _, page in pages.items():
        title = str(page.get("title") or "")
        infos = page.get("imageinfo") or []
        if not infos:
            continue
        info = infos[0]
        mime = str(info.get("mime") or "").lower()
        if mime not in ("image/jpeg", "image/png", "image/webp"):
            continue
        w = int(info.get("width") or 0)
        h = int(info.get("height") or 0)
        if w < 420 or h < 300:
            continue
        chosen_url = str(info.get("thumburl") or info.get("url") or "")
        if not chosen_url or not is_usable_photo_url(chosen_url, title):
            continue
        meta = info.get("extmetadata") or {}
        artist_raw = str((meta.get("Artist") or {}).get("value") or "")
        artist_clean = re.sub(r"<[^>]+>", "", artist_raw).strip()
        artist_clean = re.sub(r"\s+", " ", artist_clean)[:48]
        lic = str((meta.get("LicenseShortName") or {}).get("value") or "Wikimedia Commons")
        credit = f"PHOTO: {artist_clean} / {lic}" if artist_clean else f"PHOTO: WIKIMEDIA COMMONS ({lic})"
        # Prefer balanced aspect ratios (reject extreme banners)
        aspect = w / max(1.0, float(h))
        if aspect < 0.45 or aspect > 2.8:
            continue
        score = min(w, 1600) + (300 if 0.65 <= aspect <= 1.75 else 0)
        candidates.append({
            "url": chosen_url,
            "title": title,
            "width": w,
            "height": h,
            "credit": credit,
            "score": score,
        })
    candidates.sort(key=lambda c: c["score"], reverse=True)
    return candidates


def resolve_best_photo(query: str) -> dict | None:
    """
    1) Try exact Wikipedia REST summary (highest signal for real people, places, clubs, trophies!)
    2) If missing/disambiguation, try Wikipedia Opensearch top hits
    3) Fall back to Wikimedia Commons photographic search
    """
    titles_to_try = [query]
    search_hits = search_wikipedia_titles(query, limit=5)
    for t in search_hits:
        if t not in titles_to_try:
            titles_to_try.append(t)

    wiki_desc = ""
    wiki_title = query

    for title in titles_to_try[:4]:
        summary = fetch_wikipedia_summary(title)
        if not summary:
            continue
        wiki_title = str(summary.get("title") or title)
        wiki_desc = str(summary.get("description") or "")
        # Prefer thumbnail resized nicely (~800-1400px) or originalimage if reasonable
        orig = summary.get("originalimage") or {}
        thumb = summary.get("thumbnail") or {}
        orig_url = str(orig.get("source") or "")
        orig_w = int(orig.get("width") or 0)
        orig_h = int(orig.get("height") or 0)
        thumb_url = str(thumb.get("source") or "")

        chosen_url = ""
        if orig_url and is_usable_photo_url(orig_url) and orig_w >= 400 and orig_h >= 300:
            # Request Wikimedia 1280px thumb when original is huge (>2400px) for snappy download
            if orig_w > 2200 and thumb_url and "/thumb/" in thumb_url:
                chosen_url = re.sub(r"/\d+px-", "/1280px-", thumb_url)
            else:
                chosen_url = orig_url
        elif thumb_url and is_usable_photo_url(thumb_url):
            chosen_url = re.sub(r"/\d+px-", "/1200px-", thumb_url)

        if chosen_url:
            return {
                "url": chosen_url,
                "fallbackUrl": thumb_url or orig_url,
                "wikiTitle": wiki_title,
                "bioRole": wiki_desc,
                "credit": "PHOTO: WIKIMEDIA COMMONS / WIKIPEDIA",
            }

    # Fallback: direct Wikimedia Commons photograph search
    commons_hits = search_commons_photos(query, limit=10)
    if commons_hits:
        top = commons_hits[0]
        return {
            "url": top["url"],
            "fallbackUrl": commons_hits[1]["url"] if len(commons_hits) > 1 else "",
            "wikiTitle": wiki_title,
            "bioRole": wiki_desc,
            "credit": top["credit"],
        }
    return None


def detect_face_focal_point(img_rgb: np.ndarray) -> tuple[float, float]:
    """
    Detects prominent human face via OpenCV Haar cascade so broadcast crops NEVER slice off heads!
    Returns normalized [fx, fy] in [0..1, 0..1].
    """
    h, w = img_rgb.shape[:2]
    gray = cv2.cvtColor(img_rgb, cv2.COLOR_RGB2GRAY)
    gray = cv2.equalizeHist(gray)

    cascade_dir = Path(cv2.data.haarcascades)
    faces_all = []
    for fname in (
        "haarcascade_frontalface_alt2.xml",
        "haarcascade_frontalface_default.xml",
        "haarcascade_frontalface_alt.xml",
        "haarcascade_profileface.xml",
    ):
        cpath = cascade_dir / fname
        if not cpath.exists():
            continue
        clf = cv2.CascadeClassifier(str(cpath))
        min_s = max(28, int(min(w, h) * 0.08))
        faces = clf.detectMultiScale(gray, scaleFactor=1.06, minNeighbors=3, minSize=(min_s, min_s))
        if len(faces) > 0:
            faces_all = faces
            break

    if len(faces_all) == 0:
        return (0.50, 0.36)

    # Pick largest foreground face
    best = max(faces_all, key=lambda r: int(r[2]) * int(r[3]))
    x, y, fw, fh = [int(v) for v in best]
    fx = float(np.clip((x + fw * 0.50) / max(1, w), 0.16, 0.84))
    fy = float(np.clip((y + fh * 0.45) / max(1, h), 0.14, 0.72))
    return (round(fx, 3), round(fy, 3))


def fetch_and_save_entity(slug: str, item_id: str, query: str, force: bool = False) -> dict:
    safe_id = re.sub(r"[^a-zA-Z0-9_-]+", "_", item_id.strip().lower()).strip("_")
    if not safe_id:
        safe_id = hashlib.sha1(query.encode("utf-8")).hexdigest()[:10]

    scoop_dir = ROOT / "public" / "cinema" / slug / "scoop"
    scoop_dir.mkdir(parents=True, exist_ok=True)
    manifest_path = scoop_dir / "scoop_manifest.json"
    manifest = {}
    if manifest_path.exists():
        try:
            manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
        except Exception:
            manifest = {}

    out_jpg = scoop_dir / f"{safe_id}.jpg"
    rel_path = f"cinema/{slug}/scoop/{safe_id}.jpg"

    if not force and safe_id in manifest and out_jpg.exists():
        cached = manifest[safe_id]
        if cached.get("query") == query:
            cached["cached"] = True
            return cached

    found = resolve_best_photo(query)
    if not found:
        return {"id": safe_id, "query": query, "ok": False, "error": f"No verified photo found for '{query}'"}

    raw = http_get_bytes(found["url"])
    if not raw and found.get("fallbackUrl"):
        raw = http_get_bytes(found["fallbackUrl"])
    if not raw:
        return {"id": safe_id, "query": query, "ok": False, "error": f"Failed downloading image for '{query}'"}

    try:
        im = Image.open(io.BytesIO(raw))
        im = ImageOps.exif_transpose(im).convert("RGB")
        # Resize cleanly if oversized (max long edge 1600px) for fast crisp Remotion compositing
        max_dim = 1600
        if max(im.size) > max_dim:
            im.thumbnail((max_dim, max_dim), Image.Resampling.LANCZOS)
        w, h = im.size
        if w < 300 or h < 220:
            return {"id": safe_id, "query": query, "ok": False, "error": f"Image too small ({w}x{h}) for '{query}'"}

        arr = np.array(im)
        fx, fy = detect_face_focal_point(arr)
        im.save(out_jpg, "JPEG", quality=92, optimize=True)

        entry = {
            "id": safe_id,
            "query": query,
            "ok": True,
            "cached": False,
            "imagePath": rel_path,
            "width": w,
            "height": h,
            "faceFocalPoint": [fx, fy],
            "wikiTitle": found.get("wikiTitle") or query,
            "bioRole": found.get("bioRole") or "",
            "sourceCredit": found.get("credit") or "PHOTO: WIKIMEDIA COMMONS",
            "sourceUrl": found["url"],
        }
        manifest[safe_id] = entry
        manifest_path.write_text(json.dumps(manifest, ensure_ascii=False, indent=2), encoding="utf-8")
        return entry
    except Exception as exc:
        return {"id": safe_id, "query": query, "ok": False, "error": f"Image decode failed for '{query}': {exc}"}


def main():
    parser = argparse.ArgumentParser(description="SakugaForge v16.0 SakugaScoop Real-Photo Fetcher")
    parser.add_argument("--slug", required=True, help="Episode slug under public/cinema/<slug>/scoop/")
    parser.add_argument("--id", help="Single entity ID")
    parser.add_argument("--query", help="Single entity query (e.g. 'Roberto Mancini')")
    parser.add_argument("--batch", type=Path, help="JSON file with list of {id, query} items")
    parser.add_argument("--force", action="store_true", help="Re-download even if cached")
    args = parser.parse_args()

    items = []
    if args.batch:
        items = json.loads(args.batch.read_text(encoding="utf-8"))
    elif args.query:
        items = [{"id": args.id or args.query, "query": args.query}]
    else:
        parser.print_help()
        raise SystemExit(1)

    results = []
    for idx, item in enumerate(items):
        res = fetch_and_save_entity(args.slug, str(item["id"]), str(item["query"]), force=args.force)
        results.append(res)
        if not res.get("cached") and idx < len(items) - 1:
            time.sleep(0.25)

    print(json.dumps({"slug": args.slug, "results": results}, ensure_ascii=False))


if __name__ == "__main__":
    main()
