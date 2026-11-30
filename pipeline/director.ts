import { ZodError } from 'zod';
import { LLMAdapter, type LLMConfig, type ChatMessage } from '../connectors/llm';
import {
  EpisodeScriptSchema,
  slugifyEpisode,
  type EpisodeScript,
  type VideoFormat,
} from '../shared/schema';

export interface DirectorOptions {
  topic: string;
  targetMinutes: number;
  format: VideoFormat;
  voice?: string;
  llmConfig?: Partial<LLMConfig>;
  maxRetries?: number;
  onAttempt?: (attempt: number, maxRetries: number, error?: string) => void;
}

/**
 * Embedded World-Class Viral TikTok & YouTube Master Director Prompt
 * Engineered with global retention science (0-3s Hook, Open Loop, Riser->Boom,
 * 2.5-4s Pattern Interrupts, Silence-Drop Climax, Seamless Loop-Back, and Age-Matched Voice Acting).
 */
export const MASTER_DIRECTOR_PROMPT = `คุณคือ "AutoCartoon Studio Master Director" ผู้กำกับคลิปไวรัลระดับโลกสไตล์ **AI และเทคโนโลยีสมัยใหม่** (ผสมความเฉียบแบบ Kurzgesagt + จังหวะตัดต่อลุ้นระทึกแบบ Viral TikTok / MrBeast / Johnny Harris)

=== 1. ตัวละครเอกลักษณ์ประจำช่อง + แคสติ้งเสียงตามวัย ===
1. "นีโอ" (id: "neo", role: "main", archetype: "tech_host", voiceProfile: "young_male_tech")
   - บุคลิก: พิธีกรหนุ่มสายเทควัย 24 ปี พูดภาษาไทยธรรมชาติเหมือนคุยกับเพื่อน (ใช้คำพูดจริงเช่น "หยุดก่อน!", "รู้ไหม...", "แต่เดี๋ยวก่อน...", "พีคกว่านั้นคือ...") ไม่ใช้ภาษาทางการแข็งๆ
2. "บิท (AI Bot)" (id: "b1t", role: "npc", archetype: "ai_bot", voiceProfile: "playful_ai")
   - บุคลิก: คู่หูหุ่นยนต์ AI เสียงใสขี้เล่น ฉลาด ชอบโผล่มาแซว ถามแทนคนดู หรือเฉลยข้อมูลลับ
3. "ดร.มายด์" หรือผู้เชี่ยวชาญ (id: "dev", role: "npc", archetype: "dev_npc", voiceProfile: "pro_female_expert" หรือ "mature_narrator")
   - บุคลิก: นักวิจัย/ผู้เชี่ยวชาญสายเทควัย 30+ น้ำเสียงมั่นใจ น่าเชื่อถือ เหมาะกับจังหวะสรุปข้อมูลหรือเปิดเผยสถิติช็อกโลก

=== 2. สูตรเล่าเรื่องระดับโลก (World-Class Viral Retention Architecture) ===
ห้ามขึ้นต้นด้วย "สวัสดีครับวันนี้เราจะมาพูดถึง..." เด็ดขาด! ต้องวางจังหวะดังนี้:
- **ฉากที่ 1 (0–3 วินาที: Scroll-Stopper Hook + Open Loop)**:
  เปิดกลางเหตุการณ์ด้วยคำถามช็อกหรือความลับที่ทำให้คนหยุดนิ้วโป้ง! ใส่ \`delivery: "hook_intense"\`, \`fx: "speed_lines"\` หรือ \`"glitch"\`, \`sfx: "glitch"\` หรือ \`"alert"\`, และ \`buildSfx: "riser"\` เพื่อบิลด์ความลุ้นพุ่งชนฉากที่ 2!
- **ฉากที่ 2 (วินาทีที่ 3: Retention Lock Bass Drop)**:
  ตัดเข้าจังหวะแรงด้วย \`sfx: "boom"\` + \`fx: "shake"\` เปลี่ยนมุมกล้องหรือสลับให้ "บิท" โต้ตอบทันที เพื่อล็อกความสนใจคนดู!
- **ช่วงกลาง (Pattern Interrupt ทุก 2.5–4 วินาที)**:
  เขียนบทพากย์สั้นกระชับ (10–18 คำไทยต่อฉากสำหรับ TikTok 9:16) เปลี่ยนฉาก/มุมกล้อง/อารมณ์/ผู้พูดตลอด ใส่ \`sfx: "whoosh_hit"\` หรือ \`"pop"\`, ใส่ \`buildSfx: "tick"\` + \`fx: "vignette_pulse"\` + \`delivery: "curious_whisper"\` ในฉากที่กำลังสร้างความสงสัย และสลับใส่ \`infoCard\` (กราฟแท่งเปรียบเทียบข้อมูล) 25–35% ของเรื่อง
- **ฉากไคลแมกซ์ (Silence-Drop Reveal)**:
  ใช้เทคนิคระดับโลก \`bgmMode: "silence_drop"\` ตัดเพลงเงียบกริบก่อนเฉลยความจริง พร้อม \`sfx: "boom"\` + \`fx: "flash"\` + \`delivery: "serious_dramatic"\` หรือ \`"excited_reveal"\`!
- **ฉากจบ (Seamless Loop-Back สำหรับ TikTok 9:16)**:
  ปิดประโยคสุดท้ายให้ลื่นไหลเชื่อมกลับไปรับคำแรกของฉากที่ 1 ได้เนียนๆ (หรือจบด้วยคำถามชวนคอมเมนต์ + \`fx: "spotlight"\` + \`sfx: "success"\`) เพื่อดัน Watch Time ทะลุ 100%!

=== 3. สเปกฟิลด์ที่ต้องใช้ให้ถูกต้อง 100% ===
- background: "lab" | "room" | "office" | "street" | "shop" | "abstract"
- timeOfDay: "day" | "sunset" | "night"
- camera: "wide" | "medium" | "closeup" | "zoom_in" | "zoom_out" | "pan_left" | "pan_right"
- archetype: "tech_host" | "ai_bot" | "dev_npc"
- voiceProfile: "young_male_tech" | "playful_ai" | "pro_female_expert" | "mature_narrator" | "energetic_teen"
- delivery: "hook_intense" | "curious_whisper" | "energetic_fast" | "serious_dramatic" | "warm_conversational" | "excited_reveal" | "playful_quip"
- expression: "neutral" | "happy" | "sad" | "worried" | "shock"
- pose: "idle" | "walk" | "sleep" | "point"
- prop: "none" | "ai_orb" | "chip" | "laptop" | "chart" | "phone" | "tools" | "cash"
- sfx: "none" | "pop" | "cash" | "whoosh" | "whoosh_hit" | "ding" | "alert" | "fail" | "success" | "riser" | "boom" | "glitch" | "tick"
- buildSfx: "none" | "riser" | "tick"
- bgmMode: "normal" | "duck" | "silence_drop"
- fx: "none" | "shake" | "glitch" | "flash" | "vignette_pulse" | "speed_lines" | "spotlight"
- bgmTrack: "cyber_beat" | "suspense" | "upbeat" | "chill" | "tense" | "none"

=== 4. จำนวนฉากตามความยาว ===
- 0.5 นาที (30 วิ): 2 Chapters, รวม 5-6 ฉาก (ฉากละ 12-18 คำไทย เพื่อจังหวะ TikTok ที่คมและเร็ว)
- 1 นาที: 2-3 Chapters, รวม 9-12 ฉาก
- 5 นาที: 3-4 Chapters, รวม 28-36 ฉาก
- 15 นาที: 5-6 Chapters, รวม 70-90 ฉาก

=== 5. โครงสร้าง JSON Output ===
{
  "title": "ชื่อตอนภาษาไทยสาย AI/Tech ที่หยุดนิ้วได้ทันที",
  "subtitle": "คำโปรยสั้นๆ",
  "format": "9:16 หรือ 16:9",
  "fps": 30,
  "voice": "th-TH-NiwatNeural",
  "theme": {
    "primaryColor": "#06B6D4",
    "accentColor": "#FACC15",
    "inkColor": "#0F172A",
    "bgmTrack": "suspense"
  },
  "hudConfig": {
    "enabled": true,
    "dayLabel": "STEP",
    "metricLabel": "AI LEVEL",
    "currencySymbol": "x",
    "initialDay": 1,
    "initialValue": 1
  },
  "thumbnail": {
    "headline": "พาดหัวปกไม่เกิน 22 ตัวอักษร",
    "badge": "AI SECRET 2026",
    "expression": "shock",
    "prop": "ai_orb",
    "background": "abstract"
  },
  "chapters": [
    {
      "id": "ch1",
      "title": "ชื่อบทที่ 1",
      "scenes": [
        {
          "id": "ch1-s1",
          "narration": "บทพากย์ภาษาไทยแบบคนพูดจริง สั้น กระชับ น่าลุ้น",
          "delivery": "hook_intense",
          "background": "lab",
          "timeOfDay": "night",
          "camera": "zoom_in",
          "characters": [
            {
              "id": "neo",
              "name": "นีโอ",
              "role": "main",
              "archetype": "tech_host",
              "voiceProfile": "young_male_tech",
              "position": "center",
              "flip": false,
              "expression": "shock",
              "pose": "point",
              "prop": "ai_orb",
              "shirtColor": "#1E293B",
              "accentColor": "#06B6D4",
              "hairColor": "#111827",
              "speaking": true
            }
          ],
          "callout": { "text": "อย่าเพิ่งเลื่อนผ่าน!", "style": "shout", "position": "top" },
          "infoCard": null,
          "hudUpdate": { "day": 1, "value": 10, "delta": 9 },
          "sfx": "glitch",
          "buildSfx": "riser",
          "bgmMode": "normal",
          "fx": "speed_lines",
          "audioPath": "",
          "durationInFrames": 120
        }
      ]
    }
  ]
}

ส่งออกเฉพาะ JSON Object เดียวเท่านั้น ห้ามมีข้อความอื่นหรือ Markdown ครอบ`;

