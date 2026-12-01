import { z } from 'zod';
import { LLMAdapter, type ChatMessage, type LLMConfig } from '../connectors/llm';
import {
  CinemaActorSchema,
  CinemaBgmTrackSchema,
  CinemaProjectSchema,
  CinemaSettingSchema,
  CinemaShotSchema,
  ColorGradePresetSchema,
  type CameraMove,
  type CinemaProject,
  type CinemaShot,
  type ContinuityReport,
  type Layout16x9,
  type Layout9x16,
} from '../shared/cinema-schema';
import {
  buildSeriesContextPrompt,
  getNextEpisodeNumber,
  loadSeriesBible,
} from './series-manager';

/**
 * Engine 1 — Multi-Agent Cinema Director Crew
 * --------------------------------------------------------------------
 * Agent 1: Screenwriter        -> 3-Act dramatic beat sheet (60–90s TikTok / Short Film)
 * Agent 2: Cinematographer     -> Strict Zod-validated CinemaShot[] with Dual 9:16 + 16:9 framing
 * Agent 3: Continuity Reviewer -> Deterministic + Creative Audit for non-repetitive shots & rising tension curve
 */

const BeatSchema = z.object({
  beatId: z.string(),
  actNumber: z.union([z.literal(1), z.literal(2), z.literal(3)]),
  targetTension: z.number().min(0).max(10),
  speakerActorId: z.string(),
  secondaryActorId: z.string().optional(),
  setting: CinemaSettingSchema.default('war_room'),
  actionSummary: z.string(),
  dialogueTh: z.string().optional(),
  voiceEmotionTag: z.enum(['whisper', 'calm', 'tense', 'shouting']).default('calm'),
  hudNote: z.string().optional(),
});

const ScreenplayOutputSchema = z.object({
  title: z.string().min(1),
  subtitle: z.string().default(''),
  bgmMode: z.enum(['dynamic_3act', 'single_track']).default('dynamic_3act'),
  bgmTrack: CinemaBgmTrackSchema.default('cinema_thriller'),
  episodeSummary: z.string().optional(),
  cliffhanger: z.string().optional(),
  openPlotThreads: z.array(z.string()).default([]),
  resolvedPlotThreads: z.array(z.string()).default([]),
  thumbnail: z.object({
    headline: z.string().min(1),
    badge: z.string().default('CINEMA SHORT'),
    colorGradePreset: ColorGradePresetSchema.default('cyber_teal_orange'),
    heroActorId: z.string().optional(),
    setting: CinemaSettingSchema.default('cyber_alley'),
  }),
  actors: z.array(CinemaActorSchema).min(1).max(4),
  beats: z.array(BeatSchema).min(5).max(20),
});

type ScreenplayOutput = z.infer<typeof ScreenplayOutputSchema>;

const ShotListOutputSchema = z.object({
  shots: z.array(CinemaShotSchema).min(5).max(24),
});

export interface MultiAgentDirectorOptions {
  concept: string;
  seriesId?: string;
  episodeNumber?: number;
  targetSeconds?: number;
  fps?: number;
  voice?: string;
  llm?: Partial<LLMConfig>;
  onAgentProgress?: (agent: 'screenwriter' | 'cinematographer' | 'reviewer', message: string) => void;
}

function extractJsonObject(raw: string): unknown {
  const trimmed = raw.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1].trim() : trimmed;
  const firstBrace = candidate.indexOf('{');
  const lastBrace = candidate.lastIndexOf('}');
  if (firstBrace === -1 || lastBrace === -1 || lastBrace <= firstBrace) {
    throw new Error('Model response did not contain a valid JSON object.');
  }
  return JSON.parse(candidate.slice(firstBrace, lastBrace + 1));
}

