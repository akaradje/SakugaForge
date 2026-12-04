import { z } from 'zod';
import { LLMAdapter, type ChatMessage, type LLMConfig } from '../connectors/llm';
import {
  CinemaActorSchema,
  CinemaBgmTrackSchema,
  CinemaSettingSchema,
  ColorGradePresetSchema,
  type CinemaProject,
} from '../shared/cinema-schema';
import { SeriesBibleSchema, type SeriesBible } from '../shared/series-bible';
import {
  CausalityConnectorSchema,
  CharacterPsychologySchema,
  DirectorStyleIdSchema,
  PillarScoreSchema,
  RelationshipEdgeSchema,
  ScriptScorecardSchema,
  SeasonEpisodePlanSchema,
  SeriesFandomStrategySchema,
  StoryArchitectureSchema,
  ViralFandomKitSchema,
  computeLetterGrade,
  type DirectorStyleId,
  type ScriptScorecard,
  type StoryArchitecture,
  type ViralFandomKit,
} from '../shared/writers-room-schema';
import {
  buildDirectorStylePromptBlock,
  getDirectorStylePlaybook,
} from './director-styles';
import {
  buildSeriesContextPrompt,
  getNextEpisodeNumber,
  loadSeriesBible,
  saveSeriesBible,
} from './series-manager';

/**
 * Engine 1 (v9) — Auteur Writers' Room & Viral Franchise Forge
 * -------------------------------------------------------------------------
 * Stage 1 (Showrunner & Story Architect):   3-angle brainstorm -> But/Therefore Architecture + Psychology + Fandom Kit
 * Stage 2 (Dialogue & Beat Screenwriter):   Natural Thai dialogue + Show-Don't-Tell beats + Subtext cues
 * Stage 3 (Script Doctor & Critic):         Deterministic structural lint + 8-Pillar Festival/Viral Scorecard (0-100)
 * Stage 4 (Surgical Punch-Up Rewrite):      Auto-rewrites weak hooks, exposition, or flat cliffhangers until Greenlight!
 * Bonus   (Series & Character Forge):       Builds an entire Series Bible + 5-EP Season Arc + Relationship Matrix from 1 line!
 */

export const WritersRoomBeatSchema = z.object({
  beatId: z.string().min(1),
  actNumber: z.union([z.literal(1), z.literal(2), z.literal(3)]),
  /** Explicit Hollywood causality link from previous beat (bans "and then..." drift!) */
  connectorFromPrev: CausalityConnectorSchema.default('THEREFORE'),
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
  speakerActorId: z.string().min(1),
  secondaryActorId: z.string().optional(),
  setting: CinemaSettingSchema.default('office_night'),
  actionSummary: z.string().min(1),
  /** What the character truly means / feels underneath the spoken words (Iceberg Subtext!) */
  subtextIntent: z.string().optional(),
  visualStorytellingCue: z.string().optional(),
  dialogueTh: z.string().optional(),
  voiceEmotionTag: z
    .enum(['whisper', 'calm', 'tense', 'shouting', 'sarcastic', 'panicked', 'deadpan'])
    .default('calm'),
  locationSlate: z.string().optional(),
  foleyHint: z.string().optional(),
});

export type WritersRoomBeat = z.infer<typeof WritersRoomBeatSchema>;

export const WritersRoomScreenplaySchema = z.object({
  title: z.string().min(1),
  subtitle: z.string().default(''),
  genre: z
    .enum([
      'thriller',
      'satire_comedy',
      'slice_of_life',
      'romance',
      'anime_action',
      'knowledge_explainer',
    ])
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
  beats: z.array(WritersRoomBeatSchema).min(5).max(20),
  storyArchitecture: StoryArchitectureSchema,
  viralFandomKit: ViralFandomKitSchema,
});

export type WritersRoomScreenplay = z.infer<typeof WritersRoomScreenplaySchema>;

const Stage1ArchitectOutputSchema = z.object({
  workingTitle: z.string().min(1),
  subtitle: z.string().default(''),
  genre: z
    .enum([
      'thriller',
      'satire_comedy',
      'slice_of_life',
      'romance',
      'anime_action',
      'knowledge_explainer',
    ])
    .default('satire_comedy'),
  storyArchitecture: StoryArchitectureSchema,
  viralFandomKit: ViralFandomKitSchema,
  characterArcsInEpisode: z
    .array(
      z.object({
        actorId: z.string().min(1),
        name: z.string().min(1),
        role: z.enum(['protagonist', 'antagonist', 'ally', 'ai_entity']).default('protagonist'),
        archetype: z
          .enum([
            'office_worker',
            'boss_exec',
            'cafe_girl',
            'street_youth',
            'cyber_agent',
            'tech_founder',
            'rogue_ai',
            'detective',
          ])
          .default('office_worker'),
        psychology: CharacterPsychologySchema,
        episodeShift: z.string().min(1),
      })
    )
    .min(1)
    .max(4),
  beatOutline: z
    .array(
      z.object({
        beatId: z.string().min(1),
        actNumber: z.union([z.literal(1), z.literal(2), z.literal(3)]),
        connectorFromPrev: CausalityConnectorSchema,
        purpose: z.string().min(1),
        targetTension: z.number().min(0).max(10),
        recommendedMode: z.string().min(1),
      })
    )
    .min(5)
    .max(16),
});

const CriticEvaluationRawSchema = z.object({
  pillars: z.object({
    hookPower: PillarScoreSchema,
    causalityTightness: PillarScoreSchema,
    characterDepth: PillarScoreSchema,
    subtextShowDontTell: PillarScoreSchema,
    emotionalPacingAndWhiplash: PillarScoreSchema,
    dialogueCraftThai: PillarScoreSchema,
    cliffhangerZeigarnik: PillarScoreSchema,
    viralShareAndFandom: PillarScoreSchema,
  }),
  strengths: z.array(z.string()).default([]),
  weaknesses: z.array(z.string()).default([]),
  rewriteDirectives: z.array(z.string()).default([]),
  verdictTh: z.string().min(1),
});

const SeriesForgeOutputSchema = z.object({
  seriesId: z
    .string()
    .min(2)
    .transform((s) =>
      s
        .toLowerCase()
        .replace(/[^a-z0-9-]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 42) || 'untitled-series'
    ),
  seriesTitle: z.string().min(1),
  tagline: z.string().min(1),
  genre: z.string().min(1),
  directorStyle: DirectorStyleIdSchema.default('hybrid_viral_auteur'),
  toneRules: z.array(z.string()).min(3).max(8),
  worldLore: z.string().min(1),
  visualStyleGuide: z.string().min(1),
  defaultBgmTrack: CinemaBgmTrackSchema.default('upbeat'),
  recurringActors: z.array(CinemaActorSchema).min(2).max(4),
  relationships: z.array(RelationshipEdgeSchema).min(1),
  activePlotThreads: z.array(z.string()).min(2),
  seasonArc: z.array(SeasonEpisodePlanSchema).min(3).max(8),
  fandomStrategy: SeriesFandomStrategySchema,
});

export interface WritersRoomOptions {
  concept: string;
  seriesId?: string;
  episodeNumber?: number;
  targetSeconds?: number;
  directorStyle?: DirectorStyleId;
  secondaryStyle?: DirectorStyleId;
  /** Automatically run Stage 4 Script Doctor Rewrite if score < minPassScore (default true) */
  enableRewritePass?: boolean;
  /** Minimum weighted score out of 100 to greenlight without rewrite (default 85) */
  minPassScore?: number;
  llm?: Partial<LLMConfig>;
  onProgress?: (
    stage: 'architect' | 'screenwriter' | 'critic' | 'rewrite',
    message: string
  ) => void;
}

