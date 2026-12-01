# 🎬 AutoCartoon Studio — Full-Scale 2D Cinema Engine

**Pure-Code 2D Vector Cinema & Viral Animation Studio** — สตูดิโอผลิตภาพยนตร์แอนิเมชันเวกเตอร์ 2 มิติอัตโนมัติแบบครบวงจรที่ส่งออกทั้ง **TikTok / Shorts (9:16)** และ **YouTube / Cinema (16:9)** ได้พร้อมกันจากโค้ดและไฟล์ Timeline ชุดเดียว

---

## 🏗️ Full-Scale 2D Cinema Engine (สถาปัตยกรรม 5 เอนจิน Audio-First)

หัวใจของรุ่น Full-Scale คือหลักการ **เสียงกำหนดเวลา (Audio-First Timeline)** — สร้างเสียงพากย์และมาสเตอร์เสียงภาพยนตร์ก่อน แล้วคำนวณจำนวนเฟรม ทรงปาก การหายใจ แสง และมุมกล้อง 2.5D ตามกราฟเสียงจริง 100%:

| เอนจิน | โมดูลหลัก | ความสามารถระดับโปรดักชัน |
| :--- | :--- | :--- |
| **1. Multi-Agent Director + Series Bible** | `shared/cinema-schema.ts` + `pipeline/cinema-agents.ts` + `pipeline/series-manager.ts` | กองถ่าย 3 เอเจนต์ (**Screenwriter → Cinematographer → Continuity Reviewer**) พร้อมระบบ **Series Bible JSON** (`series/*.bible.json`) ล็อกตัวละคร/เสียง และส่งต่อ Cliffhanger อัตโนมัติ `EP.1 → EP.2 → EP.3` |
| **2. Procedural Acting, Visemes & `@remotion/rive`** | `remotion/cinema/useProceduralActing.ts` + `CinemaActor.tsx` + `RiveActorRenderer.tsx` | วิเคราะห์สเปกตรัมเสียงจริงด้วย `@remotion/media-utils` (`useAudioData` + `visualizeAudio`) แปลงเป็น **4 Visemes** ซิงก์เป๊ะทั้งจังหวะปกติและ J-Cut พร้อมตัวเชื่อม **`@remotion/rive` (`<RemotionRiveCanvas>`)** เสียบไฟล์ `.riv` ได้ทันที |
| **3. 2.5D 4-Plane Camera Rig & Anti-Banding Lighting** | `remotion/cinema/CinemaCameraRig.tsx` + `CinemaWorldPlanes.tsx` + `CinemaLighting.tsx` | กล้อง 2.5D ลึก **4 ระนาบ Parallax** (`0.15x / 0.45x / 1.0x / 1.65x`), Dutch Angle, แสงขอบ Rim Light, 4 LUT Presets, **Conditional `<CameraMotionBlur>`** เฉพาะช่วงเหวี่ยงกล้อง และ **Anti-Banding Film Grain Dither** |
| **4. Hollywood Audio Mastering (J-Cut + 3-Act Stems)** | `pipeline/cinema-audio.ts` | พากย์ไทย 4 อารมณ์ + **J-Cut / L-Cut เหลื่อมเสียงข้ามช็อต (0.25–0.4s)** + **Dynamic 3-Act BGM Stems** (องก์ 1 → 2 → 3 crossfade ตรงบีต) + **Hard Silence Drop (`0.8s`)** ก่อนเฉลยปม + **FFmpeg Sidechain Ducking & `-14 LUFS`** |
| **5. Shot-Hash Cache & Dual-Aspect CRF 16 Renderer** | `pipeline/cinema-renderer.ts` + `scripts/run-cinema.ts` | แคชทุกช็อตและปกด้วย **SHA-256 Content Hash** (Cache Hit 100% จบใน **0.8 วิ**!) เข้ารหัสคุณภาพสูง **H.264 CRF 16** ป้องกัน Color Banding บน TikTok และส่งออกพร้อมกันทั้ง **`final_9x16.mp4` + `final_16x9.mp4`** |

---

## ✨ ความสามารถเพิ่มเติม (Classic Viral Cartoon & Documentary Mode)

ระบบยังคงรองรับโหมดการ์ตูนไวรัลและสารคดีแบบเต็มรูปแบบไว้ 100%:
- **Signature 2D Vector Cast (`remotion/components/Character.tsx`)**: นีโอ (`tech_host`), บิท (`ai_bot`), นักพัฒนา (`dev_npc`), และชุดสารคดี (`top_filmmaker`, `top_child`, `partner_female`) พร้อม 11 ฉากเวกเตอร์ปรับเวลา (`day` / `sunset` / `night`)
- **Acoustic Speech-Island Forced Aligner (`connectors/aligner.ts` + `scripts/audio_align.py`)**: วิเคราะห์คลื่นเสียง PCM จริงทุก 10ms ซิงก์ซับไทยเป๊ะ 0ms drift บนทุก TTS และเสียงอัดคนจริง
- **4-Tier Thai TTS (`connectors/tts.ts`)**: Gemini 3.8 Flash / Flash-Lite TTS (`Charon`, `Puck`, `Kore` + Smart Cache + 429 Auto-Fallback), ElevenLabs, OpenAI `gpt-4o-mini-tts`, Edge-TTS ฟรี และไฟล์อัดเสียงคนจริง Drop-in
- **Local Web Studio (`dashboard/`)**: สลับใช้งานได้ทั้ง **🎬 2D Cinema Engine**, **AI การ์ตูนเร็ว**, และ **นำเข้า JSON** พร้อมดูพรีวิวและดาวน์โหลดทันที