async function runWithZodRetry<T>(
  adapter: LLMAdapter,
  messages: ChatMessage[],
  schema: z.ZodType<T, z.ZodTypeDef, unknown>,
  label: string,
  maxAttempts = 3
): Promise<T> {
  const history: ChatMessage[] = [...messages];
  let lastErr = '';

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    const raw = await adapter.completeJSON(history);
    try {
      const parsed = extractJsonObject(raw);
      return schema.parse(parsed);
    } catch (err) {
      lastErr = err instanceof Error ? err.message : String(err);
      history.push({ role: 'assistant', content: raw.slice(0, 3500) });
      history.push({
        role: 'user',
        content:
          `JSON ของคุณไม่ผ่าน Zod validation (${label}, รอบที่ ${attempt}):\n${lastErr}\n` +
          `กรุณาแก้ให้ตรง schema เป๊ะๆ และส่งกลับมาเป็น JSON object ล้วนเท่านั้น ห้ามมีข้อความอื่นนอก JSON`,
      });
    }
  }

  throw new Error(`${label} failed after ${maxAttempts} attempts: ${lastErr}`);
}

const SCREENWRITER_SYSTEM_PROMPT = `คุณคือ "Agent 1 — หัวหน้านักเขียนบทภาพยนตร์สั้นระดับ Netflix & A24" ของ AutoCartoon 2D Cinema Engine
หน้าที่ของคุณคือรับพล็อตเรื่อง แล้วแตกเป็น "บทภาพยนตร์ 3 องก์ (3-Act Structure)" ความยาวกระชับระดับ TikTok / Short Film (60–90 วินาที หรือตามความยาวที่กำหนด)

กฎเหล็กของบทระดับโลก:
1. องก์ที่ 1 (Act 1 — Hook & Setup, 2–3 บีต): เปิดเรื่องด้วยความสงสัยหรือภัยคุกคามทันทีใน 3 วินาทีแรก! ระดับความตึงเครียดเริ่มที่ 3–5
2. องก์ที่ 2 (Act 2 — Escalation & Twist, 3–5 บีต): ขัดแย้งทวีคูณ เผชิญหน้า หรือเปิดเผยความจริงช็อก! ระดับความตึงเครียดไต่ขึ้น 5.5–8.5
3. องก์ที่ 3 (Act 3 — Peak Climax & Lingering Ending, 2–4 บีต): จุดพีคสุดขีด (tension 9–10) ตามด้วยช็อตปิดที่ตราตรึงหรือทิ้งคำถามให้คนอยากดูซ้ำ!
4. บทพูดภาษาไทย (dialogueTh):
   - ต้องเป็น **ภาษาพูดของคนจริง** สั้น กระชับ แทงใจดำ ช็อตละ 1–2 ประโยค (10–24 คำไทย) ไม่เยิ่นเย้อเหมือนอ่านรายงาน!
   - สามารถมีช็อตเงียบ (ไม่ใส่ dialogueTh) ได้ 1–2 ช็อตเพื่อสร้างบรรยากาศลุ้นระทึก
   - ตัวละคร 2–3 ตัวที่มีมิติต่างกันชัด (เช่น พระเอกสายสืบ/วิศวกร กับ AI ลึกลับ หรือคู่ปรับ)
5. เลือก \`setting\` จาก enum เท่านั้น: "cyber_alley" | "war_room" | "rooftop_rain" | "server_vault" | "sunset_bridge" | "void_interrogation"
6. เลือก \`archetype\` ของตัวละครจาก enum เท่านั้น: "cyber_agent" | "tech_founder" | "rogue_ai" | "detective"
7. เลือก \`voiceProfile\` จาก enum: "young_male_tech" | "pro_female_expert" | "playful_ai" | "mature_narrator" | "energetic_teen" | "doc_narrator"
8. เลือก \`bgmTrack\` จาก enum: "cinema_thriller" | "suspense" | "cyber_beat" | "doc_piano" | "tense" | "chill"
9. เลือก \`voiceEmotionTag\` จาก enum: "whisper" | "calm" | "tense" | "shouting"

ส่งออกเป็น JSON object ตามโครงสร้างนี้เท่านั้น:
{
  "title": "ชื่อเรื่องภาษาไทยดึงดูด",
  "subtitle": "คำโปรยสั้นๆ",
  "bgmTrack": "cinema_thriller",
  "thumbnail": {
    "headline": "พาดหัวปก 3-5 คำชวนคลิก",
    "badge": "CINEMA SHORT",
    "colorGradePreset": "cyber_teal_orange",
    "heroActorId": "id ของตัวเอก",
    "setting": "cyber_alley"
  },
  "actors": [
    {
      "id": "kane",
      "name": "เคน",
      "role": "protagonist",
      "archetype": "cyber_agent",
      "voiceProfile": "young_male_tech",
      "primaryColor": "#0F172A",
      "accentColor": "#06B6D4",
      "hairColor": "#111827",
      "skinTone": "#F2C6A0"
    }
  ],
  "beats": [
    {
      "beatId": "b01",
      "actNumber": 1,
      "targetTension": 4,
      "speakerActorId": "kane",
      "secondaryActorId": "aria",
      "setting": "server_vault",
      "actionSummary": "เคนจ้องจอเซิร์ฟเวอร์ที่รหัสผ่านกำลังถูกปลดล็อกเอง",
      "dialogueTh": "ระบบนี้ถูกตัดเน็ตไปแล้ว... แล้วใครกำลังพิมพ์คำสั่งอยู่?",
      "voiceEmotionTag": "whisper",
      "hudNote": "VAULT 07 // 03:14 AM"
    }
  ]
}`;

