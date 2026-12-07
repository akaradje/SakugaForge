<div align="center">

# ⚡ SakugaForge — Studio-Grade 2D Anime & Vertical IMAX Drama Engine

**Blockbuster Vertical IMAX (`9:16`) & Dual-Aspect (`16:9`) Anime Cinema Engine • `SakugaAlive™ v19.1` Natural-Lip 24fps Neural 3D LivePortrait + Automated Mouth QA • Hollywood ElevenLabs `eleven_v3` + `SFX v2` + `Earshot` Wide-Stereo 5-Stem Audio (`-14 LUFS`) • OpenRouter Multimodal Cast-Lock Painting • Continuous Series Producer & Antigravity MCP App**

สร้างละครสั้นแนวตั้งระดับภาพยนตร์บล็อกบัสเตอร์ (`9:16 Vertical IMAX`) ซีรีส์ต่อเนื่องข้ามตอน (`EP.1 → EP.N`) และคลิปข่าว/ความรู้แบบอนิเมะ 2.5D ระดับสตูดิโอ ด้วยเอนจินลูกผสม **Audio-First Neural-Deterministic Cinema Engine** — ตัวละครพูดซิงก์สระ 24fps อย่างเป็นธรรมชาติพร้อมตรวจ `mouth_qa_grid.jpg` อัตโนมัติ, กะพริบตาและขยับศีรษะ-ลำคอ 3 มิติจริงบน GPU ในเครื่อง, กล้อง 2.5D Depth Parallax & Bokeh, แสงเงา Normal-Map, ลายน้ำกันขโมย 3 ชั้น และมาสเตอร์เสียงภาพยนตร์ 5-Stem `-14 LUFS`

