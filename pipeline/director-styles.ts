import type { DirectorStyleId } from '../shared/writers-room-schema';

export interface DirectorStylePlaybook {
  id: DirectorStyleId;
  category?: 'drama' | 'knowledge';
  nameTh: string;
  nameEn: string;
  inspirations: string[];
  bestForTh: string;
  /** Optional signature animated visual insert tags highlighted in Knowledge Studio UI */
  signatureVisuals?: string[];
  /** Synthesized narrative craft rules injected into Stage 1 (Story Architect) & Stage 2 (Screenwriter) */
  writingDirectivesTh: string;
  /** Dialogue & subtext rules */
  dialogueRulesTh: string;
  /** Cinematography, pacing & sound rules injected into Agent 2 (Cinematographer) */
  directingGrammarTh: string;
  /** Anti-cliché prohibitions specific to this style */
  antiClicheRulesTh: string;
  recommendedGenre:
    | 'thriller'
    | 'satire_comedy'
    | 'slice_of_life'
    | 'romance'
    | 'anime_action'
    | 'knowledge_explainer';
  recommendedColorPreset:
    | 'pop_satire'
    | 'office_fluorescent'
    | 'warm_cafe'
    | 'sunset_nostalgia'
    | 'cyber_teal_orange'
    | 'cold_thriller'
    | 'warm_hope'
    | 'crimson_alert'
    | 'noir_mansion_gold';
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