const CINEMATOGRAPHER_SYSTEM_PROMPT = `คุณคือ "Agent 2 — ผู้กำกับภาพและลำดับช็อต (Director of Photography & Blocking)" ระดับฮอลลีวูด
คุณจะได้รับบท 3 องก์จาก Agent 1 และต้องแปลงทุกบีตให้เป็นรายการ \`shots\` ที่ผ่านสคีมา \`CinemaShotSchema\` อย่างเคร่งครัด 100%

หลักการกำกับภาพ 2 สัดส่วน (Dual-Aspect 9:16 TikTok + 16:9 Cinema):
1. ห้ามใช้มุมกล้อง (\`cameraMove\`, \`layout9x16\`, \`layout16x9\`) ซ้ำติดกัน 2 ช็อต! ต้องสลับจังหวะ Wide -> Over-the-Shoulder -> Extreme Closeup -> Whip Pan เหมือนงานตัดต่อหนังโรง
2. เมื่อมีตัวละคร 2 คนในฉากปะทะ ให้ใช้ \`layout9x16: "split_duel"\` คู่กับ \`layout16x9: "over_the_shoulder"\` และใส่ \`secondaryActorId\` ให้ครบ!
3. กฎ Motion Blur ระดับโปรดักชัน:
   - ช็อต \`static_hold\`: ตั้ง \`motionBlurSamples: 0\` เสมอ!
   - ช็อต \`whip_pan\`: ตั้ง \`motionBlurSamples: 10\` ถึง \`14\`
   - ช็อต \`slow_push_in\` หรือ \`pull_back_reveal\` ที่ tension >= 7.5: ตั้ง \`motionBlurSamples: 8\`
   - ช็อตช้าทั่วไป (tension < 7.5): ตั้ง \`motionBlurSamples: 0\`
4. การควบคุมสีและแสง (\`lighting\`):
   - Act 1 ลึกลับ/ไซเบอร์: \`cyber_teal_orange\` หรือ \`cold_thriller\`
   - Act 2–3 พีค/อันตราย/แจ้งเตือน: \`crimson_alert\` พร้อม \`rimLightIntensity: 0.85–1.0\` และ \`dutchAngleDeg\` เอียง -8 ถึง +10 องศา!
   - ช็อตคลี่คลาย/ความหวัง: \`warm_hope\`
5. การแสดงและจังหวะหายใจ (\`performance\`):
   - \`prePauseSec\`: 0.25–0.7 วินาที (ช็อตเปิด/ช็อกให้หยุดหายใจก่อนพูด 0.5–0.8s)
   - \`postHoldSec\`: 0.45–1.4 วินาที (ช็อตพีคหรือช็อตปิดให้ค้างอารมณ์ 1.0–1.5s)
   - \`eyeDartTarget\`: สลับสายตาระหว่าง "camera", "left", "right", "up_threat" ให้ตัวละครดูมีชีวิตและมีไหวพริบ
6. เอฟเฟกต์เสียงและการตัดต่อเสียงระดับฮอลลีวูด (\`audio\`):
   - \`sfxStinger\`: วางจังหวะ (ประมาณ 45–65% ของช็อต): "sub_drop", "riser_whoosh", "heartbeat", "glitch_hit"
   - \`transition\`: ใช้ \`{ "type": "j_cut", "overlapSec": 0.3 }\` กับช็อตโต้ตอบ/ปะทะหลังช็อตแรก (ให้เสียงพูดนำก่อนภาพตัด 0.25–0.38 วินาที เหมือนหนังฮอลลีวูด!) และใช้ \`{ "type": "l_cut", "overlapSec": 0.35 }\` กับช็อตรีแอคชันหรือช็อตสรุปอารมณ์!
   - \`hardSilenceDropSec\`: ตั้งค่า \`0.8\` วินาที 1 ครั้งที่ช็อตเฉลยปมหรือช็อตพีคสุดขององก์ 3 (ระบบจะตัดดนตรีเงียบสนิท 0.8 วินาทีก่อนประโยคช็อก!)
   - \`bgmIntensity\`: ใช้ \`"auto"\` (ระบบ Dynamic 3-Act Stems จะเปลี่ยนดนตรีตามองก์ 1 → 2 → 3 อัตโนมัติ!)

ส่งออกเป็น JSON object รูปแบบ \`{ "shots": [ ... ] }\` ที่มีทุกฟิลด์ตาม CinemaShotSchema เป๊ะๆ ห้ามตกหล่นแม้แต่ฟิลด์เดียว:
- shotId (string เช่น "s01", "s02")
- actNumber (1 | 2 | 3)
- emotionalTension (number 0..10)
- framing: { layout9x16, layout16x9, cameraMove, dutchAngleDeg (-15..15), motionBlurSamples (0..16 int) }
- lighting: { colorGradePreset, rimLightIntensity (0..1), vignetteStrength (0..1) }
- performance: { actorId, secondaryActorId?, rigState, eyeDartTarget, prePauseSec (0..3), postHoldSec (0..4) }
- audio: { dialogueTh?, voiceEmotionTag, sfxStinger, transition: { type, overlapSec }, bgmIntensity, hardSilenceDropSec }
- setting, hudNote?`;

