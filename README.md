<div align="center">

# 🎬 AutoCartoon Studio — Full-Scale 2D Cinema Engine

**Pure-Code 2D Vector Cinema & Viral Mini-Series Production Studio**
Generate **TikTok / Shorts (`9:16`)** and **YouTube / Cinema (`16:9`)** animated short films simultaneously from **ONE** Audio-First Timeline.

[![TypeScript](https://img.shields.io/badge/TypeScript-5.7-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Remotion](https://img.shields.io/badge/Remotion-4.0_Cinema-0B84F3?style=for-the-badge)](https://www.remotion.dev/)
[![FFmpeg](https://img.shields.io/badge/FFmpeg--14_LUFS_Sidechain-007808?style=for-the-badge&logo=ffmpeg&logoColor=white)](https://ffmpeg.org/)
[![Rive](https://img.shields.io/badge/Rive-@remotion%2Frive-FF2D55?style=for-the-badge)](https://rive.app/)
[![License: MIT](https://img.shields.io/badge/License-MIT-F59E0B?style=for-the-badge)](LICENSE)

<br/>

### ⚡ Dual-Aspect Live Preview — `9:16` TikTok Split-Duel ↔ `16:9` Anamorphic Cinema (Same Shot JSON)

![AutoCartoon Studio Dual-Aspect 9:16 vs 16:9 Live Preview](docs/showcase/dual_aspect_preview.gif)

*Rendered natively at `24fps` (`CRF 16 Anti-Banding`) from `episodes/bangkok-blackout-2049-ep1.json` — featuring live spectral Visemes (`@remotion/media-utils`), 4-plane 2.5D parallax, J-Cut/L-Cut audio overlaps, dynamic 3-Act stems, 0.8s Hard Silence Drop, and conditional `<CameraMotionBlur>` on whip-pans.*

</div>

---

## 📸 One Timeline → Two Cinematic Compositions

![9:16 Split Duel vs 16:9 Over-the-Shoulder Comparison](docs/showcase/dual_aspect_comparison.png)

> **ซ้าย (`9:16` TikTok / Reels)**: จัดเฟรม `split_duel` แบ่งจอทะแยงพร้อมแสงขอบ Rim Light และซับไทยพ้น TikTok Safe Zone
> **ขวา (`16:9` YouTube / Cinema)**: จาก JSON ช็อตเดียวกันเป๊ะ แปลงเป็น `over_the_shoulder` เบลอไหล่หน้าฉาก + แถบหนัง `2.35:1` อัตโนมัติ

---

## 🏗️ Full-Scale 2D Cinema Engine (สถาปัตยกรรม 5 เอนจิน Audio-First)

หัวใจของ **Cinema Engine v2.2 (Hollywood Series Edition)** คือหลักการ **เสียงกำหนดเวลา (Audio-First Timeline)** — สร้างเสียงพากย์และมาสเตอร์เสียงภาพยนตร์ก่อน แล้วคำนวณจำนวนเฟรม ทรงปาก การหายใจ แสง และมุมกล้อง 2.5D ตามกราฟเสียงจริง 100%:

| เอนจิน | โมดูลหลัก | ความสามารถระดับโปรดักชัน |
| :--- | :--- | :--- |
| **1. Multi-Agent Director + Series Bible** | `shared/cinema-schema.ts` + `pipeline/cinema-agents.ts` + `pipeline/series-manager.ts` | กองถ่าย 3 เอเจนต์ (**Screenwriter → Cinematographer → Continuity Reviewer**) ล็อกสเปกด้วย Zod พร้อมระบบ **Series Bible JSON** (`series/*.bible.json`) จำ `toneRules`, ล็อกตัวละคร/เสียง และส่งต่อ **Cliffhanger** อัตโนมัติ `EP.1 → EP.2 → EP.3` |
| **2. Procedural Acting, Visemes & `@remotion/rive`** | `remotion/cinema/useProceduralActing.ts` + `CinemaActor.tsx` + `RiveActorRenderer.tsx` | วิเคราะห์สเปกตรัมเสียงจริงด้วย `@remotion/media-utils` (`useAudioData` + `visualizeAudio`) แปลงเป็น **4 Visemes** (`closed`, `narrow_oo`, `medium_eh`, `wide_ah`) ซิงก์เป๊ะทั้งจังหวะปกติและ J-Cut พร้อมตัวเชื่อม **`@remotion/rive` (`<RemotionRiveCanvas>`)** เสียบไฟล์ `.riv` ได้ทันที |
| **3. 2.5D 4-Plane Camera Rig & Anti-Banding Lighting** | `remotion/cinema/CinemaCameraRig.tsx` + `CinemaWorldPlanes.tsx` + `CinemaLighting.tsx` | กล้อง 2.5D ลึก **4 ระนาบ Parallax** (`0.15x / 0.45x / 1.0x / 1.65x`), Dutch Angle, แสงขอบ Rim Light, 4 LUT Presets (`cyber_teal_orange`, `cold_thriller`, `warm_hope`, `crimson_alert`), **Conditional `<CameraMotionBlur>`** เฉพาะช่วงเหวี่ยงกล้อง และ **Anti-Banding Film Grain Dither** |
| **4. Hollywood Audio Mastering (J-Cut + 3-Act Stems)** | `pipeline/cinema-audio.ts` | พากย์ไทย 4 อารมณ์ + **J-Cut / L-Cut เหลื่อมเสียงข้ามช็อต (0.25–0.4s)** + **Dynamic 3-Act BGM Stems** (องก์ 1 → 2 → 3 crossfade ตรงบีต 120 BPM) + **Hard Silence Drop (`0.8s`)** ก่อนเฉลยปม + **FFmpeg Sidechain Ducking & `-14 LUFS`** |
| **5. Shot-Hash Cache & Dual-Aspect CRF 16 Renderer** | `pipeline/cinema-renderer.ts` + `scripts/run-cinema.ts` | แคชทุกช็อตและปกด้วย **SHA-256 Content Hash** (**Cache Hit 100% จบใน 0.8 วินาที!**) เข้ารหัสคุณภาพสูง **H.264 CRF 16** ป้องกัน Color Banding บน TikTok และส่งออกพร้อมกันทั้ง **`final_9x16.mp4` + `final_16x9.mp4`** |

---

## ✨ ความสามารถเพิ่มเติม (Classic Viral Cartoon & Documentary Mode)

ระบบยังคงรองรับโหมดการ์ตูนไวรัลและสารคดีแบบเต็มรูปแบบไว้ 100%:
- **Signature 2D Vector Cast (`remotion/components/Character.tsx`)**: นีโอ (`tech_host`), บิท (`ai_bot`), นักพัฒนา (`dev_npc`), และชุดสารคดี (`top_filmmaker`, `top_child`, `partner_female`) พร้อม 11 ฉากเวกเตอร์ปรับเวลา (`day` / `sunset` / `night`)
- **Acoustic Speech-Island Forced Aligner (`connectors/aligner.ts` + `scripts/audio_align.py`)**: วิเคราะห์คลื่นเสียง PCM จริงทุก 10ms ซิงก์ซับไทยเป๊ะ 0ms drift บนทุก TTS และเสียงอัดคนจริง
- **4-Tier Thai TTS (`connectors/tts.ts`)**: Gemini 3.8 Flash / Flash-Lite TTS (`Charon`, `Puck`, `Kore` + Smart Cache + 429 Auto-Fallback), ElevenLabs, OpenAI `gpt-4o-mini-tts`, Edge-TTS ฟรี และไฟล์อัดเสียงคนจริง Drop-in
- **Local Web Studio (`dashboard/`)**: สลับใช้งานได้ทั้ง **🎬 2D Cinema Engine (พร้อมเลือก Series Bible)**, **AI การ์ตูนเร็ว**, และ **นำเข้า JSON** พร้อมดูพรีวิวและดาวน์โหลดทันที

---

## 🗂️ โครงสร้างโปรเจกต์

```text
AutoCartoon/
├── shared/
│   ├── cinema-schema.ts             # Engine 1: Master Timeline Contract (CinemaShotSchema / CinemaProjectSchema)
│   ├── series-bible.ts              # Series Bible Zod Contract (toneRules, recurringActors, cliffhangers)
│   └── schema.ts                    # Classic EpisodeScript Zod Schema
├── connectors/
│   ├── llm.ts                       # Modular LLM Adapter (Gemini 4, DeepSeek, OpenAI, Ollama)
│   ├── tts.ts                       # 4-Tier Thai TTS + Smart Cache + Auto-Fallback
│   └── aligner.ts                   # 10ms PCM Acoustic Speech-Island Forced Aligner
├── pipeline/
│   ├── cinema-agents.ts             # Engine 1: 3-Agent Cinema Director (Screenwriter / DP / Continuity)
│   ├── series-manager.ts            # Persistent Multi-Episode Series Bible Manager
│   ├── cinema-audio.ts              # Engine 4: J-Cut/L-Cut + Dynamic 3-Act Stems + Silence Drop + -14 LUFS
│   ├── cinema-renderer.ts           # Engine 5: SHA-256 Shot Cache + Dual-Aspect CRF 16 Renderer
│   └── cinema-index.ts              # Full-Scale 5-Engine Orchestrator
├── remotion/
│   ├── Root.tsx                     # CinemaShot/Preview/Thumb (9:16 & 16:9) + Classic Compositions
│   ├── cinema/
│   │   ├── useProceduralActing.ts   # Engine 2: Spectral Visemes (@remotion/media-utils), Breathing, Blinking, Eye-Darts
│   │   ├── CinemaActor.tsx          # Engine 2: Articulated 2D Vector Cinema Rig + Rim Light
│   │   ├── RiveActorRenderer.tsx    # Engine 2: Plug-and-Play @remotion/rive Runtime Adapter
│   │   ├── CinemaWorldPlanes.tsx    # Engine 3: 4-Plane 2.5D Depth Sets (6 Cinema Worlds + Rain/Bokeh)
│   │   ├── CinemaCameraRig.tsx      # Engine 3: Dual Framing (Split Duel / OTS / Closeup) + Conditional Motion Blur
│   │   ├── CinemaLighting.tsx       # Engine 3: 4 LUT Presets + Vignette + Anti-Banding Film Grain + 2.35:1 Matte
│   │   ├── CinemaCaptions.tsx       # Frame-Driven Silky Thai Cinema & TikTok Captions (J-Cut synced)
│   │   ├── CinemaShotComp.tsx       # Shot & Full-Film Preview Compositions
│   │   └── CinemaThumbnail.tsx      # Dual-Aspect Cinema Poster Generator
│   └── components/                  # Classic 2D Vector Cast, Backgrounds, Documentary Overlays
├── series/
│   ├── bangkok-blackout-2049.bible.json  # Flagship Sci-Fi Noir Series Bible ("กรุงเทพฯ ดับสูญ 2049")
│   └── zero-day-chronicles.bible.json    # Cyber Thriller Series Bible ("ZERO DAY CHRONICLES")
├── episodes/
│   ├── bangkok-blackout-2049-ep1.json    # Flagship 60s+ EP.1 Script (J-Cut + 3-Act + 0.8s Silence Drop)
│   ├── cinema-demo.json                  # 3-Act Quick Cinema Thriller Demo
│   └── tiktok-ai-viral-30s.json          # Classic Viral TikTok Sample
├── dashboard/                       # Local Web Studio UI (`npm run studio`)
└── scripts/
    ├── run-cinema.ts                # Full-Scale 2D Cinema Engine CLI (`npm run cinema`)
    ├── run-pipeline.ts              # Classic Episode Pipeline CLI (`npm run pipeline`)
    └── generate_audio_assets.py     # Dynamic 3-Act BGM Stems & Cinema SFX Stingers Generator
```

---

## 🚀 วิธีติดตั้งและใช้งาน

### ความต้องการของระบบ
- **Node.js** >= 18
- **Python** >= 3.10 พร้อม `pip install edge-tts mutagen`

### 1. ติดตั้ง Dependencies
```bash
npm install
pip install edge-tts mutagen
cp .env.example .env
```
*(ใส่ `GEMINI_API_KEY` หรือ API Key ของ LLM/TTS ที่ต้องการใน `.env` — หรือทดสอบรันฟรี 100% ผ่านไฟล์ JSON + Edge-TTS ได้ทันที)*

### 2. รัน Full-Scale 2D Cinema Engine (ส่งออกคู่ `9:16` + `16:9`)
```bash
# เรนเดอร์ EP.1 ซีรีส์เรือธง "กรุงเทพฯ ดับสูญ 2049" (ฟรี 100%, CRF 16 Anti-Banding, J-Cut + 3-Act + 0.8s Silence Drop)
npm run cinema -- --script episodes/bangkok-blackout-2049-ep1.json --formats both --fps 24

# สั่งกองถ่าย 3 เอเจนต์เขียนและสร้าง EP.2 ต่อจาก Cliffhanger ใน Series Bible อัตโนมัติ:
npm run cinema -- --series bangkok-blackout-2049 --concept "สารวัตรคินตัดสินใจเปิดประตูเหล็ก B9 และพบชายที่หน้าเหมือนตัวเองทุกประการ" --seconds 60 --formats both
```

ไฟล์ผลลัพธ์จะอยู่ที่ `output/<slug>/`:
- `final_9x16.mp4` + `thumbnail_9x16.png` (`1080×1920 @ 24fps`, `CRF 16`, พร้อมอัปโหลดผ่านเว็บ TikTok บนคอมพิวเตอร์)
- `final_16x9.mp4` + `thumbnail_16x9.png` (`1920×1080 @ 24fps`, `2.35:1` Anamorphic Matte พร้อมลง YouTube)
- `audio/episode_audio_master.m4a` (เสียงมาสเตอร์ Sidechain Ducking `-14 LUFS`, 48kHz Stereo)
- `shots_cache/` (แคชช็อตรายไฟล์ด้วย SHA-256 — แก้เฉพาะจุดหรือรันซ้ำเสร็จใน **0.8 วินาที**)

### 3. เปิดหน้าเว็บควบคุม (Studio Web UI)
```bash
npm run studio
```
เปิดเบราว์เซอร์ไปที่ `http://localhost:3456` เลือกแท็บ **🎬 2D Cinema Engine** เลือกซีรีส์จาก Series Bible แล้วเริ่มออกกองถ่ายได้เลย

---

## 📋 เช็กลิสต์ก่อนอัปโหลดลง TikTok

| รายการตรวจเช็ก | ค่ามาตรฐานในเอนจิน | ประโยชน์ |
| :--- | :--- | :--- |
| **ภาพส่งออก TikTok** | `1080×1920`, `24fps`, H.264 **`CRF 16`** + Film Grain Dither | โทนมืดไซเบอร์เนียนกริบ ลดอาการ Color Banding เมื่อ TikTok บีบอัดซ้ำ |
| **เสียงมาตรฐานสตรีมมิง** | Sidechain Ducking + EBU R128 **`-14 LUFS`** (`48kHz Stereo`) | เสียงพากย์ไทยพุ่งชัดเหนือดนตรี ไม่โดนระบบลดความดัง |
| **จุดพีคท้ายคลิป** | Dynamic 3-Act BGM + **Hard Silence Drop `0.8s`** | ดึงความสนใจคนดู 100% เข้าสู่ประโยคเฉลยปม/Cliffhanger |
| **วิธีอัปโหลดแนะนำ** | อัปโหลดผ่าน **เว็บ TikTok บนคอมพิวเตอร์** | รักษาบิตเรตภาพ CRF 16 และเสียงสเตอริโอได้คมชัดกว่าแอปมือถือ |

---

## 📜 License
MIT
