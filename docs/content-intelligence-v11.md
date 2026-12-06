# SakugaForge v11.0 : Audience Intelligence & Full-Scene Cinematic Storytelling Engine

เอกสารนี้สรุปผลการวิจัยพฤติกรรมผู้ชมวิดีโอสั้นและอนิเมะดิจิทัล (2025–2026) และสถาปัตยกรรมเนื้อหาฉบับอัปเกรดของ SakugaForge v11.0 เพื่อแก้ปัญหา "ตัวละครยืนพูดครึ่งตัวบนฉากว่าง" ให้กลายเป็นระบบผลิตอนิเมะสั้นที่มี **ฉากจริงหลากหลาย, ตัวละครเต็มตัวเคลื่อนไหวลงมือทำจริง, และระบบรู้ใจคนดูที่อัปเดตสดใหม่ได้ตลอดเวลา**

---

## 1. สรุปผลวิจัยผู้ชม (2025–2026 TikTok / YouTube Shorts / Anime Shorts)

1. **อัตราดูจบ (Completion Rate) และลูปวนซ้ำ (Rewatch Loop) คือตัวชี้วัดหลัก**
   - 30% ถึง 50% ของผู้ชมปัดหนีภายใน 0 ถึง 3 วินาทีแรก หากไม่เกิด Visual Pattern Interrupt ทันที (การตัดหรือเปลี่ยนภาพครั้งแรกควรเกิดภายใน ~1.4 ถึง 1.8 วินาที)
   - เป้าหมายการรั้งคนดู: คลิปสั้นใต้ 30 วิควรเกิน 65% และคลิป 35 ถึง 65 วิควรเกิน 50% พร้อมจุดดึงความสนใจรอบสอง (Mid-Episode Re-Hook) ช่วง 35% ถึง 55% ของตอน
   - ลำดับน้ำหนักการมีส่วนร่วมของอัลกอริทึม: **Shares / Direct Sends > Saves / Bookmarks > Comment Velocity > Completion & Seamless Rewatch Loop > Likes**
2. **สูตรสร้างความภักดีให้คนกดติดตามดูตอนต่อไป**
   - **Plott / Teikou Penguin Web-Anime Model**: ตัวละครคู่ปรับที่มีเอกลักษณ์จำง่าย จับปัญหาชีวิตจริง (งาน เงิน ความสัมพันธ์) มาสร้างความสะใจทางอารมณ์ใน 40 ถึง 65 วิ และปูจักรวาลต่อเนื่องจนคนดูผูกพันกับตัวละคร
   - **Vertical Micro-Drama 3-7-21**: เปิดด้วยความไม่ยุติธรรมหรือเดิมพันชัดทันที พลิกเกมกลางเรื่อง และตัดจบด้วย Zeigarnik Cliffhanger ที่บังคับให้คนคอมเมนต์และรอตอนหน้า
   - **TikTok Thailand #TikTokUni & Edutainment**: ผู้ชมไทยค้นหาความรู้จริงที่ใช้ได้พรุ่งนี้ (AI, การเงิน, กฎหมาย, จิตวิทยา) โดยชอบการเล่าแบบ POV ใกล้ตัวหรือหักความเชื่อเดิม (Contrarian Myth-Buster) พร้อมภาพอุปมาและหลักฐานจริง ไม่ใช่เลกเชอร์
