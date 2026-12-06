# SakugaForge Project Rules (Mandatory)

สำหรับการรับช่วงซีรีส์ออฟฟิศ เปิด [บันทึกส่งต่องานกำกับ](docs/office-family-handoff.md) และอ่านสถานะท้ายช็อตจากบทตอนที่กำลังแก้ด้วย `npm.cmd run --silent scene-brief -- <episode.json>` ก่อนวาดภาพหรือเปลี่ยนลำดับช็อต

## 1. Mandatory GitHub Release on Every Push (ห้ามลืมเด็ดขาด!)
- **EVERY time changes are pushed to GitHub (`git push origin main`) for SakugaForge**, you MUST ALSO:
  1. Ensure `package.json` `"version"` and the Release badge in `README.md` match the new semantic version `vX.Y.Z` (bump patch/minor/major appropriately if releasing new changes after an existing tag).
  2. Create an annotated Git tag matching that version (`git tag -a vX.Y.Z -m "..."`) and push it (`git push origin vX.Y.Z`).
  3. Publish an official **GitHub Release** via `gh release create vX.Y.Z --title "SakugaForge vX.Y.Z — <Summary>" --notes-file <utf8-notes.md> --latest` (always use a UTF-8 `--notes-file` on Windows PowerShell so Thai text is never garbled!).
  4. Verify with `gh release list --limit 3` and include the clickable GitHub Release URL (`https://github.com/akaradje/SakugaForge/releases/tag/vX.Y.Z`) in the final response.

## 2. Official Project Brand Name
- The official project name is **SakugaForge** (`https://github.com/akaradje/SakugaForge`). Never introduce the old `AutoCartoon` name in new UI, MCP tools, plugin metadata, docs, or release notes.

## 3. Studio Safety & Windows Execution
- On Windows PowerShell inside this repo, always use `npm.cmd` and `node .\node_modules\tsx\dist\cli.mjs ...` instead of `npm` or `npx`.
- Never commit or expose `.env` API keys, `output/` rendered videos, or `series/_studio_settings.json`.
- Preserve locked `spriteRig` configurations and painted background sets (`public/cinema/**/sets/`) whenever modifying or punching up Series episodes.
- Prefer `sakugaforge_studio` MCP tools (`sakugaforge_open_studio`, `sakugaforge_write_episode`, `sakugaforge_forge_series`, `sakugaforge_audit_script`, `sakugaforge_punchup_script`, `sakugaforge_render_episode`) when operating SakugaForge inside Antigravity.

## 4. Mandatory TikTok Upload Kit Delivery (ช่อง รู้บ้าง อินบ้าง / @roobanginbang)
- **EVERY time a video is rendered or delivered for TikTok upload**, you MUST ALWAYS deliver alongside the MP4 link:
  1. **Short TikTok Description + Hashtags** (กระชับ 2 ถึง 3 บรรทัด อ่านจบไว ไม่ยืดเยื้อ พร้อมแฮชแท็กตรงกลุ่มเป้าหมาย 5 ถึง 6 แท็ก ในบล็อกก๊อปวางทันที)
  2. **Pinned Comment** (คำถามเปิดประเด็นชวนคนดูคอมเมนต์)
  3. **Cover File (`thumbnail_9x16.png`)** และไฟล์ `output/<slug>/tiktok_upload_pack.txt` ที่บันทึกคู่กับวิดีโอเสมอ
- Default channel identity for 3-layer video watermarking (`scripts/forensic_watermark.py`): **`รู้บ้าง อินบ้าง`** (`@roobanginbang`).

## 5. Mandatory Visual Diversity, Real News Evidence, Illustrated B-Roll & Fresh Cast SOP (กฎเหล็ก v10.0 ห้ามซ้ำจำเจ!)
- **EVERY Knowledge / News Anime Episode produced in SakugaForge MUST follow these 4 permanent production pillars**:
  1. **Real News Visual Evidence (`propInsert.type = "news_evidence"`) & Real-News Magazine Cover (`thumbnail.newsImagePath`)**:
     - เมื่อทำคลิปจากข่าวหรือเหตุการณ์จริง ต้องนำ **ภาพจริงจากข่าว** (เช่น สกรีนช็อตโพสต์ต้นทาง / ภาพคนหรือเหตุการณ์จริงที่ผู้ใช้แนบหรือจากแหล่งข่าว) มาแสดงในวิดีโออย่างน้อย **1–2 ช็อต** ผ่านโหมด `news_evidence` พร้อมระบุ `newsSource`, `newsDate` และไฮไลต์ `quoteText` อย่างชัดเจน
     - **ปกวิดีโอ (`thumbnail_9x16.png` & `thumbnail_16x9.png`)** ของตอนข่าวทุกตอนต้องผสาน **ภาพจริงจากข่าว (`newsImagePath` + `newsPostImagePath`)** คู่กับภาพ B-Roll พื้นหลัง, ตัวละครอนิเมะ และพาดหัวไฮไลต์ 2 สีแบบ Magazine Cover เพื่อหยุดนิ้วสูงสุด!
  2. **Bespoke Content B-Roll Illustrations (`propInsert.type = "illustrated_broll"`)**:
     - ห้ามมีแค่ตัวละครยืนคุยสลับการ์ดข้อความ! ทุกตอนต้องสร้าง **ภาพประกอบเฉพาะเนื้อหา (Editorial Anime B-Roll)** อย่างน้อย **2–3 ภาพใหม่** ที่สื่อสารกลไก/อุปมาของเรื่องนั้นโดยตรง พร้อม `kenBurns` motion และ `calloutTags` / `showSpeakerPip`
  3. **Fresh Cast Rotation & New Live2D v7 Characters (`scripts/build_custom_v7_rig.py`)**:
     - สร้างตัวละครใหม่ๆ อยู่เสมอและหมุนเวียน cast + คู่เสียงพากย์ (`Puck`, `Kore`, `Charon`, `Aoede`, `Fenrir`, `Orus`) เพื่อไม่ให้คนดูรู้สึกว่าทุกคลิปหน้าตาเหมือนเดิม
     - ตัวละครใหม่ทุกตัวต้องผ่าน `scripts/chroma_cutout.py` + `scripts/build_custom_v7_rig.py` เพื่อให้ได้ Live2D v7 Rig ครบ (`head.png`, `body.png`, `mouth_clean.png`, `eye_strip.png`, `v7RigManifest.ts`) โดยไม่กระทบริกเดิมที่ล็อกไว้
  4. **Anti-Repetition Creative Variety Matrix**:
     - ห้ามซ้ำโทนสี ฉาก วิธีเปิดเรื่อง และจังหวะตัดต่อเหมือนคลิปก่อนหน้า! ต้องหมุนเวียนองค์ประกอบใหม่เสมอในแต่ละตอน เช่น:
       - **Mood & Palette**: สลับระหว่าง Daylight Loft อบอุ่น / Solarpunk สว่าง / Cyber Noir / Documentary Film / Warm Editorial Studio
       - **Opening Hook Style**: สลับระหว่าง Real News Cold Open (เปิดด้วยภาพข่าวจริงทันทีในวิที่ 0!) / Visual B-Roll Paradox / Split Clash / Dramatic Question
       - **Visual Rhythm**: ผสม `news_evidence` + `illustrated_broll` + `two_shot` / `reaction_closeup` + `eye_strip_cutin` / `split_comedy` + การ์ดความรู้เฉพาะจุด (ไม่จำเป็นต้องเรียงสูตรการ์ดตายตัวแบบเดิมทุกคลิป!)