  blockbuster_noir_detective: {
    id: 'blockbuster_noir_detective',
    category: 'drama',
    nameTh: '🎬 ภาพยนตร์สืบสวนบล็อกบัสเตอร์แนวตั้ง (Fincher × Hitchcock × Villeneuve × Nolan × ufotable)',
    nameEn: 'Blockbuster Vertical Noir Detective (Fincher × Hitchcock × Villeneuve × Nolan × Rian Johnson × ufotable)',
    inspirations: [
      'David Fincher (Se7en, Zodiac, Gone Girl)',
      'Alfred Hitchcock (Vertigo, Rear Window)',
      'Denis Villeneuve (Blade Runner 2049, Prisoners, Sicario)',
      'Christopher Nolan (The Prestige, Memento)',
      'Rian Johnson (Knives Out) × Arthur Conan Doyle',
      'Bong Joon-ho (Memories of Murder, Parasite)',
      'ufotable × Makoto Shinkai × Arcane',
    ],
    bestForTh:
      'ละครสั้นสืบสวนสอบสวนแนวตั้ง 9:16 ระดับภาพยนตร์โรง IMAX Vertical — ดัดแปลงวรรณกรรมคลาสสิกหรือคดีห้องปิดตายสุดระทึก เต็มไปด้วยเบาะแสยุติธรรม การหักมุม และไคลแมกซ์สะใจ',
    writingDirectivesTh: [
      '- โครงสร้าง 3 องก์แห่งมายากลแบบ Nolan (The Prestige): องก์ 1 The Pledge (วางปริศนาห้องปิดตายที่เป็นไปไม่ได้ทางกายภาพใน 8 วินาทีแรก + Cold Open ก่อนขึ้นไตเติ้ลหนังโรง!) -> องก์ 2 The Turn (การสืบสวนเก็บเบาะแสจริง 3–4 ชิ้นที่ดูธรรมดาแต่ประกอบกันเป็นเครื่องจักรสังหาร) -> องก์ 3 The Prestige (ซ้อนแผนล่อฆาตกร + ตลบกลับด้วยอาวุธของมันเอง + เปิดปมซีซั่นใหม่ใน 5 วินาทีสุดท้าย!)',
      '- กฎ Suspense > Surprise แบบ Hitchcock: ให้คนดูเห็น "ระเบิดใต้โต๊ะ" (เบาะแสและกับดัก) ก่อนตัวละครจะเข้าสู่ฉากเฝ้ารอตีสาม เพื่อให้ทุกวินาทีเงียบสงัดบีบหัวใจแทบขาด!',
      '- กฎ Fair-Play Deduction (Conan Doyle × Rian Johnson × Fincher): ทุกเบาะแสที่ใช้อธิบายคดีต้องปรากฏบนจอในองก์ 1–2 อย่างยุติธรรม ห้ามเสกหลักฐานตอนจบ!',
      '- กฎภูมิศาสตร์อำนาจแนวตั้ง (Bong Joon-ho × Villeneuve Vertical Scale): ใช้ความสูงของเฟรม 9:16 เล่าลำดับอำนาจ — สิ่งที่คุกคามอยู่ "ด้านบน" (เพดานสูง ช่องลม เงาคนมีอำนาจ) และพลิกกลับเมื่อนักสืบฟาดสวนขึ้นไปด้านบน!',
      '- กฎ But / Therefore + Chekhov’s Gun 100%: ทุกวัตถุในฉาก (เชือกกระดิ่ง เตียงยึดนอต จานนม นกหวีด ตราสีแดง) ต้องมีผลลัพธ์จริงในไคลแมกซ์',
    ].join('\n'),
    dialogueRulesTh: [
      '- ประหยัดคำแต่คมกริบสไตล์ Fincher & Nolan: ห้ามตัวละครอธิบายสิ่งที่คนดูมองเห็นอยู่แล้ว! ให้บทพูดใช้เชือดเฉือนอำนาจ ซ่อนคำโกหก (Subtext) และจุดชนวนความสงสัย',
      '- สร้างคอนทราสต์น้ำเสียงชัดเจน: นักสืบสุขุมเฉียบคม (Orus), คู่หูนิติวิทยาฉับไว (Kore), ผู้ต้องสงสัยผู้ทรงอิทธิพลเยือกเย็นกดดัน (Charon), พยาน/เหยื่อเปราะบางแต่กุมกุญแจ (Aoede)',
      '- มี "ประโยคทองหนังโรง" ที่ทั้งลุ่มลึกและจดจำได้แม่นยำ 1 ประโยคก่อนหมัดไคลแมกซ์',
    ].join('\n'),
    directingGrammarTh: [
      '- ออกแบบเฟรมแนวตั้ง 9:16 แบบ Vertical IMAX (Villeneuve): ใช้สถาปัตยกรรมสูงตระหง่าน ฝนตกดิ่งลงแนวตั้ง และ Negative Space เหนือศีรษะเพื่อสร้างทั้งความยิ่งใหญ่และความอึดอัด',
      '- กล้องมีแรงจูงใจแบบ Fincher + Hitchcock: ใช้ SakugaDepth 2.5D Dolly Push-In, Optical Rack Focus (เบาะแสหน้าชัดหลังเบลอ -> สลับโฟกัสไปที่สายตาผู้ต้องสงสัย) และ Hitchcock Vertigo Dolly-Zoom ในจังหวะตระหนักรู้ความจริง!',
      '- แสงเงาสไตล์ Shinkai × Arcane × ufotable: จับคู่สีเย็นมรสุม (#071828) ปะทะแสงทองตะเกียง/ไฟฉาย (#F59E0B) + SakugaLight Normal-Map Lightning Flash + Deduction Clue Web + SakugaHybrid 2s Climax Burst ตอนไคลแมกซ์!',
      '- ระบบเสียง 5-Stem โรงหนัง: J-Cut / L-Cut เชื่อมเสียงข้ามฉาก, ฝนตกหนักกระทบกระจก + นาฬิกาโบราณ + Hard Silence Drop 0.9s ก่อนเสียงผิวปากตีสามและเสียงฟาดไคลแมกซ์!',
    ].join('\n'),
    antiClicheRulesTh:
      'ห้ามเขียนบทแบบครูยืนอธิบายหรือตัวร้ายสารภาพแผนยาวๆ เอง, ห้ามใช้การ์ดข้อความติ๊กต๊อกฉูดฉาดหรือกรอบป้ายรกหน้า, ห้ามหักมุมโดยไม่วางเบาะแสในภาพมาก่อน',
    recommendedGenre: 'thriller',
    recommendedColorPreset: 'noir_mansion_gold',
    recommendedBgmSoundId: 'drone/dark',
  },

