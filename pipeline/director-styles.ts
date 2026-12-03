import type { DirectorStyleId } from '../shared/writers-room-schema';

export interface DirectorStylePlaybook {
  id: DirectorStyleId;
  nameTh: string;
  nameEn: string;
  inspirations: string[];
  bestForTh: string;
  /** Synthesized narrative craft rules injected into Stage 1 (Story Architect) & Stage 2 (Screenwriter) */
  writingDirectivesTh: string;
  /** Dialogue & subtext rules */
  dialogueRulesTh: string;
  /** Cinematography, pacing & sound rules injected into Agent 2 (Cinematographer) */
  directingGrammarTh: string;
  /** Anti-cliché prohibitions specific to this style */
  antiClicheRulesTh: string;
  recommendedGenre: 'thriller' | 'satire_comedy' | 'slice_of_life' | 'romance' | 'anime_action';
  recommendedColorPreset:
    | 'pop_satire'
    | 'office_fluorescent'
    | 'warm_cafe'
    | 'sunset_nostalgia'
    | 'cyber_teal_orange'
    | 'cold_thriller'
    | 'warm_hope'
    | 'crimson_alert';
  recommendedBgmSoundId: string;
}

/**
 * Synthesized Award-Winning Director DNA Library
 * Fuses Hollywood Studio Craft (Pixar, Dan Harmon, Vince Gilligan, Aaron Sorkin),
 * Indie/Festival Auteurs (Bong Joon-ho, A24, GDH 559, Makoto Shinkai, Satoshi Kon),
 * and Short-Form Viral Serialized Retention Psychology (Zeigarnik Cliffhangers + Fandom Lore).
 */