export interface WritersRoomResult {
  screenplay: WritersRoomScreenplay;
  scorecard: ScriptScorecard;
  initialScorecard?: ScriptScorecard;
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

const VALID_SCENE_MODES = new Set([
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
]);

const VALID_SETTINGS = new Set([
  'office_night',
  'meeting_room',
  'cafe_rain',
  'condo_bedroom',
  'bangkok_street',
  'corridor_door',
  'cyber_alley',
  'war_room',
  'rooftop_rain',
  'server_vault',
  'sunset_bridge',
  'void_interrogation',
]);

const VALID_VOICE_EMOTIONS = new Set([
  'whisper',
  'calm',
  'tense',
  'shouting',
  'sarcastic',
  'panicked',
  'deadpan',
]);

const VALID_ARCHETYPES = new Set([
  'office_worker',
  'boss_exec',
  'cafe_girl',
  'street_youth',
  'cyber_agent',
  'tech_founder',
  'rogue_ai',
  'detective',
]);

const VALID_VOICE_PROFILES = new Set([
  'young_male_tech',
  'pro_female_expert',
  'playful_ai',
  'mature_narrator',
  'energetic_teen',
  'doc_narrator',
]);

const VALID_CONNECTORS = new Set([
  'HOOK',
  'THEREFORE',
  'BUT',
  'MEANWHILE_IRONY',
  'TWIST_REVERSAL',
]);

function coerceSceneMode(val: unknown): string {
  const s = String(val ?? '').trim().toLowerCase();
  if (VALID_SCENE_MODES.has(s)) return s;
  if (s.includes('prop') || s.includes('insert') || s.includes('screen') || s.includes('phone')) return 'prop_insert';
  if (s.includes('eye') || s.includes('strip') || s.includes('cutin')) return 'eye_strip_cutin';
  if (s.includes('split')) return 'split_comedy';
  if (s.includes('shoulder') || s.includes('ots')) return 'over_the_shoulder';
  if (s.includes('two') || s.includes('duel')) return 'two_shot';
  if (s.includes('walk') || s.includes('action')) return 'action_walk';
  if (s.includes('climax') || s.includes('sakuga')) return 'climax_sakuga';
  if (s.includes('close') || s.includes('react') || s.includes('resolution') || s.includes('freeze')) return 'reaction_closeup';
  if (s.includes('estab') || s.includes('wide')) return 'establishing';
  return 'dialogue_staging';
}

function coerceSetting(val: unknown): string {
  const s = String(val ?? '').trim().toLowerCase();
  if (VALID_SETTINGS.has(s)) return s;
  if (s.includes('meeting') || s.includes('board')) return 'meeting_room';
  if (s.includes('cafe') || s.includes('coffee')) return 'cafe_rain';
  if (s.includes('condo') || s.includes('bed') || s.includes('room')) return 'condo_bedroom';
  if (s.includes('street') || s.includes('road')) return 'bangkok_street';
  if (s.includes('corridor') || s.includes('door') || s.includes('hall')) return 'corridor_door';
  if (s.includes('roof')) return 'rooftop_rain';
  if (s.includes('server') || s.includes('vault')) return 'server_vault';
  if (s.includes('bridge')) return 'sunset_bridge';
  if (s.includes('war')) return 'war_room';
  return 'office_night';
}

function coerceVoiceEmotion(val: unknown): string {
  const s = String(val ?? '').trim().toLowerCase();
  if (VALID_VOICE_EMOTIONS.has(s)) return s;
  if (s.includes('shout') || s.includes('angry') || s.includes('yell')) return 'shouting';
  if (s.includes('panic') || s.includes('shock') || s.includes('fear')) return 'panicked';
  if (s.includes('sarcas') || s.includes('smug') || s.includes('mock')) return 'sarcastic';
  if (s.includes('dead') || s.includes('flat') || s.includes('dry')) return 'deadpan';
  if (s.includes('whisp') || s.includes('quiet')) return 'whisper';
  if (s.includes('tens') || s.includes('cold') || s.includes('firm')) return 'tense';
  return 'calm';
}

function coerceConnector(val: unknown, idx: number): string {
  const s = String(val ?? '').trim().toUpperCase();
  if (VALID_CONNECTORS.has(s)) return s;
  if (idx === 0) return 'HOOK';
  if (s.includes('BUT')) return 'BUT';
  if (s.includes('TWIST') || s.includes('REVERS')) return 'TWIST_REVERSAL';
  if (s.includes('IRON') || s.includes('MEANWHILE')) return 'MEANWHILE_IRONY';
  return 'THEREFORE';
}

function sanitizeWritersRoomScreenplayRaw(
  raw: unknown,
  stage1?: z.infer<typeof Stage1ArchitectOutputSchema>
): unknown {
  if (!raw || typeof raw !== 'object') return raw;
  const obj = raw as Record<string, unknown>;

  if (Array.isArray(obj.actors)) {
    obj.actors = obj.actors.slice(0, 4).map((a: unknown) => {
      if (!a || typeof a !== 'object') return a;
      const actor = { ...(a as Record<string, unknown>) };
      if (!VALID_ARCHETYPES.has(String(actor.archetype ?? ''))) {
        const r = String(actor.role ?? '').toLowerCase();
        actor.archetype = r.includes('antag') || r.includes('boss') ? 'boss_exec' : 'office_worker';
      }
      if (!VALID_VOICE_PROFILES.has(String(actor.voiceProfile ?? ''))) {
        actor.voiceProfile = 'young_male_tech';
      }
      if (actor.voiceEmotionDefault !== undefined) {
        actor.voiceEmotionDefault = coerceVoiceEmotion(actor.voiceEmotionDefault);
      }
      return actor;
    });
  }

  if (Array.isArray(obj.beats)) {
    const outlineById = new Map(
      (stage1?.beatOutline || []).map((b) => [b.beatId, b])
    );
    obj.beats = obj.beats.map((b: unknown, idx: number) => {
      if (!b || typeof b !== 'object') return b;
      const beat = { ...(b as Record<string, unknown>) };
      const beatId = String(beat.beatId || `b${String(idx + 1).padStart(2, '0')}`);
      beat.beatId = beatId;
      const matchedOutline = outlineById.get(beatId) || stage1?.beatOutline?.[idx];

      // Normalize actNumber to 1 | 2 | 3
      const rawAct = Number(beat.actNumber ?? matchedOutline?.actNumber ?? (idx < 3 ? 1 : idx < 7 ? 2 : 3));
      beat.actNumber = rawAct <= 1 ? 1 : rawAct >= 3 ? 3 : 2;

      // Inherit or clamp targetTension [0..10]
      const rawTension = Number(
        beat.targetTension ??
          beat.tension ??
          beat.emotionalTension ??
          matchedOutline?.targetTension ??
          Math.min(9.5, 4 + idx * 0.6)
      );
      beat.targetTension = Number.isFinite(rawTension)
        ? Math.max(0, Math.min(10, rawTension))
        : 5.5;

      beat.connectorFromPrev = coerceConnector(
        beat.connectorFromPrev ?? matchedOutline?.connectorFromPrev,
        idx
      );
      beat.sceneMode = coerceSceneMode(beat.sceneMode ?? matchedOutline?.recommendedMode);
      beat.setting = coerceSetting(beat.setting);
      beat.voiceEmotionTag = coerceVoiceEmotion(beat.voiceEmotionTag);
      if (!beat.actionSummary || typeof beat.actionSummary !== 'string') {
        beat.actionSummary = matchedOutline?.purpose || String(beat.visualStorytellingCue || 'character reaction');
      }
      return beat;
    });
  }

  if (obj.thumbnail && typeof obj.thumbnail === 'object') {
    const thumb = obj.thumbnail as Record<string, unknown>;
    thumb.setting = coerceSetting(thumb.setting);
  }
  if (!obj.storyArchitecture && stage1?.storyArchitecture) {
    obj.storyArchitecture = stage1.storyArchitecture;
  }
  if (!obj.viralFandomKit && stage1?.viralFandomKit) {
    obj.viralFandomKit = stage1.viralFandomKit;
  }

  return obj;
}

async function runZodLLM<T>(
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
          `กรุณาแก้ไขฟิลด์ให้ครบตรง schema 100% และส่งกลับมาเป็น JSON object ล้วนเท่านั้น`,
      });
    }
  }
  throw new Error(`${label} failed after ${maxAttempts} attempts: ${lastErr}`);
}