  // ==================== NEXT-GEN KNOWLEDGE STORYTELLING LENSES (EDUTAINMENT AUTEUR) ====================

  anime_edu_mythbuster: {
    id: 'anime_edu_mythbuster',
    category: 'knowledge',
    nameTh: '🧬 อนิเมะสืบสวนหักล้างความเชื่อผิด (Veritasium × Dr. Stone)',
    nameEn: 'Anime Myth-Buster Investigator (Veritasium × Dr. Stone × Conan)',
    inspirations: ['Veritasium', 'Dr. Stone', 'Detective Conan', 'Cleo Abram'],
    bestForTh: 'ความรู้วิทยาศาสตร์ จิตวิทยา สุขภาพ เทคโนโลยี ที่เปิดด้วยความเชื่อผิดๆ แล้วหักมุมด้วยหลักฐานและกลไกจริงจนคนดูร้องอ๋อ!',
    signatureVisuals: ['myth_vs_fact', 'stat_explosion', 'metaphor_diagram', 'aha_takeaway'],
    writingDirectivesTh: [
      '- กฎ 0–2.5 วิ (Cognitive Dissonance Hook): เปิดด้วยการท้าทายความเชื่อที่ 90% ของคนไทยเชื่อผิดๆ ทันที (ห้ามเปิดว่า "วันนี้เราจะมาเรียนรู้เรื่อง...")',
      '- โครงสร้าง 4 จังหวะสืบสวน: ความเชื่อผิดที่ดูสมเหตุสมผล (Myth) -> แต่หลักฐาน/การทดลองขัดแย้ง (BUT Paradox) -> ผ่ากลไกจริงด้วยภาพเปรียบเทียบ (THEREFORE Mechanism) -> พลิกมุมมองพร้อมสูตรจำที่ใช้ได้จริงทันที (Aha! Takeaway)',
      '- ใช้ตัวละคร 2 ขั้วปะทะกัน (คนธรรมดาที่เชื่อตามความเคยชิน vs นักสืบความรู้สายกวน/คม) เพื่อไม่ให้กลายเป็นครูยืนบรรยาย',
      '- ปิดจบด้วยคำถามชวนทดลองหรือพลิกมุมมอง (Curiosity Cliffhanger) ที่คนดูอยากเซฟเก็บไว้และส่งต่อให้เพื่อน!',
    ].join('\n'),
    dialogueRulesTh: [
      '- ภาษาพูดคนไทยฉลาด สนุก ย่อยง่ายระดับ ป.6 เข้าใจ แต่ข้อมูลลึกจนผู้ใหญ่ทึ่ง — เปรียบเทียบกับของรอบตัวในไทย (กาแฟ, รถไฟฟ้า, มือถือ, เงินเดือน)',
      '- แทนที่ศัพท์วิชาการแห้งๆ ด้วยภาพจำ 1 ประโยคที่คมจนคนดูแคปเอาไปโพสต์ต่อได้ (Quotable Insight)',
    ].join('\n'),
    directingGrammarTh: [
      '- บังคับใช้ prop_insert ความรู้แบบเคลื่อนไหวอย่างน้อย 3 ช็อตต่อตอน: ใช้ "myth_vs_fact" ตอนหักล้างความเชื่อ, "stat_explosion" ตอนตบตัวเลขช็อก, "metaphor_diagram" ตอนผ่ากลไก และ "aha_takeaway" ตอนสรุปสูตรจำ!',
      '- สลับฉากระหว่างตัวละครโต้เถียง (two_shot / reaction_closeup / eye_strip_cutin) กับการ์ดอินโฟกราฟิกอนิเมะทุก 1–2 ช็อต ห้ามปล่อยตัวละครยืนพูดยาวเกิน 2 ช็อตติดกัน!',
      '- ใช้ Hard Silence Drop 0.7s ก่อนประโยค "ความจริงคือ..." เพื่อให้จังหวะพลิกความเชื่อกระแทกหูที่สุด',
    ].join('\n'),
    antiClicheRulesTh:
      'ห้ามเปิดคลิปด้วยคำว่า "สวัสดีครับ วันนี้เราจะมาพูดถึง...", ห้ามเล่าเรียงข้อแบบสไลด์ "ข้อ 1... ข้อ 2... ข้อ 3...", ห้ามพูดศัพท์อังกฤษทับศัพท์ยาวๆ โดยไม่แปลงเป็นภาพเปรียบเทียบ!',
    recommendedGenre: 'knowledge_explainer',
    recommendedColorPreset: 'cyber_teal_orange',
    recommendedBgmSoundId: 'bed/playful',
  },

