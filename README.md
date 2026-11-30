# 🎬 AutoCartoon Studio

**Pure-Code 2D Vector Cartoon Video Production Engine** — ระบบผลิตวิดีโอการ์ตูน 2D Vector อัตโนมัติครบวงจรสำหรับ **TikTok (9:16)** และ **YouTube (16:9)** ออกแบบมาเพื่อคอนเทนต์ **AI & Modern Technology** โดยเฉพาะ

กรอกแค่ **"หัวข้อเรื่อง"** ระบบจะทำงานอัตโนมัติตั้งแต่เขียนบท วางจังหวะเล่าเรื่องไวรัล พากย์เสียงภาษาไทยแยกตามวัย/ตัวละคร ใส่ซับป๊อปอัปจับจังหวะคำ ใส่เอฟเฟกต์ความลุ้น ไปจนถึงเรนเดอร์ไฟล์ `.mp4` และภาพปก `.png` พร้อมโพสต์ทันที

---

## ✨ จุดเด่นของระบบ

- **Signature 2D Vector Cast (`remotion/components/Character.tsx`)**
  - **นีโอ (`tech_host`)**: พิธีกรสายเทค แจ็กเก็ตเทคแวร์ขอบนีออน แว่น AR Smart Visor คาดหน้าผาก หูฟังคล้องคอ และ Rim Light
  - **บิท (`ai_bot`)**: คู่หูหุ่นยนต์ AI ลอยตัว หน้าจอ OLED แสดงอารมณ์เรืองแสง + แถบ Equalizer ขยับตามเสียงพูด
  - **นักพัฒนา / ผู้เชี่ยวชาญ (`dev_npc`)**: ตัวละครสมทบสายเทค สวมแว่นตาและเบลเซอร์
  - อุปกรณ์ Prop โฮโลแกรม: `ai_orb`, `chip`, `laptop`, `phone`, `chart`, `tools`, `cash`
- **6 ฉากเวกเตอร์ปรับแสงตามเวลา (`day`, `sunset`, `night`)**: `lab` (ศูนย์วิจัย AI + Server Racks + จอ Neural Network), `room`, `office`, `street`, `shop`, `abstract`
- **TikTok 9:16 Safe Zone & Kinetic Captions**:
  - วางตำแหน่ง HUD, InfoCard, ตัวละคร และซับไตเติลป๊อปอัปใน **Golden Safe Zone** พ้นปุ่มหัวใจ/คอมเมนต์/แชร์ และชื่อช่อง TikTok
  - ตัดคำภาษาไทยผ่าน `Intl.Segmenter('th')` เด้งคำทีละ 2–4 คำตรงจังหวะเสียงพูด
- **World-Class Viral Storytelling & Suspense FX**:
  - สูตร 0–3s Scroll-Stopper Hook → Riser + Bass Drop (`boom`) → Pattern Interrupt ทุก 2.5–4 วิ → `silence_drop` ตัดเพลงเงียบก่อนเฉลย → Seamless Loop-Back
  - เอฟเฟกต์ภาพ: `speed_lines`, `shake`, `glitch`, `flash`, `vignette_pulse`, `spotlight`
  - Sound Design: `cyber_beat`, `suspense`, `upbeat`, `chill`, `tense` + SFX `riser`, `boom`, `glitch`, `tick`, `whoosh_hit`, `pop`, `ding`, `alert`, `cash`, `success`, `fail`
- **4-Tier Human-Like Thai TTS + Studio Vocal Mastering (`connectors/tts.ts`)**:
  - **ฟรีพร้อมใช้**: `edge-tts` Multi-Voice Copilot (แยกเสียงตามตัวละคร/วัยอัตโนมัติ) + `ffmpeg` Broadcast EQ/Compression + ตัด Dead-Air
  - **ระดับสตูดิโอ**: รองรับ **Gemini 3.8 Flash TTS** (`gemini-3.8-flash-tts` + `speech_metadata.style` + Voice Design), **ElevenLabs Multilingual v2/v3**, และ **OpenAI `gpt-4o-mini-tts`**
- **Chapter-Based Rendering (`pipeline/renderer.ts`)**: เรนเดอร์แยกทีละบทผ่าน Remotion CLI แล้วรวมด้วย `ffmpeg` รองรับคลิปยาว 10–20 นาทีโดยเครื่องไม่ค้าง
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