3. **ทำไม "ตัวละครยืนพูดครึ่งตัว" ถึงไม่เวิร์ก และสูตรภาพแบบไหนที่รั้งคนดูได้จริง**
   - **Scale-In Funnel**: เปิดโลกด้วยภาพกว้างหรือเต็มตัว (Wide / Full-Body Establishing) เห็นพื้น เท้า และสถานที่จริง แล้วค่อยไล่ระยะเข้า Medium -> Close-Up / Extreme Close-Up ตรงจุดตัดสินใจ
   - **Anti-Talking-Head Cap**: เปลี่ยนมุมกล้องหรือขนาดภาพทุก 2.5 ถึง 4 วินาที ห้ามปล่อยช็อตยืนพูดครึ่งตัวติดกันเกิน 2 ช็อต ต้องสลับด้วยช็อตเต็มตัวเดิน/ลงมือทำ, ฉากใหม่, Action Plates หรือ Prop/B-Roll Cutaway
   - **Inhale & Exhale Pacing + Match Cuts / J-Cut Audio Bridges**: สลับจังหวะตัดเร็วกับช็อตฉากกว้างให้ภาพหายใจ และใช้เสียง Foley / J-Cut นำเข้าก่อนตัดภาพ 0.25 ถึง 0.35 วิเพื่อลดแรงเสียดทานตอนเปลี่ยนฉาก
   - **Originality Filter Defense**: แพลตฟอร์มปี 2026 ลดการมองเห็นช่องที่หน้าตาซ้ำสูตรเดิมทุกคลิป จึงต้องหมุนเวียนฉาก มุมกล้อง โทนสี และวิธีเปิดเรื่องอยู่เสมอ

---

## 2. สถาปัตยกรรมใหม่ใน SakugaForge v11.0

### A. Live Audience Intelligence & Trend Pulse Engine
- [shared/audience-intelligence-schema.ts](../shared/audience-intelligence-schema.ts) และ [pipeline/audience-intelligence.ts](../pipeline/audience-intelligence.ts)
- เก็บข้อมูลเทรนด์ผู้ชมล่าสุดใน `series/_audience_pulse.json` พร้อมระบบ **Live Refresh ด้วย Google Search Grounding** เพื่อดึงเทรนด์ใหม่สดจากเว็บได้ตลอดเวลา
- เก็บ **Channel Performance Memory** (`series/_audience_memory.json`) บันทึกยอดวิว, % ดูจบ, Shares, Saves, Comments และ Follows ของคลิปจริง เพื่อให้ Writers' Room เรียนรู้รสนิยมผู้ชมช่องตัวเองและห้ามซ้ำสูตรตอนล่าสุด
- ส่ง **Live Audience Intelligence Brief** เข้าสู่ทุกขั้นตอน: Stage 0 (Knowledge Alchemist) -> Stage 1 (Story Architect) -> Stage 2 (Screenwriter) -> Stage 3 (10-Pillar Critic) -> Agent 2 (Cinematographer)

### B. Full-Scene & Full-Body 2D Anime Stage Overhaul
- **2 โหมดช็อตเต็มตัวใหม่ + 7 ระดับ `shotScale`**: เพิ่ม `wide_full_body` และ `full_body_duel` พร้อม `shotScale` (`extreme_wide`, `wide_full_body`, `medium_full`, `medium_waist`, `closeup`, `extreme_closeup`, `insert_cutaway`)
- **6 ฉาก 2.5D Living Sets ใหม่ (รวม 18 ฉากจริง)**:
  1. `thai_night_market` : ตลาดโต้รุ่งและร้านริมทางไทย ไฟส้ม ไอน้ำ เก้าอี้พลาสติกแดง
  2. `daylight_studio` : สตูดิโอลอฟต์แสงธรรมชาติ พื้นไม้โอ๊ค ต้นไม้ หน้าต่างสูง
  3. `skytrain_interior` : ภายในรถไฟฟ้า BTS ราวจับ ห่วงโหนแกว่งตามจังหวะ วิวตึกกรุงเทพฯ เลื่อนผ่าน
  4. `convenience_store` : ร้านสะดวกซื้อกลางคืน ไฟสว่าง ตู้แช่ ชั้นขนม ถนนฝนด้านนอก
  5. `school_rooftop` : ดาดฟ้าโรงเรียน/มหาวิทยาลัย รั้วตาข่าย ท้องฟ้าเมฆชินไค
  6. `high_tech_lab` : ห้องแล็บ AI และหุ่นยนต์ยุคใหม่ จอข้อมูลเคลื่อนไหว พื้นสะท้อนแสง