/**
 * Deterministic Structural & Craft Linter (0ms, zero token cost!)
 * Audits measurable screenwriting mechanics: 3-act balance, But/Therefore causality,
 * Show-Don't-Tell prop/silent beats, Thai dialogue pacing, tension arc, Chekhov's Gun, and viral hooks.
 */
export function runDeterministicScreenplayAudit(input: {
  beats: Array<{
    beatId: string;
    actNumber: 1 | 2 | 3;
    connectorFromPrev?: string;
    targetTension: number;
    sceneMode?: string;
    dialogueTh?: string;
  }>;
  storyArchitecture?: StoryArchitecture;
  viralFandomKit?: ViralFandomKit;
  cliffhanger?: string;
  actors?: Array<{ id: string; psychology?: unknown }>;
}): { checks: string[]; penalty: number; missingHints: string[] } {
  const checks: string[] = [];
  const missingHints: string[] = [];
  let penalty = 0;

  const { beats } = input;
  const acts = new Set(beats.map((b) => b.actNumber));
  if (acts.has(1) && acts.has(2) && acts.has(3)) {
    checks.push(`✓ โครงสร้าง 3 องก์ครบถ้วน (${beats.length} บีต)`);
  } else {
    penalty += 10;
    missingHints.push('โครงสร้างยังไม่ครบทั้ง Act 1, Act 2 และ Act 3');
  }

  // Show, Don't Tell check: at least 1 prop_insert or silent visual beat
  const propOrSilentCount = beats.filter(
    (b) => b.sceneMode === 'prop_insert' || b.sceneMode === 'eye_strip_cutin' || !b.dialogueTh?.trim()
  ).length;
  if (propOrSilentCount >= 2) {
    checks.push(`✓ Show, Don't Tell แข็งแรง (${propOrSilentCount} บีตที่ใช้ภาพ/Prop/ความเงียบเล่าเรื่อง)`);
  } else if (propOrSilentCount === 1) {
    checks.push('△ มีช็อต Show, Don’t Tell 1 บีต (เพิ่มช็อต Prop/เงียบอีก 1 บีตจะดูเป็นหนังโรงมากขึ้น)');
    penalty += 2;
  } else {
    penalty += 8;
    missingHints.push('ไม่มีช็อต prop_insert หรือช็อตเงียบเลย (เสี่ยงกลายเป็นตัวละครยืนพูดเรียงกัน)');
  }

  // But / Therefore causality check
  if (beats.length >= 2) {
    const causalBeats = beats
      .slice(1)
      .filter((b) => b.connectorFromPrev && b.connectorFromPrev !== 'HOOK').length;
    const ratio = causalBeats / Math.max(1, beats.length - 1);
    if (ratio >= 0.85) {
      checks.push(`✓ กฎ But / Therefore ผ่าน (${Math.round(ratio * 100)}% ของการเชื่อมฉากเป็นเหตุเป็นผล)`);
    } else {
      penalty += 5;
      missingHints.push('ควรระบุความเชื่อมโยง BUT / THEREFORE / TWIST_REVERSAL ให้ครบทุกบีต');
    }
  }

  // Tension escalation check
  const act1 = beats.filter((b) => b.actNumber === 1);
  const act3 = beats.filter((b) => b.actNumber === 3);
  if (act1.length > 0 && act3.length > 0) {
    const a1Avg = act1.reduce((s, b) => s + b.targetTension, 0) / act1.length;
    const a3Peak = Math.max(...act3.map((b) => b.targetTension));
    if (a3Peak >= a1Avg + 2.0) {
      checks.push(`✓ กราฟอารมณ์ไต่ระดับดี (Act 1 เฉลี่ย ${a1Avg.toFixed(1)} → Act 3 พีค ${a3Peak.toFixed(1)})`);
    } else {
      penalty += 6;
      missingHints.push(`ความตึงเครียดองก์ 3 (${a3Peak.toFixed(1)}) ยังไม่พุ่งเหนือองก์ 1 (${a1Avg.toFixed(1)}) ชัดพอ`);
    }
  }

  // Thai dialogue conciseness check (mobile/short-film breath)
  const overlongBeats = beats.filter((b) => (b.dialogueTh?.trim().length || 0) > 155);
  if (overlongBeats.length === 0) {
    checks.push('✓ ความยาวบทพูดทุกช็อตกระชับเหมาะกับจังหวะหนังสั้น 60–90 วิ');
  } else {
    penalty += Math.min(8, overlongBeats.length * 3);
    missingHints.push(
      `พบ ${overlongBeats.length} ช็อตที่บทพูดยาวเกิน 155 ตัวอักษร (${overlongBeats.map((b) => b.beatId).join(', ')}) — ควรหั่นให้คมขึ้น`
    );
  }

  // Chekhov's Gun Setup-Payoff check
  const spCount = input.storyArchitecture?.setupPayoffs?.length || 0;
  if (spCount >= 1) {
    checks.push(`✓ มี Chekhov's Gun Setup → Payoff ชัดเจน (${spCount} คู่)`);
  } else {
    penalty += 4;
    missingHints.push("ยังไม่มีการวางปม-ตบปม (Chekhov's Gun Setup → Payoff) ที่เชื่อมองก์ 1 กับองก์ 3");
  }

  // Character psychology depth check
  const deepActorCount = (input.actors || []).filter((a) => Boolean(a.psychology)).length;
  if (deepActorCount >= 2) {
    checks.push(`✓ ตัวละครมีมิติจิตวิทยา Want/Need/Ghost/Lie ครบ (${deepActorCount} ตัวละคร)`);
  } else if (deepActorCount === 0) {
    penalty += 4;
    missingHints.push('ตัวละครยังขาดโปรไฟล์จิตวิทยา (Want vs Need / Ghost / The Lie)');
  }

  // Viral Fandom & Cliffhanger check
  if (input.cliffhanger?.trim() && input.viralFandomKit?.pinnedCommentBaitTh?.trim()) {
    checks.push('✓ ครบสูตร Viral Fandom (Zeigarnik Cliffhanger + Pinned Comment Bait + Audio Hook)');
  } else {
    penalty += 5;
    missingHints.push('ควรเสริม Cliffhanger แบบ Zeigarnik และคำถามปักหมุดคอมเมนต์ชวนถกเถียง');
  }

  return { checks, penalty, missingHints };
}

function computeWeightedScore(pillars: ScriptScorecard['pillars'], detPenalty: number): number {
  const raw =
    pillars.hookPower.score * 0.16 +
    pillars.causalityTightness.score * 0.13 +
    pillars.characterDepth.score * 0.13 +
    pillars.subtextShowDontTell.score * 0.13 +
    pillars.emotionalPacingAndWhiplash.score * 0.12 +
    pillars.dialogueCraftThai.score * 0.13 +
    pillars.cliffhangerZeigarnik.score * 0.10 +
    pillars.viralShareAndFandom.score * 0.10;
  return Math.max(0, Math.min(100, Math.round(raw - detPenalty * 0.35)));
}