  kurzgesagt_metaphor_fable: {
    id: 'kurzgesagt_metaphor_fable',
    category: 'knowledge',
    nameTh: '⚡ นิทานเปรียบเทียบไซไฟ/จุลภาค (Kurzgesagt × Cells at Work)',
    nameEn: 'Personified Micro-World Fable (Kurzgesagt × Cells at Work × Black Mirror)',
    inspirations: ['Kurzgesagt – In a Nutshell', 'Cells at Work!', 'Black Mirror', 'Studio Trigger'],
    bestForTh: 'แปลงเรื่องซับซ้อน (สมอง, ฮอร์โมน, AI, เศรษฐศาสตร์, จักรวาล) ให้เป็น "ตัวละครมีชีวิต" ในนิทานอนิเมะสั้นสุดล้ำที่ดูแล้วลืมไม่ลง',
    signatureVisuals: ['metaphor_diagram', 'stat_explosion', 'timeline_zoom', 'aha_takeaway'],
    writingDirectivesTh: [
      '- กฎ Personification Story: เปลี่ยนแนวคิดนามธรรมให้กลายเป็นตัวละครและฉากที่มีชีวิตจริง (เช่น โดปามีน = เจ้ามือคาสิโน, เงินเฟ้อ = โจรล่องหนในร้านกาแฟ, AI Attention = ห้องนักสืบสายแดง, ระบบภูมิคุ้มกัน = หน่วย SWAT กลางดึก)!',
      '- เปิดเรื่องกลางเหตุการณ์ใน "โลกอุปมา" ทันที (In Media Res Fable) ให้คนดูอินกับดราม่าตัวละครก่อน แล้วเฉลยเชื่อมกลับมาสู่ชีวิตจริงของคนดูในองก์ 2–3 ("สิ่งที่เพิ่งเกิดขึ้น... กำลังเกิดขึ้นในตัวคุณทุกวินาที!")',
      '- สร้าง Emotional Awe (ความตื่นตะลึงแบบ Kurzgesagt): พาคนดูซูมจากเรื่องเล็กๆ ไปสู่สเกลระดับจักรวาล/ชีวิตจริง แล้วทิ้งสูตรจำ 1 ประโยคที่เปลี่ยนวิธีมองโลกไปเลย',
    ].join('\n'),
    dialogueRulesTh: [
      '- ผสานความขี้เล่นกึ่งไซไฟเข้ากับความลึกซึ้งกินใจ (Wonder + Crisp Thai Wit) ตัวละครที่รับบทแนวคิดต้องมีบุคลิกและคำติดปากชัดเจน!',
      '- ทุกประโยคต้องทำให้คนดูเห็นภาพในหัวทันทีเหมือนกำลังดูอนิเมะแฟนตาซี/ไซไฟที่แอบสอนเรื่องจริง',
    ].join('\n'),
    directingGrammarTh: [
      '- ใช้ prop_insert แบบ "metaphor_diagram" ผ่าขั้นตอนกลไก 3–4 โหนดที่เชื่อมต่อกัน + "timeline_zoom" แสดงลำดับเวลา/วิวัฒนาการ + "aha_takeaway" ปิดท้ายให้คนดูเซฟเก็บไว้!',
      '- ใช้แสง cyber_teal_orange หรือ warm_hope, slow_push_in และ pull_back_reveal พร้อม Earshot Foley ประกอบภาพจำ',
    ].join('\n'),
    antiClicheRulesTh:
      'ห้ามหลุดออกมาเลกเชอร์แบบตำราเรียนกลางเรื่อง — ต้องเล่าความรู้ผ่านเหตุการณ์และการกระทำของตัวละครในโลกอุปมาจนจบ แล้วค่อยตบสรุปด้วยการ์ด Aha!',
    recommendedGenre: 'knowledge_explainer',
    recommendedColorPreset: 'cyber_teal_orange',
    recommendedBgmSoundId: 'pad/strings',
  },