- **Full-Body Painted Sprite & Grounded Floor Shadow**: รองรับ `fullBodySprite`, `fullBodyExpressions`, `spriteCrop: "full_body"` ใน `PaintedSpriteRigSchema` และ `scripts/build_custom_v7_rig.py` วางเท้ายึดพื้นฉากจริงพร้อมเงาตกกระทบ และคงฉากหลังคมชัด (`blur(0px)`) ในช็อตเต็มตัว/ฉากกว้าง
- **Auto Dual-Aspect Painted Sets & B-Roll Hydration ([pipeline/cinema-visuals.ts](../pipeline/cinema-visuals.ts))**:
  - สร้างฉากวาดเปล่าคู่ **16:9 และ 9:16** อัตโนมัติจาก `backgroundPlatePrompt` (และเติมพรอมป์มาตรฐานให้ครบทั้ง 18 ฉากหากไม่ได้ระบุ)
  - สร้างภาพ `illustrated_broll` อัตโนมัติจาก `propInsert.imagePrompt`
  - ล็อกองค์ประกอบเห็นหัวจรดเท้าและพื้นใต้เท้าบน Action Plates เมื่อ `holdFullFrame: true` พร้อมเพิ่มการเคลื่อนไหวกล้องแบบนุ่มนวลไม่แข็งเป็นภาพนิ่ง

### C. 10-Pillar Script Doctor & Deterministic Anti-Talking-Head Guardrail
- อัปเกรด Script Doctor เป็น **10 เสาหลัก**: เพิ่ม Pillar 9 (`visualSceneImmersion`) และ Pillar 10 (`audienceTrendRetentionFit`)
- ตัวตรวจ **Visual Immersion & Staging Audit** (`auditVisualImmersionAndStaging`) วัดสัดส่วนช็อตเต็มตัว/ฉากกว้าง, จำนวนสถานที่, ช็อตยืนพูดติดกันสูงสุด และความพร้อมของฉากวาด
- **Agent 3 (Continuity Reviewer)** เติม `backgroundPlatePrompt`, กำหนด `shotScale` และ **แตกชุดช็อตยืนพูดครึ่งตัวที่ติดกัน 3 ช็อตขึ้นไปให้กลายเป็น `wide_full_body` / `full_body_duel` อัตโนมัติ**

---

## 3. คำสั่งใช้งานด่วน (Windows PowerShell)

```powershell
# 1. ดูสถานะเทรนด์ผู้ชมปัจจุบันและหน่วยความจำช่อง
npm.cmd run audience-pulse -- --status

# 2. อัปเดตเทรนด์ผู้ชมล่าสุดสดจากเว็บ (Google Search Grounding)
npm.cmd run audience-pulse -- --refresh

# 3. ตรวจคะแนนฉากจริงและตัวละครเต็มตัว (Visual Immersion Audit) ของบทตอนใดก็ได้
npm.cmd run audience-pulse -- --audit-script episodes/thai-office-ot-drama-v4.json

# 4. บันทึกผลลัพธ์จริงจาก TikTok / Shorts เพื่อให้ระบบเรียนรู้รสนิยมคนดูของช่อง
npm.cmd run audience-pulse -- --log-feedback --slug office-supper-cut --title "เก็บเก้าอี้ให้ผมตัวนึง" --views 48000 --completion 63 --shares 380 --saves 620 --comments 112 --notes "ช็อตเต็มตัวหน้าร้านโจ๊กกับเก้าอี้แดงดึงคอมเมนต์ดีมาก"

# 5. เขียนบทตอนใหม่ด้วย Writers' Room v11.0 (Full-Scene + Audience Intelligence)
npm.cmd run writers-room -- --mode episode --concept "พนักงานร้านสะดวกซื้อกะดึกเจอลูกค้าจากปี 2036..." --style hybrid_viral_auteur --platform tiktok_9x16 --refresh-trends
```
