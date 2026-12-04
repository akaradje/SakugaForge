<div align="center">

# ⚡ SakugaForge — Studio-Grade 2D Anime Short Drama Engine

**Live2D Articulated 2D Cel-Animation • Living 2.5D Painted Sets • Mid-Shot Reaction Cut-Ins • Leonxlnx/earshot 5-Stem Cinema Audio**

สร้างละครสั้น 2D อนิเมะระดับสตูดิโอที่ **ตัวละครพูดขยับปาก-กะพริบตา-หัวเอียงแยกไหล่จริง**, แสงสีกลืนฉากระดับฟิล์มอนิเมะ, ตัดสลับมุมกล้องกลางประโยค และมาสเตอร์เสียง 5 แทร็กจาก **1 Audio-First Timeline** ส่งออกพร้อมกันทั้ง **TikTok / Reels (`9:16`)** และ **YouTube / Cinema (`16:9`)**

[![Version](https://img.shields.io/badge/Release-v9.8.0_SakugaForge-C93B14?style=for-the-badge)](https://github.com/akaradje/SakugaForge/releases/tag/v9.8.0)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.7-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Remotion](https://img.shields.io/badge/Remotion-4.0_24fps-0B84F3?style=for-the-badge)](https://www.remotion.dev/)
[![Earshot](https://img.shields.io/badge/Audio-Leonxlnx%2Fearshot_5--Stem-10B981?style=for-the-badge)](https://github.com/Leonxlnx/earshot)
[![FFmpeg](https://img.shields.io/badge/FFmpeg--14_LUFS_Sidechain-007808?style=for-the-badge&logo=ffmpeg&logoColor=white)](https://ffmpeg.org/)
[![MCP App](https://img.shields.io/badge/Antigravity-Native_MCP_App-FF6B35?style=for-the-badge)](https://github.com/modelcontextprotocol/ext-apps)

<br/>

### 🎬 v7 Live Preview — Live2D Articulated Acting, Painted Eye Cut-In & Mid-Shot SubBeats

![SakugaForge v7 Live2D Anime Preview](docs/showcase/sakugaforge_v7_preview.gif)

*เรนเดอร์จริงจาก `episodes/thai-office-ot-drama-ep2.json` (`24fps` กล้องลื่น / `12fps` On-Twos ตัวละคร, `CRF 16 Anti-Banding`, `-15.4 LUFS` Earshot 5-Stem Audio)*

</div>

---

## 📸 One Audio-First Timeline → Dual-Aspect Studio Anime (`9:16` + `16:9`)

![SakugaForge v7 Dual-Aspect Studio Showcase](docs/showcase/sakugaforge_v7_banner.png)

> **ซ้าย (`9:16` TikTok / Reels)**: จัดเฟรมแนวตั้งอัจฉริยะ (Split Comedy Clash, Two-Shot แยกคนไม่ทับกัน, ซับไทยพ้น TikTok Safe Zone)
> **ขวา (`16:9` YouTube / Cinema)**: ฉากเดียวกันเป๊ะแปลงเป็นมุมกล้องจอกว้าง + Dynamic Rack Focus + Persona 5/JJK Painted Eye Cut-In + แถบ 6-Frame Live2D Lip-Sync & Blink Proof

---

## 🔥 สถาปัตยกรรม SakugaForge v7.0.0 (5 เอนจินหลัก + Earshot Sound Engine)

หัวใจของ **SakugaForge** คือแนวคิด **Audio-First 2D Cel Cinema** — คุมความต่อเนื่องของตัวละคร ฉาก การแสดง และจังหวะตัดต่อได้แม่นระดับเฟรม (ซึ่ง AI Video Generator ทั่วไปยังทำไม่ได้) โดยยังคงความสวยงามของภาพวาดอนิเมะ 2D ไว้เต็มร้อย:

| โมดูลหลัก | ไฟล์สถาปัตยกรรม | ความสามารถระดับสตูดิโอใน v7.0.0 |
| :--- | :--- | :--- |
| **1. Live2D Articulated Cutout Rig + 5-Viseme Lip-Sync & Blink** | `scripts/build_v7_rigs.py` + `scripts/chroma_cutout.py` + `remotion/drama/PaintedAnimeActor.tsx` + `v7RigManifest.ts` | แยกสไปรต์ภาพวาดอนิเมะพื้นใสออกเป็นชิ้นส่วนขยับอิสระ (**หัวแยกจากลำตัว/คอ**, **ผมหางม้า Secondary Physics**, **แขนชี้นิ้ว Gesture Arm**, **แถบตาภาพวาดจริง**) พร้อมดูดสีผิวอัตโนมัติ สร้าง **ปากอนิเมะ 5 Viseme ซิงก์คลื่นเสียงพากย์ 1:1**, **กะพริบตาจริงแบบ Glasses-Aware** และจังหวะ **Sakuga 12-Principles** (Anticipation → Overshoot → Follow-Through) |
| **2. Anime Film Compositing & Dynamic Rack Focus** | `remotion/drama/PaintedAnimeActor.tsx` + `DramaLivingStage.tsx` | เลิกฟีลสติกเกอร์แปะฉาก! ใช้ **Alpha-Masked Directional Lighting** (`mask-image` + `multiply` สีบรรยากาศห้อง + `soft-light` แสงหน้าต่าง) + Soft Halation Rim Bloom + **Dynamic Rack Focus** เบลอคนฟัง (`1.4px`) ให้คนพูดคมกริบ |
| **3. Living 2.5D Painted Sets & Foreground Depth Occluders** | `remotion/drama/DramaLivingEnvironmentFX.tsx` + `DramaLivingSets.tsx` | ปลุกฉากวาดสไตล์ Makoto Shinkai ให้มีชีวิต: หยดฝนไหลลงกระจกคาเฟ่, ไฟรถโบเก้วิ่งผ่านหน้าต่าง, แสงหลอดเอดิสัน, ไฟตึกกรุงเทพฯ กะพริบ, กราฟจอห้องประชุมขยับสด, รถไฟฟ้า BTS วิ่งผ่าน + **Foreground Depth Occluders** (ขอบโต๊ะคาเฟ่+ควันกาแฟ, ขอบโต๊ะประชุมกระจก) + **Anime Film Post-FX** (Pro-Mist Halation, 35mm Grain, Impact RGB Split) |
| **4. Dynamic Mid-Shot Cut-Ins (`subBeats[]`) & Real Painted Eye Cut-In** | `remotion/drama/DramaLivingStage.tsx` + `DramaPropInserts.tsx` + `shared/cinema-schema.ts` | ตัดสลับมุมกล้อง/รีแอคชัน **กลางประโยคพูดภายในช็อตเดียว** (`camera_punch`, `reaction_cutaway`, `prop_flash`, `split_clash`) โดยเสียงพากย์ไหลต่อเนื่อง + คัตอิน **แถบตาภาพวาดจริงสไตล์ Persona 5 / JJK** + อินเสิร์ตแชทไทย/จอ Offer พิมพ์สด (`localFrame`) |
| **5. Leonxlnx/earshot 5-Stem Audio + Studio Acoustic Auto-Critique** | `connectors/earshot.ts` + `scripts/earshot_worker.py` + `pipeline/cinema-audio.ts` + `.mcp.earshot.example.json` | สังเคราะห์เสียงกายภาพบน CPU ล้วนไม่ต้องใช้ GPU ครบ 5 แทร็ก: **Dialogue + Room Acoustics**, **Earshot Adaptive BGM** (`earshot_adaptive`), **Continuous Ambience Bed**, **Frame-Synced Foley**, **Stingers** พร้อม J-Cut/L-Cut, Hard Silence Drop `0.8s`, Dual Sidechain Ducking `-14 LUFS` และตรวจคุณภาพเสียงอัตโนมัติลง `earshot_audit.json` + รองรับ **Earshot MCP** |
| **6. Multi-Agent Director, Series Bible & SHA-256 Shot Cache** | `pipeline/cinema-agents.ts` + `series-manager.ts` + `cinema-renderer.ts` | กองถ่าย 3 เอเจนต์ล็อกสเปกด้วย Zod + ระบบ **Series Bible JSON** ล็อกตัวละคร/สไปรต์/เสียง/ปมเรื่องข้ามตอน (`EP.1 → EP.2 → EP.3`) + แคชระดับช็อตและเสียงด้วย SHA-256 (**แก้เฉพาะจุดเรนเดอร์ซ้ำไวขึ้น 4x–10x**) |

---

## 🧠 ใหม่ใน SakugaForge v9.8 : News-to-Anime Knowledge Engine, Deep Web Researcher & Anti-Slop Studio Web UI

| ฟีเจอร์ใหม่ใน v9.6 - v9.8 | ไฟล์หลัก | รายละเอียดความสามารถ |
| :--- | :--- | :--- |
| **Knowledge Auteur Engine + 5 Animated 2D Infographic Inserts** | `pipeline/knowledge-engine.ts`, `pipeline/director-styles.ts`, `remotion/drama/DramaPropInserts.tsx` | สร้างคลิปสั้นเล่าเรื่องให้ความรู้แบบอนิเมะ 2D ไม่ซ้ำใครด้วย 4 สไตล์ผู้กำกับความรู้ (`anime_edu_mythbuster`, `kurzgesagt_metaphor_fable`, `forensic_deep_decode`, `thai_street_wisdom_duel`), Stage 0 Knowledge Alchemist และการ์ดภาพเคลื่อนไหว 5 แบบใน Remotion (`myth_vs_fact`, `stat_explosion`, `metaphor_diagram`, `timeline_zoom`, `aha_takeaway`) ทั้ง `9:16` และ `16:9` |
| **Stage 0-R News & Deep Knowledge Researcher** | `pipeline/news-researcher.ts`, `dashboard/server.ts` (`POST /api/knowledge/research`) | วางข้อความข่าวพร้อมลิงก์ (`https://...`) ระบบดึงเนื้อหาต้นฉบับอย่างปลอดภัย, ค้นคว้าความรู้เบื้องหลังเพิ่มเติมผ่าน Google Search Grounding + Smart Wikipedia/DuckDuckGo Query Planner และสังเคราะห์ `NewsResearchDossier` พร้อมไทม์ไลน์ ตัวเลข และแหล่งอ้างอิงก่อนป้อนเข้าห้องเขียนบท |
| **Anti-Slop Crafted Studio Web UI (Darkroom & Light-Table)** | `DESIGN.md`, `anti-slop/audit-001-2026-12-04.md`, `.agents/skills/antislop*`, `dashboard/public/*` | รีแฟกเตอร์ Studio Web UI ใหม่ทั้งหมดด้วยระบบดีไซน์ **Genga Darkroom & Animation Light-Table** (สลับธีมมืด/สว่างได้จริง), สัญลักษณ์ Peg-Bar, คอนทราสต์ผ่านเกณฑ์ WCAG AA & 1.4.11 วัดด้วย `contrast-check.py`, รองรับคีย์บอร์ดเต็มรูปแบบ (`Skip Link`, `:focus-visible`, `Escape`) และเลย์เอาต์ 3 ช่วง (`1440px` / `860px` / `390px` ปุ่มสูง `44px`) |
| **Auteur Writers' Room v9 (5 ขั้นตอน + 7 Director DNA)** | `pipeline/writers-room.ts`, `pipeline/director-styles.ts`, `shared/writers-room-schema.ts` | สังเคราะห์สูตร **Pixar × Dan Harmon × Vince Gilligan × Aaron Sorkin × Bong Joon-ho × A24 × GDH × Satoshi Kon × Micro-Drama** บังคับกฎ **But/Therefore**, **Chekhov's Gun**, จิตวิทยาตัวละคร (**Want/Need/Ghost/Lie**), **8-Pillar Script Doctor Scorecard (0-100)** และ **Auto Surgical Punch-Up Rewrite** |
| **v8.1 Visual, Lip-Sync & Subtitle Overhaul** | `scripts/build_v7_rigs.py`, `remotion/drama/PaintedAnimeActor.tsx`, `connectors/aligner.ts` | ปิดปากเดิมด้วย **Laplace Inpainting (`mouth_clean.png`)** + **6-Viseme Thai Lip-Sync** ไร้รอยด่าง, **Unified Head-Body Lighting**, **OTS Back-Silhouette** และกู้เครื่องหมายวรรคตอนไทยในซับไตเติ้ลครบ 100% |
| **Native Antigravity MCP Server & Embedded UI App** | `mcp/sakugaforge-mcp.ts`, `mcp/ui/studio-app.ts`, `mcp/dist/studio-app.html` | ทำงานร่วมกับ **Antigravity** แบบ 2 ทิศทาง: เปิดจอ **SakugaForge Studio** ใน Sidebar / Side Pane ของ Antigravity (`ui://sakugaforge/studio.html`), สั่งงานผ่าน **11 MCP Tools (`sakugaforge_*`)** และสั่งงานกลับจากหน้าเว็บเข้า Antigravity ผ่าน `ConversationService` |

---

## 🗂️ โครงสร้างโปรเจกต์

```text
SakugaForge/
├── shared/
│   ├── cinema-schema.ts                # Zod Contract v4–v7 (DramaStage, PaintedSpriteRig, subBeats[], soundDesign)
│   ├── series-bible.ts                 # Multi-Episode Series Bible Schema
│   └── schema.ts                       # Classic Viral Episode Schema
├── connectors/
│   ├── earshot.ts                      # Leonxlnx/earshot Batch Synthesizer Cache & Acoustic Critique Adapter
│   ├── tts.ts                          # 4-Tier Thai TTS (Gemini TTS / ElevenLabs / OpenAI / Edge-TTS / Human Drop-in)
│   ├── aligner.ts                      # 10ms PCM Acoustic Speech-Island Forced Aligner
│   ├── llm.ts                          # Modular LLM Adapter (Gemini, DeepSeek, OpenAI, Ollama)
│   └── image-gen.ts                    # Painted Set & Key Visual Generator Adapter
├── pipeline/
│   ├── cinema-agents.ts                # 3-Agent Cinema Director (Screenwriter / Cinematographer / Continuity)
│   ├── cinema-visuals.ts               # Hybrid Painted Set Plate Manager
│   ├── cinema-audio.ts                 # 5-Stem Cinema Audio Mastering (Room Acoustics + Earshot + Sidechain -14 LUFS)
│   ├── cinema-renderer.ts              # SHA-256 Shot-Hash Cache + Parallel Dual-Aspect (9:16 + 16:9) CRF 16 Renderer
│   ├── series-manager.ts               # Persistent Series Bible Manager
│   └── cinema-index.ts                 # End-to-End 5-Engine Orchestrator
├── remotion/
│   ├── Root.tsx                        # Dual-Aspect Shot / Preview / Poster Compositions
│   ├── drama/
│   │   ├── PaintedAnimeActor.tsx       # v7 Live2D Articulated Rig + 5-Viseme Lip-Sync + Blink + Alpha Lighting
│   │   ├── v7RigManifest.ts            # Auto-Calibrated Landmark & Color Manifest for Articulated Sprites
│   │   ├── DramaLivingStage.tsx        # v7 Stage, Dynamic Rack Focus, Mid-Shot SubBeats & Sakuga Camera Physics
│   │   ├── DramaLivingEnvironmentFX.tsx# v7 Living 2.5D Set Animations, Foreground Occluders & Film Post-FX
│   │   ├── DramaLivingSets.tsx         # 6 Procedural 2.5D Thai Drama Sets + Weather Planes
│   │   ├── DramaActor2D.tsx            # Hybrid Actor Dispatcher (v7 Painted Rig / @remotion/rive / Anime SVG)
│   │   └── DramaPropInserts.tsx        # Animated Thai Phone Chat, Clock, Live Typing Laptop, Painted Eye Cut-In
│   └── cinema/                         # Spectral Acting Hook, LUT Lighting, Captions, Thumbnail Poster, Rive Adapter
├── series/
│   ├── office-family-chronicles.bible.json  # Flagship Thai Office Satire Series Bible ("เราอยู่กันแบบครอบครัว")
│   └── bangkok-blackout-2049.bible.json     # Sci-Fi Noir Series Bible
├── episodes/
│   ├── thai-office-ot-drama-ep2.json        # v7 Flagship Showcase EP.2 (Painted Rigs + 6 SubBeats + Earshot 5-Stem)
│   ├── thai-office-ot-drama-v4.json         # EP.1 Showcase ("สี่ทุ่มคืนวันศุกร์")
│   └── bangkok-blackout-2049-ep1.json       # Sci-Fi Noir EP.1
├── public/cinema/office-family/        # Painted Empty Anime Sets (4) + Transparent Sprites (6) + v7 Articulated Rigs
├── scripts/
│   ├── run-cinema.ts                   # SakugaForge Cinema CLI (`npm run cinema`)
│   ├── build_v7_rigs.py                # Automated Live2D Head/Body/Ponytail/Arm/Eye-Strip Rig Builder
│   ├── chroma_cutout.py                # Broadcast-Grade HSV Chroma Key + Green-Spill Desaturation Cutout Tool
│   └── earshot_worker.py               # Single-Process Earshot Batch Synthesizer & Acoustic Studio Critique
├── dashboard/                          # Local Web Studio UI (`npm run studio`)
├── docs/v5-hybrid-drama-earshot.md     # Detailed Architecture & Earshot MCP Guide
└── .mcp.earshot.example.json           # Ready-to-Use Earshot MCP Server Config
```

---

## 🚀 วิธีติดตั้งและใช้งาน

### ความต้องการของระบบ
- **Node.js** >= 18
- **Python** >= 3.10

### 1. ติดตั้ง Dependencies (Node + Python + Leonxlnx/earshot)
```bash
npm install
pip install edge-tts mutagen pillow numpy scipy soundfile
pip install "earshot @ git+https://github.com/Leonxlnx/earshot"
cp .env.example .env
```
*(เสริมตัวฟังวิเคราะห์ & MCP Server ของ Earshot: `pip install "earshot[listen,mcp] @ git+https://github.com/Leonxlnx/earshot"` แล้วคัดลอกการตั้งค่าจาก `.mcp.earshot.example.json`)*

### 2. ห้องเขียนบท AI (Writers' Room v9) และเรนเดอร์ละครสั้น 2D (ส่งออกคู่ `9:16` + `16:9`)
```bash
# ดูเลนส์ผู้กำกับทั้ง 7 สไตล์ (Hollywood × Indie × Viral)
npm run writers-room -- --mode styles

# สร้างจักรวาลซีรีส์ใหม่ + 3 ตัวละครเชิงจิตวิทยา + ผังซีซั่น 5 ตอน จาก 1 ประโยค
npm run writers-room -- --mode series --concept "พนักงานร้านสะดวกซื้อกะดึกพบว่าลูกค้าตีสามมาจากอนาคต" --style a24_indie_subtext --secondary-style satoshi_kon_mindbender

# ประชุมห้องเขียนบท 5 ขั้นตอน (Architect -> Screenwriter -> Script Doctor 8 ด้าน -> Auto Punch-Up -> Director)
npm run writers-room -- --mode episode --series office-family-chronicles --concept "พล็อตตอนใหม่" --style hybrid_viral_auteur --save episodes/new-ep.json

# ตรวจสุขภาพบทที่มีอยู่ด้วย Script Doctor 8 ด้าน
npm run writers-room -- --mode audit --script episodes/thai-office-ot-drama-ep3.json

# เรนเดอร์ EP.3 / EP.2 ส่งออกพร้อมกันทั้ง 9:16 + 16:9
npm run cinema -- --script episodes/thai-office-ot-drama-ep3.json --formats both --fps 24 --concurrency 3
```

### 3. เปิด Web Studio Command Center, Asset Pipeline & Antigravity MCP Server
```bash
# เปิด SakugaForge Web Command Center (http://localhost:3456 — ควบคุมครบ 6 หน้า + เชื่อม Antigravity)
npm run studio

# Build single-file MCP App UI & รัน SakugaForge MCP Server สำหรับ Antigravity
npm run build:mcp-app
npm run mcp

# แยกสไปรต์เป็นเลเยอร์ Live2D + Laplace Mouth-Clean Patch + คาลิเบรตจุดตา-ปาก-สีผิว
python scripts/build_v7_rigs.py
```

---

## 📊 มาตรฐานคุณภาพที่ผ่านการตรวจสอบจริง (EP.2 v7 Benchmark)

| รายการตรวจเช็ก | ค่าที่วัดได้จริงใน v7.0.0 |
| :--- | :--- |
| **Video Dual-Aspect** | `1080×1920` (9:16) & `1920×1080` (16:9), `24fps` กล้องลื่น / `12fps` On-Twos ตัวละคร, H.264 `CRF 16` |
| **Audio Loudness (FFmpeg EBU R128)** | Integrated **`-15.4 LUFS`**, `LRA 3.3 LU`, True Peak **`-0.8 dBFS`** (48kHz Stereo AAC) |
| **Earshot Acoustic Critique** | `clean: true` • `clipped_samples: 0` • `vocal_clarity_score: 100` • `dead_air_gaps: []` |
| **Iterative Cache Performance** | Audio + Earshot 28 เสียง Cache Hit 100% (~3s), ช็อตที่ไม่แก้ Cache Hit 100% (0s) |

---

## 📜 License
Private Studio Project — MIT