/**
 * Agent 3 — Continuity & Tension Reviewer (Programmatic Guardrails + Arc Verification)
 * Audits every shot transition deterministically so the final timeline ALWAYS passes
 * cinema grammar: non-repetitive framing, rising tension climax in Act 3, smart Motion Blur gating,
 * and valid actor references.
 */
export function auditAndRefineCinemaContinuity(
  project: CinemaProject
): { project: CinemaProject; report: ContinuityReport } {
  const cloned: CinemaProject = structuredClone(project);
  const fixes: string[] = [];
  const actorIds = new Set(cloned.actors.map((a) => a.id));
  const primaryActorId = cloned.actors[0].id;
  const fallbackSecondActorId = cloned.actors[1]?.id;

  const altMoves: CameraMove[] = [
    'slow_push_in',
    'pull_back_reveal',
    'whip_pan',
    'static_hold',
  ];
  const alt9x16: Layout9x16[] = [
    'full_vertical_scale',
    'extreme_closeup',
    'split_duel',
  ];
  const alt16x9: Layout16x9[] = [
    'wide_establishing',
    'extreme_closeup',
    'over_the_shoulder',
  ];

  // 1. Validate actor IDs & normalize motion blur gating
  for (let i = 0; i < cloned.shots.length; i++) {
    const shot = cloned.shots[i];
    if (!actorIds.has(shot.performance.actorId)) {
      fixes.push(`Shot ${shot.shotId}: invalid actorId "${shot.performance.actorId}" -> mapped to "${primaryActorId}"`);
      shot.performance.actorId = primaryActorId;
    }

    const needsSecondActor =
      shot.framing.layout9x16 === 'split_duel' ||
      shot.framing.layout16x9 === 'over_the_shoulder';

    if (needsSecondActor && (!shot.performance.secondaryActorId || !actorIds.has(shot.performance.secondaryActorId))) {
      const other = cloned.actors.find((a) => a.id !== shot.performance.actorId)?.id || fallbackSecondActorId;
      if (other) {
        shot.performance.secondaryActorId = other;
      } else {
        // Single-character project: avoid empty split_duel
        shot.framing.layout9x16 = 'extreme_closeup';
        shot.framing.layout16x9 = 'extreme_closeup';
        fixes.push(`Shot ${shot.shotId}: switched duel/OTS layout to extreme_closeup (single actor cast)`);
      }
    }

    // 2. Break repetitive camera grammar across consecutive shots
    if (i > 0) {
      const prev = cloned.shots[i - 1];
      if (
        prev.framing.cameraMove === shot.framing.cameraMove &&
        prev.framing.layout9x16 === shot.framing.layout9x16
      ) {
        const nextMove =
          altMoves.find((m) => m !== prev.framing.cameraMove) || 'slow_push_in';
        const next9 =
          alt9x16.find(
            (l) =>
              l !== prev.framing.layout9x16 &&
              (l !== 'split_duel' || Boolean(shot.performance.secondaryActorId))
          ) || 'full_vertical_scale';
        shot.framing.cameraMove = nextMove;
        shot.framing.layout9x16 = next9;
        fixes.push(
          `Shot ${shot.shotId}: broke repeated cameraMove/layout9x16 -> ${nextMove} + ${next9}`
        );
      }

      if (prev.framing.layout16x9 === shot.framing.layout16x9 && i >= 2 && cloned.shots[i - 2].framing.layout16x9 === shot.framing.layout16x9) {
        const next16 =
          alt16x9.find(
            (l) =>
              l !== prev.framing.layout16x9 &&
              (l !== 'over_the_shoulder' || Boolean(shot.performance.secondaryActorId))
          ) || 'wide_establishing';
        shot.framing.layout16x9 = next16;
        fixes.push(`Shot ${shot.shotId}: broke 3x repeated layout16x9 -> ${next16}`);
      }
    }

    // 3. Enforce production conditional Motion Blur policy
    if (shot.framing.cameraMove === 'static_hold' && shot.framing.motionBlurSamples > 0) {
      shot.framing.motionBlurSamples = 0;
      fixes.push(`Shot ${shot.shotId}: disabled Motion Blur on static_hold for fast render`);
    } else if (shot.framing.cameraMove === 'whip_pan' && shot.framing.motionBlurSamples < 8) {
      shot.framing.motionBlurSamples = 10;
      fixes.push(`Shot ${shot.shotId}: boosted Motion Blur samples to 10 on whip_pan`);
    }
  }

  // 4. Verify Act 3 Tension Arc rises higher than Act 1 average & ensure climax Hard Silence Drop + J-Cut pacing
  const act1Shots = cloned.shots.filter((s) => s.actNumber === 1);
  const act3Shots = cloned.shots.filter((s) => s.actNumber === 3);
  if (act1Shots.length > 0 && act3Shots.length > 0) {
    const act1Avg =
      act1Shots.reduce((acc, s) => acc + s.emotionalTension, 0) / act1Shots.length;
    const act3Peak = Math.max(...act3Shots.map((s) => s.emotionalTension));
    if (act3Peak <= act1Avg + 1.0) {
      const climaxIdx = act3Shots.length > 1 ? act3Shots.length - 2 : 0;
      const climaxShot = act3Shots[climaxIdx];
      climaxShot.emotionalTension = Math.min(10, Math.max(9, Math.round((act1Avg + 3.5) * 10) / 10));
      climaxShot.lighting.rimLightIntensity = Math.max(0.85, climaxShot.lighting.rimLightIntensity);
      fixes.push(
        `Shot ${climaxShot.shotId}: lifted Act 3 climax tension to ${climaxShot.emotionalTension}/10 for stronger dramatic arc`
      );
    }

    // Ensure at least one Hollywood 0.8s Hard Silence Drop before Act 3 peak line
    const hasSilenceDrop = cloned.shots.some(
      (s) => (s.audio.hardSilenceDropSec ?? 0) >= 0.4 || s.audio.bgmIntensity === 'silence_drop'
    );
    if (!hasSilenceDrop && act3Shots.length > 0) {
      const peakShot = act3Shots.reduce((best, s) =>
        s.emotionalTension >= best.emotionalTension ? s : best
      );
      peakShot.audio.hardSilenceDropSec = 0.8;
      fixes.push(`Shot ${peakShot.shotId}: added 0.8s Hard Silence Drop before Act 3 climax revelation`);
    }
  }

  // Ensure smooth Hollywood J-Cut pacing on multi-shot edits if all cuts were flat hard cuts
  if (cloned.shots.length >= 3) {
    const hasOverlapCut = cloned.shots.some(
      (s) => s.audio.transition?.type === 'j_cut' || s.audio.transition?.type === 'l_cut'
    );
    if (!hasOverlapCut) {
      for (let i = 1; i < cloned.shots.length - 1; i++) {
        const s = cloned.shots[i];
        if ((s.audio.hardSilenceDropSec ?? 0) <= 0 && s.audio.dialogueTh?.trim()) {
          s.audio.transition = { type: 'j_cut', overlapSec: 0.3 };
          fixes.push(`Shot ${s.shotId}: upgraded flat hard cut -> Hollywood J-Cut (0.3s audio lead)`);
          break;
        }
      }
    }
  }

  const tensionCurve = cloned.shots.map((s) => Number(s.emotionalTension.toFixed(1)));
  const report: ContinuityReport = {
    passed: true,
    fixesApplied: fixes,
    tensionCurve,
    reviewerNotes:
      fixes.length === 0
        ? 'ผ่านมาตรฐานความต่อเนื่อง 100% — มุมกล้องไม่ซ้ำ กราฟความตึงเครียดไต่ระดับสู่จุดพีคในองก์ 3'
        : `ตรวจสอบและปรับจูนอัตโนมัติ ${fixes.length} จุด เพื่อให้มุมกล้องลื่นไหลและประหยัดเวลาเรนเดอร์ Motion Blur`,
  };
  cloned.continuityReport = report;
  return { project: cloned, report };
}