  forensic_deep_decode: {
    id: 'forensic_deep_decode',
    category: 'knowledge',
    nameTh: '🔍 ถอดรหัสความลับแบบสารคดีระทึกขวัญ (LEMMiNO × Johnny Harris)',
    nameEn: 'Forensic Deep-Decode Thriller (LEMMiNO × Johnny Harris × Bad Genius)',
    inspirations: ['LEMMiNO', 'Johnny Harris', 'GDH Bad Genius', 'Vox Borders'],
    bestForTh: 'เบื้องหลังประวัติศาสตร์ กลยุทธ์ธุรกิจ อัลกอริทึม จิตวิทยามืด หรือคดีความรู้ที่เล่าตึงเครียดเหมือนหนังสายลับ/สารคดี Netflix',
    signatureVisuals: ['timeline_zoom', 'stat_explosion', 'myth_vs_fact', 'aha_takeaway'],
    writingDirectivesTh: [
      '- กฎ Casefile Open (0–2.5 วิ): เปิดด้วยวันเวลา/ตัวเลข/ปริศนาชวนขนลุกเหมือนเปิดแฟ้มคดีลับ ("ปี 1997 ตัวเลขแค่ 0.1 วินาทีนี้... เปลี่ยนพฤติกรรมคนทั้งโลกไปตลอดกาล")',
      '- เล่าแบบการสืบสวนเชื่อมโยงหลักฐาน (Evidence Trail): หลักฐานชิ้นที่ 1 -> แต่พอลองซูมเข้าไปกลับพบความผิดปกติ (BUT) -> จึงนำไปสู่เบื้องหลังที่ไม่มีใครเคยบอก (THEREFORE) -> จุดหักมุมที่เปลี่ยนภาพรวมทั้งหมด!',
      '- วาง Ticking Clock และตัวเลขจริงที่ทำให้คนดูขนลุก ก่อนจบด้วยคำถามปลายเปิดที่ทำให้คนดูต้องคอมเมนต์ถกเถียง',
    ].join('\n'),
    dialogueRulesTh: [
      '- น้ำเสียงนิ่ง สุขุม เยือกเย็น น่าเชื่อถือแบบนักสืบสารคดี (calm / whisper / tense) สลับจังหวะเว้นวรรคให้คนดูคิดตาม',
      '- ใช้ตัวเลขและรายละเอียดเฉพาะเจาะจงแทนคำกว้างๆ (เช่น "73% ของคนกดภายใน 1.8 วินาที" แทน "คนส่วนใหญ่ชอบกดเร็ว")',
    ].join('\n'),
    directingGrammarTh: [
      '- บังคับใช้ prop_insert "timeline_zoom" ไล่ไทม์ไลน์หลักฐาน + "stat_explosion" กระแทกตัวเลขสำคัญ + "myth_vs_fact" เฉลยเบื้องหลังที่แท้จริง!',
      '- ใช้โทนสี cold_thriller / crimson_alert, เสียง Earshot "drone/dark" + "clock/mechanical" + "heartbeat", และ Hard Silence Drop 0.85s ก่อนเฉลยความลับหลัก!',
    ].join('\n'),
    antiClicheRulesTh:
      'ห้ามใส่เอฟเฟกต์การ์ตูนตลกเว่อร์วัง (ห้าม sparkle_smug / soul_leaving), ห้ามทำเสียงโวยวายโอเวอร์แอ็กติ้ง — ความเข้มข้นต้องมาจากข้อมูลที่คมและจังหวะเงียบที่กดดัน',
    recommendedGenre: 'knowledge_explainer',
    recommendedColorPreset: 'cold_thriller',
    recommendedBgmSoundId: 'drone/dark',
  },