const STAGE1_ARCHITECT_PROMPT = `คุณคือ "Showrunner & Story Architect ระดับออสการ์ / ปาล์มทองคำ + นักปั้นซีรีส์ไวรัล" ของ SakugaForge Writers' Room v9
หน้าที่ของคุณคือวาง "สถาปัตยกรรมเรื่อง (Story Architecture)" และ "จิตวิทยาตัวละครเชิงลึก" ก่อนเริ่มเขียนบทจริง

กระบวนการคิดในห้องเขียนบท (บังคับทำในหัวก่อนสรุป JSON):
1. คิดพล็อต 3 มุมที่แตกต่างกัน -> ตัดมุมที่ซ้ำซาก/เดาทางง่ายทิ้ง (บันทึกเหตุผลไว้ใน \`rejectedClicheNote\`) แล้วเลือกมุมที่ทั้ง "ลึก คม หักมุม สะใจ และคนไทยแชร์ต่อ" ที่สุด!
2. ออกแบบ **Opening Hook 0–2.5 วินาที**: ต้องดึงความสนใจด้วยภาพ/Prop/ความไม่ยุติธรรม/คำพูดช็อกทันที ห้ามเปิดแบบเกริ่นเรื่อยเปื่อย
3. สร้าง **But / Therefore Causality Chain**: บีตทุกอันต้องระบุ \`connectorFromPrev\` ("HOOK" | "THEREFORE" | "BUT" | "MEANWHILE_IRONY" | "TWIST_REVERSAL") ห้ามเล่าแบบ "แล้วก็... แล้วก็..."
4. วาง **Chekhov's Gun (Setup → Payoff)** อย่างน้อย 1–2 คู่ ที่ปูไว้เนียนๆ ในองก์ 1 แล้วฟาดคืนอย่างเจ็บแสบในองก์ 3
5. วาง **Dramatic Irony** (คนดูรู้ความลับก่อนตัวร้าย) + **Moral Dilemma** (ทางเลือกที่บีบหัวใจ) + **Spatial/Visual Metaphor** (สัญลักษณ์ภาพแบบบงจุนโฮ/A24/GDH)
6. สร้าง **Character Psychology** ให้ตัวละครหลักครบทุกคน: \`externalWant\`, \`internalNeed\`, \`ghostWound\`, \`theLie\`, \`fatalFlaw\`, \`speechPattern\` (สำเนียงและจังหวะพูดไทยที่แยกออกได้แม้ไม่เห็นชื่อ!), \`catchphrase\`, \`visualSignatureProp\`, \`secretOrHiddenCard\`
7. สร้าง **Viral Fandom Kit**:
   - \`zeigarnikCliffhangerType\`: ประเภทการตัดจบค้างคาที่ทำให้คนดูต้องกดติดตามตอนต่อไป
   - \`pinnedCommentBaitTh\`: คำถามปักหมุดใต้คลิปที่แบ่งทีม/กระตุ้นคนไทยคอมเมนต์ถล่ม
   - \`quotableAudioHookTh\`: 1 ประโยคทองที่คมจนคนเอาเสียงไปทำคลิป/มีมต่อได้
   - \`hiddenLoreEasterEgg\`: รายละเอียดลับที่ซ่อนให้แฟนคลับแกะทฤษฎีและวนดูซ้ำ!

ส่งออกเป็น JSON object ล้วนเท่านั้นตาม schema:
{
  "workingTitle": "ชื่อตอนภาษาไทยชวนหยุดนิ้ว",
  "subtitle": "คำโปรยสั้นๆ",
  "genre": "satire_comedy | thriller | slice_of_life | romance | anime_action | knowledge_explainer",
  "storyArchitecture": {
    "directorStyle": "hybrid_viral_auteur",
    "logline": "1 ประโยค pitch แบบฮอลลีวูด (ตัวละคร + จุดแตกหัก + เดิมพัน + มุมหัก)",
    "themeQuestion": "คำถามทางศีลธรรม/สังคมที่หนังตั้งไว้โดยไม่เทศนา",
    "openingHook": {
      "type": "visual_prop_shock | in_media_res | ironic_contrast | moral_injustice | mystery_question",
      "first2SecVisual": "ภาพและเสียงใน 0–2 วินาทีแรก",
      "hookLineTh": "ประโยคเปิดชวนอึ้ง (ถ้ามี)"
    },
    "dramaticIrony": "ความลับที่คนดูรู้ก่อนตัวละครเป้าหมาย",
    "moralDilemma": "ทางเลือกบีบคั้นระหว่าง 2 คุณค่าหรือราคาที่ต้องจ่าย",
    "spatialOrVisualMetaphor": "สัญลักษณ์เชิงพื้นที่หรือวัตถุที่สะท้อนแก่นเรื่อง",
    "setupPayoffs": [
      { "id": "sp1", "setupBeatId": "b01", "setupCue": "...", "payoffBeatId": "b07", "payoffTwist": "..." }
    ],
    "subtextHighlights": ["ฉากที่ปากพูดอย่างหนึ่งแต่ใจหมายถึงอีกอย่างหนึ่ง"],
    "rejectedClicheNote": "มุมซ้ำซากที่ตัดทิ้งเพราะ..."
  },
  "viralFandomKit": {
    "zeigarnikCliffhangerType": "ironic_reversal | reveal_cut | threat_suspended | reaction_freeze | binary_choice",
    "pinnedCommentBaitTh": "คำถามปักหมุดชวนถกเถียง",
    "quotableAudioHookTh": "ประโยคทองไวรัลสั้นคม",
    "hiddenLoreEasterEgg": "เบาะแสลับสำหรับแฟนคลับสายแกะ Lore",
    "thumbnailPsychology": "เหตุผลเชิงจิตวิทยาที่ปกนี้หยุดนิ้วคนได้",
    "socialCaptionTh": "แคปชันโพสต์ TikTok/Reels/Shorts",
    "hashtags": ["#ละครสั้น2D", "#อนิเมะไทย"]
  },
  "characterArcsInEpisode": [
    {
      "actorId": "ton",
      "name": "ต้น",
      "role": "protagonist",
      "archetype": "office_worker",
      "psychology": {
        "externalWant": "...",
        "internalNeed": "...",
        "ghostWound": "...",
        "theLie": "...",
        "fatalFlaw": "...",
        "moralLine": "...",
        "speechPattern": "...",
        "catchphrase": "...",
        "visualSignatureProp": "...",
        "secretOrHiddenCard": "...",
        "arcStage": "escalation"
      },
      "episodeShift": "การเปลี่ยนแปลงทางอารมณ์หรือสถานะในตอนนี้"
    }
  ],
  "beatOutline": [
    {
      "beatId": "b01",
      "actNumber": 1,
      "connectorFromPrev": "HOOK",
      "purpose": "...",
      "targetTension": 4.5,
      "recommendedMode": "prop_insert"
    }
  ]
}`;

