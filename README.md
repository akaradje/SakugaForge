# 🎬 AutoCartoon Studio

**Pure-Code 2D Vector Cartoon Video Production Engine** — ระบบผลิตวิดีโอการ์ตูน 2D Vector อัตโนมัติครบวงจรสำหรับ **TikTok (9:16)** และ **YouTube (16:9)** ออกแบบมาเพื่อคอนเทนต์ **AI & Modern Technology** โดยเฉพาะ

กรอกแค่ **"หัวข้อเรื่อง"** ระบบจะทำงานอัตโนมัติตั้งแต่เขียนบท วางจังหวะเล่าเรื่องไวรัล พากย์เสียงภาษาไทยแยกตามวัย/ตัวละคร ใส่ซับป๊อปอัปจับจังหวะคำ ใส่เอฟเฟกต์ความลุ้น ไปจนถึงเรนเดอร์ไฟล์ `.mp4` และภาพปก `.png` พร้อมโพสต์ทันที

---

## ✨ จุดเด่นของระบบ (World-Class Short-Film & Viral Studio Engine)

- **Signature 2D Vector Cast (`remotion/components/Character.tsx`)**
  - **AI & Tech Cast**: นีโอ (`tech_host` แจ็กเก็ตเทคแวร์ + แว่น AR Visor + หูฟัง), บิท (`ai_bot` หุ่นยนต์ AI ลอยตัวหน้าจอ OLED + Equalizer ขยับตามเสียงจริง), นักพัฒนา (`dev_npc`)
  - **Documentary & Short-Film Cast**: ตัวละครสารคดี (`top_filmmaker` พร้อมกล้อง Sony a6700, `top_child` วัยเด็ก, `partner_female` พร้อมท่า `hold_hands` จับมือคู่รัก)
  - อุปกรณ์ Prop เวกเตอร์: `camera` (Sony a6700), `ai_orb`, `chip`, `laptop`, `phone`, `chart`, `tools`, `cash`
- **11 ฉากเวกเตอร์ปรับแสงตามเวลา (`day`, `sunset`, `night`)**: `lab`, `room`, `office`, `street`, `shop`, `abstract`, `ocean`, `hometown`, `campus`, `cosmos`, `split_studio`
- **Acoustic Speech-Island Forced Aligner + 30fps Real Lip-Sync (`connectors/aligner.ts` + `scripts/audio_align.py`)**:
  - วิเคราะห์คลื่นเสียง PCM จริงทุก 10ms แยกช่วงเสียงพูดจริงออกจากช่วงหยุดหายใจ ล็อกซับและไฮไลต์คำตรงเสียงจริง 0ms drift (ใช้ได้กับทั้ง Gemini 3.8 TTS, ElevenLabs, OpenAI, Edge-TTS และไฟล์อัดเสียงคนจริง!)
  - สกัดคลื่นความดังเสียง 30fps (`voiceEnvelope`) ให้ปากตัวละครและแถบ Equalizer ขยับตามเสียงพูดจริงและหยุดเมื่อเว้นหายใจ
- **Silky 100% Frame-Driven Cinema Captions & Netflix/A24 Overlays (`KineticCaptions.tsx` + `DocumentaryOverlay.tsx` + `CinemaAtmosphere.tsx`)**:
  - ซับ 1–2 บรรทัดลื่นไหลด้วย `interpolate()` + `interpolateColors()` 100% (ไร้ CSS transition กระตุก) + Proactive Lead `-50ms` + เฟดนุ่มนวลช่วงเว้นหายใจ
  - กรอบ Viewfinder `S-Log3 / 24fps`, **Color Wipe** ปาดสีจาก `S-Log3 RAW` → **Teal & Warm Amber LUT**, Upper-Left Lower Thirds ไม่ชนซับ, Title Card / End Credit, `● REC` Timecode, Cubic Bezier Camera Easing + Parallax + ละอองแสง Golden Bokeh / Stardust
  - **TikTok 9:16 Official Safe Zone**: วาง HUD, InfoCard, ตัวละคร และ Kinetic Captions พ้นปุ่มหัวใจ/คอมเมนต์/แชร์ และแคปชัน TikTok
