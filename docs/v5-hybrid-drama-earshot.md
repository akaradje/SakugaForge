# SakugaForge (v5 → v7) — Studio Live2D Anime Short Drama & Earshot Sound Engine

## สถาปัตยกรรม SakugaForge Studio 2D Anime (v5–v7)

SakugaForge v7 ยกระดับงานภาพและการขยับจากสไปรต์นิ่งสู่ **Live2D Articulated Cutout Rig + Anime Film Compositing + Living 2.5D Sets** พร้อมระบบเสียง Earshot 5-Stem และความต่อเนื่องระดับซีรีส์:

1. **Living 2.5D Painted Anime Sets + Foreground Depth Occluders (`remotion/drama/DramaLivingEnvironmentFX.tsx` & `DramaLivingStage.tsx`) — ใหม่ใน v7**
   - ฉากวาดสไตล์ Makoto Shinkai แบบ **ฉากเปล่าไม่มีคน (`backgroundPlate16x9`)** มีแอนิเมชันสิ่งแวดล้อมมีชีวิตจริงเบื้องหลังตัวละคร: หยดฝนไหลบนกระจกคาเฟ่ + โบเก้ไฟรถวิ่งผ่านหน้าต่าง + แสงหลอดเอดิสันหายใจ (`cafe_rain`), ไฟตึกกรุงเทพฯ กะพริบ + กราฟจอห้องประชุมขยับสด (`office_night`, `meeting_room`), ลำแสงอาทิตย์ยามเย็น + รถไฟฟ้า BTS วิ่งผ่าน (`bangkok_street`)
   - **Foreground Depth Occluders** (ขอบโต๊ะไม้คาเฟ่ + ควันกาแฟลอยอ้อยอิ่ง, ขอบโต๊ะประชุมกระจกสะท้อนแสง) ซ้อนด้านหน้าตัวละครแบบเบลอชัดตื้นให้ตัวละคร "นั่งอยู่ในห้องจริง" พร้อม **Anime Film Post-FX** (Pro-Mist Halation, 35mm Film Grain และ Impact Chromatic Aberration)

2. **Live2D-Style Multi-Part Articulated Rig + Real Blink & 5-Viseme Lip-Sync (`scripts/build_v7_rigs.py` + `remotion/drama/PaintedAnimeActor.tsx`) — ใหม่ใน v7**
   - แยกสไปรต์ภาพวาดอนิเมะพื้นใสออกเป็นเลเยอร์ขยับอิสระ (**หัวแยกจากลำตัว/คอ**, **ผมหางม้า Secondary Physics**, **แขนชี้นิ้ว Gesture Arm** และ **แถบดวงตาภาพวาดจริง `eye_strip.png`**) พร้อมดูดสีผิว/เงาใบหน้าอัตโนมัติลง `remotion/drama/v7RigManifest.ts`
   - **กะพริบตาจริง (Glasses-Aware Eyelids)** ทุก ~3 วินาที + **ปากอนิเมะ 5 Viseme ซิงก์คลื่นเสียงพากย์ 1:1** (`closed`, `narrow_oo`, `medium_eh`, `wide_ah`, `smirk_talk`) ล็อกติดกับหัวที่พยักหน้า/เอียงคอตามจังหวะคำพูด (`speechOnset`)
   - **Alpha-Masked Anime Film Compositing**: ใช้ `mask-image` ฉายสีบรรยากาศห้อง (`multiply`) และแสงทิศทางจากหน้าต่าง (`soft-light`) ลงบนตัวละครแบบไร้ขอบสติกเกอร์ + **Dynamic Rack Focus** เบลอคนฟังเบาๆ ให้คนพูดคมกริบ
   - **Sakuga 12-Principles Motion Curves**: จังหวะย่อเก็บแรง (Anticipation) → ดีดพุ่ง (Overshoot) → สั่นสะเทือนแบบ Damped Harmonic Recoil

3. **Dynamic Mid-Shot Camera Cut-ins & Persona 5 / JJK Painted Eye Cut-in (`subBeats[]` + `DramaPropInserts.tsx`) — อัปเกรดใน v7**
   - ตัดสลับมุมกล้อง/รีแอคชันกลางประโยค (`camera_punch`, `reaction_cutaway`, `prop_flash`, `split_clash`) โดยเสียงพากย์ยังไหลต่อเนื่อง
   - `eye_flash` ยกระดับเป็น **แถบตาภาพวาดจริงของตัวละคร** พุ่งสไลด์เฉียง `-2.8°` พร้อมแสงแว่นสะท้อนวาบและเส้นสปีดไลน์ และ `laptop_slide` เพิ่มแสงสะท้อนกระจกวิ่งผ่านจอ + รีเซ็ตจังหวะพิมพ์สดกลางช็อต (`localFrame`)