const STAGE2_SCREENWRITER_PROMPT = `คุณคือ "Head Screenwriter & Thai Dialogue Master" ของ SakugaForge Writers' Room v9
หน้าที่ของคุณคือแปลง \`StoryArchitecture\` จาก Stage 1 ให้กลายเป็นบทหนังสั้น 2D ฉบับสมบูรณ์ที่**ทุกบรรทัดเฉียบคมเหมือนหนังโรง GDH / Bong Joon-ho / Pixar ผสานจังหวะไวรัล**

กฎเหล็กการเขียนบทระดับรางวัล:
1. **รักษาวงจร But / Therefore 100%**: ระบุ \`connectorFromPrev\` ให้ตรงทุกบีต
2. **Show, Don't Tell แท้จริง**:
   - ต้องมีอย่างน้อย 1–2 บีตที่เป็น \`prop_insert\` (แชทมือถือ, นาฬิกา, หน้าจอแล็ปท็อป, ยอดเงิน, คัตอินดวงตา) หรือช็อตเงียบไร้บทพูด (\`dialogueTh\` ว่าง) ให้ภาพ + เสียง Foley เล่าเรื่องเอง!
   - ใส่ \`subtextIntent\` ในทุกบีตบทสนทนา เพื่อบอก Agent 2 (Cinematographer) ว่าสีหน้า/สายตาต้องแสดงอารมณ์ซ่อนเร้นอะไร!
3. **บทพูดภาษาไทยธรรมชาติระดับหนังโรง (ห้ามเหมือนแปลจากอังกฤษ!)**:
   - ใช้คำพูดคนไทยจริง กระชับ ช็อตละ 1–2 ประโยค (8–22 คำ, ห้ามเกิน 140 ตัวอักษรต่อช็อต!)
   - แยกน้ำเสียงตัวละครตาม \`speechPattern\` ใน Psychology ชัดเจน (เช่น ต้นพูดหน้าตายประชดนิ่ม, บอสพูดหวานเคลือบยาพิษ, เมย์พูดตรงแทงใจ)
   - ใช้เครื่องหมาย \`...\`, \`!\`, \`?\` และเว้นวรรคระหว่างประโยคให้ชัดเจน (ระบบซับไตเติ้ล v8 จะแสดงเครื่องหมายเหล่านี้เป๊ะๆ!)
   - บรรจุ \`quotableAudioHookTh\` จาก Fandom Kit ลงในจุดพีคอย่างเป็นธรรมชาติ
4. **ค่า Enum ที่ใช้ได้เท่านั้น**:
   - \`setting\`: "office_night" | "meeting_room" | "cafe_rain" | "condo_bedroom" | "bangkok_street" | "corridor_door" | "cyber_alley" | "war_room" | "rooftop_rain" | "server_vault" | "sunset_bridge" | "void_interrogation"
   - \`archetype\`: "office_worker" | "boss_exec" | "cafe_girl" | "street_youth" | "cyber_agent" | "tech_founder" | "rogue_ai" | "detective"
   - \`voiceProfile\`: "young_male_tech" | "pro_female_expert" | "playful_ai" | "mature_narrator" | "energetic_teen" | "doc_narrator"
   - \`voiceEmotionTag\`: "whisper" | "calm" | "tense" | "shouting" | "sarcastic" | "panicked" | "deadpan"
   - \`colorGradePreset\`: "pop_satire" | "office_fluorescent" | "warm_cafe" | "sunset_nostalgia" | "cyber_teal_orange" | "cold_thriller" | "warm_hope" | "crimson_alert"
   - \`bgmTrack\`: "upbeat" | "chill" | "doc_piano" | "cinema_thriller" | "suspense" | "cyber_beat" | "tense"
   - \`sceneMode\`: "establishing" | "dialogue_staging" | "two_shot" | "over_the_shoulder" | "reaction_closeup" | "eye_strip_cutin" | "action_walk" | "prop_insert" | "split_comedy" | "climax_sakuga" (ห้ามแต่งชื่ออื่นเด็ดขาด!)
5. **โครงสร้างทุกบีตใน \`beats[]\` ต้องมีครบ**: \`beatId\`, \`actNumber\` (1|2|3), \`connectorFromPrev\`, \`targetTension\` (ตัวเลข 0–10 ห้ามเว้น!), \`sceneMode\`, \`speakerActorId\`, \`secondaryActorId\` (ถ้ามี), \`setting\`, \`actionSummary\`, \`subtextIntent\`, \`dialogueTh\` (หรือเว้นว่างถ้าเป็นช็อตเงียบ), \`voiceEmotionTag\`, \`locationSlate\` (เฉพาะฉากเปิดหรือเปลี่ยนสถานที่), \`foleyHint\`

ส่งออกเป็น JSON object ล้วนเท่านั้น (ต้องมีครบ: title, subtitle, genre, bgmMode, bgmTrack, episodeSummary, cliffhanger, openPlotThreads, resolvedPlotThreads, thumbnail, actors [แนบ psychology ครบ!], beats, storyArchitecture, viralFandomKit)`;

const STAGE3_CRITIC_PROMPT = `คุณคือ "Script Doctor & Festival/Viral Jury Critic" ที่โหดและแม่นยำที่สุด (มาตรฐานร่วมของ Sundance/Cannes + Pixar Braintrust + Top Viral TikTok Showrunners)
จงวิจารณ์บทหนังสั้นอย่างตรงไปตรงมา **ห้ามให้คะแนนเฟ้อ** (บทธรรมดาได้ 68–76, บทดีมากได้ 82–88, บทระดับมาสเตอร์พีซเท่านั้นที่ได้ 90+)

เกณฑ์ให้คะแนน 8 เสาหลัก (0–100 ต่อเสา):
1. \`hookPower\`: 0–2.5 วินาทีแรกหยุดนิ้วคนดูได้จริงไหม? เปิดด้วย Conflict/Prop/Mystery ทันทีหรือยังเกริ่นช้า?
2. \`causalityTightness\`: ทุกบีตเชื่อมด้วย But / Therefore แน่นไหม หรือแอบเล่าแบบ "แล้วก็... แล้วก็..."?
3. \`characterDepth\`: ตัวละครมี Want vs Need, ปม (Ghost/Lie), และเสียงพูดต่างกันชัดเจนหรือแบนเป็นกระดาษ?
4. \`subtextShowDontTell\`: ใช้ภาพ/Prop/ความเงียบและนัยยะซ่อนเร้นแทนการพูดอธิบายตรงๆ ได้เก่งแค่ไหน?
5. \`emotionalPacingAndWhiplash\`: จังหวะไต่ระดับอารมณ์ จุดพลิกกลางเรื่อง และจุดพีคองก์ 3 สะเทือนใจ/สะใจแค่ไหน?
6. \`dialogueCraftThai\`: ภาษาไทยธรรมชาติเหมือนคนไทยพูดจริง คม มีจังหวะตบมุก/เชือดนิ่ม ไร้กลิ่นแปลภาษา AI หรือไม่?
7. \`cliffhangerZeigarnik\`: ตอนจบสร้างความค้างคา (Mental Itch) อยากกดติดตามดูตอนต่อไปแรงแค่ไหน?
8. \`viralShareAndFandom\`: มีประโยคทองน่าแคป, ประเด็นถกเถียงในคอมเมนต์, และ Easter Egg ให้คนดูซ้ำไหม?

ส่งออกเป็น JSON object ล้วนเท่านั้น:
{
  "pillars": {
    "hookPower": { "score": 85, "note": "..." },
    "causalityTightness": { "score": 84, "note": "..." },
    "characterDepth": { "score": 86, "note": "..." },
    "subtextShowDontTell": { "score": 82, "note": "..." },
    "emotionalPacingAndWhiplash": { "score": 88, "note": "..." },
    "dialogueCraftThai": { "score": 87, "note": "..." },
    "cliffhangerZeigarnik": { "score": 90, "note": "..." },
    "viralShareAndFandom": { "score": 86, "note": "..." }
  },
  "strengths": ["จุดแข็ง 1", "จุดแข็ง 2"],
  "weaknesses": ["จุดอ่อนที่ต้องแก้แบบระบุ beatId ชัดเจน"],
  "rewriteDirectives": ["คำสั่งแก้บทแบบเฉพาะเจาะจง 1", "คำสั่งแก้บท 2"],
  "verdictTh": "สรุปคำตัดสินของ Script Doctor 1–2 ประโยค"
}`;

const STAGE4_REWRITE_PROMPT = `คุณคือ "Hollywood Script Doctor & Punch-Up Master"
คุณได้รับบท \`WritersRoomScreenplay\` พร้อมคำวิจารณ์และ \`rewriteDirectives\` จากคณะกรรมการ Critic
หน้าที่ของคุณคือ **ผ่าตัดแก้ไขเฉพาะจุดที่อ่อนให้พุ่งระดับ 90+ (Grade S)** โดย:
- รักษาความแข็งแรงของจุดที่ Critic ชมไว้ทั้งหมด (ห้ามทำส่วนที่ดีอยู่แล้วพัง!)
- เกลาบทพูดไทยที่แบนหรืออธิบายตรงเกินไปให้คม แสบ มี Subtext และเป็นภาษาพูดธรรมชาติ
- ยกระดับ 0–2.5s Hook, Chekhov's Gun Setup-Payoff, และ Zeigarnik Cliffhanger ให้แรงขึ้นชัดเจน
- รักษา actorId, โครงสร้าง JSON, และค่า enum ทั้งหมดให้ผ่าน Zod Schema 100%

ส่งออกเป็น JSON object ล้วนของ \`WritersRoomScreenplay\` ฉบับปรับปรุงแล้วเท่านั้น`;