  thai_street_wisdom_duel: {
    id: 'thai_street_wisdom_duel',
    category: 'knowledge',
    nameTh: '🎭 ดวลความรู้ชีวิตจริงสไตล์ไทย (Sorkin × GDH × เงิน/กฎหมาย/AI)',
    nameEn: 'Thai Street-Wisdom Verbal Duel (Finance × Law × Life-Hack Satire)',
    inspirations: ['GDH 559', 'Aaron Sorkin', 'Thai Viral Edutainment', 'The Big Short'],
    bestForTh: 'ความรู้การเงิน ภาษี กฎหมายแรงงาน จิตวิทยาการตลาด การเจรจา และทักษะ AI ที่เอาไปใช้เอาตัวรอดในชีวิตจริงพรุ่งนี้ได้ทันที!',
    signatureVisuals: ['myth_vs_fact', 'stat_explosion', 'aha_takeaway', 'phone_chat'],
    writingDirectivesTh: [
      '- เปิดด้วย "กับดักชีวิตจริง" ที่คนไทยเจอบ่อยจนจุก (เช่น โปรโมชันหลอกตา, สัญญาจ้างเอาเปรียบ, กับดักดอกเบี้ย/บัตรเครดิต, โดน AI แย่งงาน)!',
      '- โครงสร้างดวลฝีปาก 2–3 ตัวละคร: ตัวละครสายวางกับดักกำลังจะต้อนเหยื่อจนมุม -> ตัวละครสายรู้ทันเดินเข้ามาตัดเกมด้วย "สูตร/ตัวเลข/กฎหมายจริง" แบบเจ็บแสบสะใจ!',
      '- ต้องปิดด้วย "สูตรรอดชีวิต 3 บรรทัด" (aha_takeaway) ที่คนดูต้องกด Save + แชร์ลงกลุ่มเพื่อน/ครอบครัวทันที!',
    ].join('\n'),
    dialogueRulesTh: [
      '- ภาษาพูดกรุงเทพฯ จัดจ้าน ทันสมัย จิกกัดนิ่มๆ แต่แม่นยำเรื่องตัวเลขและหลักการ มีจังหวะ Call-and-Response รวดเร็ว',
      '- มี 1 ประโยคทองที่คนไทยเอาไปพูดย้อนใส่คนเอาเปรียบได้จริง!',
    ].join('\n'),
    directingGrammarTh: [
      '- ผสมช็อตดราม่าปะทะคารม (two_shot, split_comedy, eye_strip_cutin) เข้ากับ prop_insert ความรู้ ("myth_vs_fact", "stat_explosion", "aha_takeaway") เพื่อตบหน้าความเชื่อผิดด้วยข้อมูลจริง!',
      '- เน้นจังหวะไวรัล 9:16 ตัดรับสีหน้าคนหน้าแตกกลางประโยคด้วย subBeats (reaction_cutaway) + impactText กระแทกตา',
    ].join('\n'),
    antiClicheRulesTh:
      'ห้ามเทศนาสั่งสอนแบบคนแก่ดุเด็ก — ให้ข้อมูลและความฉลาดของตัวละครเอาชนะกับดักแบบเหนือชั้นและตลกร้ายแทน!',
    recommendedGenre: 'knowledge_explainer',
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
    category: p.category || 'drama',
    nameTh: p.nameTh,
    nameEn: p.nameEn,
    inspirations: p.inspirations,
    bestForTh: p.bestForTh,
    signatureVisuals: p.signatureVisuals || [],
    recommendedGenre: p.recommendedGenre,
    recommendedColorPreset: p.recommendedColorPreset,
  }));
}

export function listKnowledgeFormats() {
  return listDirectorStyles().filter((s) => s.category === 'knowledge');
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