export const DIRECTOR_STYLE_PLAYBOOKS: Record<DirectorStyleId, DirectorStylePlaybook> = {
  hybrid_viral_auteur: {
    id: 'hybrid_viral_auteur',
    nameTh: 'สูตรผสมระดับรางวัล + ไวรัลสูงสุด (Recommended)',
    nameEn: 'Hybrid Viral Auteur (Bong × Pixar × GDH × Micro-Drama)',
    inspirations: ['Bong Joon-ho (Parasite)', 'Pixar / Dan Harmon', 'GDH (Bad Genius)', 'Viral Micro-Drama Retention'],
    bestForTh: 'ละครสั้น 2D ไวรัลซีรีส์ที่ทั้งลึก คม สะใจ คนแชร์และกดติดตามตอนต่อไปสูงที่สุด',
    writingDirectivesTh: [
      '- กฎ 2.5 วินาทีแรก (In Media Res / Prop Shock): เปิดเรื่องด้วยความขัดแย้งหรือวัตถุเล่าเรื่องทันที ห้ามเกริ่นประวัติยืดยาว',
      '- กฎ "แต่ / ดังนั้น" (But / Therefore): ห้ามเล่าแบบ "แล้วก็... แล้วก็..." ทุกบีตต้องเป็นผลลัพธ์ (THEREFORE) หรืออุปสรรคพลิกเกม (BUT) จากบีตก่อนหน้า 100%',
      '- Chekhov’s Gun (วางปม-ตบปม): วางรายละเอียดเล็กๆ ในองก์ 1 (เช่น รหัสไฟล์, ใบเสร็จ, คำพูดอ้างครอบครัว, แชทหลุด) แล้วนำกลับมาฟาดคืนอย่างเจ็บแสบในองก์ 3!',
      '- Tonal Whiplash แบบบงจุนโฮ: เริ่มด้วยอารมณ์ขัน/ชีวิตจริงที่คนไทยอินจัด -> พลิกเข้าความตึงเครียดเหมือนหนังโจรกรรม (GDH Bad Genius) -> ตบหมัดฮุกสะใจแล้วหักมุมทิ้งท้าย',
      '- Dramatic Irony (คนดูรู้มากกว่าตัวร้าย): ให้คนดูและตัวเอกถือไพ่ลับก่อนตัวร้ายรู้ เพื่อปั่นความลุ้นสะใจก่อนเปิดไพ่',
      '- Zeigarnik Cliffhanger: จบตอนโดยเปิดคำถาม/ภัยคุกคาม/การหักมุมใหม่ใน 3 วินาทีสุดท้าย จนคนดูต้องคอมเมนต์และรอดูตอนหน้า',
    ].join('\n'),
    dialogueRulesTh: [
      '- ภาษาพูดคนไทยจริง (Bangkok conversational Thai) สั้น คม ฟังแล้วนึกภาพออก ห้ามใช้สำนวนแปล AI ("ฉันรู้สึกโกรธมากที่...")',
      '- แฝง Subtext ทุกประโยค: ปากพูดสุภาพแต่เชือดนิ่มๆ หรือใช้ประโยคประชดที่สะท้อนความเหลื่อมล้ำ/วัฒนธรรมองค์กรจริง',
      '- มี "ประโยคทองไวรัล" (Quotable Audio Hook) 1 ประโยคที่คนดูอยากแคป/เอาเสียงไปใช้ต่อใน TikTok',
    ].join('\n'),
    directingGrammarTh: [
      '- สลับมุมกล้องเชิงอำนาจ (Power Blocking): ตัวละครที่คุมเกมนิ่งสุขุม (slow_push_in / static_hold) ส่วนตัวละครที่เสียเปรียบใช้ dutchAngle + handheld/step_back + reaction_cutaway',
      '- แทรก subBeats กลางประโยคยาว (reaction_cutaway รับหน้าคนฟัง หรือ prop_flash หลักฐาน) เพื่อคงจังหวะไวรัลทุก 2.5–4 วินาที',
      '- บังคับ Hard Silence Drop 0.7–0.9s ก่อนหมัดฮุกหรือคำหักมุมสำคัญในองก์ 3 ให้ประโยคตบมุกกระแทกหูที่สุด',
    ].join('\n'),
    antiClicheRulesTh:
      'ห้ามให้ตัวเอกอธิบายแผนของตัวเองยาวๆ แบบตัวร้ายการ์ตูนเก่า, ห้ามจบแบบเทศนาสั่งสอนตรงๆ, ห้ามให้ตัวละครทุกคนพูดน้ำเสียงเหมือนกัน',
    recommendedGenre: 'satire_comedy',
    recommendedColorPreset: 'pop_satire',
    recommendedBgmSoundId: 'bed/playful',
  },

  hollywood_pixar_prestige: {
    id: 'hollywood_pixar_prestige',
    nameTh: 'ฮอลลีวูดพิกซาร์ & ซีรีส์รางวัล (Pixar × Vince Gilligan)',
    nameEn: 'Hollywood Prestige (Pixar Story Circle × Breaking Bad)',
    inspirations: ['Pixar 22 Rules', 'Dan Harmon Story Circle', 'Vince Gilligan (Breaking Bad / Better Call Saul)'],
    bestForTh: 'หนังสั้นที่ตัวละครมีพัฒนาการลึกซึ้ง ตรึงอารมณ์ ดูแล้วอยากเอาใจช่วยและซาบซึ้ง/สะเทือนใจ',
    writingDirectivesTh: [
      '- โครงสร้าง Pixar Story Circle ย่อส่วน: Comfort Zone -> Desire (Want) -> Unfamiliar Escalation -> Pay a Heavy Price -> Return Changed',
      '- Want vs. Need & The Lie: ตัวเอกต้องไล่ตามเป้าหมายภายนอก (Want) แต่ถูกบีบให้เผชิญความจริงภายใน (Need) ที่สั่นคลอน "คำโกหกที่เคยเชื่อ" (The Lie)',
      '- กฎ Vince Gilligan Torture Test: ถามเสมอว่า "อะไรคือสถานการณ์ที่แย่ที่สุดที่จะบีบตัวละครนี้จนมุม?" แล้วให้เขาแก้ปัญหาด้วยไหวพริบหรือการตัดสินใจที่มีราคาต้องจ่าย (Moral Dilemma)',
      '- ทุกฉากต้องเชื่อมด้วย But / Therefore 100% และมี Setup-Payoff ที่ทำให้คนดูอุทาน "อ๋อ!" ตอนจบ',
    ].join('\n'),
    dialogueRulesTh: [
      '- เชื่อกฎ Gilligan: ถ้าเล่าด้วยสายตา การกระทำ หรือ Prop ได้ ให้ตัดบทพูดทิ้ง! เก็บบทพูดไว้เฉพาะตอนที่ตัวละครกำลังโน้มน้าว ซ่อนความจริง หรือหลอกตัวเอง',
      '- ตัวละครแต่ละตัวมีจังหวะพูดและคำศัพท์ต่างกันชัดเจนตามปมในใจ (Ghost)',
    ].join('\n'),
    directingGrammarTh: [
      '- ใช้ช็อตเงียบ (silent visual beat + Earshot Foley) 1–2 ช็อตเพื่อให้ความรู้สึกหายใจ',
      '- กราฟความตึงเครียดไต่ระดับชัดเจน (3 -> 5 -> 7 -> 9.5) พร้อม J-Cut นำเสียงเข้าก่อนตัดภาพให้การเล่าเรื่องลื่นไหลเหมือนหนังโรง',
    ].join('\n'),
    antiClicheRulesTh:
      'ห้ามแก้ปัญหาด้วยความบังเอิญ (Deus Ex Machina) — ความบังเอิญใช้สร้างปัญหาได้เท่านั้น แต่ทางออกต้องมาจากการตัดสินใจของตัวละคร!',
    recommendedGenre: 'thriller',
    recommendedColorPreset: 'cyber_teal_orange',
    recommendedBgmSoundId: 'pad/strings',
  },

  bong_parasite_satire: {
    id: 'bong_parasite_satire',
    nameTh: 'เสียดสีสังคมรางวัลปาล์มทองคำ (Bong Joon-ho × GDH)',
    nameEn: 'Social Satire Thriller (Bong Joon-ho × Bad Genius)',
    inspirations: ['Bong Joon-ho (Parasite, Memories of Murder)', 'Nattawut Poonpiriya (Bad Genius)', 'GDH 559'],
    bestForTh: 'ดราม่าตลกร้ายเสียดสีออฟฟิศ ชนชั้น เงินทอง และระบบสังคมไทยที่ทั้งฮาทั้งจุก',
    writingDirectivesTh: [
      '- ยกระดับเรื่องธรรมดาให้ตึงเหมือนหนังปล้น (GDH Bad Genius): เปลี่ยนเรื่องเล็กๆ เช่น ส่งเมลลาออก, เปิดไฟล์, จ่ายบิล, สมัครงาน ให้กดดันเหมือนปล้นธนาคารด้วย Ticking Clock และขั้นตอนอันแยบยล',
      '- Spatial & Class Metaphor (แบบ Parasite): ใช้พื้นที่และวัตถุเป็นสัญลักษณ์ชนชั้นและอำนาจ (เช่น ห้องประชุมกระจกวิวเมือง vs โต๊ะโอที, แก้วกาแฟ 40 บาท vs นาฬิกาหรู)',
      '- The Misunderstanding Engine: สร้างความตลกร้ายและความระทึกจาก "ใครรู้อะไร และใครไม่รู้อะไร"',
      '- Tonal Whiplash: เปิดด้วยความฮาเสียดสีแบบคนไทย -> หักมุมเข้าความจริงอันเย็นเยียบหรือการตลบหลังเหนือชั้นในครึ่งหลัง',
    ].join('\n'),
    dialogueRulesTh: [
      '- ใช้ภาษาสุภาพแบบไทยๆ เป็นอาวุธเชือดเฉือน (ยิ่งพูดคำว่า "ครับ/พี่/ครอบครัว/เกรงใจ" มากเท่าไร Subtext ยิ่งโหดขึ้นเท่านั้น!)',
      '- ห้ามเทศนาเรื่องความเหลื่อมล้ำตรงๆ ให้ความบิดเบี้ยวของเหตุการณ์พูดแทนเอง',
    ].join('\n'),
    directingGrammarTh: [
      '- เน้น Over-the-Shoulder, Split-Screen ปะทะชนชั้น/สถานะ, และ Eye-Strip Cut-in ตอนแผนพลิก',
      '- ใช้เสียง Foley วัตถุจริง (เสียงคีย์บอร์ด, เสียงนาฬิกา, เสียงฝีเท้า, เสียงติ๊งแจ้งเตือน) สร้างจังหวะแบบหนังระทึกขวัญ',
    ].join('\n'),
    antiClicheRulesTh:
      'ห้ามทำตัวร้ายโง่แบนไร้เหตุผล — ตัวร้ายต้องเชื่ออย่างจริงใจว่าตัวเอง "มีบุญคุณ" หรือ "ทำตามระบบ" จึงจะเสียดสีได้เจ็บลึกที่สุด',
    recommendedGenre: 'satire_comedy',
    recommendedColorPreset: 'office_fluorescent',
    recommendedBgmSoundId: 'bed/playful',
  },

  a24_indie_subtext: {
    id: 'a24_indie_subtext',
    nameTh: 'อินดี้อาร์ตคว้ารางวัล (A24 × Makoto Shinkai)',
    nameEn: 'Indie A24 Poetic Subtext (A24 × Shinkai)',
    inspirations: ['A24 (Past Lives, Moonlight, EEAAO)', 'Makoto Shinkai (Your Name, Suzume)', 'Wong Kar-wai'],
    bestForTh: 'หนังสั้นอารมณ์ลึก อบอุ่นปนเศร้า ชีวิตเมือง ความสัมพันธ์ ความฝัน ที่คนดูแชร์เพราะ "ตรงกับใจจนจุก"',
    writingDirectivesTh: [
      '- ทฤษฎีภูเขาน้ำแข็ง (Iceberg Subtext): สิ่งที่พูดออกมาเป็นแค่ 20% บนผิวน้ำ เช่น เถียงกันเรื่องกาแฟเย็น ร่มหนึ่งคัน หรือเวลาเลิกงาน แต่ 80% ใต้น้ำคือความโดดเดี่ยว ความเสียดาย หรือการจากลา',
      '- Visual Motif Over Monologue: ใช้วัตถุซ้ำที่มีความหมายเปลี่ยนไปจากต้นเรื่องถึงท้ายเรื่อง (เช่น ร่ม, แก้วกาแฟที่เย็นชืด, ไฟรถไฟฟ้า BTS, สายฝนบนกระจก)',
      '- Emotional Geography (แบบชินไค): ให้สภาพอากาศ แสงเย็น/กลางคืน และระยะห่างในเฟรมสะท้อนระยะห่างในใจตัวละคร',
      '- จบด้วย "Indelible Image": ภาพหรือประโยคสั้นๆ ที่ทิ้งความรู้สึกค้างคาไว้ในใจคนดูหลังคลิปจบ',
    ].join('\n'),
    dialogueRulesTh: [
      '- บทพูดน้อยแต่คม ปล่อยความเงียบและจังหวะเว้นวรรค (...) ทำงานแทนคำอธิบาย',
      '- ห้ามให้ตัวละครประกาศความรู้สึกตรงๆ เช่น "ฉันเหงามาก" ให้พูดอ้อมผ่านรายละเอียดเล็กๆ ในชีวิตประจำวันแทน',
    ].join('\n'),
    directingGrammarTh: [
      '- กล้องนิ่งหรือเคลื่อนช้าละมุน (slow_push_in, pull_back_reveal, static_hold), ลด sakugaFx ฉูดฉาด, ใช้แสง warm_cafe / sunset_nostalgia และเสียงฝน/เมืองจาก Earshot โอบอุ้มอารมณ์',
      '- ใช้ช็อตเงียบ 1–2 ช็อต และ L-Cut พาเสียงพูดข้ามภาพบรรยากาศให้เหมือนหนังเทศกาล',
    ].join('\n'),
    antiClicheRulesTh:
      'ห้ามใส่เอฟเฟกต์การ์ตูนตลกเว่อร์วัง (ห้าม sparkle_smug / soul_leaving) ในจังหวะซึ้ง, ห้ามเขียนคำคมปลอมๆ แบบโพสต์เฟซบุ๊ก',
    recommendedGenre: 'slice_of_life',
    recommendedColorPreset: 'warm_cafe',
    recommendedBgmSoundId: 'bed/warm',
  },

  sorkin_verbal_duel: {
    id: 'sorkin_verbal_duel',
    nameTh: 'ดวลฝีปากเชือดเฉือนอัจฉริยะ (Aaron Sorkin × Kaguya-sama)',
    nameEn: 'Verbal Warfare & Mind-Game Duel (Sorkin × Kaguya-sama)',
    inspirations: ['Aaron Sorkin (The Social Network, The West Wing)', 'Kaguya-sama: Love is War', 'Death Note'],
    bestForTh: 'ฉากปะทะคารมในห้องประชุม สัมภาษณ์งาน เจรจาธุรกิจ หรือสงครามประสาท 2 ฝ่ายที่คนดูลุ้นทุกประโยค',
    writingDirectivesTh: [
      '- บทสนทนาคือสนามรบ (Dialogue as Warfare): ทุกประโยคคือการรุก-รับ-วางกับดัก-ชิงความได้เปรียบ ไม่มีประโยคทักทายไร้ความหมาย',
      '- Status Reversal Loop: สลับคนถือไพ่เหนือกว่าอย่างน้อย 2 ครั้งใน 60 วินาที (A กดดัน B -> B สวนหมัดหลักฐาน -> A งัดอำนาจ -> B เช็กเมตปิดเกม!)',
      '- Musicality & Escalation: ความยาวประโยคกระชับและเร่งจังหวะขึ้นเรื่อยๆ ก่อนตัดเข้าความเงียบสนิทตรงหมัดน็อก',
    ].join('\n'),
    dialogueRulesTh: [
      '- คำพูดฉลาด คม จังหวะรับส่งต่อเนื่องแบบ Call-and-Response (หยิบคำของอีกฝ่ายมาย้อนศรกลับทันที!)',
      '- ตัวละครพูดเร็วและใช้ตรรกะคมกริบเพื่อกลบความรู้สึกหรือความกลัวที่ซ่อนอยู่',
    ].join('\n'),
    directingGrammarTh: [
      '- เน้น J-Cut 0.25–0.32s ให้บทสนทนาโต้ตอบไวไร้ช่องว่าง, ใช้ split_comedy / over_the_shoulder / eye_strip_cutin และ camera_punch ตรงจุดพลิกสถานะ',
    ].join('\n'),
    antiClicheRulesTh:
      'ห้ามให้ฝ่ายใดฝ่ายหนึ่งยืนพูดอยู่คนเดียวยาวเกิน 2 ช็อตโดยไม่มีการโต้กลับหรือสีหน้าปะทะของอีกฝ่าย',
    recommendedGenre: 'satire_comedy',
    recommendedColorPreset: 'crimson_alert',
    recommendedBgmSoundId: 'drone/dark',
  },

  satoshi_kon_mindbender: {
    id: 'satoshi_kon_mindbender',
    nameTh: 'หักมุมจิตวิทยาเหนือชั้น (Satoshi Kon × Christopher Nolan)',
    nameEn: 'Psychological Twist & Unreliable Reality (Kon × Nolan)',
    inspirations: ['Satoshi Kon (Perfect Blue, Paprika)', 'Christopher Nolan (Memento, Inception)', 'Black Mirror'],
    bestForTh: 'หนังสั้นระทึกขวัญ ไซไฟ จิตวิทยา หักมุมช็อกจนคนดูต้องกดย้อนกลับไปดูซ้ำรอบสอง (Rewatch Loop!)',
    writingDirectivesTh: [
      '- Unreliable Framing (หลอกมุมมองอย่างมีเงื่อนงำ): ให้คนดูตีความสถานการณ์ในองก์ 1–2 แบบหนึ่ง แต่ทิ้งเบาะแสซ่อนไว้ในภาพ/คำพูดอย่างยุติธรรม (Fair-Play Clue) เพื่อพลิกความหมายทั้งหมดในองก์ 3!',
      '- Rewatch Engine: เมื่อเฉลยความจริงตอนจบ ประโยคเปิดเรื่องในวินาทีที่ 0–5 ต้องเปลี่ยนความหมายไปโดยสิ้นเชิง ทำให้คนดูต้องดูซ้ำอีกรอบ!',
      '- Ticking Clock & Match-Cut Momentum: เชื่อมฉากด้วยวัตถุ เสียง หรือท่าทางที่รับต่อกัน (เช่น เสียงติ๊ง -> จอเตือน -> แววตาช็อก)',
    ].join('\n'),
    dialogueRulesTh: [
      '- ประโยคสองแง่สองง่าม (Double-Meaning Lines) ที่ฟังรอบแรกแปลอย่างหนึ่ง แต่ฟังรอบสองหลังรู้ความจริงแล้วขนลุก!',
    ].join('\n'),
    directingGrammarTh: [
      '- ใช้ whip_pan, crash_zoom, dutchAngleDeg, heartbeat_vignette, dramatic_letterbox_squeeze และ Hard Silence Drop 0.85s ก่อนเฉลยความจริง',
      '- ใช้เสียง Earshot drone/dark + heartbeat/glitch_hit สร้างแรงกดดันประสาทสัมผัส',
    ].join('\n'),
    antiClicheRulesTh:
      'ห้ามเฉลยหักมุมแบบ "ทั้งหมดเป็นแค่ความฝัน" หรือหักมุมมั่วๆ ที่ไม่มีเบาะแสปูมาก่อนในองก์ 1',
    recommendedGenre: 'thriller',
    recommendedColorPreset: 'cold_thriller',
    recommendedBgmSoundId: 'drone/dark',
  },

  microdrama_retention_max: {
    id: 'microdrama_retention_max',
    nameTh: 'ไมโครดราม่าปั้นยอดวิวและผู้ติดตาม (TikTok / Reels Retention Max)',
    nameEn: 'Viral Micro-Drama Retention Engine (ReelShort × Webtoon)',
    inspirations: ['Top Vertical Micro-Dramas', 'Viral Korean Webtoon Escalation', 'TikTok Algorithmic Retention Science'],
    bestForTh: 'ซีรีส์แนวตั้ง 9:16 ที่เน้นยอดดูจบ 100%, คอมเมนต์ถล่ม, และยอดกดติดตามรอตอนต่อไปสูงสุด',
    writingDirectivesTh: [
      '- กฎ 0–2 วินาที (Instant Injustice / Shock Open): เปิดกลางเหตุการณ์ทันที (เช่น ข้อความไล่ออก, การดูถูกต่อหน้า, ความลับแตก) ให้สมองคนดูเกิดความรู้สึก "เดี๋ยว! ไม่ยุติธรรม!" ทันที',
      '- Mid-Episode Re-Hook (วินาทีที่ 20–30): เมื่อเรื่องกำลังไหล ต้องมีจุดพลิกกลางตอน (ไพ่ลับโผล่ / บุคคลที่สามโทรเข้า / ข้อมูลใหม่) ดึงความสนใจกลับมาทันทีไม่ให้คนปัดหนี',
      '- Polarized Stakes & Catharsis: ตัวละครแบ่งขั้วชัดเจนระหว่างผู้ถูกกดขี่ที่ฉลาด (Underdog) กับผู้ใช้อำนาจไม่เป็นธรรม (Tormentor) พร้อมจังหวะเอาคืนหรือใกล้เอาคืนที่สะใจ',
      '- Engineered Zeigarnik Cut: ตัดจบตอนกลางจังหวะเปิดเผยตัวตน/คำตัดสิน/การเผชิญหน้าใหม่ใน 3 วินาทีสุดท้าย เพื่อให้สมองเกิด Mental Itch ต้องกดติดตามดูตอนหน้า',
    ].join('\n'),
    dialogueRulesTh: [
      '- บทพูดสั้น กระแทกใจ จำง่าย 1–2 ประโยคต่อช็อต อ่านซับทันใน 1 กวาดสายตาบนจอมือถือ',
      '- ต้องมีประเด็นชวนถกเถียง (Comment-War Dilemma) ให้คนดูอยากพิมพ์แสดงความเห็นใต้คลิป',
    ].join('\n'),
    directingGrammarTh: [
      '- แน่นด้วยจังหวะไวรัล: เปลี่ยนภาพ/subBeats ทุก 2.5–4 วินาที, ใช้ reaction_cutaway + impactText + split_comedy + prop_insert ที่อ่านง่ายชัดบนจอมือถือ 9:16',
    ].join('\n'),
    antiClicheRulesTh:
      'ห้ามยืดฉากปูพื้นเกิน 3 วินาที, ห้ามเขียนประโยคยาวเกิน 22 คำในช็อตเดียว, ห้ามจบแบบคลี่คลายเรียบเกินไปจนไม่มีแรงจูงใจดูตอนถัดไป',
    recommendedGenre: 'satire_comedy',
    recommendedColorPreset: 'pop_satire',
    recommendedBgmSoundId: 'bed/playful',
  },
};

