<div align="center">

# ⚡ SakugaForge — Studio-Grade 2D Anime Short Drama Engine

**Blockbuster Vertical IMAX & Hollywood ElevenLabs v3 Cinema Engine (v19.1) • SakugaAlive™ v19.1 Natural-Lip 24fps Neural 3D LivePortrait + Zoomed Mouth QA • ElevenLabs SFX v2 + Wide-Stereo 5-Stem Spatial IMAX Audio • OpenRouter Multimodal Cast-Lock Painting • Continuous Series Producer**

สร้างละครสั้นแนวตั้งระดับภาพยนตร์บล็อกบัสเตอร์ (`9:16 Vertical IMAX`) และคลิปข่าวอนิเมะ 2.5D ระดับสตูดิโอด้วยเอนจินลูกผสม **SakugaAlive™ Neural 3D LivePortrait + Neural-Deterministic Cinema Engine** ขับเคลื่อนการพูดตามสระ กะพริบตาและขยับศีรษะ-ลำคอ 3 มิติจริงบน GPU ในเครื่อง (ฟรี 0 บาท/ตอน) พร้อมกล้อง 3 มิติ แสงเงา Normal Map เอฟเฟกต์พายุ-ไฟฉาย-ใยเบาะแส และมาสเตอร์เสียง 5-Stem `-14 LUFS` ส่งออกพร้อมกันทั้ง **TikTok / Reels (`9:16`)** และ **YouTube / Cinema (`16:9`)**

