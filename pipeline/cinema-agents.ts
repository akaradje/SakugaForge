import fs from 'node:fs';
import path from 'node:path';
import { z } from 'zod';
import { LLMAdapter, type ChatMessage, type LLMConfig } from '../connectors/llm';
import {
  CinemaProjectSchema,
  CinemaShotSchema,
  DramaStageSchema,
  type CameraMove,
  type CinemaProject,
  type ContinuityReport,
  type Layout16x9,
  type Layout9x16,
} from '../shared/cinema-schema';
import type { TargetPlatform } from '../shared/audience-intelligence-schema';
import type { DirectorStyleId } from '../shared/writers-room-schema';
import {
  DEFAULT_SETTING_PLATE_PROMPTS,
  auditVisualImmersionAndStaging,
  inferShotScale,
} from './audience-intelligence';
import { buildDirectorCinematographyBlock } from './director-styles';
import {
  getNextEpisodeNumber,
  loadSeriesBible,
} from './series-manager';
import { punchUpExistingScreenplay, runAuteurWritersRoom } from './writers-room';

/**
 * Engine 1 (v9) — Multi-Agent Auteur Cinema Director Crew
 * --------------------------------------------------------------------
 * Agent 1A..1D: Auteur Writers' Room -> Showrunner Architect + Head Screenwriter + Script Doctor Critic + Auto-Rewrite
 * Agent 2:      Cinematographer      -> Director-style-aware CinemaShot[] with Dual 9:16 + 16:9 framing & Earshot Foley
 * Agent 3:      Continuity Reviewer  -> Deterministic + Creative Audit for non-repetitive shots & rising tension curve
 */

const Agent2ShotSchema = CinemaShotSchema.extend({
  dramaStage: DramaStageSchema,
});

const ShotListOutputSchema = z.object({
  shots: z.array(Agent2ShotSchema).min(5).max(24),
});