export function getDirectorStylePlaybook(styleId?: DirectorStyleId): DirectorStylePlaybook {
  return DIRECTOR_STYLE_PLAYBOOKS[styleId || 'hybrid_viral_auteur'] || DIRECTOR_STYLE_PLAYBOOKS.hybrid_viral_auteur;
}

export function listDirectorStyles() {
  return Object.values(DIRECTOR_STYLE_PLAYBOOKS).map((p) => ({
    id: p.id,
    nameTh: p.nameTh,
    nameEn: p.nameEn,
    inspirations: p.inspirations,
    bestForTh: p.bestForTh,
    recommendedGenre: p.recommendedGenre,
  }));
}

/**
 * Composes a combined Auteur Lens prompt block when blending Primary + optional Secondary director styles
 * (e.g., Bong Joon-ho social satire + Micro-drama retention engine, or A24 subtext + Satoshi Kon twist!).
 */
export function buildDirectorStylePromptBlock(
  primaryId: DirectorStyleId = 'hybrid_viral_auteur',
  secondaryId?: DirectorStyleId
): string {
  const primary = getDirectorStylePlaybook(primaryId);
  const secondary = secondaryId && secondaryId !== primaryId ? getDirectorStylePlaybook(secondaryId) : null;

  let block = `=== เลนส์ผู้กำกับหลัก (PRIMARY AUTEUR DNA): ${primary.nameEn} ===
แรงบันดาลใจ: ${primary.inspirations.join(', ')}
หลักการโครงสร้างเรื่อง:
${primary.writingDirectivesTh}

หลักการเขียนบทพูดและ Subtext:
${primary.dialogueRulesTh}

ข้อห้ามเด็ดขาด (Anti-Cliché):
${primary.antiClicheRulesTh}`;

  if (secondary) {
    block += `\n\n=== เลนส์ผู้กำกับเสริมที่ผสมผสาน (SECONDARY BLEND): ${secondary.nameEn} ===
ผสานจุดเด่นนี้เข้ากับเลนส์หลักอย่างกลมกลืน:
${secondary.writingDirectivesTh}
${secondary.dialogueRulesTh}`;
  }

  return block;
}

export function buildDirectorCinematographyBlock(
  primaryId: DirectorStyleId = 'hybrid_viral_auteur',
  secondaryId?: DirectorStyleId
): string {
  const primary = getDirectorStylePlaybook(primaryId);
  const secondary = secondaryId && secondaryId !== primaryId ? getDirectorStylePlaybook(secondaryId) : null;

  let block = `=== ภาษาภาพ เสียง และการกำกับของ ${primary.nameEn} ===
${primary.directingGrammarTh}`;
  if (secondary) {
    block += `\n\n=== เสริมภาษาภาพจาก ${secondary.nameEn} ===\n${secondary.directingGrammarTh}`;
  }
  return block;
}
