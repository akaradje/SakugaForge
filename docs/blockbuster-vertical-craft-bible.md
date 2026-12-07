# 🎬 SakugaForge v16.0 — คัมภีร์สังเคราะห์ศาสตร์ผู้กำกับระดับโลกสู่ภาพยนตร์สั้นแนวตั้ง (Blockbuster Vertical Craft Bible)

> **ปรัชญาแกนหลัก**: เราไม่ทำ "คลิปแนวตั้งครอปจากจอกว้าง" และไม่ทำ "การ์ตูนยืนคุยแปะข้อความ" — เราสร้าง **Vertical IMAX Anime Cinema (9:16 เต็มจอ)** ที่สังเคราะห์ศาสตร์การเขียนบท การกำกับ มุมกล้อง การตัดต่อ และเสียงจากผู้กำกับระดับโลกทั้ง 7 สำนัก หลอมรวมเป็นภาษาภาพยนตร์สืบสวนเฉพาะตัวของ **SakugaForge**

---

## 1. ตารางสังเคราะห์ศาสตร์ผู้กำกับระดับโลก → ระบบกำกับจริงใน SakugaForge v16

| สำนัก / ผู้กำกับต้นแบบ | ผลงานอ้างอิง | แก่นศาสตร์การเขียนบท & กำกับที่สังเคราะห์มา | การแปลงเป็นภาษาแนวตั้ง 9:16 และฟีเจอร์เอนจินใน SakugaForge v16 |
| :--- | :--- | :--- | :--- |
| **1. Christopher Nolan** | *The Prestige*, *Memento*, *Inception* | **โครงสร้างมายากล 3 องก์ (*The Pledge → The Turn → The Prestige*)** + การตัดสลับเร่งจังหวะ + เสียงนำภาพ (Pre-Lap Audio) | เปิดเรื่องแบบ **Cold Open** → ตัดเข้า **Theatrical Title Drop** พร้อมเสียง Sub-Drop → องก์ 1 วาง "ห้องปิดตายที่เป็นไปไม่ได้" → องก์ 2 เผยกลไกซ่อนเร้น → องก์ 3 ตลบกลับด้วยอาวุธของฆาตกรเอง + เชื่อมช็อตด้วย **J-Cut / L-Cut** และ **0.9s Hard Silence Drop** |
| **2. Alfred Hitchcock** | *Vertigo*, *Rear Window*, *Psycho* | **Suspense > Surprise (ระเบิดใต้โต๊ะ)** + **Kuleshov Eye-Line** + **Vertigo Dolly-Zoom** | แทนที่จะปิดบังเบาะแสแล้วเฉลยมั่วๆ เราให้คนดูเห็น "กับดัก" ครบในองก์ 2 เพื่อให้ฉากเฝ้ารอตอนตีสามบีบหัวใจทุกวินาที + ใช้ **`SakugaDepth` `vertigo_dolly_zoom`** และ **Optical Rack Focus** (`rack_focus_fg_to_bg` / `rack_focus_bg_to_fg`) จับจังหวะตระหนักรู้ความจริง |
| **3. David Fincher** | *Se7en*, *Zodiac*, *Gone Girl* | **Forensic Prop Discipline** + **Motivated Mechanical Camera** + **Subtext เย็นเยียบ** | วัตถุทุกชิ้นในเฟรมต้องมีผลลัพธ์ทางกลไกจริง (เชือกหลอก นอตยึดเตียง จานนม แส้หนัง) ห้ามตัวละครอธิบายสิ่งที่ภาพเล่าอยู่แล้ว + กล้องเคลื่อนตามแรงจูงใจเท่านั้น (`dolly_push_3d`, `truck_right`, `flashlight_beam`) + โทนสี **`noir_mansion_gold`** (มรสุมเย็นปะทะไฟทองเหลืองโบราณ) |
| **4. Denis Villeneuve** | *Blade Runner 2049*, *Prisoners*, *Sicario* | **Monumental Vertical Scale** + **Sensory Acoustic Architecture** | ใช้ความสูงของเฟรม 9:16 (`1080×1920`) สร้างสถาปัตยกรรมสูงตระหง่านเหนือศีรษะมนุษย์ (คฤหาสน์ริมเจ้าพระยา ช่องลมเพดานสูง หน้าต่างโค้งฝนสาด) + ระบบเสียง **`mansion_hall` Room Acoustics + Rain Bed + Deep Low-End Sub** |
| **5. Rian Johnson × Arthur Conan Doyle** | *Knives Out*, *The Speckled Band (1892)* | **Fair-Play Clue Architecture** + **Class & Ego Verbal Fencing** | เบาะแสทุกชิ้นถูกวางอย่างยุติธรรมกลางจอในองก์ 1–2 เพื่อให้คนดูรู้สึกฉลาดและสะใจเมื่อทุกจุดเชื่อมต่อกัน + บทสนทนาปะทะคารมระหว่างนักสืบนิ่งคมกับเจ้าสัวผู้เย่อหยิ่ง |
| **6. Bong Joon-ho** | *Memories of Murder*, *Parasite* | **Vertical Spatial Power Geography** + **Tonal Knife-Edge** | ในเฟรม 9:16 "อำนาจ" วิ่งตามแกนตั้ง: องก์ 1 เจ้าสัวยืนข่มอยู่บนบันได/ช่องลมอยู่เหนือหัว → องก์ 3 นักสืบฟาดสวนขึ้นด้านบนและกลับมายืนเหนือร่างเจ้าสัวตรงกรอบประตู (Complete Spatial Reversal!) |
| **7. ufotable × Makoto Shinkai × Fortiche (Arcane)** | *Demon Slayer*, *Weathering with You*, *Arcane* | **Atmospheric Weather Emotion** + **Chiaroscuro Normal-Map Light** + **85/15 Sakuga Impact** | ฝนแนวตั้ง 3 เลเยอร์ + ฟ้าผ่า + โบเก้หยดน้ำบนเลนส์ (`lightning_storm`), แสง `SakugaLight` Normal-Map 2 ดวง, โครงข่ายเชื่อมเบาะแส **`deduction_web`** สไตล์ ufotable และ **2.5s `SakugaHybrid` Climax Burst + `viper_strike_fx`** ตรงจุดฟาดไคลแมกซ์! |