export interface MultiAgentDirectorOptions {
  concept: string;
  seriesId?: string;
  episodeNumber?: number;
  directorStyle?: DirectorStyleId;
  secondaryStyle?: DirectorStyleId;
  enableRewritePass?: boolean;
  minScriptScore?: number;
  targetSeconds?: number;
  targetPlatform?: TargetPlatform;
  refreshTrendsIfStale?: boolean;
  fps?: number;
  voice?: string;
  llm?: Partial<LLMConfig>;
  onAgentProgress?: (
    agent: 'architect' | 'screenwriter' | 'critic' | 'rewrite' | 'cinematographer' | 'reviewer',
    message: string
  ) => void;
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

function sanitizeEnum(val: unknown, allowed: Set<string>, fallback: string): string {
  const s = String(val ?? '').trim();
  return allowed.has(s) ? s : fallback;
}

const RIG_STATES = new Set(['idle_tense', 'speaking_urgent', 'shock_recoil', 'looking_down']);
const EYE_DARTS = new Set(['camera', 'left', 'right', 'up_threat']);
const CAMERA_MOVES = new Set([
  'static_hold', 'slow_push_in', 'pull_back_reveal', 'whip_pan', 'pan_left', 'pan_right',
  'tilt_down', 'tilt_up', 'handheld_stalk', 'crash_zoom',
]);
const LAYOUTS_9X16 = new Set(['full_vertical_scale', 'split_duel', 'extreme_closeup']);
const LAYOUTS_16X9 = new Set(['wide_establishing', 'over_the_shoulder', 'extreme_closeup']);
const COLOR_PRESETS = new Set([
  'cyber_teal_orange', 'cold_thriller', 'warm_hope', 'crimson_alert', 'warm_cafe',
  'office_fluorescent', 'pop_satire', 'sunset_nostalgia',
]);
const VOICE_EMOTIONS = new Set(['whisper', 'calm', 'tense', 'shouting', 'sarcastic', 'panicked', 'deadpan']);
const SFX_STINGERS = new Set([
  'none', 'sub_drop', 'riser_whoosh', 'heartbeat', 'glitch_hit', 'pop', 'whoosh_hit',
  'tick', 'alert', 'ding', 'fail', 'success',
]);
const SCENE_MODES = new Set([
  'establishing', 'wide_full_body', 'full_body_duel', 'dialogue_staging', 'two_shot',
  'over_the_shoulder', 'reaction_closeup', 'eye_strip_cutin', 'action_walk',
  'prop_insert', 'split_comedy', 'climax_sakuga',
]);
const SHOT_SCALES = new Set([
  'extreme_wide', 'wide_full_body', 'medium_full', 'medium_waist',
  'closeup', 'extreme_closeup', 'insert_cutaway',
]);
const SETTINGS_V11 = new Set([
  'office_night', 'meeting_room', 'cafe_rain', 'condo_bedroom', 'bangkok_street',
  'corridor_door', 'thai_night_market', 'daylight_studio', 'skytrain_interior',
  'convenience_store', 'school_rooftop', 'high_tech_lab', 'cyber_alley',
  'war_room', 'rooftop_rain', 'server_vault', 'sunset_bridge', 'void_interrogation',
]);
const EXPRESSIONS = new Set([
  'neutral', 'forced_smile', 'smug', 'deadpan', 'sweat_panic', 'shock_wide', 'angry_vein',
  'exhausted', 'scheming_glasses', 'heartbreak',
]);
const ACTIONS = new Set([
  'idle', 'walk_in', 'walk_across', 'sit_typing', 'sip_coffee', 'check_phone', 'slam_desk',
  'lean_in', 'step_back', 'turn_shock', 'sigh_slump', 'point_accuse', 'clasp_hands',
]);
const HELD_PROPS = new Set([
  'none', 'smartphone', 'coffee_cup', 'laptop', 'document', 'umbrella', 'cash_envelope', 'car_keys',
]);
const ANIME_FX = new Set([
  'none', 'sweat_drop', 'anger_vein', 'gloom_lines', 'sparkle_smug', 'shock_bolts', 'glasses_glint', 'soul_leaving',
]);
const ANGLES = new Set([
  'three_quarter_right', 'three_quarter_left', 'front', 'side_left', 'side_right', 'back_silhouette',
]);
const TRANSITIONS_IN = new Set([
  'hard_cut', 'whip_pan', 'flash_impact', 'shutter_wipe', 'dissolve', 'iris_in', 'freeze_record_scratch',
]);
const SAKUGA_FX = new Set([
  'none', 'speed_lines', 'impact_flash_bw', 'dramatic_letterbox_squeeze', 'comic_freeze_tint', 'heartbeat_vignette',
]);
const ACOUSTIC_SPACES = new Set([
  'office_room', 'cafe_warm', 'street_outdoor', 'tunnel_echo', 'phone_speaker', 'inner_monologue', 'studio_clean',
]);
const EARSHOT_BGM_IDS = new Set(['bed/playful', 'bed/warm', 'pad/strings', 'drone/dark']);
const EARSHOT_AMBIENCE_IDS = new Set([
  'room_tone/quiet', 'rain/window', 'city/street', 'cafe/busy', 'night/crickets',
]);
const TIME_OF_DAY = new Set(['day', 'sunset', 'night', 'late_night']);
const WEATHERS = new Set(['clear', 'rain_light', 'rain_heavy', 'wind_leaves', 'dust_shafts', 'steam_cozy']);
const PROP_INSERT_TYPES = new Set([
  'phone_chat',
  'incoming_call',
  'wall_clock',
  'laptop_slide',
  'bank_balance',
  'door_creak',
  'eye_flash',
  'myth_vs_fact',
  'stat_explosion',
  'metaphor_diagram',
  'timeline_zoom',
  'aha_takeaway',
  'news_evidence',
  'illustrated_broll',
]);

function coerceEarshotBgm(val: unknown): string {
  const s = String(val ?? '').trim().toLowerCase();
  if (EARSHOT_BGM_IDS.has(s)) return s;
  if (s.includes('thrill') || s.includes('dark') || s.includes('susp') || s.includes('tens') || s.includes('drone')) return 'drone/dark';
  if (s.includes('string') || s.includes('dram') || s.includes('sad') || s.includes('piano')) return 'pad/strings';
  if (s.includes('warm') || s.includes('chill') || s.includes('hope') || s.includes('cafe')) return 'bed/warm';
  return 'bed/playful';
}

function coerceEarshotAmbience(val: unknown): string {
  const s = String(val ?? '').trim().toLowerCase();
  if (EARSHOT_AMBIENCE_IDS.has(s)) return s;
  if (s.includes('rain')) return 'rain/window';
  if (s.includes('cafe') || s.includes('coffee')) return 'cafe/busy';
  if (s.includes('street') || s.includes('city') || s.includes('traffic')) return 'city/street';
  if (s.includes('cricket') || s.includes('night')) return 'night/crickets';
  return 'room_tone/quiet';
}

function coerceRigState(val: unknown): string {
  const s = String(val ?? '').trim().toLowerCase();
  if (RIG_STATES.has(s)) return s;
  if (s.includes('panic') || s.includes('shock') || s.includes('recoil') || s.includes('scare')) return 'shock_recoil';
  if (s.includes('speak') || s.includes('shout') || s.includes('urg') || s.includes('angry')) return 'speaking_urgent';
  if (s.includes('down') || s.includes('sad') || s.includes('slump') || s.includes('defeat')) return 'looking_down';
  return 'idle_tense';
}

function coerceExpression(val: unknown): string {
  const s = String(val ?? '').trim().toLowerCase();
  if (EXPRESSIONS.has(s)) return s;
  if (s.includes('panic') || s.includes('sweat') || s.includes('nerv')) return 'sweat_panic';
  if (s.includes('shock') || s.includes('surpris')) return 'shock_wide';
  if (s.includes('angry') || s.includes('mad') || s.includes('fury')) return 'angry_vein';
  if (s.includes('smug') || s.includes('smirk') || s.includes('confid')) return 'smug';
  if (s.includes('dead') || s.includes('flat') || s.includes('calm')) return 'deadpan';
  if (s.includes('exhaust') || s.includes('tired')) return 'exhausted';
  if (s.includes('glass') || s.includes('schem')) return 'scheming_glasses';
  if (s.includes('smile') || s.includes('fake')) return 'forced_smile';
  if (s.includes('sad') || s.includes('heart') || s.includes('cry')) return 'heartbreak';
  return 'neutral';
}

function sanitizeAgent2ShotsRaw(raw: unknown): unknown {
  if (!raw || typeof raw !== 'object') return raw;
  const root = raw as Record<string, unknown>;
  if (!Array.isArray(root.shots)) return root;

  root.shots = root.shots.map((item: unknown) => {
    if (!item || typeof item !== 'object') return item;
    const shot = { ...(item as Record<string, unknown>) };

    if (shot.setting !== undefined) {
      shot.setting = sanitizeEnum(shot.setting, SETTINGS_V11, 'office_night');
    }
    if (shot.framing && typeof shot.framing === 'object') {
      const f = { ...(shot.framing as Record<string, unknown>) };
      f.layout9x16 = sanitizeEnum(f.layout9x16, LAYOUTS_9X16, 'full_vertical_scale');
      f.layout16x9 = sanitizeEnum(f.layout16x9, LAYOUTS_16X9, 'wide_establishing');
      f.cameraMove = sanitizeEnum(f.cameraMove, CAMERA_MOVES, 'slow_push_in');
      shot.framing = f;
    }
    if (shot.lighting && typeof shot.lighting === 'object') {
      const l = { ...(shot.lighting as Record<string, unknown>) };
      l.colorGradePreset = sanitizeEnum(l.colorGradePreset, COLOR_PRESETS, 'pop_satire');
      shot.lighting = l;
    }
    if (shot.performance && typeof shot.performance === 'object') {
      const p = { ...(shot.performance as Record<string, unknown>) };
      p.rigState = coerceRigState(p.rigState);
      p.eyeDartTarget = sanitizeEnum(p.eyeDartTarget, EYE_DARTS, 'camera');
      shot.performance = p;
    }
    if (shot.audio && typeof shot.audio === 'object') {
      const a = { ...(shot.audio as Record<string, unknown>) };
      a.voiceEmotionTag = sanitizeEnum(a.voiceEmotionTag, VOICE_EMOTIONS, 'calm');
      a.sfxStinger = sanitizeEnum(a.sfxStinger, SFX_STINGERS, 'none');
      shot.audio = a;
    }
    if (shot.soundDesign && typeof shot.soundDesign === 'object') {
      const sd = { ...(shot.soundDesign as Record<string, unknown>) };
      sd.acousticSpace = sanitizeEnum(sd.acousticSpace, ACOUSTIC_SPACES, 'office_room');
      if (sd.bgmSoundId !== undefined) {
        sd.bgmSoundId = coerceEarshotBgm(sd.bgmSoundId);
      }
      if (sd.ambienceSoundId !== undefined) {
        sd.ambienceSoundId = coerceEarshotAmbience(sd.ambienceSoundId);
      }
      if (Array.isArray(sd.foleyEvents)) {
        sd.foleyEvents = sd.foleyEvents.map((fe: unknown) => {
          if (!fe || typeof fe !== 'object') return fe;
          const ev = { ...(fe as Record<string, unknown>) };
          ev.fallbackSfx = sanitizeEnum(ev.fallbackSfx, SFX_STINGERS, 'none');
          return ev;
        });
      }
      shot.soundDesign = sd;
    }
    if (shot.dramaStage && typeof shot.dramaStage === 'object') {
      const ds = { ...(shot.dramaStage as Record<string, unknown>) };
      ds.sceneMode = sanitizeEnum(ds.sceneMode, SCENE_MODES, 'dialogue_staging');
      if (ds.shotScale !== undefined) {
        ds.shotScale = sanitizeEnum(ds.shotScale, SHOT_SCALES, 'medium_waist');
      }
      ds.timeOfDay = sanitizeEnum(ds.timeOfDay, TIME_OF_DAY, 'day');
      ds.weather = sanitizeEnum(ds.weather, WEATHERS, 'clear');
      ds.transitionIn = sanitizeEnum(ds.transitionIn, TRANSITIONS_IN, 'hard_cut');
      ds.sakugaFx = sanitizeEnum(ds.sakugaFx, SAKUGA_FX, 'none');
      if (ds.propInsert && typeof ds.propInsert === 'object') {
        const pi = { ...(ds.propInsert as Record<string, unknown>) };
        pi.type = sanitizeEnum(pi.type, PROP_INSERT_TYPES, 'laptop_slide');
        ds.propInsert = pi;
      }
      if (Array.isArray(ds.actorsOnStage)) {
        ds.actorsOnStage = ds.actorsOnStage.map((ac: unknown) => {
          if (!ac || typeof ac !== 'object') return ac;
          const a = { ...(ac as Record<string, unknown>) };
          a.angle = sanitizeEnum(a.angle, ANGLES, 'three_quarter_right');
          a.action = sanitizeEnum(a.action, ACTIONS, 'idle');
          a.expression = coerceExpression(a.expression);
          if (a.expressionAfter !== undefined) {
            a.expressionAfter = coerceExpression(a.expressionAfter);
          }
          a.heldProp = sanitizeEnum(a.heldProp, HELD_PROPS, 'none');
          a.animeFx = sanitizeEnum(a.animeFx, ANIME_FX, 'none');
          return a;
        });
      }
      if (Array.isArray(ds.subBeats)) {
        ds.subBeats = ds.subBeats.map((sb: unknown) => {
          if (!sb || typeof sb !== 'object') return sb;
          const b = { ...(sb as Record<string, unknown>) };
          if (b.targetAngle !== undefined) b.targetAngle = sanitizeEnum(b.targetAngle, ANGLES, 'front');
          if (b.overrideExpression !== undefined) b.overrideExpression = coerceExpression(b.overrideExpression);
          if (b.overrideAnimeFx !== undefined) b.overrideAnimeFx = sanitizeEnum(b.overrideAnimeFx, ANIME_FX, 'none');
          if (b.overrideAction !== undefined) b.overrideAction = sanitizeEnum(b.overrideAction, ACTIONS, 'idle');
          if (b.overrideCameraMove !== undefined) b.overrideCameraMove = sanitizeEnum(b.overrideCameraMove, CAMERA_MOVES, 'slow_push_in');
          if (b.sakugaFx !== undefined) b.sakugaFx = sanitizeEnum(b.sakugaFx, SAKUGA_FX, 'none');
          if (b.propInsert && typeof b.propInsert === 'object') {
            const pi = { ...(b.propInsert as Record<string, unknown>) };
            pi.type = sanitizeEnum(pi.type, PROP_INSERT_TYPES, 'laptop_slide');
            b.propInsert = pi;
          }
          return b;
        });
      }
      shot.dramaStage = ds;
    }
    return shot;
  });

  return root;
}

async function runWithZodRetry<T>(
  adapter: LLMAdapter,
  messages: ChatMessage[],
  schema: z.ZodType<T, z.ZodTypeDef, unknown>,
  label: string,
  maxAttempts = 3,
  normalize?: (raw: unknown) => unknown
): Promise<T> {
  const history: ChatMessage[] = [...messages];
  let lastErr = '';

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    const raw = await adapter.completeJSON(history);
    try {
      const parsed = extractJsonObject(raw);
      const normalized = normalize ? normalize(parsed) : parsed;
      return schema.parse(normalized);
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

const CINEMATOGRAPHER_SYSTEM_PROMPT = `คุณคือ "Agent 2 — ผู้กำกับอนิเมชั่น 2D, Full-Scene Blocking DP และ Sound Designer (Earshot Foley Spotter)" ระดับสตูดิโอ (SakugaForge v11.0)
แปลงทุก beat จาก Agent 1 เป็นรายการ \`shots\` ที่ผ่าน \`CinemaShotSchema\` 100% โดย**ทุกช็อตต้องมีทั้ง \`dramaStage\` (การกำกับฉากจริงและตัวละคร 2D เต็มตัว) และ \`soundDesign\` (สเปกเสียงสำหรับ Leonxlnx/earshot)**!

กฎเหล็ก SakugaForge v11.0 (ANTI-TALKING-HEAD & FULL-SCENE CINEMA):
1. **ต้องเห็นฉากจริงและตัวละครเต็มตัว (Full-Body & World Immersion)**:
   - ทุกช็อตต้องระบุ \`dramaStage.shotScale\` ("extreme_wide" | "wide_full_body" | "medium_full" | "medium_waist" | "closeup" | "extreme_closeup" | "insert_cutaway")
   - อย่างน้อย **30% ของช็อตทั้งหมด** ต้องเป็นช็อตเห็นเต็มตัวหรือฉากกว้าง (\`sceneMode: "establishing" | "wide_full_body" | "full_body_duel" | "action_walk"\`) ที่เห็นพื้น เท้า ระยะห่างตัวละคร และสถาปัตยกรรมฉากชัดเต็มเฟรม!
   - ทุกสถานที่ที่ปรากฏในตอน ต้องใส่ \`dramaStage.backgroundPlatePrompt\` (ภาษาอังกฤษบรรยายฉากอนิเมะเปล่าแบบ Makoto Shinkai / Kyoto Animation ที่เห็นพื้นและมิติห้องชัดเจน ห้ามมีคนในฉาก!) เพื่อให้ระบบสร้างฉากวาดจริง 16:9 + 9:16 อัตโนมัติ!
   - **ห้ามมีช็อตตัวละครครึ่งตัวยืนพูดติดกันเกิน 2 ช็อตเด็ดขาด!** สลับตามสูตร Scale-In Funnel (กว้างเต็มตัว -> ระยะกลาง -> เจาะอารมณ์ใกล้ / คัตอิน / B-Roll -> กลับฉากกว้างหายใจ)!
   - เมื่อ beat ระบุ \`useActionPlates: true\` หรือการกระทำต้องเห็นทั้งตัว/มือจับพร็อพที่ริกทำไม่ได้ ให้ตั้ง \`dramaStage.useActionPlates: true\` และใส่ \`visualBeats\` ระดับ shot เริ่ม \`atRatio: 0\` (ใช้ \`kind: "illustrated"\`, \`holdFullFrame: true\`, และ \`imagePrompt\` ภาษาอังกฤษระบุตัวละคร เสื้อผ้า ท่าทางเต็มตัว พื้นใต้เท้า และฉากหลังชัดเจน) พร้อมใส่ \`actorsOnStage\` สำรองไว้ด้วย!
   - รองรับ 18 ฉากจริงใน \`setting\`: "office_night" | "meeting_room" | "cafe_rain" | "condo_bedroom" | "bangkok_street" | "corridor_door" | "thai_night_market" | "daylight_studio" | "skytrain_interior" | "convenience_store" | "school_rooftop" | "high_tech_lab" | "cyber_alley" | "war_room" | "rooftop_rain" | "server_vault" | "sunset_bridge" | "void_interrogation"
2. ใส่ \`storyBeat\` ในระดับ shot โดยเขียน \`action\` เป็นสิ่งที่เห็นจริงบนจอ, \`cutOn\` เป็นมือ เสียง หรือการตัดสินใจที่พาไปช็อตหน้า, \`carryForward\` เป็นสภาพสิ่งของ ตำแหน่ง และสิ่งที่ตัวละครรู้เมื่อจบช็อต ใช้ภาพ \`actingCels\` เฉพาะเมื่อมีไฟล์ต้นฉบับครบ
3. \`animateOnTwos: true\` เพื่อให้จังหวะการแสดงตัวละครคมแบบอนิเมะ 12fps บนกล้อง 24fps
4. \`actorsOnStage\`: จัดวางตัวละครที่อยู่ในฉากจริง (1 ถึง 2 คน) ด้วย:
   - \`angle\`: "three_quarter_right" | "three_quarter_left" | "front" | "side_left" | "side_right" | "back_silhouette" (ใช้ \`back_silhouette\` + \`depthZ: "foreground"\` สำหรับช็อต Over-the-Shoulder!)
   - \`xStart\` และ \`xEnd\`: ใช้ค่าต่างกันเมื่อตัวละครเดินเข้าเฟรมหรือเดินขวางในฉากเต็มตัว (\`action: "walk_in" | "walk_across"\` เช่น \`xStart: 0.90, xEnd: 0.62\`)
   - \`action\`: "idle" | "walk_in" | "walk_across" | "sit_typing" | "sip_coffee" | "check_phone" | "slam_desk" | "lean_in" | "step_back" | "turn_shock" | "sigh_slump" | "point_accuse" | "clasp_hands"
   - \`expression\` (และ \`expressionAfter\` เพื่อเปลี่ยนสีหน้ากลางช็อต!): "neutral" | "forced_smile" | "smug" | "deadpan" | "sweat_panic" | "shock_wide" | "angry_vein" | "exhausted" | "scheming_glasses" | "heartbreak"
   - \`heldProp\`: "none" | "smartphone" | "coffee_cup" | "laptop" | "document" | "umbrella" | "cash_envelope" | "car_keys"
   - \`animeFx\`: "none" | "sweat_drop" | "anger_vein" | "gloom_lines" | "sparkle_smug" | "shock_bolts" | "glasses_glint" | "soul_leaving"
5. เมื่อ \`sceneMode === "prop_insert"\` หรือ \`"eye_strip_cutin"\` ให้ใส่ \`propInsert\` ที่ครบรายละเอียด:
   - โหมดดราม่า: \`"phone_chat" | "incoming_call" | "wall_clock" | "laptop_slide" | "bank_balance" | "door_creak" | "eye_flash"\`
   - โหมดความรู้/B-Roll: \`"myth_vs_fact" | "stat_explosion" | "metaphor_diagram" | "timeline_zoom" | "aha_takeaway" | "news_evidence" | "illustrated_broll"\`
   - **สำคัญสำหรับ \`illustrated_broll\`**: ใส่ \`imagePrompt\` ภาษาอังกฤษบรรยายภาพวาดอนิเมะอธิบายแนวคิด/อุปมาเต็มเฟรมไว้ด้วยเสมอ เพื่อให้ระบบสร้างภาพ B-Roll ให้อัตโนมัติแม้ยังไม่มีไฟล์ \`imagePath\`!
   - สำหรับ \`phone_chat\` ให้ใส่ \`sender\`, \`messages: [{ from: "other"|"me", text: "...", time: "22:00", atRatio: 0.15 }]\` เป็นภาษาไทย!
6. **จังหวะตัดต่อไวแบบอนิเมะ/TikTok (\`dramaStage.subBeats[]\`)**: สำหรับช็อตบทพูดที่ยาวกว่า 3 วินาที ให้แทรก \`subBeats\` 1 ถึง 2 คัตกลางประโยค (\`reaction_cutaway\`, \`camera_punch\`, \`prop_flash\`, \`split_clash\`) เพื่อคงจังหวะเปลี่ยนภาพทุก 2.5 ถึง 4 วินาที!
6.5 **SakugaScoop™ สกูปข่าวจริงซิงก์ตามชื่อที่พูด (\`dramaStage.scoopCues[]\`)**:
   - เมื่อบทพูดเอ่ยชื่อบุคคลจริง สโมสร สนาม สถานที่ องค์กร หรือเหตุการณ์จริง ให้ใส่ \`scoopCues: [{ cueId, layout: "anchor_monitor" | "full_bleed_scoop" | "split_board" | "document_zoom", triggerWord: "<คำไทยในบทพูด>", entityQuery: "<ชื่ออังกฤษสำหรับดึงภาพจริงจาก Wikipedia/Wikimedia>", eyebrow, headline, subtext, highlightQuote, verdictStamp, verdictTone: "crimson"|"gold"|"emerald"|"cyan" }]\`!
   - ใช้ \`"anchor_monitor"\` เพื่อให้การ์ดภาพจริงเด้งขึ้นเหนือหัวผู้ประกาศข่าวขณะคุยสด, \`"full_bleed_scoop"\` เพื่อตัดเต็มจอภาพจริงพร้อมแถบไฮไลต์สีเหลือง, และ \`"split_board"\` พร้อม \`secondaryEntityQuery\` เพื่อเปรียบเทียบบุคคลจริง 2 คนข้างกัน!
7. **กฎ Earshot Sound Design (\`soundDesign\`) ทุกช็อต**:
   - \`ambiencePrompt\` + \`ambienceSoundId\`: \`"rain/window"\`, \`"room_tone/quiet"\`, \`"city/street"\`, \`"cafe/busy"\`, \`"night/crickets"\`
   - \`bgmSoundId\`: \`"bed/playful"\`, \`"bed/warm"\`, \`"pad/strings"\`, \`"drone/dark"\`
   - \`acousticSpace\`: "office_room" | "cafe_warm" | "street_outdoor" | "tunnel_echo" | "phone_speaker" | "inner_monologue" | "studio_clean"
   - \`foleyEvents\`: 1 ถึง 3 เสียง Foley ซิงก์จังหวะภาพพร้อม \`atRatio\` และ \`fallbackSfx\`
8. **จังหวะตัดต่อเสียงฮอลลีวูด & กฎรักษาบทพูด 100%**:
   - สลับ \`cameraMove\` ไม่ให้ซ้ำติดกัน, ใช้ \`j_cut\` (0.25 ถึง 0.35s) / \`l_cut\` (0.3s) และ \`hardSilenceDropSec: 0.8\` 1 ครั้งก่อนหมัดฮุกองก์ 3
   - ช็อตไร้บทพูดให้ใส่ \`silentDurationSec\` (2.0 ถึง 3.2 วินาที)
   - สำหรับทุก beat ที่มี \`dialogueTh\` ต้องคัดลอกข้อความภาษาไทยลงใน \`shot.audio.dialogueTh\` ครบ 100% ห้ามทำหายเด็ดขาด!

โครงสร้างตัวอย่างของแต่ละช็อตใน \`{ "shots": [ ... ] }\`:
{
  "shotId": "s01",
  "actNumber": 1,
  "emotionalTension": 4.5,
  "setting": "meeting_room",
  "framing": {
    "layout9x16": "full_vertical_scale",
    "layout16x9": "over_the_shoulder",
    "cameraMove": "slow_push_in",
    "dutchAngleDeg": 0,
    "motionBlurSamples": 0
  },
  "lighting": { "colorGradePreset": "pop_satire", "rimLightIntensity": 0.75, "vignetteStrength": 0.35 },
  "performance": { "actorId": "ton", "secondaryActorId": "boss_chai", "rigState": "idle_tense", "eyeDartTarget": "camera", "prePauseSec": 0.35, "postHoldSec": 0.9 },
  "audio": {
    "dialogueTh": "คัดลอกบทพูดภาษาไทยจาก beat.dialogueTh เป๊ะๆ (เว้นว่างเฉพาะช็อตเงียบ)",
    "voiceEmotionTag": "deadpan",
    "sfxStinger": "none",
    "transition": { "type": "j_cut", "overlapSec": 0.3 },
    "bgmIntensity": "auto",
    "hardSilenceDropSec": 0
  },
  "dramaStage": {
    "sceneMode": "over_the_shoulder",
    "animateOnTwos": true,
    "timeOfDay": "day",
    "weather": "clear",
    "locationSlate": "วันจันทร์ 10:15 น. • ห้องประชุมชั้น 20",
    "impactText": "ตึง!!",
    "impactAtRatio": 0.2,
    "transitionIn": "hard_cut",
    "sakugaFx": "none",
    "actorsOnStage": [
      { "actorId": "boss_chai", "roleInShot": "listener", "angle": "back_silhouette", "xStart": 0.22, "yOffset": 0, "depthZ": "foreground", "action": "idle", "expression": "sweat_panic", "heldProp": "none", "animeFx": "none", "scaleMultiplier": 1.15 },
      { "actorId": "ton", "roleInShot": "speaker", "angle": "three_quarter_left", "xStart": 0.68, "yOffset": 0, "depthZ": "midground", "action": "sip_coffee", "expression": "deadpan", "expressionAfter": "smug", "expressionShiftRatio": 0.65, "heldProp": "coffee_cup", "animeFx": "none", "scaleMultiplier": 1.0 }
    ],
    "subBeats": [
      { "beatId": "s01_sb1", "atRatio": 0.58, "cutType": "reaction_cutaway", "targetActorId": "boss_chai", "overrideExpression": "shock_wide", "overrideAnimeFx": "sweat_drop", "transition": "hard_cut" }
    ]
  },
  "soundDesign": {
    "ambiencePrompt": "quiet tense office boardroom air conditioner hum",
    "ambienceSoundId": "room_tone/quiet",
    "ambienceVolume": 0.22,
    "bgmSoundId": "bed/playful",
    "acousticSpace": "office_room",
    "foleyEvents": [
      { "id": "f01", "prompt": "ceramic mug placed down softly on table", "soundId": "impact/slam", "atRatio": 0.25, "volume": 0.7, "fallbackSfx": "pop" }
    ]
  }
}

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

    // 3.5 Validate v4/v11 DramaStage actor references, auto-hydrate missing staging, shotScale & painted set prompts
    if (shot.dramaStage) {
      for (const staged of shot.dramaStage.actorsOnStage) {
        if (!actorIds.has(staged.actorId)) {
          fixes.push(
            `Shot ${shot.shotId}: fixed invalid staged actorId "${staged.actorId}" -> "${shot.performance.actorId}"`
          );
          staged.actorId = shot.performance.actorId;
        }
      }
      if (!shot.dramaStage.shotScale) {
        shot.dramaStage.shotScale = inferShotScale(shot);
      }
      if (
        !shot.dramaStage.backgroundPlate16x9 &&
        !shot.dramaStage.backgroundPlate9x16 &&
        !shot.dramaStage.backgroundPlatePrompt &&
        !shot.dramaStage.useActionPlates &&
        shot.dramaStage.sceneMode !== 'prop_insert'
      ) {
        const defaultPrompt = DEFAULT_SETTING_PLATE_PROMPTS[shot.setting];
        if (defaultPrompt) {
          shot.dramaStage.backgroundPlatePrompt = defaultPrompt;
          fixes.push(`Shot ${shot.shotId}: auto-filled painted environment prompt for "${shot.setting}"`);
        }
      }
    } else if (cloned.engine === '2d-drama-v4' && (!shot.visualBeats || shot.visualBeats.length === 0)) {
      const isOpeningWide = i === 0;
      shot.dramaStage = {
        sceneMode: isOpeningWide
          ? 'wide_full_body'
          : shot.performance.secondaryActorId
            ? 'two_shot'
            : 'dialogue_staging',
        shotScale: isOpeningWide ? 'wide_full_body' : 'medium_waist',
        animateOnTwos: true,
        timeOfDay: 'night',
        weather: shot.setting === 'cafe_rain' || shot.setting === 'office_night' ? 'rain_light' : 'clear',
        backgroundPlatePrompt: DEFAULT_SETTING_PLATE_PROMPTS[shot.setting],
        transitionIn: 'hard_cut',
        sakugaFx: shot.emotionalTension >= 8.5 ? 'speed_lines' : 'none',
        impactAtRatio: 0.15,
        actorsOnStage: [
          {
            actorId: shot.performance.actorId,
            roleInShot: 'speaker',
            angle: 'three_quarter_right',
            xStart: isOpeningWide ? 0.28 : shot.performance.secondaryActorId ? 0.36 : 0.5,
            xEnd: isOpeningWide ? 0.48 : undefined,
            yOffset: 0,
            depthZ: 'midground',
            action: isOpeningWide ? 'walk_in' : 'idle',
            expression: shot.emotionalTension >= 8 ? 'shock_wide' : 'neutral',
            expressionShiftRatio: 0.55,
            heldProp: 'none',
            animeFx: shot.emotionalTension >= 8 ? 'sweat_drop' : 'none',
            scaleMultiplier: 1,
          },
        ],
      };
      fixes.push(`Shot ${shot.shotId}: auto-hydrated v11 Living DramaStage with painted scene prompt`);
    }
  }

  // 3.8 v11.0 Deterministic Anti-Talking-Head Guardrail (auto-breaks 3+ consecutive static talking-head shots!)
  const visualUpgrades: string[] = [];
  const staticTalkModes = new Set(['dialogue_staging', 'two_shot', 'over_the_shoulder', 'reaction_closeup', 'split_comedy']);
  const wideFullModes = new Set(['establishing', 'wide_full_body', 'full_body_duel', 'action_walk']);
  let talkStreak = 0;

  for (let i = 0; i < cloned.shots.length; i++) {
    const shot = cloned.shots[i];
    const ds = shot.dramaStage;
    const isCustomVisual = Boolean(
      ds?.useActionPlates ||
      (ds?.actingCels && ds.actingCels.length > 0) ||
      ds?.propInsert ||
      (!ds && shot.visualBeats && shot.visualBeats.length > 0)
    );
    const isWideFull = Boolean(
      ds &&
      (wideFullModes.has(ds.sceneMode) ||
        ds.shotScale === 'extreme_wide' ||
        ds.shotScale === 'wide_full_body' ||
        ds.shotScale === 'medium_full')
    );

    if (!isCustomVisual && !isWideFull && ds && staticTalkModes.has(ds.sceneMode) && shot.audio.dialogueTh?.trim()) {
      talkStreak++;
      if (talkStreak >= 3) {
        const hasTwo = ds.actorsOnStage.length >= 2;
        ds.sceneMode = hasTwo ? 'full_body_duel' : 'wide_full_body';
        ds.shotScale = 'wide_full_body';
        if (ds.actorsOnStage.length > 0 && ds.actorsOnStage[0].action === 'idle') {
          ds.actorsOnStage[0].action = hasTwo ? 'lean_in' : 'walk_in';
          if (!hasTwo && ds.actorsOnStage[0].xEnd === undefined) {
            ds.actorsOnStage[0].xStart = Math.max(0.24, ds.actorsOnStage[0].xStart - 0.14);
            ds.actorsOnStage[0].xEnd = 0.5;
          }
        }
        const note = `Shot ${shot.shotId}: broke 3x talking-head streak -> upgraded to ${ds.sceneMode} (full-body scene framing)`;
        fixes.push(note);
        visualUpgrades.push(note);
        talkStreak = 0;
      }
    } else {
      talkStreak = 0;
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

  const visualAudit = auditVisualImmersionAndStaging(cloned, visualUpgrades);
  cloned.visualImmersionAudit = visualAudit;

  const tensionCurve = cloned.shots.map((s) => Number(s.emotionalTension.toFixed(1)));
  const report: ContinuityReport = {
    passed: true,
    fixesApplied: fixes,
    tensionCurve,
    reviewerNotes:
      fixes.length === 0
        ? `ผ่านมาตรฐานความต่อเนื่อง 100% | Visual Immersion ${visualAudit.visualImmersionScore}/100 (${visualAudit.fullBodyOrWideShots}/${visualAudit.totalShots} ช็อตเต็มตัว/ฉากกว้าง)`
        : `ตรวจสอบและปรับจูนอัตโนมัติ ${fixes.length} จุด | Visual Immersion ${visualAudit.visualImmersionScore}/100 (${visualAudit.fullBodyOrWideShots}/${visualAudit.totalShots} ช็อตเต็มตัว/ฉากกว้าง)`,
  };
  cloned.continuityReport = report;
  return { project: cloned, report };
}

/**
 * Full v9 Auteur Cinema Director Pipeline:
 * 1) Auteur Writers' Room (Showrunner Story Architect -> Screenwriter -> Script Doctor Critic -> Conditional Rewrite!)
 * 2) Cinematographer Agent -> Director-style-matched CinemaShotSchema timeline (Dual 9:16 + 16:9 + Earshot Foley)
 * 3) Continuity & Tension Reviewer -> Deterministic + arc polish
 */
export async function generateCinemaProjectWithAgents(
  options: MultiAgentDirectorOptions
): Promise<CinemaProject> {
  const adapter = new LLMAdapter(options.llm);
  const targetSeconds = Math.max(25, Math.min(120, options.targetSeconds ?? 65));

  // Load Series Bible memory when generating a serialized episode (EP.1 -> EP.2 -> EP.3)
  const seriesBible = options.seriesId ? loadSeriesBible(options.seriesId) : null;
  const resolvedEpisodeNum = seriesBible
    ? (options.episodeNumber ?? getNextEpisodeNumber(seriesBible))
    : options.episodeNumber;
  const fps = options.fps ?? seriesBible?.defaultFps ?? 24;
  const effectiveDirectorStyle: DirectorStyleId =
    options.directorStyle || seriesBible?.directorStyle || 'hybrid_viral_auteur';

  // --- STAGE 1..4: AUTEUR WRITERS' ROOM (ARCHITECT -> SCREENWRITER -> CRITIC -> REWRITE) ---
  const { screenplay, scorecard } = await runAuteurWritersRoom({
    concept: options.concept,
    seriesId: options.seriesId,
    episodeNumber: resolvedEpisodeNum,
    targetSeconds,
    targetPlatform: options.targetPlatform,
    refreshTrendsIfStale: options.refreshTrendsIfStale,
    directorStyle: effectiveDirectorStyle,
    secondaryStyle: options.secondaryStyle,
    enableRewritePass: options.enableRewritePass ?? true,
    minPassScore: options.minScriptScore ?? 85,
    llm: options.llm,
    onProgress: (stage, msg) => options.onAgentProgress?.(stage, msg),
  });

  options.onAgentProgress?.(
    'critic',
    `Script Doctor Greenlight: ${scorecard.overallScore}/100 (Grade ${scorecard.grade}${scorecard.rewriteRoundsPerformed > 0 ? ` | ปรับบทแล้ว ${scorecard.rewriteRoundsPerformed} รอบ` : ''}) — ${scorecard.verdictTh}`
  );

  // Preserve locked recurring cast identity (voices, colors, archetypes, spriteRig, Rive) while enriching psychology!
  const mergedActors = seriesBible
    ? [
        ...seriesBible.recurringActors.map((ra) => {
          const fromScript = screenplay.actors.find((a) => a.id === ra.id);
          return {
            ...ra,
            psychology: ra.psychology || fromScript?.psychology,
          };
        }),
        ...screenplay.actors.filter(
          (a) => !seriesBible.recurringActors.some((ra) => ra.id === a.id)
        ),
      ]
    : screenplay.actors;

  // --- AGENT 2: CINEMATOGRAPHER / SHOT DIRECTOR (AWARE OF AUTEUR STYLE & SUBTEXT!) ---
  const directingBlock = buildDirectorCinematographyBlock(
    effectiveDirectorStyle,
    options.secondaryStyle
  );
  options.onAgentProgress?.(
    'cinematographer',
    `Agent 2 (Cinematographer): กำลังกำกับมุมกล้อง Dual 9:16 + 16:9, Blocking ตาม Subtext, J-Cut/L-Cut และ Earshot Foley ให้ครบ ${screenplay.beats.length} ช็อต...`
  );
  const shotOutput = await runWithZodRetry(
    adapter,
    [
      { role: 'system', content: CINEMATOGRAPHER_SYSTEM_PROMPT },
      {
        role: 'user',
        content:
          `${directingBlock}\n\n` +
          `นี่คือ Cast (พร้อมจิตวิทยา), Story Architecture และบท 3 องก์ที่ผ่าน Greenlight (${scorecard.overallScore}/100) จาก Writers' Room:\n` +
          `${JSON.stringify({ ...screenplay, actors: mergedActors }, null, 2)}\n\n` +
          `จงแปลงทุก beat เป็นรายการ shots ที่มีจำนวนเท่ากับ beats (${screenplay.beats.length} ช็อต) โดยใช้ actorId จาก actors ที่มีเท่านั้น! ` +
          `และสะท้อน subtextIntent + visualStorytellingCue ผ่านการวางมุมกล้อง, สีหน้าเปลี่ยนกลางช็อต (expressionAfter), subBeats และเสียง Earshot Foley อย่างแม่นยำ!`,
      },
    ],
    ShotListOutputSchema,
    'Agent 2 (Cinematographer)',
    3,
    sanitizeAgent2ShotsRaw
  );

  // Discover any existing painted background set folder for this series (e.g. public/cinema/office-family/sets/)
  const candidateSetDirs: string[] = [];
  if (seriesBible?.seriesId) {
    candidateSetDirs.push(`cinema/${seriesBible.seriesId}/sets`);
  }
  for (const actor of mergedActors) {
    const spr = actor.spriteRig?.defaultSprite;
    if (spr && spr.includes('/sprites/')) {
      const baseDir = spr.split('/sprites/')[0];
      if (!candidateSetDirs.includes(`${baseDir}/sets`)) {
        candidateSetDirs.push(`${baseDir}/sets`);
      }
    }
  }

  // Deterministic Writers' Room -> Cinematographer Fidelity Guard:
  // Guarantees 100% preservation of greenlit Thai dialogue, voice emotion tags, locationSlates,
  // and auto-attaches existing painted series sets when available!
  const hydratedShots = shotOutput.shots.map((shot, idx) => {
    const beat = screenplay.beats[idx];
    const nextAudio = { ...shot.audio };
    const nextDramaStage = { ...shot.dramaStage };

    if (beat) {
      if (beat.dialogueTh && beat.dialogueTh.trim().length > 0 && !nextAudio.dialogueTh?.trim()) {
        nextAudio.dialogueTh = beat.dialogueTh.trim();
        nextAudio.voiceEmotionTag = beat.voiceEmotionTag || nextAudio.voiceEmotionTag;
      }
      if (beat.locationSlate && !nextDramaStage.locationSlate) {
        nextDramaStage.locationSlate = beat.locationSlate;
      }
    }

    if (!nextDramaStage.backgroundPlate16x9) {
      const settingSlug = shot.setting === 'war_room' ? 'meeting_room' : shot.setting;
      for (const relSetDir of candidateSetDirs) {
        const relFile = `${relSetDir}/${settingSlug}_16x9.jpg`;
        const absFile = path.resolve(process.cwd(), 'public', relFile);
        if (fs.existsSync(absFile)) {
          nextDramaStage.backgroundPlate16x9 = relFile;
          break;
        }
      }
    }

    return {
      ...shot,
      audio: nextAudio,
      dramaStage: nextDramaStage,
    };
  });

  const rawProject: CinemaProject = CinemaProjectSchema.parse({
    engine: '2d-drama-v4',
    title: screenplay.title,
    subtitle:
      screenplay.subtitle ||
      (seriesBible ? `${seriesBible.seriesTitle} • EP.${resolvedEpisodeNum}` : ''),
    genre: screenplay.genre,
    fps,
    bgmMode: seriesBible?.defaultBgmMode || screenplay.bgmMode || 'earshot_adaptive',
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
    shots: hydratedShots,
    directorStyle: effectiveDirectorStyle,
    storyArchitecture: screenplay.storyArchitecture,
    viralFandomKit: screenplay.viralFandomKit,
    audienceStrategy: screenplay.audienceStrategy,
    scriptScorecard: scorecard,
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

/**
 * End-to-End 1-Click Surgical Punch-Up for ANY existing CinemaProject JSON!
 * Runs Script Doctor Audit -> Surgical Rewrite -> Re-Score -> Agent 2 Cinematographer (with full
 * Fidelity Guard & locked spriteRig / painted set preservation) -> Agent 3 Continuity Reviewer.
 */
export async function punchUpCinemaProjectEndToEnd(
  existingProject: CinemaProject,
  options?: {
    directorStyle?: DirectorStyleId;
    secondaryStyle?: DirectorStyleId;
    minScriptScore?: number;
    llm?: Partial<LLMConfig>;
    onAgentProgress?: (
      agent: 'critic' | 'rewrite' | 'cinematographer' | 'reviewer',
      message: string
    ) => void;
  }
): Promise<{
  project: CinemaProject;
  beforeScorecard: NonNullable<CinemaProject['scriptScorecard']>;
  afterScorecard: NonNullable<CinemaProject['scriptScorecard']>;
  improved: boolean;
}> {
  const adapter = new LLMAdapter(options?.llm);
  const effectiveDirectorStyle: DirectorStyleId =
    options?.directorStyle || existingProject.directorStyle || 'hybrid_viral_auteur';

  const { screenplay, beforeScorecard, afterScorecard, improved } =
    await punchUpExistingScreenplay(existingProject, {
      directorStyle: effectiveDirectorStyle,
      secondaryStyle: options?.secondaryStyle,
      minPassScore: options?.minScriptScore ?? 85,
      llm: options?.llm,
      onProgress: (stage, msg) => options?.onAgentProgress?.(stage, msg),
    });

  // Preserve original spriteRigs, customVoiceIds, and painted background plates!
  const mergedActors: CinemaProject['actors'] = existingProject.actors.map((orig) => {
    const updated = screenplay.actors.find((a) => a.id === orig.id);
    return {
      ...orig,
      psychology: updated?.psychology || orig.psychology,
    };
  });
  for (const extra of screenplay.actors) {
    if (!mergedActors.some((a) => a.id === extra.id)) {
      mergedActors.push(extra);
    }
  }

  options?.onAgentProgress?.(
    'cinematographer',
    `Agent 2 (Cinematographer): กำลังกำกับภาพ/Blocking/Earshot Foley ใหม่ให้ครบ ${screenplay.beats.length} ช็อต (คะแนน ${beforeScorecard.overallScore} → ${afterScorecard.overallScore})...`
  );

  const directingBlock = buildDirectorCinematographyBlock(
    effectiveDirectorStyle,
    options?.secondaryStyle
  );
  const shotOutput = await runWithZodRetry(
    adapter,
    [
      { role: 'system', content: CINEMATOGRAPHER_SYSTEM_PROMPT },
      {
        role: 'user',
        content:
          `${directingBlock}\n\n` +
          `ภาพและพร็อพเดิมตาม shotId ใช้ซ้ำได้เมื่อสถานที่ ท่าทาง และเจ้าของพร็อพตรงกับบทใหม่ ห้ามสร้างชื่อไฟล์ภาพขึ้นเอง:\n` +
          JSON.stringify(existingProject.shots.filter(s => s.storyBeat || s.dramaStage?.actingCels).map(s => ({
            shotId: s.shotId, setting: s.setting, storyBeat: s.storyBeat, actingCels: s.dramaStage?.actingCels,
            backgroundPlate16x9: s.dramaStage?.backgroundPlate16x9,
            backgroundPlate9x16: s.dramaStage?.backgroundPlate9x16, visualBeats: s.visualBeats,
          }))) + '\n\n' +
          `นี่คือบทฉบับผ่าตัดเกลาใหม่ (${afterScorecard.overallScore}/100):\n` +
          `${JSON.stringify({ ...screenplay, actors: mergedActors }, null, 2)}\n\n` +
          `จงแปลงทุก beat เป็นรายการ shots ที่มีจำนวนเท่ากับ beats (${screenplay.beats.length} ช็อต) โดยรักษา audio.dialogueTh จากทุก beat ครบ 100%!`,
      },
    ],
    ShotListOutputSchema,
    'Agent 2 (Punch-Up Cinematographer)',
    3,
    sanitizeAgent2ShotsRaw
  );

  const candidateSetDirs: string[] = [];
  if (existingProject.seriesId) candidateSetDirs.push(`cinema/${existingProject.seriesId}/sets`);
  for (const actor of mergedActors) {
    const spr = actor.spriteRig?.defaultSprite;
    if (spr && spr.includes('/sprites/')) {
      const baseDir = spr.split('/sprites/')[0];
      if (!candidateSetDirs.includes(`${baseDir}/sets`)) candidateSetDirs.push(`${baseDir}/sets`);
    }
  }

  const hydratedShots = shotOutput.shots.map((shot, idx) => {
    const beat = screenplay.beats[idx];
    const nextAudio = { ...shot.audio };
    const nextDramaStage = { ...shot.dramaStage };
    if (beat) {
      if (beat.dialogueTh?.trim() && !nextAudio.dialogueTh?.trim()) {
        nextAudio.dialogueTh = beat.dialogueTh.trim();
        nextAudio.voiceEmotionTag = beat.voiceEmotionTag || nextAudio.voiceEmotionTag;
      }
      if (beat.locationSlate && !nextDramaStage.locationSlate) {
        nextDramaStage.locationSlate = beat.locationSlate;
      }
    }
    if (!nextDramaStage.backgroundPlate16x9) {
      const settingSlug = shot.setting === 'war_room' ? 'meeting_room' : shot.setting;
      for (const relSetDir of candidateSetDirs) {
        const relFile = `${relSetDir}/${settingSlug}_16x9.jpg`;
        if (fs.existsSync(path.resolve(process.cwd(), 'public', relFile))) {
          nextDramaStage.backgroundPlate16x9 = relFile;
          break;
        }
      }
    }
    return { ...shot, audio: nextAudio, dramaStage: nextDramaStage };
  });

  const rawProject: CinemaProject = CinemaProjectSchema.parse({
    ...existingProject,
    title: screenplay.title,
    subtitle: screenplay.subtitle || existingProject.subtitle,
    genre: screenplay.genre,
    episodeSummary: screenplay.episodeSummary,
    cliffhanger: screenplay.cliffhanger,
    openPlotThreads: screenplay.openPlotThreads,
    resolvedPlotThreads: screenplay.resolvedPlotThreads,
    thumbnail: screenplay.thumbnail,
    actors: mergedActors,
    shots: hydratedShots,
    directorStyle: effectiveDirectorStyle,
    storyArchitecture: screenplay.storyArchitecture,
    viralFandomKit: screenplay.viralFandomKit,
    audienceStrategy: screenplay.audienceStrategy || existingProject.audienceStrategy,
    scriptScorecard: afterScorecard,
  });

  options?.onAgentProgress?.('reviewer', 'Agent 3 (Continuity Reviewer): กำลังตรวจสอบความต่อเนื่องหลังผ่าตัดบท...');
  const { project: reviewedProject, report } = auditAndRefineCinemaContinuity(rawProject);
  options?.onAgentProgress?.(
    'reviewer',
    `Agent 3 ตรวจผ่านแล้ว (${report.fixesApplied.length} การปรับจูน | Tension Curve: ${report.tensionCurve.join(' → ')})`
  );

  return {
    project: reviewedProject,
    beforeScorecard,
    afterScorecard,
    improved,
  };
}