- **4-Tier Human-Like Thai TTS + Smart Cache + Auto-Fallback (`connectors/tts.ts`)**:
  - **ระดับสตูดิโอ**: **Gemini 3.8 Flash TTS / Flash-Lite TTS** (`Charon`, `Puck`, `Kore` + `speech_metadata` + **Smart SHA-256 Audio Cache** + **Auto-Fallback & Retry-After Backoff** สำหรับ Free Tier), **ElevenLabs Multilingual v2/v3**, **OpenAI `gpt-4o-mini-tts`**
  - **เสียงอัดคนจริง (Voiceover Drop-in)**: วางไฟล์ `<scene-id>.(mp3|wav|m4a)` ใน `episodes/<slug>-voice/` ระบบจะทำ Mastering และซิงก์ซับให้เอง
  - **โหมดฟรีพร้อมใช้**: `edge-tts` Multi-Voice Copilot + Breath Pauses + Warm Documentary De-AI EQ
- **Chapter-Based Rendering (`pipeline/renderer.ts`)**: เรนเดอร์แยกทีละบทผ่าน Remotion CLI แล้วรวมด้วย `ffmpeg` รองรับหนังสั้นและสารคดียาว 10–20 นาทีโดยเครื่องไม่ค้าง
- **Local Web UI (`dashboard/`) & Antigravity Workflow (`.agent/workflows/new-episode.md`)**: ใช้งานผ่านเว็บด้วยคำสั่งเดียว หรือพิมพ์ `/new-episode "ชื่อเรื่อง"` ใน Antigravity โดยไม่ต้องเสียค่า LLM API

---

## 🗂️ โครงสร้างโปรเจกต์

```text
AutoCartoon/
├── shared/schema.ts                 # Zod Schema เข้มงวดสำหรับ EpisodeScript
├── connectors/
│   ├── llm.ts                       # Modular LLM Adapter (Gemini 4, DeepSeek, OpenAI, Ollama)
│   └── tts.ts                       # 4-Tier Thai TTS + Studio Mastering + Kinetic Captions
├── pipeline/
│   ├── director.ts                  # Master Director Prompt (Viral TikTok Formula) + Auto-Retry 3x
│   ├── renderer.ts                  # Chapter-based Remotion CLI Renderer + ffmpeg Concat
│   └── index.ts                     # End-to-End Orchestrator
├── remotion/
│   ├── EpisodeVideo.tsx             # Main Composition + TikTok Safe Zones + Retention Bar
│   ├── Root.tsx                     # 16:9 / 9:16 Video & Thumbnail Compositions
│   ├── fonts.ts                     # Thai Fonts (Kanit & Sarabun)
│   └── components/                  # Character, Backgrounds, HUD, InfoCard, Callout, KineticCaptions, SuspenseFX, AudioMixer, Thumbnail
├── dashboard/                       # Local Web Control UI (`npm run studio`)
├── scripts/
│   ├── tts_worker.py                # Python Edge-TTS Worker + mutagen duration
│   ├── generate_audio_assets.py     # Procedural BGM & Suspense SFX Generator
│   └── run-pipeline.ts              # CLI Pipeline Runner
├── episodes/                        # บทตัวอย่าง JSON (TikTok 9:16 & YouTube 16:9)
└── .agent/workflows/new-episode.md  # Antigravity Zero-API Workflow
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
*(หากต้องการใช้โหมด AI อัตโนมัติ หรือเสียง Gemini 3.8 Flash TTS ให้ใส่ `GEMINI_API_KEY` หรือ API Key ของ Provider ที่ต้องการลงใน `.env`)*

### 2. เปิดหน้าเว็บควบคุม (Studio Web UI)
```bash
npm run studio
```
เปิดเบราว์เซอร์ไปที่ `http://localhost:3456` กรอกหัวข้อเรื่อง เลือกสัดส่วน `9:16` (TikTok) หรือ `16:9` (YouTube) แล้วกด **สร้างวิดีโออัตโนมัติ**

### 3. หรือรันผ่าน CLI จากไฟล์บท JSON (ฟรี 100%)
```bash
npx tsx scripts/run-pipeline.ts --json episodes/tiktok-ai-viral-30s.json --slug my-tiktok-demo
```
ไฟล์ผลลัพธ์จะอยู่ที่ `output/<slug>/final.mp4` และ `output/<slug>/thumbnail.png`

---

## 📜 License
MIT