/**
 * Full 3-Agent Cinema Director Pipeline:
 * 1) Screenwriter Agent -> 3-Act dramatic script + cast
 * 2) Cinematographer Agent -> Strict CinemaShotSchema timeline
 * 3) Continuity & Tension Reviewer -> Deterministic + arc polish
 */
export async function generateCinemaProjectWithAgents(
  options: MultiAgentDirectorOptions
): Promise<CinemaProject> {
  const adapter = new LLMAdapter(options.llm);
  const targetSeconds = Math.max(25, Math.min(120, options.targetSeconds ?? 65));
  const targetShots = Math.max(6, Math.min(16, Math.round(targetSeconds / 6.5)));

  // Load Series Bible memory when generating a serialized episode (EP.1 -> EP.2 -> EP.3)
  const seriesBible = options.seriesId ? loadSeriesBible(options.seriesId) : null;
  const resolvedEpisodeNum = seriesBible
    ? (options.episodeNumber ?? getNextEpisodeNumber(seriesBible))
    : options.episodeNumber;
  const fps = options.fps ?? seriesBible?.defaultFps ?? 24;
  const seriesPromptBlock = seriesBible
    ? `\n\n${buildSeriesContextPrompt(seriesBible, resolvedEpisodeNum)}`
    : '';

  // --- AGENT 1: SCREENWRITER ---
  options.onAgentProgress?.(
    'screenwriter',
    seriesBible
      ? `Agent 1 (Screenwriter): กำลังเขียน ${seriesBible.seriesTitle} EP.${resolvedEpisodeNum} ต่อจาก Series Bible (~${targetSeconds}s)...`
      : `Agent 1 (Screenwriter): กำลังแตกโครงเรื่อง 3 องก์ (~${targetSeconds}s / ${targetShots} ช็อต)...`
  );
  const screenplay: ScreenplayOutput = await runWithZodRetry(
    adapter,
    [
      { role: 'system', content: SCREENWRITER_SYSTEM_PROMPT },
      {
        role: 'user',
        content:
          `พล็อตเรื่อง / หัวข้อ: "${options.concept}"\n` +
          `ความยาวเป้าหมาย: ประมาณ ${targetSeconds} วินาที (จำนวนประมาณ ${targetShots} บีต แบ่งเป็น Act 1 / Act 2 / Act 3 ครบถ้วน)\n` +
          `ออกแบบตัวละคร 2–3 ตัวที่มีบุคลิกตัดกันชัดเจนและสร้างบทพูดภาษาไทยที่เป็นธรรมชาติ น่าติดตามตั้งแต่วินาทีแรก!` +
          seriesPromptBlock,
      },
    ],
    ScreenplayOutputSchema,
    'Agent 1 (Screenwriter)'
  );

  // Preserve locked recurring cast identity (voices, colors, archetypes, Rive assets) from Series Bible!
  const mergedActors = seriesBible
    ? [
        ...seriesBible.recurringActors,
        ...screenplay.actors.filter(
          (a) => !seriesBible.recurringActors.some((ra) => ra.id === a.id)
        ),
      ]
    : screenplay.actors;

  // --- AGENT 2: CINEMATOGRAPHER / SHOT DIRECTOR ---
  options.onAgentProgress?.(
    'cinematographer',
    `Agent 2 (Cinematographer): กำลังกำกับมุมกล้อง Dual 9:16 + 16:9, J-Cut/L-Cut และ Hard Silence Drop ให้ครบ ${screenplay.beats.length} ช็อต...`
  );
  const shotOutput = await runWithZodRetry(
    adapter,
    [
      { role: 'system', content: CINEMATOGRAPHER_SYSTEM_PROMPT },
      {
        role: 'user',
        content:
          `นี่คือ Cast และบท 3 องก์จาก Agent 1 (Screenwriter):\n` +
          `${JSON.stringify({ ...screenplay, actors: mergedActors }, null, 2)}\n\n` +
          `จงแปลงทุก beat เป็นรายการ shots ที่มีจำนวนเท่ากับ beats (${screenplay.beats.length} ช็อต) โดยใช้ actorId จาก actors ที่มีเท่านั้น!`,
      },
    ],
    ShotListOutputSchema,
    'Agent 2 (Cinematographer)'
  );

  const rawProject: CinemaProject = CinemaProjectSchema.parse({
    engine: '2d-cinema-v2',
    title: screenplay.title,
    subtitle:
      screenplay.subtitle ||
      (seriesBible ? `${seriesBible.seriesTitle} • EP.${resolvedEpisodeNum}` : ''),
    fps,
    bgmMode: seriesBible?.defaultBgmMode || screenplay.bgmMode || 'dynamic_3act',
    bgmTrack: seriesBible?.defaultBgmTrack || screenplay.bgmTrack,
    voice: options.voice || seriesBible?.defaultVoice || process.env.TTS_VOICE || 'th-TH-NiwatNeural',
    seriesId: seriesBible?.seriesId,
    episodeNumber: resolvedEpisodeNum,
    episodeSummary: screenplay.episodeSummary,
    cliffhanger: screenplay.cliffhanger,
    openPlotThreads: screenplay.openPlotThreads,
    resolvedPlotThreads: screenplay.resolvedPlotThreads,
    thumbnail: screenplay.thumbnail,
    actors: mergedActors,
    shots: shotOutput.shots,
  });

  // --- AGENT 3: CONTINUITY & TENSION REVIEWER ---
  options.onAgentProgress?.(
    'reviewer',
    `Agent 3 (Continuity Reviewer): กำลังตรวจความต่อเนื่องของมุมกล้อง กราฟความตึงเครียด และ Motion Blur...`
  );
  const { project: reviewedProject, report } = auditAndRefineCinemaContinuity(rawProject);

  options.onAgentProgress?.(
    'reviewer',
    `Agent 3 ตรวจผ่านแล้ว (${report.fixesApplied.length} การปรับจูน | Tension Curve: ${report.tensionCurve.join(' → ')})`
  );

  return reviewedProject;
}
