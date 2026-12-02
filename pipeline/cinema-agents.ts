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
  sceneMode: z
    .enum([
      'establishing',
      'dialogue_staging',
      'two_shot',
      'over_the_shoulder',
      'reaction_closeup',
      'eye_strip_cutin',
      'action_walk',
      'prop_insert',
      'split_comedy',
      'climax_sakuga',
    ])
    .default('dialogue_staging'),
  speakerActorId: z.string(),
  secondaryActorId: z.string().optional(),
  setting: CinemaSettingSchema.default('office_night'),
  actionSummary: z.string(),
  visualStorytellingCue: z.string().optional(),
  dialogueTh: z.string().optional(),
  voiceEmotionTag: z
    .enum(['whisper', 'calm', 'tense', 'shouting', 'sarcastic', 'panicked', 'deadpan'])
    .default('calm'),
  locationSlate: z.string().optional(),
  foleyHint: z.string().optional(),
});

const ScreenplayOutputSchema = z.object({
  title: z.string().min(1),
  subtitle: z.string().default(''),
  genre: z
    .enum(['thriller', 'satire_comedy', 'slice_of_life', 'romance', 'anime_action'])
    .default('satire_comedy'),
  bgmMode: z.enum(['dynamic_3act', 'single_track', 'earshot_adaptive']).default('earshot_adaptive'),
  bgmTrack: CinemaBgmTrackSchema.default('upbeat'),
  episodeSummary: z.string().optional(),
  cliffhanger: z.string().optional(),
  openPlotThreads: z.array(z.string()).default([]),
  resolvedPlotThreads: z.array(z.string()).default([]),
  thumbnail: z.object({
    headline: z.string().min(1),
    badge: z.string().default('2D SHORT DRAMA'),
    colorGradePreset: ColorGradePresetSchema.default('pop_satire'),
    heroActorId: z.string().optional(),
    setting: CinemaSettingSchema.default('office_night'),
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

const SCREENWRITER_SYSTEM_PROMPT = `คุณคือ "Agent 1 — หัวหน้านักเขียนบทละครสั้นอนิเมชั่น 2D ระดับไวรัล (Show, Don't Tell)" ของ AutoCartoon v4 2D Short Drama Engine
หน้าที่ของคุณคือรับพล็อตเรื่อง แล้วออกแบบเป็น "บทละครสั้น 2D ที่มีฉาก มีจังหวะเล่าเรื่อง มีภาพแทนคำพูด และน่าติดตามเหมือนหนังสั้น/อนิเมะสั้น" ความยาว 45–90 วินาที

กฎเหล็กการเล่าเรื่องแบบละครสั้น 2D (ห้ามทำแค่ตัวละครยืนพูดเรียงกัน!):
1. **เปิดเรื่องด้วยฉากบรรยายหรือ Prop Hook ภายใน 2.5 วินาทีแรก!** เช่น ช็อต Establishing ฉากออฟฟิศตอนดึกฝนตก + นาฬิกาเดิน หรือ Insert จอมือถือแชทเด้ง แล้วค่อยเข้าสู่ตัวละคร
2. **ผสมผสานจังหวะ Show, Don't Tell ใน \`sceneMode\`**:
   - \`establishing\`: ช็อตเปิดบรรยายสถานที่/เวลา/บรรยากาศ (อาจไร้บทพูดหรือพูดสั้นๆ คลอเสียงบรรยากาศ)
   - \`prop_insert\`: คัตซีนอนิเมชั่นของสิ่งของเล่าเรื่องแทนคำพูด (แชทมือถือ, นาฬิกา, จอแล็ปท็อป, ยอดเงินในบัญชี, คัตอินดวงตา) — ต้องมีอย่างน้อย 1–2 ช็อตต่อตอน!
   - \`action_walk\`: ตัวละครเดินเข้าเฟรม หันขวับ หรือทำท่าทางชัดเจน
   - \`two_shot\` / \`over_the_shoulder\` / \`split_comedy\`: จัดวางตัวละคร 2 คนโต้ตอบกันในฉากจริง มีทั้งคนพูดและคนฟังที่ออกสีหน้า!
   - \`reaction_closeup\` / \`eye_strip_cutin\`: ตัดมารับสีหน้าช็อค/อึ้ง/เหนื่อยใจของอีกฝ่าย
   - \`climax_sakuga\`: จุดพีคหักมุมหรือตบมุกสุดท้ายแบบอนิเมะ!
3. **บทพูดภาษาไทย (\`dialogueTh\`)**:
   - เป็น **ภาษาพูดธรรมชาติของคนไทยจริง** กระชับ คม เจ็บแสบ/ตลก/ลุ้นตามแนวเรื่อง ช็อตละ 1–2 ประโยค (8–22 คำ)
   - มีช็อตไร้บทพูด (\`dialogueTh\` ว่าง) 1–2 ช็อตให้ภาพ + เสียง Foley เล่าเรื่องเอง!
4. เลือก \`setting\` ให้ตรงโลกของเรื่องจาก enum เท่านั้น:
   "office_night" | "meeting_room" | "cafe_rain" | "condo_bedroom" | "bangkok_street" | "corridor_door" | "cyber_alley" | "war_room" | "rooftop_rain" | "server_vault" | "sunset_bridge" | "void_interrogation"
5. เลือก \`archetype\` ของตัวละครจาก enum เท่านั้น:
   "office_worker" | "boss_exec" | "cafe_girl" | "street_youth" | "cyber_agent" | "tech_founder" | "rogue_ai" | "detective"
6. เลือก \`voiceProfile\` จาก enum: "young_male_tech" | "pro_female_expert" | "playful_ai" | "mature_narrator" | "energetic_teen" | "doc_narrator"
7. เลือก \`voiceEmotionTag\` จาก enum: "whisper" | "calm" | "tense" | "shouting" | "sarcastic" | "panicked" | "deadpan"
8. เลือก \`colorGradePreset\` จาก enum: "pop_satire" | "office_fluorescent" | "warm_cafe" | "sunset_nostalgia" | "cyber_teal_orange" | "cold_thriller" | "warm_hope" | "crimson_alert"
9. เลือก \`bgmTrack\` จาก enum: "upbeat" | "chill" | "doc_piano" | "cinema_thriller" | "suspense" | "cyber_beat" | "tense"

ส่งออกเป็น JSON object ล้วนเท่านั้น (ห้ามมีข้อความอื่น):
{
  "title": "ชื่อละครสั้นภาษาไทยชวนหยุดนิ้ว",
  "subtitle": "คำโปรยสั้นๆ",
  "genre": "satire_comedy",
  "bgmMode": "dynamic_3act",
  "bgmTrack": "upbeat",
  "thumbnail": {
    "headline": "พาดหัวปก 3-5 คำชวนคลิก",
    "badge": "2D SHORT DRAMA",
    "colorGradePreset": "pop_satire",
    "heroActorId": "id ตัวเอก",
    "setting": "office_night"
  },
  "actors": [
    {
      "id": "ton",
      "name": "ต้น",
      "role": "protagonist",
      "archetype": "office_worker",
      "voiceProfile": "young_male_tech",
      "primaryColor": "#1E293B",
      "accentColor": "#38BDF8",
      "hairColor": "#0F172A",
      "skinTone": "#F3C8A4"
    }
  ],
  "beats": [
    {
      "beatId": "b01",
      "actNumber": 1,
      "targetTension": 4,
      "sceneMode": "establishing",
      "speakerActorId": "ton",
      "setting": "office_night",
      "actionSummary": "ภาพกว้างออฟฟิศตอน 21:59 น. ฝนตกกระทบกระจก ต้นนั่งฟุบหน้าจอ",
      "visualStorytellingCue": "ซูมช้าๆ เข้าหานาฬิกาและโต๊ะทำงานที่เปิดจอสว่างคนเดียว",
      "locationSlate": "วันศุกร์ 21:59 น. • ออฟฟิศชั้น 18",
      "foleyHint": "quiet office rain on window with ticking mechanical wall clock"
    }
  ]
}`;

const CINEMATOGRAPHER_SYSTEM_PROMPT = `คุณคือ "Agent 2 — ผู้กำกับอนิเมชั่น 2D, Blocking DP และ Sound Designer (Earshot Foley Spotter)" ระดับสตูดิโอ
แปลงทุก beat จาก Agent 1 เป็นรายการ \`shots\` ที่ผ่าน \`CinemaShotSchema\` 100% โดย**ทุกช็อตต้องมีทั้ง \`dramaStage\` (การกำกับฉากและตัวละคร 2D) และ \`soundDesign\` (สเปกเสียงสำหรับ Leonxlnx/earshot)**!

กฎเหล็กการกำกับ \`dramaStage\` (ทำให้เป็นอนิเมชั่น 2D แท้ ไม่ใช่ตัวละครยืนแข็ง):
1. \`animateOnTwos: true\` เพื่อให้จังหวะการแสดงตัวละครคมแบบอนิเมะ 12fps บนกล้อง 24fps
2. \`actorsOnStage\`: จัดวางตัวละครที่อยู่ในฉากจริง (1–2 คน) ด้วย:
   - \`angle\`: "three_quarter_right" | "three_quarter_left" | "front" | "side_left" | "side_right" | "back_silhouette" (ใช้ \`back_silhouette\` + \`depthZ: "foreground"\` สำหรับช็อต Over-the-Shoulder!)
   - \`xStart\` และ \`xEnd\`: ใช้ค่าต่างกันเมื่อตัวละครเดินเข้าเฟรม (\`action: "walk_in"\` เช่น \`xStart: 0.92, xEnd: 0.64\`)
   - \`action\`: "idle" | "walk_in" | "walk_across" | "sit_typing" | "sip_coffee" | "check_phone" | "slam_desk" | "lean_in" | "step_back" | "turn_shock" | "sigh_slump" | "point_accuse" | "clasp_hands"
   - \`expression\` (และ \`expressionAfter\` เพื่อเปลี่ยนสีหน้ากลางช็อต!): "neutral" | "forced_smile" | "smug" | "deadpan" | "sweat_panic" | "shock_wide" | "angry_vein" | "exhausted" | "scheming_glasses" | "heartbreak"
   - \`heldProp\`: "none" | "smartphone" | "coffee_cup" | "laptop" | "document" | "umbrella" | "cash_envelope" | "car_keys"
   - \`animeFx\`: "none" | "sweat_drop" | "anger_vein" | "gloom_lines" | "sparkle_smug" | "shock_bolts" | "glasses_glint" | "soul_leaving"
3. เมื่อ \`sceneMode === "prop_insert"\` หรือ \`"eye_strip_cutin"\` ให้ใส่ \`propInsert\` ที่ครบรายละเอียด:
   - \`type\`: "phone_chat" | "incoming_call" | "wall_clock" | "laptop_slide" | "bank_balance" | "door_creak" | "eye_flash"
   - สำหรับ \`phone_chat\` ให้ใส่ \`sender\`, \`messages: [{ from: "other"|"me", text: "...", time: "22:00", atRatio: 0.15 }]\` เป็นภาษาไทย!
4. ใส่ \`sakugaFx\` ("speed_lines" | "impact_flash_bw" | "dramatic_letterbox_squeeze" | "comic_freeze_tint" | "heartbeat_vignette" | "none") และ \`impactText\` (เช่น "ติ๊ง!!", "ห๊ะ?!", "ตึง!!") ในช็อตพีค/ตบมุก
4.5 **จังหวะตัดต่อไวแบบอนิเมะ/TikTok (\`dramaStage.subBeats[]\`)**: สำหรับช็อตบทพูดที่ยาวกว่า 3 วินาที ให้แทรก \`subBeats\` 1–2 คัตกลางประโยค (โดยเสียงพูดยังไหลต่อเนื่อง!) เช่น:
   - \`cutType: "reaction_cutaway"\` ตัดไปรับหน้าคนฟัง (\`targetActorId\`) กลางประโยคที่ \`atRatio: 0.52\` พร้อม \`overrideExpression\`, \`overrideAnimeFx\` (\`"soul_leaving"\` / \`"sweat_drop"\`) และ \`impactText\`!
   - \`cutType: "camera_punch"\` ซูมกระแทก \`zoomMultiplier: 1.28\` + \`sakugaFx: "speed_lines"\` ตรงคำตบมุก!
   - \`cutType: "prop_flash"\` แฟลชคัตอินพร็อพกลางประโยค!
5. **กฎ Earshot Sound Design (\`soundDesign\`) ทุกช็อต**:
   - \`ambiencePrompt\` + \`ambienceSoundId\`: เสียงบรรยากาศสำหรับ \`earshot\` เช่น \`"rain/window"\`, \`"room_tone/quiet"\`, \`"city/street"\`, \`"cafe/busy"\`, \`"night/crickets"\`
   - \`bgmSoundId\`: เพลงประกอบเครื่องดนตรีจริงจาก Earshot เปลี่ยนตามอารมณ์ฉากได้ เช่น \`"bed/playful"\` (ตลกเสียดสี), \`"bed/warm"\` (อบอุ่น/คลี่คลาย), \`"pad/strings"\` (ดราม่า), \`"drone/dark"\` (ลุ้นระทึกก่อนหักมุม)
   - \`acousticSpace\`: "office_room" | "cafe_warm" | "street_outdoor" | "tunnel_echo" | "phone_speaker" | "inner_monologue" | "studio_clean"
   - \`foleyEvents\`: 1–3 เสียง Foley ซิงก์จังหวะภาพ (คำอธิบายภาษาอังกฤษสั้นชัด + \`soundId\` ถ้าตรง เช่น \`"clock/mechanical"\`, \`"keyboard/mechanical"\`, \`"notify/pair"\`, \`"step/floorboard"\`, \`"step/concrete"\`, \`"gem/sparkle"\`, \`"impact/slam"\`, \`"success/triad"\`, \`"whoosh/fast"\`) พร้อม \`atRatio\` (0..0.95) และ \`fallbackSfx\`
   - ถ้าต้องการฉากวาดอนิเมะ (Hybrid Set) ให้ใส่ \`dramaStage.backgroundPlatePrompt\` เป็นคำอธิบายฉากเปล่า (ห้ามมีคนในฉาก) เพื่อวางตัวละคร 2D ที่ขยับจริงลงไปด้านหน้า!
6. **จังหวะตัดต่อเสียงฮอลลีวูด**:
   - สลับ \`cameraMove\` ไม่ให้ซ้ำติดกัน
   - ใช้ \`j_cut\` (0.25–0.35s) / \`l_cut\` (0.3s) ในช็อตโต้ตอบ และใส่ \`hardSilenceDropSec: 0.8\` 1 ครั้งก่อนประโยคหักมุมหรือตบมุกองก์ 3!
   - ช็อตไร้บทพูดให้ใส่ \`silentDurationSec\` (2.0–3.2 วินาที)

ส่งออกเป็น JSON object รูปแบบ \`{ "shots": [ ... ] }\` ล้วนเท่านั้น ครบทุกฟิลด์ตาม CinemaShotSchema`;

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

    // 3.5 Validate v4 DramaStage actor references & auto-fill missing staging on v4 projects
    if (shot.dramaStage) {
      for (const staged of shot.dramaStage.actorsOnStage) {
        if (!actorIds.has(staged.actorId)) {
          fixes.push(
            `Shot ${shot.shotId}: fixed invalid staged actorId "${staged.actorId}" -> "${shot.performance.actorId}"`
          );
          staged.actorId = shot.performance.actorId;
        }
      }
    } else if (cloned.engine === '2d-drama-v4' && (!shot.visualBeats || shot.visualBeats.length === 0)) {
      shot.dramaStage = {
        sceneMode: shot.performance.secondaryActorId ? 'two_shot' : 'dialogue_staging',
        animateOnTwos: true,
        timeOfDay: 'night',
        weather: shot.setting === 'cafe_rain' || shot.setting === 'office_night' ? 'rain_light' : 'clear',
        transitionIn: 'hard_cut',
        sakugaFx: shot.emotionalTension >= 8.5 ? 'speed_lines' : 'none',
        impactAtRatio: 0.15,
        actorsOnStage: [
          {
            actorId: shot.performance.actorId,
            roleInShot: 'speaker',
            angle: 'three_quarter_right',
            xStart: shot.performance.secondaryActorId ? 0.36 : 0.5,
            yOffset: 0,
            depthZ: 'midground',
            action: 'idle',
            expression: shot.emotionalTension >= 8 ? 'shock_wide' : 'neutral',
            expressionShiftRatio: 0.55,
            heldProp: 'none',
            animeFx: shot.emotionalTension >= 8 ? 'sweat_drop' : 'none',
            scaleMultiplier: 1,
          },
        ],
      };
      fixes.push(`Shot ${shot.shotId}: auto-hydrated v4 Living DramaStage`);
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
    engine: '2d-drama-v4',
    title: screenplay.title,
    subtitle:
      screenplay.subtitle ||
      (seriesBible ? `${seriesBible.seriesTitle} • EP.${resolvedEpisodeNum}` : ''),
    genre: screenplay.genre,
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