[![Version](https://img.shields.io/badge/Release-v19.1.0_SakugaForge-C93B14?style=for-the-badge)](https://github.com/akaradje/SakugaForge/releases/tag/v19.1.0)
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

## 🎬 ใหม่ใน SakugaForge v19.1.0 : Hollywood ElevenLabs v3 + SFX v2, `SakugaAlive™ v19.1` Natural-Lip QA & Complete 7-Episode Season 1

ยกระดับระบบเสียงและปากพูดสู่มาตรฐานภาพยนตร์โรงเต็มรูปแบบ พร้อมผลิตซีรีส์แนวตั้ง 9:16 ครบทั้ง **Season 1 (EP.1 – EP.7)** (*"แฟ้มคดีห้องปิดตาย — THE LOCKED ROOM FILES"*) ที่ผ่านการตรวจเฟรมปากพูดและมาสเตอร์เสียงทุกตอน 100%:

| โมดูลใหม่ใน v19.0 → v19.1 | ไฟล์สถาปัตยกรรม | ความสามารถระดับภาพยนตร์ที่เพิ่มเข้ามา |
| :--- | :--- | :--- |
| **ElevenLabs `eleven_v3` Expressive Audio + 0ms Thai Word Sync** | `connectors/tts.ts`, `pipeline/cinema-audio.ts` | รองรับ inline cinema performance tags (`[whispers, trembling]`, `[shouting, intense]`, `[sarcastic, smug]`, `[tense]`, `[calmly, serious]`), สกัดเวลาคำไทยระดับมิลลิวินาทีผ่าน `/with-timestamps` + `Intl.Segmenter` (`tightTrim: false` ไร้ดีเลย์), ล็อกคู่เสียงพากย์แยกชาย/หญิงถาวร (`Daniel`, `Sarah`, `George`, `Rachel`, `Chris`) และปรับ `EMOTION_VOCAL_FILTERS` ไม่ให้ใช้ฟิลเตอร์หุ่นยนต์กับตัวละครมนุษย์ |
| **ElevenLabs Sound Effects v2 + Wide-Stereo 5-Stem Spatial IMAX** | `connectors/elevenlabs-sfx.ts`, `pipeline/cinema-audio.ts` | สังเคราะห์ Foley, Ambience, Stingers และ Score ระดับฮอลลีวูดแบบ Batch ผ่าน `POST /v1/sound-generation` พร้อมแคช WAV 48kHz Stereo ถาวรด้วย SHA-256 (`public/assets/elevenlabs_sfx_cache/`), Cross-Shot Deduplication, Acoustic Onset Probing, Earshot Fallback และมาสเตอร์ Wide-Stereo 5-Stem (`stereotools`, Vocal-Pocket EQ, Dual Sidechain Ducking, Hard Silence Drop, `loudnorm=I=-14:TP=-2.0:LRA=10`, `alimiter=limit=0.83`, `0 clipped samples`) |
| **`SakugaAlive™ v19.1` Natural-Lip 24fps + Automated Mouth QA Grid** | `scripts/live_portrait_animator.py`, `pipeline/cinema-visuals.ts` | คุมเพดานสรีรศาสตร์ริมฝีปาก (`max_lip_open <= 0.45`), เพิ่ม **Yaw-Angle Safety Clamp** (`|yaw| > 22°`), ล็อกปิดปากธรรมชาติช่วงเงียบ (`rest_lip_val`), กรองความเนียน 3D Keypoints (`sigma=0.95`), การ์ดขนาดพิกเซลคู่สำหรับ `libx264` อัตโนมัติ และสร้างภาพตรวจซูมใบหน้า-ปากพูด `output/<slug>/qa/mouth_qa_grid.jpg` อัตโนมัติทุกตอน |
| **OpenRouter `microsoft/mai-image-2.7-flash` Multimodal Cast-Lock & Complete Season 1** | `connectors/image-gen.ts`, `scripts/paint-season-muse.ts`, `episodes/locked-room-*-ep1..ep7.json`, `series/locked-room-bangkok.bible.json` | รองรับการวาดภาพผ่าน OpenRouter (`microsoft/mai-image-2.7-flash`) และ Meta (`muse-image-1.0`) พร้อมส่ง `referenceImages` แบบ Multimodal ล็อกหน้าตาตัวละครข้ามตอนจาก `cast_master_sheet.png` และครบชุดบทละคร+Series Bible ซีรีส์ *"แฟ้มคดีห้องปิดตาย"* EP.1–EP.7 |

---

## 🎬 ใหม่ใน SakugaForge v18.0.0 : Blockbuster Vertical IMAX & `SakugaAlive™` Neural 3D LivePortrait Engine

อัปเกรดสถาปัตยกรรมครบวงจรเพื่อผลิต **ละครสั้นแนวตั้งระดับภาพยนตร์บล็อกบัสเตอร์ (`9:16 Vertical IMAX`)** ต่อเนื่องเป็นซีรีส์ (`EP.1 → EP.2 → EP.N`) ด้วยตัวละครที่พูด กะพริบตา เหลือบตา และหันศีรษะ-ลำคอได้สมจริงตามหลักฟิสิกส์ 3 มิติ รันฟรีบนการ์ดจอโน้ตบุ๊ก 4 GB VRAM (`onnxruntime-directml`):

| โมดูลใหม่ใน v16 → v18 | ไฟล์สถาปัตยกรรม | ความสามารถระดับภาพยนตร์ที่เพิ่มเข้ามา |
| :--- | :--- | :--- |
| **`SakugaAlive™ v18.1` Neural 3D LivePortrait (Silky 24fps)** | `scripts/live_portrait_animator.py`, `scripts/alive_face_builder.py`, `pipeline/cinema-visuals.ts`, `CinemaIllustratedStage.tsx` | ตรวจจับใบหน้าอนิเมะอัตโนมัติสูงสุด 2 ตัวละครต่อเฟรมด้วย **MediaPipe 478-Point Multi-Scale CLAHE** แล้วเรนเดอร์การแสดงจริง 24fps เต็มเฟรมด้วย **LivePortrait FP16 ONNX** บน DirectML GPU: ขยับปาก+ฟัน+สระ (`F1/F2 STFT`) ซิงก์เสียงพูดระดับเฟรม, กะพริบตาตามชีววิทยามนุษย์จริง (1 ครั้ง/5–6 วิ แบบโค้งอสมมาตร 10 เฟรม ไร้จังหวะกระตุก), หมุนศีรษะ-ลำคอ 3 มิติจริงผ่าน `live_portrait_stitcher.onnx` พร้อมกรองความนุ่มนวลใน 3D Keypoint Space (`sigma=0.88`) และแคชคลิป MP4 ถาวร |
| **Blockbuster Vertical IMAX Engine & Auteur Playbook** | `remotion/cinema/BlockbusterCinemaFX.tsx`, `CinemaCaptions.tsx`, `CinemaThumbnail.tsx`, `pipeline/director-styles.ts`, `docs/blockbuster-vertical-craft-bible.md` | สังเคราะห์ศาสตร์ 7 ผู้กำกับระดับโลก (`blockbuster_noir_detective`) + เอฟเฟกต์ภาพยนตร์เต็มรูปแบบ (`lightning_storm` ฝน Parallax 2 ชั้น+ฟ้าผ่า, `flashlight_beam`, `deduction_web` ใยเบาะแส ufotable, `anamorphic_flare`, `viper_strike_fx`), คัตหนังโรงครบชุด (`whip_cut`, `shutter_slam`, `luma_fade`, `match_cut_zoom`), ซับหนังโรง `text-wrap: balance` และปกโปสเตอร์ `blockbuster_imax` |
| **Hollywood 5-Stem Audio Hygiene & Edge-TTS Failover** | `pipeline/cinema-audio.ts`, `scripts/generate_audio_assets.py`, `scripts/tts_worker.py` | ล้างเสียงซินธ์ "ดิ่งๆ" ออกจาก BGM/SFX ถาวร บังคับใช้ Earshot Foley/Stinger หนังโรง (`drone/dark`, `pad/strings`, `braam/brass`, `riser/shepard`, `pro_sub_drop/low`), Brickwall Limiter (`0 clipped samples`, `-14.6 LUFS`) + Auto-Failover สำหรับ Edge-TTS และระบบ `SakugaScoop` ข่าวสด (`connectors/scoop-media.ts`) |
| **Permanent Director Skill & 1-Command Series Producer** | `.agents/skills/blockbuster-drama-director/SKILL.md`, `scripts/produce-episode.ts`, `series/locked-room-bangkok.bible.json`, `episodes/locked-room-whistle-3am-ep1.json` | คลังความรู้ผู้กำกับถาวร + คำสั่งเดียวผลิตทั้งตอน (`npm.cmd run produce -- --script episodes/<ep>.json --formats 9:16 --update-bible`) ครอบคลุม Pre-Flight Audio Hygiene Audit → Depth → Alive 3D → Burst → Audio → Render → Watermark → Motion QA → `tiktok_upload_pack.txt` → ซิงก์ Series Bible ต่อตอนอัตโนมัติ (ประเดิมด้วยซีรีส์นำร่อง *"แฟ้มคดีห้องปิดตาย EP.1 : เสียงผิวปากตีสาม"*) |

---

## ⚡ ใหม่ใน SakugaForge v15.0.0 : Neural-Deterministic Cinema Engine (NDCE v12.0 → v15.0)

รวม 4 เฟสเทคโนโลยีภาพยนตร์อนิเมะยุคใหม่ครบวงจร รันได้จริงบน GPU โน้ตบุ๊ก 4 GB VRAM (`onnxruntime-directml` + WebGL2 GLSL Shaders `< 4ms/เฟรม`) โดยยังคงความเข้ากันได้ 100% กับตอนเดิมทุกตอน:

| เฟส / โมดูลหลัก | ไฟล์สถาปัตยกรรม | ความสามารถระดับภาพยนตร์ที่เพิ่มเข้ามา |
| :--- | :--- | :--- |
| **Phase 1 (`v12.0`): `SakugaDepth™` 2.5D Neural Parallax & Optical Bokeh** | `scripts/depth_pack_builder.py`, `remotion/webgl/SakugaDepthCanvas.tsx`, `pipeline/cinema-visuals.ts` | ใช้ `Depth-Anything-V2-Small` (`ONNX FP16` DirectML) + **Perspective Row-Protrusion Dual-Layer Splitter** แยกตัวละครออกจากพื้นหลังพร้อม Telea Inpainting และ Voronoi Margin -> ขับเคลื่อนกล้อง WebGL2 3D Dolly, Truck, Orbit, **Hitchcock Vertigo Dolly-Zoom** และ **Optical Rack Focus Bokeh (32-tap Gaussian)** ไร้รอยฉีกที่ข้อเท้าและไร้เงาซ้อน |
| **Phase 1 (`v12.0`): `AI Director's Eye` Closed-Loop Vision QA** | `scripts/motion_entropy_analyzer.py`, `pipeline/director-eye-qa.ts`, `scripts/director-eye.ts` | ระบบผู้กำกับดูคลิปตรวจซ่อมเอง! วิเคราะห์ Frame Motion Entropy ตรวจหา Dead-Zone + สร้าง Contact Sheet ส่งให้ Gemini Multimodal Vision ประเมินคะแนน (0–100) และออก `AutoFixPatch[]` ซ่อมเฉพาะช็อตผ่าน SHA-256 Cache อัตโนมัติ (รองรับทั้ง CLI, REST API และ MCP `sakugaforge_director_eye_qa`) |
| **Phase 2 (`v13.0`): `SakugaLight™` Real-Time 2D Normal-Map Cel Relighting** | `scripts/normal_map_builder.py`, `shared/sakuga-light.ts`, `remotion/webgl/SakugaLightOverlay.tsx`, `PaintedAnimeActor.tsx` | สร้าง `normal.png` + `ao_mask.png` ครบทั้ง **12 ตัวละคร** และ Action Plate -> จัดแสงฉากหลายดวงแบบเรียลไทม์ (**18 Film Lighting Presets**, `audio_reactive` ตามเสียงพูด, `neon_flicker`, `hologram_sweep`, `lightning`) ด้วย Dual-Pass Cel Shadow + Ink-Preserving Fresnel Rim ที่คงเส้นหมึกดำอนิเมะคมกริบ |
| **Phase 3 (`v14.0`): `SakugaMotion™` Audio-Driven 2D Skeletal Mesh Acting** | `scripts/build_v8_skeleton_rig.py`, `connectors/prosody.ts`, `remotion/drama/useProsodyActing.ts`, `remotion/webgl/SakugaMeshActor.tsx` | สกัดจังหวะเน้นเสียงพูดจริง 24fps (`energy`, `excitement`, `onset`, `emphasisPeakFrames`) + สร้างโครงกระดูก 8 ข้อและตะแกรง 2D Delaunay (~559–792 สามเหลี่ยม) ครบทั้ง **12 ริก** -> ดัดลำตัว แขน ไหล่ และศีรษะด้วย GPU WebGL2 Linear Blend Skinning ตามหลักอนิเมะ 12 ข้อ (Anticipation -> Attack -> Overshoot -> Settle) ล็อกปาก/ตา 1:1 และรวมแสง SakugaLight ทับทั้งหน้าและปากไร้รอยต่อ |
| **Phase 4 (`v15.0`): `SakugaHybrid™` 2-Second Locked-Frame Climax Bursts** | `connectors/sakuga-burst.ts`, `scripts/sakuga_burst_synth.py`, `scripts/sakuga-burst.ts`, `CinemaIllustratedStage.tsx` | ปรัชญา **85/15 Cinema Rule**: เชื่อมช็อตไคลแมกซ์ 2 วินาที (รองรับ **Google Veo**, **Kling AI**, **Local Wan2.1/ComfyUI** พร้อม **Local Depth-Guided Anime Burst Synth** 6 สไตล์ที่มี 2-Frame ufotable Impact Flash + เศษโฮโลแกรม 3 มิติ) เข้ากับ `SakugaDepth` ด้วย Optical Cross-Dissolve และ Fallback กลับ 2.5D อัตโนมัติ |
| **Phase 4 (`v15.0`): `Polyglot Empire™` 1-Click 10-Language Auto-Dubbing** | `shared/polyglot-languages.ts`, `pipeline/polyglot-dubber.ts`, `scripts/dub-episode.ts`, `connectors/aligner.ts`, `remotion/fonts.ts` | กดคำสั่งเดียวพากย์และแปลปรับบริบท (**Cultural Transcreation**) ข้าม **10 ภาษา** (`th, en, ja, id, es, ko, zh, vi, fr, de`) ใช้ภาพ/ฉาก/Depth/Rig เดิมซ้ำ 100%, พากย์เสียงตัวละครเดิมด้วย Gemini Multilingual TTS + Native Edge-TTS, ซิงก์ปาก 6-Viseme + Prosody + ซับคาราโอเกะ CJK/Latin + ปก Magazine Cover และ `upload_pack_<lang>.txt` ครบชุด (พร้อมตัวอย่าง `EN` & `JA` ในรีโป) |

---

## 🚀 ฟีเจอร์หลักใน SakugaForge v11.0 : Live Audience Intelligence, Full-Scene & Full-Body Storytelling Engine

| ฟีเจอร์ใหม่ใน v11.0 | ไฟล์หลัก | รายละเอียดความสามารถ |
| :--- | :--- | :--- |
| **Live Audience Intelligence & Self-Updating Trend Pulse** | `shared/audience-intelligence-schema.ts`, `pipeline/audience-intelligence.ts`, `scripts/audience-pulse.ts` | ระบบวิจัยพฤติกรรมผู้ชมสดผ่าน **Gemini Google Search Grounding** (`npm run audience-pulse -- --refresh`) + หน่วยความจำผลลัพธ์ของช่อง (`--feedback`) รู้ว่าคนดูปัจจุบันชอบ Hook, Pacing, Re-Hook และ Comment-Trigger แบบไหน โดยไม่อิงสูตรเก่า |
| **Full-Scene & Full-Body Visual Immersion Engine (18 Living Sets)** | `remotion/drama/DramaLivingStage.tsx`, `DramaLivingSets.tsx`, `DramaLivingEnvironmentFX.tsx`, `PaintedAnimeActor.tsx` | จบปัญหาตัวละครครึ่งตัวยืนคุย! เพิ่มโหมด **`wide_full_body`** & **`full_body_duel`**, รองรับ `fullBodySprite` + เงาพื้น Contact Shadow, ขยายฉาก 2.5D มีชีวิตอีก **6 ฉากใหม่** (`thai_night_market`, `daylight_studio`, `skytrain_interior`, `convenience_store`, `school_rooftop`, `high_tech_lab` รวม 18 ฉาก) + Auto-Hydrate ฉากวาดและ B-Roll ครบทุกช็อต |
| **10-Pillar Script Doctor & Visual Immersion Auditor (0–100)** | `pipeline/writers-room.ts`, `pipeline/cinema-agents.ts`, `shared/writers-room-schema.ts` | ขยาย Script Doctor เป็น **10 เสาหลัก** (เพิ่ม `visualSceneImmersion` + `audienceTrendRetentionFit`), บังคับ Shot-Scale Funnel + จำกัด Talking-Head Streak ไม่เกิน 2 ช็อตติดกัน พร้อมตัวตรวจ `auditVisualImmersionAndStaging()` + 3 MCP Tools & REST API ใหม่ |
| **Flagship v11.0 Episode: Quantum vs Bitcoin 2026** | `episodes/knowledge-quantum-btc-2026.json`, `public/cinema/knowledge-quantum-btc-2026/*`, `remotion/drama/v7RigManifest.ts` | ตอนข่าวไวรัล Reddit 6 ปีก่อน (`Visual Immersion Audit 100/100 PASS`) เห็นตัวละครใหม่เต็มตัวข้าม **4 โลกจริง** (ซัน `Puck` × มิ้นท์ `Kore` + Live2D v7 Rigs) ผสานภาพแคปข่าวจริง, 2 B-Roll ใหม่, Persona-5 Eye Cut-In และปก Real-News Magazine |

---

## 🌟 ใหม่ใน SakugaForge v10.0 : Real News Visual Evidence, Editorial Illustrated B-Roll, Fresh-Cast Rig Builder & Anti-Repetition SOP

| ฟีเจอร์ใหม่ใน v10.0 | ไฟล์หลัก | รายละเอียดความสามารถ |
| :--- | :--- | :--- |
| **Real News Visual Evidence Card (`news_evidence`)** | `shared/cinema-schema.ts`, `remotion/drama/DramaPropInserts.tsx`, `pipeline/cinema-renderer.ts` | นำ **ภาพจริงจากข่าว / สกรีนช็อตโพสต์ต้นทาง / ภาพบุคคลบนเวทีจริง** มาแสดงในวิดีโอด้วยกรอบ Broadcast ระดับข่าว พร้อมป้ายแหล่งข่าว/วันที่จริง, Ken Burns motion, ภาพ Inset คู่, ไฮไลต์คำพูดแบบ Sweep และ Host PIP Badge |
| **Editorial Illustrated B-Roll Engine (`illustrated_broll`)** | `shared/cinema-schema.ts`, `remotion/drama/DramaPropInserts.tsx`, `pipeline/cinema-renderer.ts` | แสดง **ภาพประกอบเฉพาะเนื้อหา** สไตล์อนิเมะพร้อม Ken Burns, Floating Callout Chips และ Host PIP — ปรับเลย์เอาต์อัตโนมัติทั้ง **9:16 Cinema Frame ไม่ครอปขอบ** และ **16:9 Widescreen เต็มจอ** พ้น Safe Zone ลายน้ำและซับไตเติ้ล 100% + SHA-256 hash ระดับไฟล์ภาพ |
| **ภาพประกอบกระดาษพับ** | `dramaStage.propInsert` หรือ `subBeats[].propInsert` | ตั้ง `type: "illustrated_broll"` และ `artReveal: "paper_unfold"` เพื่อคลี่ภาพวาดสี่พับตามจังหวะช็อต ใช้ `imageFit: "contain"` เพื่อเก็บขอบภาพครบ หรือ `"cover"` เพื่อเดินกล้องต่อ ตัวอย่างอยู่ที่ช็อต `m05` ใน `episodes/knowledge-musk-money-obsolete-2036.json` |
| **ฉากเล่าเรื่องด้วยการกระทำ** | `dramaStage` และ `shot.visualBeats` | ใช้ `establishing` หรือ `action_walk` กับนักแสดงเวกเตอร์เพื่อเห็นเท้าและเส้นทางเดิน สำหรับท่าเฉพาะ เช่น ปลดบัตรหรือหมุนเครื่อง ให้ตั้ง `useActionPlates: true` ใน `dramaStage` แล้วเรียงภาพ `illustrated` ใน `visualBeats` ตาม `atRatio` ถ้าต้องเห็นภาพครบ ให้ตั้ง `holdFullFrame: true` ในบีต ดูช็อต `m06` ของตอนเศรษฐกิจและฉากคืนบัตรพนักงานในตอนออฟฟิศ |
| **Reusable Fresh-Cast Live2D v7 Rig Builder (`build_custom_v7_rig.py`)** | `scripts/build_custom_v7_rig.py`, `scripts/chroma_cutout.py`, `remotion/drama/v7RigManifest.ts` | เครื่องมือ CLI ถาวรสำหรับสร้างตัวละครใหม่พร้อมริก Live2D v7 (`--debug-grid` คาลิเบรตตา/ปาก, Laplace `mouth_clean.png`, `eye_strip.png`, merge เข้า `v7RigManifest.ts` โดยไม่กระทบริกเดิม) ประเดิมด้วยคู่ตัวละครใหม่ **ปริม (`prim_econ`)** & **เรย์ (`ray_futurist`)** |
| **Real-News × Anime Magazine Covers (`CinemaThumbnail`)** | `remotion/cinema/CinemaThumbnail.tsx`, `shared/cinema-schema.ts`, `pipeline/cinema-renderer.ts` | โหมดออกแบบปกข่าวระดับนิตยสารทั้ง **9:16 TikTok** และ **16:9 YouTube**: ผสานภาพจริงจากข่าว (`newsImagePath`), การ์ดโพสต์ต้นทาง (`newsPostImagePath`), ภาพ B-Roll พื้นหลัง, พาดหัวไฮไลต์ 2 สีตัดคำไทยปลอดภัย (`Intl.Segmenter('th')`), ตัวละครอนิเมะคู่โฮสต์ และตราช่องวงกลม |
| **Permanent Anti-Repetition Variety SOP & Flagship Episode** | `AGENTS.md`, `pipeline/knowledge-engine.ts`, `pipeline/cinema-agents.ts`, `episodes/knowledge-musk-money-obsolete-2036.json` | บันทึกกฎ 4 เสาหลักความหลากหลาย (`news_evidence` + Real-News Magazine Cover + `illustrated_broll` + Fresh Cast Rotation + Anti-Repetition Matrix) เป็นขั้นตอนหลักของระบบ ประเดิมด้วยตอน *"อีก 10 ปี เงินอาจหมดความหมาย?!"* (Tesla Live 2026) โทน Daylight Loft สว่างสดใหม่ + เสียงใหม่ (`Aoede` × `Fenrir`) |

---

## 🧠 ฟีเจอร์หลักใน SakugaForge v9.6 – v9.9 : Gemini 3.8 Gender-Locked Multi-Voice, 3-Layer Forensic Watermark Shield & Bespoke Knowledge Cast

| ฟีเจอร์ใหม่ใน v9.6 - v9.9 | ไฟล์หลัก | รายละเอียดความสามารถ |
| :--- | :--- | :--- |
| **Gemini 3.8 Flash TTS Gender-Locked Multi-Cast + Thai Speech Normalizer** | `connectors/tts.ts`, `pipeline/cinema-audio.ts`, `scripts/tts_worker.py`, `shared/cinema-schema.ts` | รองรับ **Gemini 3.8 Flash TTS** แยกเสียงตามเพศและบทบาทอัตโนมัติไม่ซ้ำกัน (`Kore` หญิงผู้เชี่ยวชาญ / `Puck` ชายวัยรุ่น / `Charon` ชายทุ้มตัวร้าย) พร้อมระบบ `normalizeThaiSpeechForTTS()` แปลงคำอ่านศัพท์เทค (`PQC`, `NIST`, `ML-KEM`, `FIPS 203`, `RSA`, `HTTPS`) ให้เสียงพูดไทยลื่นเป็นธรรมชาติโดยคงศัพท์อังกฤษคมชัดในซับไตเติ้ล และแก้ Edge-TTS สำรองเป็นเสียงไทยแท้ 100% (`th-TH-PremwadeeNeural` / `th-TH-NiwatNeural`) |
| **3-Layer Anti-Theft Channel Watermark Shield (Visible + Invisible 2D-DCT Forensic)** | `scripts/forensic_watermark.py`, `pipeline/cinema-renderer.ts`, `shared/cinema-schema.ts` | ระบบลายน้ำกันขโมย 3 ชั้น: **(1) Glass-Etched Broadcast Bug** โปร่งแสงสลับมุมปลอดภัยอัตโนมัติ + Inner Micro-Etch หลบป้ายฉากและ UI TikTok, **(2) Invisible 2D-DCT Spread-Spectrum Forensic Watermark** ฝังเต็มเฟรมในย่านความถี่กลางด้วย FFmpeg SIMD `grainmerge` มองไม่เห็นด้วยตาเปล่าแต่ทนการครอป/เบลอโลโก้/บีบอัด CRF 28 พร้อมคำสั่ง `--verify` พิสูจน์ความเป็นเจ้าของทางคณิตศาสตร์ (Z-Score), **(3) Signed MP4 Ownership Metadata** |
| **Bespoke 2D Anime Knowledge Cast, Live2D v7 Rigs & Thai-Safe Covers** | `scripts/build_pqc_cast_assets.py`, `scripts/build_pqc_v7_rigs.py`, `public/cinema/knowledge-pqc/*`, `remotion/cinema/CinemaThumbnail.tsx` | สร้างตัวละครใหม่ 100% (**ข้าว** และ **ไซเฟอร์**) พร้อมเจาะฉากเขียวไร้ขอบ, Live2D v7 Cutout Rigs (ลบปาก Laplace ไร้รอยต่อ + 6-Viseme Lip-Sync + Painted Eye Cut-In) และ 3 ฉากไซเบอร์-ควอนตัมใหม่ (`quantum_lab`, `data_vault`, `lattice_matrix`) + แก้การตัดคำพาดหัวปกภาษาไทยด้วย `Intl.Segmenter('th')` |
| **Channel Branding Kit & Auto TikTok Upload Pack** | `public/branding/roobanginbang/*`, `pipeline/cinema-renderer.ts`, `AGENTS.md` | ชุดโลโก้ช่อง `1024×1024` ครบ 3 สไตล์พร้อมลายน้ำพื้นหลังใส `RGBA` และระบบสร้าง `output/<slug>/tiktok_upload_pack.txt` (Description สั้น + Hashtags คัดซ้ำอัตโนมัติ + คอมเมนต์ปักหมุด + ลิงก์รูปปกทั้ง 9:16 และ 16:9) อัตโนมัติทุกครั้งที่เรนเดอร์ |
| **Gemini 3.8/3.7/3.5 Live Fallback, Timeout Guard & SpaceX Flagship Episode** | `connectors/llm.ts`, `pipeline/news-researcher.ts`, `pipeline/studio-settings.ts`, `dashboard/server.ts`, `episodes/knowledge-spacex-kids-shares-60s.json`, `public/cinema/knowledge-spacex/sets/*` | อัปเกรดลำดับ Fallback โมเดลจาก `gemini-2.5-*` (ที่ยกเลิกแล้ว) เป็น `gemini-3.8-flash` / `gemini-3.7-flash` / `gemini-3.5-flash-lite` พร้อม Timeout Guard `90s`, อัปเกรด `checkPythonStack()` ใน Web Studio ให้ตรวจจับ `PYTHON_PATH` อัตโนมัติ และเพิ่มตอนข่าว SpaceX + 3 ฉากวาดใหม่สไตล์ Makoto Shinkai |
| **Knowledge Auteur Engine + Stage 0-R News Deep Researcher** | `pipeline/knowledge-engine.ts`, `pipeline/news-researcher.ts`, `remotion/drama/DramaPropInserts.tsx` | วางข้อความข่าวพร้อมลิงก์ (`https://...`) ระบบดึงเนื้อหาต้นฉบับ + ค้นคว้าความรู้เบื้องหลังผ่าน Google Search Grounding & Smart Wikipedia/DuckDuckGo Query Planner แล้วสร้างเรื่องเล่าอนิเมะ 3 องก์พร้อม 5 การ์ดอินโฟกราฟิกเคลื่อนไหว (`myth_vs_fact`, `stat_explosion`, `metaphor_diagram`, `timeline_zoom`, `aha_takeaway`) |
| **Anti-Slop Crafted Studio Web UI (Darkroom & Light-Table)** | `DESIGN.md`, `anti-slop/audit-001-2026-12-04.md`, `.agents/skills/antislop*`, `dashboard/public/*` | รีแฟกเตอร์ Studio Web UI ใหม่ทั้งหมดด้วยระบบดีไซน์ **Genga Darkroom & Animation Light-Table** สลับธีมมืด/สว่างได้จริง, คอนทราสต์ผ่านเกณฑ์ WCAG AA & 1.4.11 วัดด้วย `contrast-check.py`, รองรับคีย์บอร์ดเต็มรูปแบบ และเลย์เอาต์ 3 ช่วง (`1440px` / `860px` / `390px` ปุ่มสูง `44px`) |
| **Auteur Writers' Room v9 & Native Antigravity MCP App** | `pipeline/writers-room.ts`, `mcp/sakugaforge-mcp.ts`, `mcp/ui/studio-app.ts` | ห้องเขียนบท 5 ขั้นตอน + 7 Director DNA + 8-Pillar Script Doctor Scorecard + Auto Surgical Punch-Up และทำงานร่วมกับ Antigravity แบบ 2 ทิศทางผ่าน 11 MCP Tools |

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
# (Optional สำหรับ SakugaDepth v12 / SakugaLight v13 / SakugaMotion v14 / SakugaHybrid v15 บนเครื่องโลคอล)
pip install onnxruntime-directml opencv-python-headless huggingface-hub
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

# ==================== NDCE v12 → v15 CLI TOOLS ====================
# 1) สร้าง 2.5D Neural Depth Pack สำหรับ Action Plate (SakugaDepth v12)
npm run depth-pack -- --input public/cinema/knowledge-quantum-btc-2026/action/q08_lab_duel_16x9.jpg --out public/cinema/knowledge-quantum-btc-2026/depth_packs/q08_lab_duel_16x9

# 2) บิลด์ Normal Map + AO Mask และโครงกระดูก 2D Skeletal Mesh ครบทุกตัวละคร (SakugaLight v13 + SakugaMotion v14)
npm run normal-map -- --all-manifest
npm run skeleton-rig -- --all-manifest

# 3) ส่งวิดีโอให้ AI Director's Eye ตรวจจุดนิ่ง & ซ่อมสคริปต์อัตโนมัติ (v12)
npm run director-eye -- --video output/knowledge-quantum-btc-2026/final_16x9.mp4 --script episodes/knowledge-quantum-btc-2026.json

# 4) สร้างช็อตไคลแมกซ์ SakugaHybrid Burst 2 วินาที (v15)
npm run sakuga-burst -- --script episodes/knowledge-quantum-btc-2026.json --shot q08 --style hologram_shatter --save

# 5) Polyglot Empire 1-Click พากย์และเรนเดอร์หลายภาษา (รองรับ 10 ภาษา: th,en,ja,id,es,ko,zh,vi,fr,de)
npm run dub -- --script episodes/knowledge-quantum-btc-2026.json --langs en,ja --render --formats 16:9,9:16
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