const SERIES_FORGE_PROMPT = `คุณคือ "Showrunner & Franchise Creator ระดับโลก" (ผสานมาตรฐาน Vince Gilligan + Bong Joon-ho + Pixar + Indie Animated Fandom อย่าง Digital Circus / GDH)
หน้าที่ของคุณคือรับไอเดียตั้งต้น 1 ประโยค แล้วสร้าง **คัมภีร์ซีรีส์ฉบับสมบูรณ์ (Series Bible v9)** ที่ออกแบบมาเพื่อ "สร้างฐานแฟนคลับและไวรัลระยะยาว"

องค์ประกอบบังคับ:
1. \`seriesId\`: ภาษาอังกฤษตัวพิมพ์เล็กขีดกลางสั้นจำง่าย (เช่น \`midnight-memory-cafe\`)
2. \`worldLore\`: โลกของเรื่องที่มี "กฎเฉพาะตัว" และความขัดแย้งทางสังคม/อารมณ์ที่ผลิตตอนต่อได้ไม่รู้จบ
3. \`recurringActors\` (3 ตัวละครหลักที่บุคลิกตัดกันสุดขั้ว):
   - ต้องมี \`psychology\` ครบทุกฟิลด์ (\`externalWant\`, \`internalNeed\`, \`ghostWound\`, \`theLie\`, \`fatalFlaw\`, \`moralLine\`, \`speechPattern\`, \`catchphrase\`, \`visualSignatureProp\`, \`secretOrHiddenCard\`, \`arcStage\`)
   - \`archetype\` จาก enum เท่านั้น: "office_worker" | "boss_exec" | "cafe_girl" | "street_youth" | "cyber_agent" | "tech_founder" | "rogue_ai" | "detective"
   - \`voiceProfile\` จาก enum: "young_male_tech" | "pro_female_expert" | "playful_ai" | "mature_narrator" | "energetic_teen" | "doc_narrator"
   - \`voiceEmotionDefault\` จาก enum: "whisper" | "calm" | "tense" | "shouting" | "sarcastic" | "panicked" | "deadpan"
   - \`signatureVisual\`: ออกแบบให้ผ่าน "Silhouette Test" จำได้ทันทีจากเงาและสีประจำตัว!
4. \`relationships\`: ตารางความสัมพันธ์เชิงอำนาจและ Subtext ซ่อนเร้นระหว่างตัวละครหลัก (อย่างน้อย 2–3 คู่)
5. \`seasonArc\`: แผนโครงเรื่อง Season 1 จำนวน 5 ตอน (EP.1 Pilot Hook -> EP.2 Escalation -> EP.3 Mid-Season Twist -> EP.4 Darkest Hour -> EP.5 Season Finale & Season 2 Cliffhanger!)
6. \`fandomStrategy\`: กลยุทธ์สร้างแฟนด้อม (แฟนตาซีทางอารมณ์, Motif ภาพซ้ำ, ประเด็นถกเถียงแบ่งทีมในคอมเมนต์, ระบบ Easter Egg ให้แฟนคลับแกะทฤษฎี)

ส่งออกเป็น JSON object ล้วนเท่านั้นตาม SeriesForgeOutputSchema`;

/**
 * Evaluates any screenplay (or draft beats) via Deterministic Linter + AI Festival/Viral Script Doctor.
 */
export async function evaluateScreenplayWithScriptDoctor(
  adapter: LLMAdapter,
  screenplay: WritersRoomScreenplay,
  directorStyle: DirectorStyleId,
  minPassScore = 85,
  rewriteRoundsPerformed = 0
): Promise<ScriptScorecard> {
  const det = runDeterministicScreenplayAudit({
    beats: screenplay.beats,
    storyArchitecture: screenplay.storyArchitecture,
    viralFandomKit: screenplay.viralFandomKit,
    cliffhanger: screenplay.cliffhanger,
    actors: screenplay.actors,
  });

  const playbook = getDirectorStylePlaybook(directorStyle);

  const criticRaw = await runZodLLM(
    adapter,
    [
      { role: 'system', content: STAGE3_CRITIC_PROMPT },
      {
        role: 'user',
        content:
          `เลนส์ผู้กำกับเป้าหมาย: ${playbook.nameEn} (${playbook.inspirations.join(', ')})\n` +
          `ผลตรวจโครงสร้างอัตโนมัติ (Deterministic Checks):\n${det.checks.join('\n')}\n` +
          (det.missingHints.length > 0 ? `จุดบกพร่องเชิงโครงสร้าง:\n- ${det.missingHints.join('\n- ')}\n` : '') +
          `\nบทที่ต้องประเมิน:\n${JSON.stringify(screenplay, null, 2)}`,
      },
    ],
    CriticEvaluationRawSchema,
    'Stage 3 (Script Doctor Critic)'
  );

  const overallScore = computeWeightedScore(criticRaw.pillars, det.penalty);
  const criticalMin = Math.min(
    criticRaw.pillars.hookPower.score,
    criticRaw.pillars.causalityTightness.score,
    criticRaw.pillars.dialogueCraftThai.score,
    criticRaw.pillars.cliffhangerZeigarnik.score
  );
  const passedGreenlight = overallScore >= minPassScore && criticalMin >= 76;

  return ScriptScorecardSchema.parse({
    overallScore,
    grade: computeLetterGrade(overallScore),
    passedGreenlight,
    rewriteRoundsPerformed,
    pillars: criticRaw.pillars,
    deterministicChecks: det.checks,
    strengths: criticRaw.strengths,
    weaknesses: [...det.missingHints, ...criticRaw.weaknesses].slice(0, 8),
    rewriteDirectives: criticRaw.rewriteDirectives,
    verdictTh: criticRaw.verdictTh,
  });
}

/**
 * Full 4-Stage Auteur Writers' Room Pipeline:
 * 1. Showrunner Story Architecture (3-angle deliberation, But/Therefore, Psychology, Fandom Kit)
 * 2. Head Screenwriter (Natural Thai spoken dialogue + Show-Don't-Tell beats + Subtext)
 * 3. Script Doctor Critic (Deterministic audit + 8-pillar Festival/Viral Scorecard)
 * 4. Conditional Punch-Up Rewrite (fires automatically if score < minPassScore, then re-scores!)
 */