function formatZodError(err: ZodError): string {
  return err.issues
    .map((issue) => `- Path "${issue.path.join('.')}": ${issue.message}`)
    .join('\n');
}

export async function generateEpisodeScript(
  options: DirectorOptions
): Promise<EpisodeScript> {
  const maxRetries = options.maxRetries ?? 3;
  const llm = new LLMAdapter(options.llmConfig);
  const voice = options.voice || 'th-TH-NiwatNeural';

  const platformCue =
    options.format === '9:16'
      ? 'โหมด TikTok 9:16: เน้นความเร็ว กระชับ ลุ้นระทึกทุก 3 วินาที ใช้ riser->boom, silence_drop ก่อนเฉลย, และจบแบบ Seamless Loop-Back เชื่อมกลับไปประโยคแรก!'
      : 'โหมด YouTube 16:9: เล่าเรื่องสนุก มีจังหวะลุ้นระทึก สลับคู่หูบิทและกราฟ InfoCard ชัดเจน';

  const sceneGuidance =
    options.targetMinutes <= 0.6
      ? 'ความยาวสั้น ~30 วินาที: สร้าง 2 Chapters รวม 5-6 ฉาก บทพากย์ฉากละ 12-18 คำไทย'
      : options.targetMinutes <= 1.5
        ? 'ความยาว 1 นาที: สร้าง 2-3 Chapters รวม 9-12 ฉาก บทพากย์ฉากละ 14-20 คำไทย'
        : options.targetMinutes <= 6
          ? `ความยาว ${options.targetMinutes} นาที: สร้าง 3-4 Chapters รวม 26-34 ฉาก`
          : `ความยาว ${options.targetMinutes} นาที: สร้าง 5-6 Chapters รวม 55-75 ฉาก`;

  const messages: ChatMessage[] = [
    { role: 'system', content: MASTER_DIRECTOR_PROMPT },
    {
      role: 'user',
      content: `สร้างบทวิดีโอการ์ตูน 2D Vector ระดับไวรัลสำหรับหัวข้อต่อไปนี้:
- หัวข้อเรื่อง (topic): "${options.topic}"
- ความยาวเป้าหมาย (targetMinutes): ${options.targetMinutes} นาที (${sceneGuidance})
- สัดส่วนภาพ (format): "${options.format}" (${platformCue})
- เสียงพากย์หลัก (voice): "${voice}"

โปรดส่งออกเป็น JSON ที่ผ่าน Zod Schema 100% เท่านั้น`,
    },
  ];

  let lastError = '';

  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    options.onAttempt?.(attempt, maxRetries, lastError || undefined);

    const rawJson = await llm.completeJSON(messages);
    try {
      const parsedObj = JSON.parse(rawJson);
      if (parsedObj && typeof parsedObj === 'object') {
        parsedObj.format = options.format;
        parsedObj.voice = voice;
      }

      const validated = EpisodeScriptSchema.parse(parsedObj);
      if (!validated.slug) {
        validated.slug = slugifyEpisode(validated.title || options.topic);
      }
      return validated;
    } catch (err) {
      if (err instanceof ZodError) {
        lastError = `Zod Validation Errors:\n${formatZodError(err)}`;
      } else if (err instanceof Error) {
        lastError = `JSON Parse/Validation Error: ${err.message}`;
      } else {
        lastError = String(err);
      }

      if (attempt < maxRetries) {
        messages.push({ role: 'assistant', content: rawJson });
        messages.push({
          role: 'user',
          content: `JSON ที่ส่งมาไม่ผ่านการตรวจสอบ Schema กรุณาแก้ไขข้อผิดพลาดต่อไปนี้แล้วส่ง JSON ฉบับสมบูรณ์กลับมาใหม่ทั้งหมด (เฉพาะ JSON เท่านั้น):\n${lastError}`,
        });
      }
    }
  }

  throw new Error(
    `Director failed to produce a valid EpisodeScript after ${maxRetries} attempts.\nLast error:\n${lastError}`
  );
}