---

## 2. กฎเหล็ก 6 ข้อของการเขียนบท Vertical Blockbuster (SakugaForge House Rules)

1. **Cold Open ภายใน 0–5 วินาที**: เปิดกลางพายุและเสียงอันตรายทันที ก่อนฟาดเข้าไตเติ้ลหนังโรง (`blockbuster_opening`)
2. **Every Beat = But / Therefore**: ห้ามมีฉากคั่นเวลา ทุกช็อตต้องส่งต่อเบาะแสหรือยกระดับแรงกดดันจากช็อตก่อนหน้า
3. **Vertical Geometry First**: คิดภาพทุกช็อตเป็นเฟรมตั้ง `9:16` ตั้งแต่เขียนบท — ใช้แกนสูง-ต่ำ, มุมเงย-มุมกด, ฝนตกดิ่ง, และองค์ประกอบแนวตั้ง (เชือก ช่องลม บันได ประตูโค้ง)
4. **Silent Breathing & Silence Drop**: หนังบล็อกบัสเตอร์ไม่ได้พูดไม่หยุดตลอด 100 วินาที — ต้องมีจังหวะเงียบให้ภาพ ฝน และหัวใจเต้นเล่าเรื่อง พร้อม **Hard Silence Drop 0.8–0.9s** ก่อนจุดระเบิดอารมณ์
5. **Theatrical Minimalist Subtitles (`presentationMode: "blockbuster_vertical"`)**: เลิกป้ายกล่องรกหน้า ใช้ตัวอักษรโรงหนังคมกริบ ชื่อผู้พูดแบบเส้นบางหรูหรา เอียงเล็กน้อยเมื่อกระซิบ (`whisper`) และเว้นพื้นที่ปลอดภัย TikTok/Reels 100%
6. **Fair-Play Payoff + Franchise Cliffhanger**: ปิดคดีหลักของตอนให้จบสะใจสมบูรณ์ในตอนเดียว **แต่** เปิดกล่องปริศนาที่เชื่อมต่อไปสู่คดีวรรณกรรมคลาสสิกตอนถัดไปใน 10 วินาทีสุดท้าย!

---

## 3. แผนจักรวาลซีรีส์: แฟ้มคดีห้องปิดตาย (THE LOCKED ROOM FILES — Season 1)

| ตอน | ชื่อตอนไทย / อังกฤษ | วรรณกรรมต้นฉบับ (Public Domain 100%) | ฉากหลังไทยร่วมสมัย |
| :---: | :--- | :--- | :--- |
| **EP.01** | **เสียงผิวปากตีสาม (The 3 AM Whistle)** | *The Adventure of the Speckled Band* — Arthur Conan Doyle (1892) | คฤหาสน์ชิโน-โปรตุกีสเก่าแก่ริมแม่น้ำเจ้าพระยา คืนพายุมรสุม |
| **EP.02** | **ห้องสีเหลืองชั้น 33 (The Yellow Suite)** | *The Mystery of the Yellow Room* — Gaston Leroux (1907) | เพนต์เฮาส์ห้องแล็บสีอำพันชั้น 33 กลางสาทรที่ไม่มีทางออก |
| **EP.03** | **เสียงหัวใจใต้พื้นสัก (The Tell-Tale Floor)** | *The Tell-Tale Heart* — Edgar Allan Poe (1843) | บ้านเรือนไทยไม้สักเก่าแก่และห้องเก็บนาฬิกาโบราณ |
| **EP.04** | **จดหมายกลางแสงไฟ (The Purloined Cipher)** | *The Purloined Letter* — Edgar Allan Poe (1844) | ห้องประมูลลับและตู้เซฟกระจกกลางเยาวราช |