---

## 🗂️ โครงสร้างโปรเจกต์

```text
AutoCartoon/
├── shared/
│   ├── cinema-schema.ts             # Engine 1: Master Timeline Contract (CinemaShotSchema / CinemaProjectSchema)
│   └── schema.ts                    # Classic EpisodeScript Zod Schema
├── connectors/
│   ├── llm.ts                       # Modular LLM Adapter (Gemini 4, DeepSeek, OpenAI, Ollama)
│   ├── tts.ts                       # 4-Tier Thai TTS + Smart Cache + Auto-Fallback
│   └── aligner.ts                   # 10ms PCM Acoustic Speech-Island Forced Aligner
├── pipeline/
│   ├── cinema-agents.ts             # Engine 1: 3-Agent Cinema Director (Screenwriter / DP / Continuity)
│   ├── cinema-audio.ts              # Engine 4: Audio-First 3-Stem Builder + FFmpeg Sidechain Ducking (-14 LUFS)
│   ├── cinema-renderer.ts           # Engine 5: Shot-Level SHA-256 Cache + Dual-Aspect Parallel Renderer
│   ├── cinema-index.ts              # Full-Scale 5-Engine Orchestrator
│   ├── director.ts                  # Classic Viral Director
│   ├── renderer.ts                  # Chapter-based Remotion Renderer
│   └── index.ts                     # Classic Episode Orchestrator
├── remotion/
│   ├── Root.tsx                     # CinemaShot/Preview/Thumb (9:16 & 16:9) + Classic Compositions
│   ├── cinema/
│   │   ├── useProceduralActing.ts   # Engine 2: Spectral Visemes (@remotion/media-utils), Breathing, Blinking, Eye-Darts
│   │   ├── CinemaActor.tsx          # Engine 2: Articulated 2D Vector Cinema Rig + Rim Light + Rive Hook
│   │   ├── CinemaWorldPlanes.tsx    # Engine 3: 4-Plane 2.5D Depth Sets (6 Cinema Worlds + Rain/Bokeh)
│   │   ├── CinemaCameraRig.tsx      # Engine 3: Dual Framing (Split Duel / OTS / Closeup) + Conditional Motion Blur
│   │   ├── CinemaLighting.tsx       # Engine 3: 4 LUT Presets + Vignette + Film Grain + 2.35:1 Matte
│   │   ├── CinemaCaptions.tsx       # Frame-Driven Silky Thai Cinema & TikTok Captions
│   │   ├── CinemaShotComp.tsx       # Shot & Full-Film Preview Compositions
│   │   └── CinemaThumbnail.tsx      # Dual-Aspect Cinema Poster Generator
│   └── components/                  # Classic 2D Vector Cast, Backgrounds, Documentary Overlays
├── dashboard/                       # Local Web Studio UI (`npm run studio`)
├── scripts/
│   ├── run-cinema.ts                # Full-Scale 2D Cinema Engine CLI (`npm run cinema`)
│   ├── run-pipeline.ts              # Classic Episode Pipeline CLI (`npm run pipeline`)
│   ├── generate_audio_assets.py     # Cinema BGM (`cinema_thriller`) & SFX Stingers Generator
│   ├── audio_align.py               # 10ms PCM Acoustic VAD & Lip-Sync Extractor
│   └── tts_worker.py                # Python Edge-TTS Worker
└── episodes/
    ├── cinema-demo.json             # 3-Act Cinema Thriller Sample (Dual 9:16 & 16:9)
    └── tiktok-ai-viral-30s.json     # Classic Viral TikTok Sample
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

### 2. รัน Full-Scale 2D Cinema Engine (ส่งออกคู่ 9:16 + 16:9)
```bash
# ทดสอบจากไฟล์สคริปต์ 3 องก์ (J-Cut + Dynamic 3-Act Stems + 0.8s Silence Drop, ฟรี 100%)
npm run cinema -- --script episodes/cinema-demo.json --formats both --fps 24

# สร้างตอนต่อ EP.2 อัตโนมัติจาก Series Bible (จำตัวละคร/เสียง และต่อจาก Cliffhanger ของ EP.1!)
npm run cinema -- --series zero-day-chronicles --concept "เคนลงไปสำรวจชั้นใต้ดิน B9 ตามข้อความจากผู้สร้างที่ตายไปแล้ว" --seconds 60 --formats both
```
ไฟล์ผลลัพธ์จะอยู่ที่ `output/<slug>/`:
- `final_9x16.mp4` + `thumbnail_9x16.png` (พร้อมลง TikTok / Reels / Shorts)
- `final_16x9.mp4` + `thumbnail_16x9.png` (พร้อมลง YouTube / จอโรง)
- `audio/episode_audio_master.m4a` (เสียงมาสเตอร์ Sidechain Ducking `-14 LUFS`)
- `shots_cache/` (แคชช็อตรายไฟล์ด้วย SHA-256 สำหรับการจูนแก้ซ้ำในไม่กี่วินาที)

### 3. เปิดหน้าเว็บควบคุม (Studio Web UI)
```bash
npm run studio
```
เปิดเบราว์เซอร์ไปที่ `http://localhost:3456` เลือกแท็บ **🎬 2D Cinema Engine** หรือโหมดการ์ตูนเร็ว แล้วเริ่มผลิตได้ทันที

---

## 📜 License
MIT
