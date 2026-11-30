---
description: สร้างตอนการ์ตูน 2D Vector สาย AI & Tech ระดับไวรัล TikTok/YouTube อัตโนมัติครบวงจรโดยไม่ต้องเสียค่า LLM API
---

# Workflow: `/new-episode "<ชื่อเรื่อง>"`

เมื่อผู้ใช้พิมพ์ `/new-episode "<ชื่อเรื่อง>"` (ค่าเริ่มต้นสำหรับ TikTok คือ `9:16` ความยาว ~30–60 วินาที หรือระบุ `16:9` สำหรับ YouTube ได้) ให้ Agent ดำเนินการครบวงจรดังนี้:

## ขั้นตอนที่ 1: ตรวจสอบ Schema และเครื่องมือ Viral TikTok
อ่าน `shared/schema.ts` เพื่อใช้ค่าที่รองรับทั้งหมดให้ครบ:
- `format`: `"9:16"` (TikTok / Shorts พร้อม Safe Zone & Kinetic Pop-Up Captions) หรือ `"16:9"` (YouTube)
- `background`: `"lab" | "room" | "office" | "street" | "shop" | "abstract"`
- `archetype` & `voiceProfile` (แยกเสียงตามวัย/คาแรกเตอร์อัตโนมัติ):
  - นีโอ (`tech_host`, `young_male_tech`): หนุ่มสายเทควัย 24 ปี พูดภาษาไทยธรรมชาติ
  - บิท (`ai_bot`, `playful_ai`): คู่หูหุ่นยนต์ AI เสียงใสขี้เล่น
  - ดร.มายด์/ผู้เชี่ยวชาญ (`dev_npc`, `pro_female_expert` หรือ `mature_narrator`)
- `delivery`: `"hook_intense" | "curious_whisper" | "energetic_fast" | "serious_dramatic" | "warm_conversational" | "excited_reveal" | "playful_quip"`
- `sfx`: `"none" | "pop" | "cash" | "whoosh" | "whoosh_hit" | "ding" | "alert" | "fail" | "success" | "riser" | "boom" | "glitch" | "tick"`
- `buildSfx`: `"none" | "riser" | "tick"` (บิลด์ความลุ้นพุ่งชนจังหวะตัดฉาก!)
- `bgmMode`: `"normal" | "duck" | "silence_drop"` (ตัดเพลงเงียบก่อนเฉลยไคลแมกซ์!)
- `fx`: `"none" | "shake" | "glitch" | "flash" | "vignette_pulse" | "speed_lines" | "spotlight"`
- `bgmTrack`: `"cyber_beat" | "suspense" | "upbeat" | "chill" | "tense" | "none"`

## ขั้นตอนที่ 2: เขียนบทระดับไวรัลเป็นไฟล์ `episodes/<slug>.json`
ใช้สูตรเล่าเรื่องระดับโลก:
1. **0–3 วิแรก (Hook + Open Loop)**: ห้ามทักทายน่าเบื่อ เปิดด้วยประโยคหยุดนิ้ว + `delivery: "hook_intense"` + `fx: "speed_lines"` / `"glitch"` + `buildSfx: "riser"`
2. **วินาทีที่ 3 (Bass Drop Lock)**: ตัดเข้าฉาก 2 ด้วย `sfx: "boom"` + `fx: "shake"` สลับให้ "บิท" โต้ตอบ
3. **Pattern Interrupt ทุก 2.5–4 วิ**: ประโยคภาษาพูดธรรมชาติสั้นกระชับ (12–18 คำไทย/ฉาก), สลับ `tick` + `vignette_pulse`, `whoosh_hit`, และ `infoCard` เปรียบเทียบข้อมูล
4. **Silence-Drop Climax**: ใส่ `bgmMode: "silence_drop"` + `sfx: "boom"` + `fx: "flash"` ตอนเฉลยความลับ
5. **Seamless Loop-Back**: ประโยคจบเชื่อมวนกลับประโยคแรกเนียนๆ เพื่อดัน Watch Time บน TikTok

## ขั้นตอนที่ 3: รัน Pipeline เจนเสียงพากย์ + Studio Mastering + เรนเดอร์
// turbo
```powershell
npx.cmd tsx scripts/run-pipeline.ts --json episodes/<slug>.json --slug <slug>
```
*(หากต้องการใช้เสียงระดับโลก Gemini 3.8 Flash TTS ให้ตั้ง `GEMINI_API_KEY` ใน `.env` แล้วเติม `--voice Puck`)*

## ขั้นตอนที่ 4: ยืนยันผลลัพธ์
ตรวจสอบไฟล์ `output/<slug>/final.mp4` และ `output/<slug>/thumbnail.png` แล้วแจ้งลิงก์ให้ผู้ใช้เปิดดูได้ทันที (หรือเปิดผ่าน `npm.cmd run studio`)