4. **Animated Storytelling Inserts (`remotion/drama/DramaPropInserts.tsx`)**
   - `phone_chat` (แชทไทยเด้ง + เครื่องสั่น + สถานะ `กำลังพิมพ์...`), `wall_clock`, `laptop_slide`, `bank_balance`, `eye_flash` (แถบตาเฉียง `-2.4°` สไตล์อนิเมะ), `incoming_call`

5. **Series Bible Continuity + Multi-Episode Workflow (`series/office-family-chronicles.bible.json`) — ใหม่ใน v6**
   - ล็อกหน้าตาตัวละคร (`spriteRig`), โทนเสียงพากย์ (`voiceHint`), ประวัติเรื่องราว (`lore`) และปมค้างคา (`cliffhanger`) ข้ามตอนอัตโนมัติ (เมื่อเรนเดอร์ EP.2 จบ ระบบจะบันทึกตอนใหม่ลง Series Bible ให้อัตโนมัติ)

6. **Leonxlnx/earshot 5-Stem Cinema Audio Engine + Acoustic Auto-Critique (`connectors/earshot.ts` + `scripts/earshot_worker.py` + `pipeline/cinema-audio.ts`)**
   - **Stem 1 (Dialogue)**: Thai TTS (Edge-TTS / Gemini TTS / ElevenLabs / Human Drop-in) + FFmpeg Room Acoustics (`office_room`, `cafe_warm`, `street_outdoor`, `tunnel_echo`, `phone_speaker`, `inner_monologue`)
   - **Stem 2 (Adaptive Music Score)**: `bgmMode: "earshot_adaptive"` ใช้เครื่องดนตรีจริงจาก Earshot (`bed/playful`, `bed/warm`, `pad/strings`, `drone/dark`) ครอสเฟดตามอารมณ์ฉาก + Hard Silence Drop `0.8s`
   - **Stem 3 (Scene Ambience Bed)**: `rain/window`, `room_tone/quiet`, `city/street`, `cafe/busy` ผสานเป็นช่วงต่อเนื่อง + Sidechain Ducking
   - **Stem 4 (Frame-Synced Diegetic Foley)**: `clock/mechanical`, `keyboard/mechanical`, `notify/pair`, `step/floorboard`, `step/concrete`, `gem/sparkle`, `success/triad` ซิงก์ตรงจังหวะภาพ
   - **Stem 5 (Stingers)**: `impact/slam`, `slam/title`, `whoosh/fast`
   - **Studio Acoustic Auto-Critique**: ตรวจคุณภาพเสียงมาสเตอร์อัตโนมัติลง `output/<slug>/audio/earshot_audit.json` (48kHz Stereo, `-14 LUFS`, Peak dBFS, `clipped_samples`, `vocal_clarity_score`, `low_rumble_ratio`, `dead_air_gaps`, และ `critique_notes`) พร้อมไฟล์ตัวอย่างเชื่อมต่อ MCP ที่ `.mcp.earshot.example.json`

## การติดตั้งและต่อ Earshot MCP (ให้ AI "ฟังและวิจารณ์" คลิปเองได้)

```powershell
# รุ่นพื้นฐาน (สังเคราะห์เสียง 900+ ชนิดบน CPU ล้วน — ติดตั้งแล้ว)
pip install "earshot @ git+https://github.com/Leonxlnx/earshot"

# รุ่นเสริมตัวฟังวิเคราะห์ + MCP Server (describe / match / realness / critique)
pip install "earshot[listen,mcp] @ git+https://github.com/Leonxlnx/earshot"

# รันเป็น MCP Server (stdio) — หรือคัดลอกค่าจาก .mcp.earshot.example.json
python -m earshot mcp
```

## คำสั่งรันผลิตละครสั้น v6

```powershell
# รันซีรีส์ EP.2 เต็มระบบ v6 (Painted Sprites + SubBeats + Series Bible + Earshot 5-Stem)
npm.cmd run cinema -- --script episodes/thai-office-ot-drama-ep2.json --formats both --fps 24 --concurrency 3

# รัน EP.1 ต้นแบบ (ส่งออกทั้ง 9:16 TikTok และ 16:9 YouTube)
npm.cmd run cinema -- --script episodes/thai-office-ot-drama-v4.json --formats both --fps 24 --concurrency 3

# ไดคัทสไปรต์ตัวละครอนิเมะใหม่จากพื้นเขียวเป็น PNG พื้นใส
python scripts/chroma_cutout.py --input raw_sprite.jpg --output public/cinema/office-family/sprites/char_pose.png

# ให้ AI Director เขียนและกำกับละครสั้นเรื่องใหม่จากพล็อตทันที
npm.cmd run cinema -- --concept "หนุ่มออฟฟิศซื้อกาแฟ 160 บาทแล้วเปิดแอปธนาคารเจอเงินเหลือ 342 บาทก่อนสิ้นเดือน" --seconds 55 --formats both
```