export async function runAuteurWritersRoom(
  options: WritersRoomOptions
): Promise<WritersRoomResult> {
  const adapter = new LLMAdapter(options.llm);
  const targetSeconds = Math.max(25, Math.min(120, options.targetSeconds ?? 65));
  const targetShots = Math.max(6, Math.min(14, Math.round(targetSeconds / 7.5)));
  const minPassScore = options.minPassScore ?? 85;
  const enableRewrite = options.enableRewritePass ?? true;

  const seriesBible = options.seriesId ? loadSeriesBible(options.seriesId) : null;
  const resolvedEpisodeNum = seriesBible
    ? (options.episodeNumber ?? getNextEpisodeNumber(seriesBible))
    : options.episodeNumber;

  const primaryStyle: DirectorStyleId =
    options.directorStyle || seriesBible?.directorStyle || 'hybrid_viral_auteur';
  const secondaryStyle = options.secondaryStyle;
  const playbook = getDirectorStylePlaybook(primaryStyle);
  const directorPromptBlock = buildDirectorStylePromptBlock(primaryStyle, secondaryStyle);
  const seriesPromptBlock = seriesBible
    ? `\n\n${buildSeriesContextPrompt(seriesBible, resolvedEpisodeNum)}`
    : '';

  // ==================== STAGE 1: SHOWRUNNER & STORY ARCHITECT ====================
  options.onProgress?.(
    'architect',
    `Stage 1 (Showrunner Architect — ${playbook.nameEn}): กำลังวิเคราะห์ 3 มุมเรื่อง วางผัง But/Therefore, จิตวิทยาตัวละคร และ Viral Fandom Kit...`
  );

  const stage1 = await runZodLLM(
    adapter,
    [
      { role: 'system', content: STAGE1_ARCHITECT_PROMPT },
      {
        role: 'user',
        content:
          `${directorPromptBlock}\n\n` +
          `พล็อตเรื่อง / โจทย์ตอน: "${options.concept}"\n` +
          `ความยาวเป้าหมาย: ประมาณ ${targetSeconds} วินาที (~${targetShots} บีต แบ่ง Act 1 / 2 / 3 ชัดเจน)\n` +
          `ต้องใส่ directorStyle="${primaryStyle}"` +
          (secondaryStyle ? ` และ secondaryStyle="${secondaryStyle}"` : '') +
          seriesPromptBlock,
      },
    ],
    Stage1ArchitectOutputSchema,
    'Stage 1 (Story Architect)'
  );

  // ==================== STAGE 2: DIALOGUE & BEAT SCREENWRITER ====================
  options.onProgress?.(
    'screenwriter',
    `Stage 2 (Head Screenwriter): กำลังเขียนบทพูดภาษาไทยธรรมชาติ + Show, Don't Tell + Subtext (${stage1.beatOutline.length} บีต)...`
  );

  let screenplay = await runZodLLM(
    adapter,
    [
      { role: 'system', content: STAGE2_SCREENWRITER_PROMPT },
      {
        role: 'user',
        content:
          `${directorPromptBlock}\n\n` +
          `นี่คือ Story Architecture, จิตวิทยาตัวละคร และโครงบีตที่ Showrunner ล็อกไว้แล้วจาก Stage 1:\n` +
          `${JSON.stringify(stage1, null, 2)}\n\n` +
          `จงเขียนบทพูดภาษาไทยที่เฉียบ คม มีชีวิตชีวา และฉากเล่าเรื่องด้วยภาพให้ครบทุกบีต โดยใช้สีและข้อมูลตัวละครที่สอดคล้องกับ Series Bible (ถ้ามี)` +
          seriesPromptBlock,
      },
    ],
    WritersRoomScreenplaySchema,
    'Stage 2 (Head Screenwriter)',
    3,
    (raw) => sanitizeWritersRoomScreenplayRaw(raw, stage1)
  );

  // Ensure chosen directorStyle tags are preserved accurately
  screenplay.storyArchitecture.directorStyle = primaryStyle;
  if (secondaryStyle) {
    screenplay.storyArchitecture.secondaryStyle = secondaryStyle;
  }

  // ==================== STAGE 3: SCRIPT DOCTOR CRITIC ====================
  options.onProgress?.(
    'critic',
    `Stage 3 (Script Doctor Critic): กำลังให้คะแนน 8 เสาหลัก (Hook / But-Therefore / Subtext / Thai Craft / Viral Fandom)...`
  );

  const initialScorecard = await evaluateScreenplayWithScriptDoctor(
    adapter,
    screenplay,
    primaryStyle,
    minPassScore,
    0
  );

  let finalScorecard = initialScorecard;

  // ==================== STAGE 4: SURGICAL PUNCH-UP REWRITE (IF NEEDED) ====================
  if (enableRewrite && !initialScorecard.passedGreenlight) {
    options.onProgress?.(
      'rewrite',
      `Stage 4 (Script Doctor Rewrite): คะแนนรอบแรก ${initialScorecard.overallScore}/100 (${initialScorecard.grade}) ต่ำกว่าเกณฑ์ ${minPassScore} — กำลังผ่าตัดเกลาบทตามคำวิจารณ์...`
    );

    const rewritten = await runZodLLM(
      adapter,
      [
        { role: 'system', content: STAGE4_REWRITE_PROMPT },
        {
          role: 'user',
          content:
            `${directorPromptBlock}\n\n` +
            `บทต้นฉบับ (คะแนน ${initialScorecard.overallScore}/100):\n${JSON.stringify(screenplay, null, 2)}\n\n` +
            `ผลประเมินจาก Script Doctor Critic:\n${JSON.stringify(initialScorecard, null, 2)}\n\n` +
            `จงแก้จุดอ่อนทั้งหมดให้คมระดับ S-Tier โดยยังคงรูปแบบ JSON ของ WritersRoomScreenplay ครบทุกฟิลด์!`,
        },
      ],
      WritersRoomScreenplaySchema,
      'Stage 4 (Script Doctor Rewrite)',
      3,
      (raw) => sanitizeWritersRoomScreenplayRaw(raw, stage1)
    );

    rewritten.storyArchitecture.directorStyle = primaryStyle;
    if (secondaryStyle) rewritten.storyArchitecture.secondaryStyle = secondaryStyle;

    const rescored = await evaluateScreenplayWithScriptDoctor(
      adapter,
      rewritten,
      primaryStyle,
      minPassScore,
      1
    );

    // Keep the strictly higher-scoring screenplay so a rewrite can NEVER regress quality!
    if (rescored.overallScore >= initialScorecard.overallScore) {
      screenplay = rewritten;
      finalScorecard = rescored;
    } else {
      finalScorecard = {
        ...initialScorecard,
        rewriteRoundsPerformed: 1,
      };
    }
  }

  return {
    screenplay,
    scorecard: finalScorecard,
    initialScorecard:
      finalScorecard.rewriteRoundsPerformed > 0 ? initialScorecard : undefined,
  };
}

function projectToSyntheticScreenplay(
  project: CinemaProject,
  styleId: DirectorStyleId
): WritersRoomScreenplay {
  const syntheticBeats: WritersRoomBeat[] = project.shots.map((s, idx) => ({
    beatId: s.shotId,
    actNumber: s.actNumber,
    connectorFromPrev: idx === 0 ? 'HOOK' : 'THEREFORE',
    targetTension: s.emotionalTension,
    sceneMode: s.dramaStage?.sceneMode || 'dialogue_staging',
    speakerActorId: s.performance.actorId,
    secondaryActorId: s.performance.secondaryActorId,
    setting: s.setting,
    actionSummary:
      s.dramaStage?.actorsOnStage
        ?.map((a) => `${a.actorId}:${a.action}(${a.expression})`)
        .join(', ') ||
      s.shotType ||
      'medium',
    dialogueTh: s.audio.dialogueTh,
    voiceEmotionTag: s.audio.voiceEmotionTag,
    locationSlate: s.dramaStage?.locationSlate,
  }));

  const fallbackArch: StoryArchitecture = project.storyArchitecture || {
    directorStyle: styleId,
    logline: project.episodeSummary || `${project.title} — ${project.subtitle}`,
    themeQuestion: 'ความขัดแย้งหลักของเรื่อง',
    openingHook: {
      type: 'visual_prop_shock',
      first2SecVisual: syntheticBeats[0]?.actionSummary || project.title,
      hookLineTh: syntheticBeats[0]?.dialogueTh,
    },
    dramaticIrony: 'ประเมินจากบทภาพและบทพูดจริง',
    moralDilemma: 'ประเมินจากบทภาพและบทพูดจริง',
    spatialOrVisualMetaphor: 'ประเมินจากฉากและพร็อพจริง',
    setupPayoffs: [],
    subtextHighlights: [],
  };

  const fallbackKit: ViralFandomKit = project.viralFandomKit || {
    zeigarnikCliffhangerType: 'ironic_reversal',
    pinnedCommentBaitTh: project.cliffhanger || 'คุณคิดยังไงกับตอนจบนี้?',
    quotableAudioHookTh:
      project.shots
        .map((s) => s.audio.dialogueTh)
        .filter(Boolean)
        .slice(-1)[0] || project.title,
    hiddenLoreEasterEgg: 'ยังไม่ระบุ',
    thumbnailPsychology: project.thumbnail?.headline || project.title,
    socialCaptionTh: `${project.title} ${project.subtitle}`.trim(),
    hashtags: [],
  };

  return {
    title: project.title,
    subtitle: project.subtitle,
    genre: project.genre || 'satire_comedy',
    bgmMode: project.bgmMode,
    bgmTrack: project.bgmTrack,
    episodeSummary: project.episodeSummary,
    cliffhanger: project.cliffhanger,
    openPlotThreads: project.openPlotThreads || [],
    resolvedPlotThreads: project.resolvedPlotThreads || [],
    thumbnail: {
      headline: project.thumbnail?.headline || project.title,
      badge: project.thumbnail?.badge || '2D SHORT DRAMA',
      colorGradePreset: project.thumbnail?.colorGradePreset || 'pop_satire',
      heroActorId: project.thumbnail?.heroActorId || project.actors[0]?.id,
      setting: project.thumbnail?.setting || project.shots[0]?.setting || 'office_night',
    },
    actors: project.actors,
    beats: syntheticBeats,
    storyArchitecture: fallbackArch,
    viralFandomKit: fallbackKit,
  };
}

/**
 * Runs our 8-Pillar Festival + Viral Script Doctor directly on ANY existing CinemaProject JSON!
 */