[![Release](https://img.shields.io/badge/Release-v19.1.1_SakugaForge-C93B14?style=for-the-badge)](https://github.com/akaradje/SakugaForge/releases/tag/v19.1.1)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.7-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Remotion](https://img.shields.io/badge/Remotion-4.0_24fps-0B84F3?style=for-the-badge)](https://www.remotion.dev/)
[![ElevenLabs](https://img.shields.io/badge/Audio-ElevenLabs_v3_%2B_SFX_v2-111827?style=for-the-badge)](https://elevenlabs.io/)
[![Earshot](https://img.shields.io/badge/Audio-Leonxlnx%2Fearshot_5--Stem-10B981?style=for-the-badge)](https://github.com/Leonxlnx/earshot)
[![FFmpeg](https://img.shields.io/badge/FFmpeg--14_LUFS_Spatial-007808?style=for-the-badge&logo=ffmpeg&logoColor=white)](https://ffmpeg.org/)
[![MCP App](https://img.shields.io/badge/Antigravity-Native_MCP_App-FF6B35?style=for-the-badge)](https://github.com/modelcontextprotocol/ext-apps)
[![License: MIT](https://img.shields.io/badge/License-MIT-F59E0B?style=for-the-badge)](LICENSE)

<br/>

### 🎬 v19.1 Flagship Showcase — *The Locked Room Files* (Season 1 Complete: EP.01 – EP.07)

![SakugaForge v19.1 Season 1 Vertical IMAX Poster Gallery](docs/showcase/sakugaforge_v19_season1_posters.jpg)

*ซีรีส์สืบสวนแนวตั้ง 9:16 ครบทั้ง 7 ตอน (`episodes/locked-room-*-ep1..ep7.json`) — ล็อกหน้าตาและเสียงพากย์ตัวละครหลักข้ามตอนผ่าน `series/locked-room-bangkok.bible.json`, วาดภาพต่อเนื่อง 71/71 เฟรมด้วย OpenRouter `microsoft/mai-image-2.7-flash`, เสียง ElevenLabs `eleven_v3` + `SFX v2` (`-14 LUFS`, `0 clipped`), 24fps H.264 `CRF 16`*

<br/>

### 👄 `SakugaAlive™ v19.1` — Natural-Lip 24fps Neural 3D LivePortrait & Automated Mouth QA Proof

![SakugaForge v19.1 Natural-Lip 24fps Mouth QA Grid](docs/showcase/sakugaforge_v19_mouth_qa.jpg)

*ภาพซูมตรวจปากพูดอัตโนมัติ (`output/<slug>/qa/mouth_qa_grid.jpg`) จาก EP.07 — คุมเพดานสรีรศาสตร์ริมฝีปาก (`max_lip_open <= 0.45`), Yaw-Angle Safety Clamp (`|yaw| > 22°`), ล็อกปิดปากสนิทช่วงเงียบ (`rest_lip_val`), กะพริบตาชีวภาพจริง (`f178`) และกรองความเนียน 3D Keypoints (`sigma=0.95`)*

</div>

---

## ⚡ สถาปัตยกรรมหลัก SakugaForge v19.1 (6 เอนจินระดับสตูดิโอ)

หัวใจของ **SakugaForge** คือ **Audio-First Neural-Deterministic Cinema** — คุมความต่อเนื่องของตัวละคร ฉาก การแสดง จังหวะคัต และมิกซ์เสียงได้แม่นระดับเฟรม โดยยังคงความละเอียดของงานภาพวาดอนิเมะ 2D เต็มร้อย:

| เอนจินหลัก | โมดูลและไฟล์สำคัญ | ความสามารถระดับสตูดิโอใน v19.1 |
| :--- | :--- | :--- |
| **1. `SakugaAlive™ v19.1` Neural 3D LivePortrait + Mouth QA** | `scripts/live_portrait_animator.py`, `scripts/alive_face_builder.py`, `pipeline/cinema-visuals.ts` | ตรวจจับใบหน้าอนิเมะอัตโนมัติด้วย **MediaPipe 478-Point Multi-Scale CLAHE** แล้วเรนเดอร์การพูด 24fps ผ่าน **LivePortrait FP16 ONNX** บน DirectML GPU (ฟรี 0 บาท/ตอน) พร้อมเพดานริมฝีปากธรรมชาติ (`<= 0.45`), Yaw Safety Clamp (`> 22°`), Closed-Lip Silence Lock, `sigma=0.95` 3D Smoothing, Even-Dimension FFmpeg Guard และสร้าง `mouth_qa_grid.jpg` ซูมตรวจทุกช็อตพูดอัตโนมัติ |
| **2. Hollywood 5-Stem Cinema Audio (`ElevenLabs v3 + SFX v2 + Earshot`)** | `connectors/tts.ts`, `connectors/elevenlabs-sfx.ts`, `connectors/earshot.ts`, `pipeline/cinema-audio.ts`, `scripts/earshot_worker.py` | พากย์ไทยอารมณ์ภาพยนตร์ผ่าน **ElevenLabs `eleven_v3`** (`[whispers, trembling]`, `[shouting, intense]`, `[sarcastic, smug]`, `/with-timestamps` + `Intl.Segmenter` ซิงก์ 0ms) รองรับ **Gemini 3.8 TTS / OpenAI / Edge-TTS** + สังเคราะห์ Foley/Ambience/Stingers/Score ด้วย **ElevenLabs SFX v2** (SHA-256 WAV Cache + Earshot Fallback) แล้วมาสเตอร์ **Wide-Stereo 5-Stem IMAX** (`stereotools`, Vocal-Pocket EQ, Dual Sidechain Ducking, Hard Silence Drop, `-14 LUFS`, `TP=-2.0`, `alimiter=0.83`, `0 clipped samples`) พร้อมตรวจเสียงอัตโนมัติ `earshot_audit.json` |
| **3. Neural-Deterministic 2.5D Cinema Engine (`NDCE v12 → v18`)** | `scripts/depth_pack_builder.py`, `normal_map_builder.py`, `build_v8_skeleton_rig.py`, `sakuga_burst_synth.py`, `remotion/webgl/*`, `BlockbusterCinemaFX.tsx` | รวม 4 เทคโนโลยีภาพยนตร์บน WebGL2 + ONNX: **`SakugaDepth™`** (2.5D Neural Parallax, Hitchcock Dolly-Zoom, 32-tap Optical Bokeh), **`SakugaLight™`** (2D Normal-Map Cel Relighting 18 Presets), **`SakugaMotion™`** (Audio-Driven 2D Skeletal Mesh Acting), **`SakugaHybrid™`** (Climax Action Bursts) และ **`BlockbusterCinemaFX`** (ฝน 2 ชั้น+ฟ้าผ่า, ไฟฉายยุทธวิธี, ใยเบาะแส, Anamorphic Flare, Shutter Slam / Whip Cut) |
| **4. Multimodal Cast-Lock Painting, Live2D Drama & Real-News Engine** | `connectors/image-gen.ts`, `scripts/paint-season-muse.ts`, `scripts/build_custom_v7_rig.py`, `scripts/forensic_watermark.py`, `remotion/drama/*` | วาดภาพต่อเนื่องข้ามตอนผ่าน **OpenRouter (`microsoft/mai-image-2.7-flash`)**, **Gemini**, และ **Meta (`muse-image-1.0`)** โดยส่ง `referenceImages` ล็อกหน้าตาจาก `cast_master_sheet.png` • โหมดละคร 2D **Live2D v7 Cutout Rigs** + **18 ฉาก 2.5D มีชีวิต** + **Real News Visual Evidence (`news_evidence`)** & **Editorial B-Roll (`illustrated_broll`)** • **ลายน้ำกันขโมย 3 ชั้น** (Visible Glass-Etched + Invisible 2D-DCT Forensic + Signed MP4 Metadata) |
| **5. Writers' Room, Audience Pulse, Director's Eye QA & Polyglot Dub** | `pipeline/writers-room.ts`, `pipeline/audience-intelligence.ts`, `pipeline/director-eye-qa.ts`, `pipeline/polyglot-dubber.ts`, `scripts/produce-episode.ts` | ห้องเขียนบท 5 ขั้นตอน (7 Director DNA + 10-Pillar Script Doctor + Auto Punch-Up), ระบบวิจัยเทรนด์ผู้ชมสดผ่าน Google Search Grounding, **`AI Director's Eye`** ตรวจ Motion Entropy + Dead-Zone + Auto-Fix, **`Polyglot Empire™`** พากย์และแปล 10 ภาษา (`th, en, ja, id, es, ko, zh, vi, fr, de`) และคำสั่งเดียวจบ **`npm run produce`** ซิงก์ Series Bible + `tiktok_upload_pack.txt` อัตโนมัติ |
| **6. Local Web Studio & Native Antigravity MCP App** | `dashboard/server.ts`, `dashboard/public/*`, `mcp/sakugaforge-mcp.ts`, `mcp/ui/studio-app.ts` | Web Command Center ดีไซน์ **Genga Darkroom & Animation Light-Table** (Dark/Light, WCAG AA, Responsive) ที่ `http://localhost:3456` และเชื่อมทำงาน 2 ทิศทางกับ Antigravity ผ่าน Native MCP Tools (`sakugaforge_open_studio`, `sakugaforge_write_episode`, `sakugaforge_audit_script`, `sakugaforge_punchup_script`, `sakugaforge_render_episode`, `sakugaforge_director_eye_qa`) |

---

## 📊 ผลตรวจมาตรฐานการผลิตจริง (v19.1 Season 1 Benchmark: EP.1 – EP.7)

ทุกตอนในซีรีส์ **แฟ้มคดีห้องปิดตาย (`locked-room-bangkok`)** ผ่านการตรวจอัตโนมัติและตรวจภาพด้วยตาทีละเฟรมครบ 100%:

| ตอน | ชื่อตอน | ความยาว | Loudness (LUFS) | True Peak | Clipped | Vocal Clarity | Motion Energy / Dead Zones | Natural-Lip QA (`mouth_qa_grid.jpg`) |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **EP.1** | เสียงผิวปากตีสาม | `99.7s` | `-14.65` | `-0.35 dBFS` | `0` | `100/100` | `clean` / `0` | ✅ 7/7 ช็อตพูด PASS |
| **EP.2** | ห้องสีเหลืองชั้น 33 | `97.5s` | `-14.54` | `-0.29 dBFS` | `0` | `100/100` | `8.84` / `0` | ✅ 9/9 ช็อตพูด PASS |
| **EP.3** | หุ่นเงาในหอศิลป์ปิดตาย | `81.6s` | `-14.55` | `-0.16 dBFS` | `0` | `100/100` | `9.53` / `0` | ✅ 6/6 ช็อตพูด PASS |
| **EP.4** | เสียงปืนในตู้รถไฟปิดผนึก | `73.5s` | `-14.67` | `-0.32 dBFS` | `0` | `100/100` | `7.95` / `0` | ✅ 5/5 ช็อตพูด PASS |
| **EP.5** | ห้องสมุดกระจกเงา | `56.0s` | `-14.22` | `-0.24 dBFS` | `0` | `100/100` | `9.71` / `0` | ✅ 4/4 ช็อตพูด PASS |
| **EP.6** | กับดักห้องเก็บหลักฐาน | `47.0s` | `-14.20` | `-0.33 dBFS` | `0` | `100/100` | `10.53` / `0` | ✅ 4/4 ช็อตพูด PASS |
| **EP.7** | ห้องปิดตายของสถาปนิก (จบ SS1) | `55.3s` | `-14.59` | `-0.29 dBFS` | `0` | `100/100` | `11.44` / `0` | ✅ 4/4 ช็อตพูด PASS |

---

## 🗂️ โครงสร้างโปรเจกต์

```text
SakugaForge/
├── shared/
│   ├── cinema-schema.ts                # Zod Contract (Blockbuster Vertical IMAX, Live2D Drama, News, SoundDesign)
│   ├── series-bible.ts                 # Multi-Episode Series Bible & Continuity Schema
│   ├── writers-room-schema.ts          # 10-Pillar Script Doctor & Director DNA Schema
│   ├── audience-intelligence-schema.ts # Live Audience Trend Pulse Schema
│   ├── polyglot-languages.ts           # 10-Language Transcreation Registry
│   └── sakuga-light.ts                 # 18 Film Lighting Presets (Normal-Map Cel Relighting)
├── connectors/
│   ├── tts.ts                          # ElevenLabs v3 (/with-timestamps), Gemini 3.8 TTS, OpenAI, Edge-TTS
│   ├── elevenlabs-sfx.ts               # ElevenLabs Sound Effects v2 Batch Engine + SHA-256 WAV Cache
│   ├── earshot.ts                      # Leonxlnx/earshot Physical Audio Synthesizer & Acoustic Critique
│   ├── image-gen.ts                    # OpenRouter (mai-image-2.7-flash), Gemini & Meta Muse Multimodal Painter
│   ├── llm.ts                          # Modular LLM Adapter (Gemini, DeepSeek, OpenAI, Ollama)
│   ├── aligner.ts                      # 10ms PCM Acoustic Speech-Island Forced Aligner
│   ├── prosody.ts                      # 24fps Speech Energy / Excitement / Onset Prosody Extractor
│   ├── sakuga-burst.ts                 # Climax Action Burst Adapter (Veo / Kling / Local Depth Synth)
│   └── scoop-media.ts                  # Real-News Visual Evidence Scraper
├── pipeline/
│   ├── cinema-index.ts                 # End-to-End Blockbuster & Studio Cinema Orchestrator
│   ├── cinema-audio.ts                 # Wide-Stereo 5-Stem Spatial IMAX Mastering (-14 LUFS, Sidechain)
│   ├── cinema-visuals.ts               # SakugaDepth + SakugaAlive v19.1 + Mouth QA + Hybrid Plate Manager
│   ├── cinema-renderer.ts              # SHA-256 Shot Cache + Dual-Aspect (9:16 + 16:9) CRF 16 + Watermark
│   ├── cinema-agents.ts                # Multi-Agent Director & Visual Immersion Auditor
│   ├── writers-room.ts                 # 5-Stage Auteur Writers' Room + 10-Pillar Script Doctor
│   ├── audience-intelligence.ts        # Live Google Search Grounding Trend Pulse
│   ├── director-eye-qa.ts              # Closed-Loop Motion Entropy & Vision Auto-Fix QA
│   ├── knowledge-engine.ts             # News & Knowledge 3-Act Storytelling Engine
│   ├── polyglot-dubber.ts              # 1-Click 10-Language Cultural Transcreation & Dubbing
│   └── series-manager.ts               # Persistent Series Bible Manager
├── remotion/
│   ├── Root.tsx                        # 9:16 + 16:9 Cinema Shot, Preview & IMAX Poster Compositions
│   ├── webgl/                          # SakugaDepthCanvas, SakugaLightOverlay, SakugaMeshActor (WebGL2)
│   ├── cinema/                         # BlockbusterCinemaFX, CinemaIllustratedStage, CinemaCaptions, CinemaThumbnail
│   └── drama/                          # PaintedAnimeActor (v7 Live2D), DramaLivingStage, 18 Living Sets, PropInserts
├── scripts/
│   ├── produce-episode.ts              # 1-Command Series Producer (`npm run produce`)
│   ├── live_portrait_animator.py       # SakugaAlive v19.1 Natural-Lip 24fps LivePortrait + Mouth QA Grid
│   ├── paint-season-muse.ts            # Multimodal Cast-Lock Batch Painter (OpenRouter mai-image-2.7-flash)
│   ├── depth_pack_builder.py           # SakugaDepth 2.5D Neural Depth + Dual-Layer Inpaint Builder
│   ├── normal_map_builder.py           # SakugaLight 2D Normal-Map + AO Mask Builder
│   ├── build_v8_skeleton_rig.py        # SakugaMotion 2D Delaunay Skeletal Mesh Builder
│   ├── build_custom_v7_rig.py          # Reusable Live2D v7 Cutout Rig Builder + Chroma Cutout
│   ├── forensic_watermark.py           # 3-Layer Anti-Theft Visible + 2D-DCT Invisible Watermark Shield
│   ├── motion_entropy_analyzer.py      # Dead-Zone & Motion Entropy Contact Sheet Analyzer
│   ├── earshot_worker.py               # Physical Foley/Ambience/BGM Synth & Earshot Acoustic Critique
│   └── run-cinema.ts / writers-room.ts / director-eye.ts / dub-episode.ts / audience-pulse.ts
├── episodes/                           # Season 1 Locked Room EP.1–EP.7, Office Drama & Knowledge Episodes
├── series/                             # Series Bibles (locked-room-bangkok, office-family-chronicles, etc.)
├── dashboard/                          # Local Web Studio Command Center (`npm run studio`)
├── mcp/                                # Native Antigravity MCP Server & Single-File Studio App (`npm run mcp`)
└── docs/                               # Craft Bibles, Architecture Specs & Showcase Media
```

---

## 🚀 วิธีติดตั้งและใช้งาน (Quickstart)

### ความต้องการของระบบ
- **Node.js** >= 18
- **Python** >= 3.10
- **FFmpeg** (ติดตั้งอัตโนมัติผ่าน `ffmpeg-static` หรือใช้ FFmpeg ของระบบ)
- *(แนะนำสำหรับ `SakugaAlive™` 24fps & `SakugaDepth™`)* การ์ดจอที่รองรับ DirectML / CUDA (รันได้จริงบนโน้ตบุ๊ก 4 GB VRAM)

### 1. ติดตั้ง Dependencies และตั้งค่า `.env`
```bash
git clone https://github.com/akaradje/SakugaForge.git
cd SakugaForge
npm install

# Core Python Audio & Visual Stack
pip install edge-tts mutagen pillow numpy scipy soundfile
pip install "earshot @ git+https://github.com/Leonxlnx/earshot"

# Neural 3D LivePortrait (SakugaAlive v19.1) + SakugaDepth / SakugaLight / SakugaMotion
pip install onnxruntime-directml mediapipe opencv-python-headless huggingface-hub

cp .env.example .env
```

ตั้งค่าคีย์ API ที่ต้องการใน `.env` (เลือกใช้ได้ตามเวิร์กโฟลว์):
- `ELEVENLABS_API_KEY` + `ELEVENLABS_MODEL=eleven_v3` — พากย์อารมณ์ภาพยนตร์ + ElevenLabs SFX v2 (ถ้าไม่ใส่จะสลับไปใช้ Gemini TTS / Edge-TTS + Earshot ฟรีอัตโนมัติ)
- `OPENROUTER_API_KEY` + `OPENROUTER_IMAGE_MODEL=microsoft/mai-image-2.7-flash` — วาดภาพต่อเนื่องล็อกหน้าตัวละครแบบ Multimodal
- `GEMINI_API_KEY` — เขียนบท Writers' Room, ค้นเทรนด์ผู้ชม, Gemini TTS และ Director's Eye Vision QA

> **หมายเหตุบน Windows PowerShell:** ใช้ `npm.cmd` และ `node .\node_modules\tsx\dist\cli.mjs ...` แทน `npm` / `npx` เมื่อรันผ่านเทอร์มินัลอัตโนมัติ

### 2. ผลิตซีรีส์แนวตั้ง 9:16 บล็อกบัสเตอร์ด้วยคำสั่งเดียว (`v19.1`)
```bash
# 1) วาดภาพทุกบีตของตอนใหม่พร้อมล็อกหน้าตัวละครจาก cast_master_sheet.png (OpenRouter mai-image-2.7-flash)
npx tsx scripts/paint-season-muse.ts --ep 7

# 2) ผลิตครบจบในคำสั่งเดียว: Pre-Flight Audit -> Depth -> LivePortrait 24fps + Mouth QA -> ElevenLabs v3 + SFX v2 -> Remotion 9:16 -> 3-Layer Watermark -> Contact Sheet -> TikTok Upload Pack -> ซิงก์ Series Bible
npm run produce -- --script episodes/locked-room-final-architect-ep7.json --formats 9:16 --tts-provider elevenlabs --concurrency 2 --update-bible
```

หลังรันเสร็จ ไฟล์พร้อมส่งออกทั้งหมดจะอยู่ที่ `output/<slug>/`:
- `final_9x16.mp4` — วิดีโอ 9:16 มาสเตอร์ `24fps CRF 16` + เสียง `-14 LUFS` + ลายน้ำ 3 ชั้น
- `thumbnail_9x16.png` — ปกโปสเตอร์ Vertical IMAX
- `qa/mouth_qa_grid.jpg` — ตารางซูมตรวจความธรรมชาติของปากพูด 24fps ทุกช็อต
- `qa/contact_sheet.jpg` & `audio/earshot_audit.json` — รายงานตรวจภาพเคลื่อนไหวและเสียง
- `tiktok_upload_pack.txt` — คำบรรยายสั้น แฮชแท็ก และคอมเมนต์ปักหมุดพร้อมโพสต์

### 3. ห้องเขียนบท AI (Writers' Room), ละคร 2D Dual-Aspect, NDCE & Polyglot Dubbing
```bash
# ดูสไตล์ผู้กำกับทั้ง 7 สไตล์ & สร้างตอนใหม่พร้อม Script Doctor 10 เสาหลัก
npm run writers-room -- --mode styles
npm run writers-room -- --mode episode --series locked-room-bangkok --concept "พล็อตตอนใหม่" --style blockbuster_noir_detective --save episodes/new-ep.json
npm run writers-room -- --mode audit --script episodes/locked-room-final-architect-ep7.json

# เรนเดอร์ละคร 2D ส่งออกคู่ 9:16 + 16:9 พร้อมกัน
npm run cinema -- --script episodes/thai-office-ot-drama-ep2.json --formats both --fps 24 --concurrency 3

# เครื่องมือ NDCE & AI QA
npm run audience-pulse -- --refresh
npm run director-eye -- --video output/locked-room-final-architect-ep7/final_9x16.mp4 --script episodes/locked-room-final-architect-ep7.json
npm run dub -- --script episodes/knowledge-quantum-btc-2026.json --langs en,ja --render --formats 16:9,9:16
```

### 4. เปิด Web Studio Command Center และ Antigravity MCP Server
```bash
# เปิด SakugaForge Web Command Center (http://localhost:3456)
npm run studio

# Build & รัน Native Antigravity MCP App Server
npm run build:mcp-app
npm run mcp
```

---

## 📸 โหมดละคร 2D Live2D & ส่งออกคู่ Dual-Aspect (`9:16` + `16:9`)

<div align="center">

![SakugaForge Live2D Dual-Aspect Preview](docs/showcase/sakugaforge_v7_preview.gif)

![SakugaForge Dual-Aspect Studio Showcase](docs/showcase/sakugaforge_v7_banner.png)

*เรนเดอร์จาก Audio-First Timeline เดียวกัน → ส่งออกพร้อมกันทั้ง **9:16 TikTok / Reels** (Split Comedy Clash, ซับพ้น Safe Zone) และ **16:9 YouTube / Cinema** (Dynamic Rack Focus + Painted Eye Cut-In + Live2D Articulated Cutout Rigs)*

</div>

---

<details>
<summary><b>📜 ประวัติวิวัฒนาการเอนจินทั้งหมด (v7.0 → v19.1) — คลิกเพื่อขยาย</b></summary>

- **`v19.1.0` — Hollywood ElevenLabs v3 + SFX v2, `SakugaAlive™ v19.1` Natural-Lip QA & Season 1 Complete:**
  ElevenLabs `eleven_v3` inline cinema tags + `/with-timestamps` 0ms Thai alignment, ElevenLabs SFX v2 batch cache (`public/assets/elevenlabs_sfx_cache/`), Wide-Stereo 5-Stem Spatial IMAX mastering (`TP=-2.0`, `limit=0.83`), `SakugaAlive™ v19.1` anatomical lip ceilings + Yaw clamp + automated `mouth_qa_grid.jpg`, OpenRouter `microsoft/mai-image-2.7-flash` multimodal cast-lock painting และครบ 7 ตอน Season 1 (*แฟ้มคดีห้องปิดตาย*).
- **`v18.0.0` — Blockbuster Vertical IMAX & `SakugaAlive™` Neural 3D LivePortrait:**
  LivePortrait FP16 ONNX บน DirectML GPU (24fps lip-sync, blinks, 3D head/neck physics), `BlockbusterCinemaFX`, Hollywood audio hygiene และ 1-Command Series Producer (`scripts/produce-episode.ts`).
- **`v15.0.0` — Neural-Deterministic Cinema Engine (`NDCE v12 → v15`):**
  `SakugaDepth™` 2.5D Parallax & Bokeh, `AI Director's Eye` Closed-Loop QA, `SakugaLight™` Normal-Map Cel Relighting, `SakugaMotion™` 2D Skeletal Mesh Acting, `SakugaHybrid™` 2-Second Climax Bursts และ `Polyglot Empire™` 10-Language Auto-Dubbing.
- **`v11.0.0` — Live Audience Intelligence & Full-Body Storytelling (18 Living Sets):**
  Google Search Grounding Trend Pulse, `wide_full_body` / `full_body_duel`, 10-Pillar Script Doctor และ Visual Immersion Auditor.
- **`v10.0.0` — Real News Visual Evidence, Editorial B-Roll & Fresh-Cast Rig Builder:**
  `news_evidence`, `illustrated_broll` (`paper_unfold`), Real-News Magazine Covers, `build_custom_v7_rig.py` และ Anti-Repetition Variety SOP.
- **`v9.6 – v9.9` — Gemini 3.8 Gender-Locked TTS, 3-Layer Forensic Watermark & Antigravity MCP App:**
  3-Layer Anti-Theft Watermark (`forensic_watermark.py`), Genga Darkroom Web Studio UI, Auteur Writers' Room และ Native MCP App.
- **`v7.0.0` — Live2D Articulated Cutout Rigs & `Leonxlnx/earshot` 5-Stem Audio:**
  5-Viseme Lip-Sync, Painted Eye Cut-In, Mid-Shot `subBeats[]`, Living 2.5D Sets, SHA-256 Shot Cache และ Dual-Aspect Export.

</details>

---

## 📜 License

Open-source under the **[MIT License](LICENSE)**.