export async function auditExistingCinemaProject(
  project: CinemaProject,
  options?: { directorStyle?: DirectorStyleId; llm?: Partial<LLMConfig> }
): Promise<ScriptScorecard> {
  const adapter = new LLMAdapter(options?.llm);
  const styleId: DirectorStyleId =
    options?.directorStyle || project.directorStyle || 'hybrid_viral_auteur';
  const syntheticScreenplay = projectToSyntheticScreenplay(project, styleId);
  return evaluateScreenplayWithScriptDoctor(adapter, syntheticScreenplay, styleId, 85, 0);
}

/**
 * One-Click Surgical Punch-Up on ANY existing CinemaProject JSON:
 * Audits 8 pillars -> Rewrites weak hooks/exposition/dialogue/cliffhanger -> Re-scores!
 */
export async function punchUpExistingScreenplay(
  project: CinemaProject,
  options?: {
    directorStyle?: DirectorStyleId;
    secondaryStyle?: DirectorStyleId;
    minPassScore?: number;
    llm?: Partial<LLMConfig>;
    onProgress?: (stage: 'critic' | 'rewrite', msg: string) => void;
  }
): Promise<{
  screenplay: WritersRoomScreenplay;
  beforeScorecard: ScriptScorecard;
  afterScorecard: ScriptScorecard;
  improved: boolean;
}> {
  const adapter = new LLMAdapter(options?.llm);
  const styleId: DirectorStyleId =
    options?.directorStyle || project.directorStyle || 'hybrid_viral_auteur';
  const minPassScore = options?.minPassScore ?? 85;
  const directorPromptBlock = buildDirectorStylePromptBlock(styleId, options?.secondaryStyle);

  const baseScreenplay = projectToSyntheticScreenplay(project, styleId);

  options?.onProgress?.(
    'critic',
    `Stage 3 (Script Doctor): กำลังวินิจฉัยจุดอ่อน 8 ด้านของ "${project.title}" ก่อนผ่าตัดเกลาบท...`
  );
  const beforeScorecard = await evaluateScreenplayWithScriptDoctor(
    adapter,
    baseScreenplay,
    styleId,
    minPassScore,
    0
  );

  options?.onProgress?.(
    'rewrite',
    `Stage 4 (Surgical Punch-Up): คะแนนเดิม ${beforeScorecard.overallScore}/100 (${beforeScorecard.grade}) — กำลังรีไรต์แก้รูรั่วและยกระดับ Subtext + Cliffhanger...`
  );

  const rewritten = await runZodLLM(
    adapter,
    [
      { role: 'system', content: STAGE4_REWRITE_PROMPT },
      {
        role: 'user',
        content:
          `${directorPromptBlock}\n\n` +
          `บทต้นฉบับ (คะแนน ${beforeScorecard.overallScore}/100):\n${JSON.stringify(baseScreenplay, null, 2)}\n\n` +
          `คำวินิจฉัยและคำสั่งแก้ไขจาก Script Doctor Critic:\n${JSON.stringify(beforeScorecard, null, 2)}\n\n` +
          `จงผ่าตัดแก้ไขจุดอ่อนทุกข้อให้คมระดับ Grade S (88–95/100) พร้อมเติม StoryArchitecture (Chekhov's Gun Setup-Payoff), Character Psychology (Want/Need/Ghost/Lie) และ ViralFandomKit ให้ครบทุกฟิลด์!`,
      },
    ],
    WritersRoomScreenplaySchema,
    'Surgical Punch-Up Rewrite',
    3,
    (raw) => sanitizeWritersRoomScreenplayRaw(raw)
  );

  rewritten.storyArchitecture.directorStyle = styleId;
  if (options?.secondaryStyle) {
    rewritten.storyArchitecture.secondaryStyle = options.secondaryStyle;
  }

  options?.onProgress?.('critic', 'กำลังให้คะแนนซ้ำหลังผ่าตัดเกลาบทเพื่อยืนยันคุณภาพ...');
  const afterScorecard = await evaluateScreenplayWithScriptDoctor(
    adapter,
    rewritten,
    styleId,
    minPassScore,
    1
  );

  const improved = afterScorecard.overallScore >= beforeScorecard.overallScore;
  return {
    screenplay: improved ? rewritten : baseScreenplay,
    beforeScorecard,
    afterScorecard: improved
      ? afterScorecard
      : { ...beforeScorecard, rewriteRoundsPerformed: 1 },
    improved,
  };
}

/**
 * Series & Character Universe Forge:
 * Turns a single-sentence idea into a full Award-Worthy Series Bible JSON with
 * deep psychological characters, Relationship Tension Matrix, 5-EP Season Arc, and Viral Fandom Strategy!
 */
export async function forgeSeriesUniverseWithWritersRoom(options: {
  premise: string;
  directorStyle?: DirectorStyleId;
  secondaryStyle?: DirectorStyleId;
  saveToDisk?: boolean;
  llm?: Partial<LLMConfig>;
  onProgress?: (message: string) => void;
}): Promise<{ bible: SeriesBible; savedPath?: string }> {
  const adapter = new LLMAdapter(options.llm);
  const primaryStyle = options.directorStyle || 'hybrid_viral_auteur';
  const playbook = getDirectorStylePlaybook(primaryStyle);
  const styleBlock = buildDirectorStylePromptBlock(primaryStyle, options.secondaryStyle);

  options.onProgress?.(
    `Series Universe Forge (${playbook.nameEn}): กำลังออกแบบจักรวาลซีรีส์, ตัวละครเชิงจิตวิทยา 3 ตัว, ความสัมพันธ์ และ Season 1 Arc 5 ตอน...`
  );

  const forged = await runZodLLM(
    adapter,
    [
      { role: 'system', content: SERIES_FORGE_PROMPT },
      {
        role: 'user',
        content:
          `${styleBlock}\n\n` +
          `ไอเดียตั้งต้นซีรีส์: "${options.premise}"\n` +
          `ตั้งค่า directorStyle="${primaryStyle}" และออกแบบตัวละคร 3 ตัวที่แตกต่างทั้งบุคลิก สีชุด โทนเสียง ปมในใจ และเคมีปะทะกันจนคนดูติดงอมแงม!`,
      },
    ],
    SeriesForgeOutputSchema,
    'Series Universe Forge',
    3,
    (raw) => {
      if (!raw || typeof raw !== 'object') return raw;
      const obj = raw as Record<string, unknown>;
      if (Array.isArray(obj.recurringActors)) {
        obj.recurringActors = obj.recurringActors.slice(0, 4).map((a: unknown) => {
          if (!a || typeof a !== 'object') return a;
          const actor = { ...(a as Record<string, unknown>) };
          if (!VALID_ARCHETYPES.has(String(actor.archetype ?? ''))) {
            const r = String(actor.role ?? '').toLowerCase();
            actor.archetype = r.includes('antag') || r.includes('boss') ? 'boss_exec' : 'office_worker';
          }
          if (!VALID_VOICE_PROFILES.has(String(actor.voiceProfile ?? ''))) {
            actor.voiceProfile = 'young_male_tech';
          }
          if (actor.voiceEmotionDefault !== undefined) {
            actor.voiceEmotionDefault = coerceVoiceEmotion(actor.voiceEmotionDefault);
          }
          return actor;
        });
      }
      return obj;
    }
  );

  const bible: SeriesBible = SeriesBibleSchema.parse({
    seriesId: forged.seriesId,
    seriesTitle: forged.seriesTitle,
    tagline: forged.tagline,
    genre: forged.genre,
    directorStyle: forged.directorStyle,
    toneRules: forged.toneRules,
    worldLore: forged.worldLore,
    visualStyleGuide: forged.visualStyleGuide,
    defaultFps: 24,
    defaultBgmMode: 'earshot_adaptive',
    defaultBgmTrack: forged.defaultBgmTrack,
    defaultVoice: 'th-TH-NiwatNeural',
    recurringActors: forged.recurringActors,
    relationships: forged.relationships,
    activePlotThreads: forged.activePlotThreads,
    seasonArc: forged.seasonArc,
    fandomStrategy: forged.fandomStrategy,
    episodes: [],
    updatedAt: new Date().toISOString(),
  });

  let savedPath: string | undefined;
  if (options.saveToDisk !== false) {
    savedPath = saveSeriesBible(bible);
  }

  return { bible, savedPath };
}
