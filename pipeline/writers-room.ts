import { z } from 'zod';
import { LLMAdapter, type ChatMessage, type LLMConfig } from '../connectors/llm';
import {
  CinemaActorSchema,
  CinemaBgmTrackSchema,
  CinemaSettingSchema,
  ColorGradePresetSchema,
  DramaSceneModeSchema,
  DramaShotScaleSchema,
  type CinemaProject,
} from '../shared/cinema-schema';
import {
  EpisodeAudienceStrategySchema,
  type TargetPlatform,
} from '../shared/audience-intelligence-schema';
import {
  buildAudienceIntelligencePromptBlock,
  loadAudiencePulse,
  refreshAudiencePulse,
} from './audience-intelligence';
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
  sceneMode: DramaSceneModeSchema.default('dialogue_staging'),
  /** v11.0 Explicit cinematic shot scale (wide_full_body -> medium_full -> closeup -> insert_cutaway) */
  shotScale: DramaShotScaleSchema.optional(),
  speakerActorId: z.string().min(1),
  secondaryActorId: z.string().optional(),
  setting: CinemaSettingSchema.default('office_night'),
  actionSummary: z.string().min(1),
  /** Concrete full-body or hand physical action happening inside the environment */
  physicalAction: z.string().optional(),
  /** Architectural, prop, weather, or world detail visible in the scene */
  environmentDetail: z.string().optional(),
  /** True when this beat should render painted full-body action plates (visualBeats) */
  useActionPlates: z.boolean().optional(),
  /** Optional English prompt for full-body action plate generation */
  actionPlatePrompt: z.string().optional(),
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
  audienceStrategy: EpisodeAudienceStrategySchema.optional(),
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
  audienceStrategy: EpisodeAudienceStrategySchema.optional(),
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
    visualSceneImmersion: PillarScoreSchema.optional(),
    audienceTrendRetentionFit: PillarScoreSchema.optional(),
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
  targetPlatform?: TargetPlatform;
  /** Automatically refresh cached Audience Pulse via web search if older than 7 days */
  refreshTrendsIfStale?: boolean;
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
  'wide_full_body',
  'full_body_duel',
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

const VALID_SHOT_SCALES = new Set([
  'extreme_wide',
  'wide_full_body',
  'medium_full',
  'medium_waist',
  'closeup',
  'extreme_closeup',
  'insert_cutaway',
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
  'thai_night_market',
  'daylight_studio',
  'skytrain_interior',
  'convenience_store',
  'school_rooftop',
  'high_tech_lab',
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
  if (s.includes('full_body_duel') || (s.includes('full') && s.includes('duel'))) return 'full_body_duel';
  if (s.includes('full_body') || s.includes('full body') || s.includes('wide_full')) return 'wide_full_body';
  if (s.includes('prop') || s.includes('insert') || s.includes('screen') || s.includes('phone') || s.includes('broll')) return 'prop_insert';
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

function coerceShotScale(val: unknown, sceneMode: string): string {
  const s = String(val ?? '').trim().toLowerCase();
  if (VALID_SHOT_SCALES.has(s)) return s;
  if (sceneMode === 'establishing') return 'extreme_wide';
  if (sceneMode === 'wide_full_body' || sceneMode === 'full_body_duel' || sceneMode === 'action_walk') {
    return 'wide_full_body';
  }
  if (sceneMode === 'prop_insert') return 'insert_cutaway';
  if (sceneMode === 'eye_strip_cutin') return 'extreme_closeup';
  if (sceneMode === 'reaction_closeup' || sceneMode === 'climax_sakuga') return 'closeup';
  if (s.includes('wide')) return 'wide_full_body';
  if (s.includes('full')) return 'medium_full';
  if (s.includes('extreme')) return 'extreme_closeup';
  if (s.includes('close')) return 'closeup';
  return 'medium_waist';
}

function coerceSetting(val: unknown): string {
  const s = String(val ?? '').trim().toLowerCase();
  if (VALID_SETTINGS.has(s)) return s;
  if (s.includes('market') || s.includes('stall') || s.includes('food')) return 'thai_night_market';
  if (s.includes('loft') || s.includes('studio') || s.includes('daylight')) return 'daylight_studio';
  if (s.includes('bts') || s.includes('train') || s.includes('skytrain') || s.includes('subway')) return 'skytrain_interior';
  if (s.includes('convenience') || s.includes('7-11') || s.includes('minimart') || s.includes('store')) return 'convenience_store';
  if (s.includes('school') || s.includes('campus')) return 'school_rooftop';
  if (s.includes('lab') || s.includes('science') || s.includes('quantum') || s.includes('robotics')) return 'high_tech_lab';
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
      const normalizedMode = coerceSceneMode(beat.sceneMode ?? matchedOutline?.recommendedMode);
      beat.sceneMode = normalizedMode;
      beat.shotScale = coerceShotScale(beat.shotScale, normalizedMode);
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
  if (!obj.audienceStrategy && stage1?.audienceStrategy) {
    obj.audienceStrategy = stage1.audienceStrategy;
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
    shotScale?: string;
    setting?: string;
    useActionPlates?: boolean;
    physicalAction?: string;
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
  const dialogueModes = new Set(['dialogue_staging', 'two_shot', 'over_the_shoulder', 'reaction_closeup', 'split_comedy']);
  const wideFullModes = new Set(['establishing', 'wide_full_body', 'full_body_duel', 'action_walk']);
  const wideFullScales = new Set(['extreme_wide', 'wide_full_body', 'medium_full']);

  let consecutiveDialogue = 0;
  let maxDialogueStreak = 0;
  let fullBodyOrWideCount = 0;
  const uniqueSettings = new Set<string>();
  const uniqueScales = new Set<string>();

  for (const beat of beats) {
    if (beat.setting) uniqueSettings.add(beat.setting);
    if (beat.shotScale) uniqueScales.add(beat.shotScale);

    const isWideFull =
      wideFullModes.has(beat.sceneMode ?? '') ||
      wideFullScales.has(beat.shotScale ?? '') ||
      Boolean(beat.useActionPlates);
    if (isWideFull) fullBodyOrWideCount++;

    const isTalkingOnly =
      Boolean(beat.dialogueTh?.trim()) &&
      dialogueModes.has(beat.sceneMode ?? '') &&
      !isWideFull;
    consecutiveDialogue = isTalkingOnly ? consecutiveDialogue + 1 : 0;
    maxDialogueStreak = Math.max(maxDialogueStreak, consecutiveDialogue);
  }

  if (maxDialogueStreak >= 3) {
    penalty += Math.min(12, (maxDialogueStreak - 2) * 5);
    missingHints.push(
      `พบช็อตตัวละครยืนพูดครึ่งตัวติดกัน ${maxDialogueStreak} ช็อต ต้องคั่นด้วยช็อตเห็นเต็มตัว (wide_full_body / full_body_duel / action_walk / useActionPlates) หรือ prop_insert`
    );
  } else {
    checks.push(`✓ คุมจังหวะไม่ให้ยืนพูดครึ่งตัวติดกันเกิน 2 ช็อต (สูงสุด ${maxDialogueStreak} ช็อตติด)`);
  }

  // Full-Body & Real Scene Staging Check (v11.0 Mandatory Anti-Talking-Head Bar)
  const fullBodyRatio = beats.length > 0 ? fullBodyOrWideCount / beats.length : 0;
  if (fullBodyOrWideCount >= 2 && fullBodyRatio >= 0.28) {
    checks.push(
      `✓ เห็นตัวละครเต็มตัวและฉากกว้างชัดเจน (${fullBodyOrWideCount}/${beats.length} บีต | ${Math.round(fullBodyRatio * 100)}%)`
    );
  } else if (fullBodyOrWideCount === 1) {
    penalty += 6;
    missingHints.push(
      `มีช็อตเห็นเต็มตัวหรือฉากกว้างแค่ 1 บีต ควรเพิ่ม wide_full_body / full_body_duel / action_walk หรือ useActionPlates อย่างน้อย 2 ถึง 3 บีต`
    );
  } else {
    penalty += 12;
    missingHints.push(
      'ไม่มีช็อตเห็นตัวละครเต็มตัวหรือฉากกว้างเลย เสี่ยงกลายเป็นคลิปตัวละครครึ่งตัวยืนพูดบนฉากว่าง'
    );
  }

  // Multi-Location Spatial Variety Check
  if (beats.length >= 6) {
    if (uniqueSettings.size >= 2) {
      checks.push(`✓ มีการเปลี่ยนฉาก/สถานที่หลากหลาย (${uniqueSettings.size} โซน: ${Array.from(uniqueSettings).join(', ')})`);
    } else {
      penalty += 6;
      missingHints.push('ทั้งเรื่องอยู่แค่สถานที่เดียว ควรย้ายฉากหรือสลับมุมสถานที่อย่างน้อย 2 โซนให้เหมือนอนิเมะจริง');
    }
  }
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
  const hasV11 = Boolean(pillars.visualSceneImmersion || pillars.audienceTrendRetentionFit);
  if (hasV11) {
    const visualScore = pillars.visualSceneImmersion?.score ?? pillars.subtextShowDontTell.score;
    const trendScore = pillars.audienceTrendRetentionFit?.score ?? pillars.viralShareAndFandom.score;
    const raw =
      pillars.hookPower.score * 0.13 +
      pillars.causalityTightness.score * 0.10 +
      pillars.characterDepth.score * 0.10 +
      pillars.subtextShowDontTell.score * 0.10 +
      pillars.emotionalPacingAndWhiplash.score * 0.10 +
      pillars.dialogueCraftThai.score * 0.11 +
      pillars.cliffhangerZeigarnik.score * 0.08 +
      pillars.viralShareAndFandom.score * 0.08 +
      visualScore * 0.11 +
      trendScore * 0.09;
    return Math.max(0, Math.min(100, Math.round(raw - detPenalty * 0.35)));
  }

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

const STAGE1_ARCHITECT_PROMPT = `คุณคือ "Showrunner, Audience Strategist & Visual Story Architect" ของ SakugaForge Writers' Room v11.0
หน้าที่ของคุณคือวาง "สถาปัตยกรรมเรื่อง (Story Architecture)", "แผนฉากจริงและตัวละครเต็มตัว (Visual World Plan)", "กลยุทธ์รั้งคนดูยุคปัจจุบัน (Audience Strategy)" และ "จิตวิทยาตัวละครเชิงลึก" ก่อนเริ่มเขียนบทจริง

กฎเหล็ก SakugaForge v11.0 (ห้ามทำคลิปที่มีแต่ตัวละครยืนพูด!):
1. **Visual-First & Full-Scene Architecture (เห็นโลกจริง + เห็นตัวละครเต็มตัว)**:
   - วางเหตุการณ์ที่เล่าเข้าใจได้แม้ปิดเสียง: ใครอยากได้อะไรในสถานที่นี้ ใครหรืออะไรขวางอยู่ และหลังลงมือแล้วอะไรในภาพเปลี่ยนไป
   - วางแผนฉากอย่างน้อย **2 สถานที่ / โซนพื้นที่** (ระบุใน \`visualWorldPlanTh\`) และบังคับให้ **30%+ ของบีตทั้งหมดเป็นช็อตเห็นเต็มตัวหรือฉากกว้าง** (\`establishing\`, \`wide_full_body\`, \`full_body_duel\`, \`action_walk\` หรือ Action Plates เต็มเฟรม) ตามสูตร Scale-In Funnel (กว้างเต็มตัว -> ระยะกลาง -> เจาะอารมณ์ใกล้)!
2. **Live Audience Retention Science (ออกแบบเพื่อคนดูยุค 2026)**:
   - **0 ถึง 1.8 วิแรก (Pattern Interrupt Hook)**: ห้ามเปิดแบบเกริ่นเรื่อยเปื่อย ต้องเปิดด้วยภาพฉาก/การกระทำเต็มตัว/Prop/ความไม่ยุติธรรมทันที!
   - **Mid-Episode Re-Hook (ช่วง 35% ถึง 55% ของตอน)**: ต้องวางจุดหักหรือข้อมูลใหม่กลางเรื่อง (ระบุใน \`midEpisodeRehookTh\`) กันคนดูปัดหนี!
   - **Seamless Loop & Zeigarnik Cliffhanger**: ออกแบบ \`seamlessLoopBridgeTh\` ให้ประโยคหรือภาพจบเชื่อมย้อนกลับเข้าสู่เฟรมแรกได้เนียนเพื่อกระตุ้นการวนดูซ้ำ และสร้างคำถามปักหมุดที่กระตุ้น Comment Velocity สูง!
3. คิดพล็อต 3 มุมที่แตกต่างกัน -> ตัดมุมซ้ำซาก/เดาทางง่ายทิ้ง (บันทึกใน \`rejectedClicheNote\`) แล้วเลือกมุมที่ลึก คม สะใจ และคนไทยอยากแชร์ที่สุด!
4. สร้าง **But / Therefore Causality Chain**: บีตทุกอันต้องระบุ \`connectorFromPrev\` ("HOOK" | "THEREFORE" | "BUT" | "MEANWHILE_IRONY" | "TWIST_REVERSAL")
5. วาง **Chekhov's Gun (Setup -> Payoff)** อย่างน้อย 1 ถึง 2 คู่, **Dramatic Irony**, **Moral Dilemma**, และ **Spatial/Visual Metaphor**
6. สร้าง **Character Psychology** ให้ตัวละครหลักครบทุกคน: \`externalWant\`, \`internalNeed\`, \`ghostWound\`, \`theLie\`, \`fatalFlaw\`, \`speechPattern\`, \`catchphrase\`, \`visualSignatureProp\`, \`secretOrHiddenCard\`

ส่งออกเป็น JSON object ล้วนเท่านั้นตาม schema:
{
  "workingTitle": "ชื่อตอนภาษาไทยชวนหยุดนิ้ว",
  "subtitle": "คำโปรยสั้นๆ",
  "genre": "satire_comedy | thriller | slice_of_life | romance | anime_action | knowledge_explainer",
  "storyArchitecture": {
    "directorStyle": "hybrid_viral_auteur",
    "logline": "1 ประโยค pitch (ตัวละคร + จุดแตกหัก + เดิมพัน + มุมหัก)",
    "themeQuestion": "คำถามทางศีลธรรม/สังคมที่หนังตั้งไว้โดยไม่เทศนา",
    "openingHook": {
      "type": "visual_prop_shock | in_media_res | ironic_contrast | moral_injustice | mystery_question",
      "first2SecVisual": "ภาพเต็มฉาก/การกระทำเต็มตัว และเสียงใน 0 ถึง 2 วินาทีแรก",
      "hookLineTh": "ประโยคเปิดชวนอึ้ง (ถ้ามี)"
    },
    "dramaticIrony": "ความลับที่คนดูรู้ก่อนตัวละครเป้าหมาย",
    "moralDilemma": "ทางเลือกบีบคั้นระหว่าง 2 คุณค่าหรือราคาที่ต้องจ่าย",
    "spatialOrVisualMetaphor": "สัญลักษณ์เชิงพื้นที่หรือวัตถุที่สะท้อนแก่นเรื่อง",
    "setupPayoffs": [
      { "id": "sp1", "setupBeatId": "b01", "setupCue": "...", "payoffBeatId": "b07", "payoffTwist": "..." }
    ],
    "subtextHighlights": ["ฉากที่ปากพูดอย่างหนึ่งแต่ใจหมายถึงอีกอย่างหนึ่ง"],
    "rejectedClicheNote": "มุมซ้ำซากที่ตัดทิ้งเพราะ...",
    "midEpisodeRehookTh": "จุดพลิกดึงความสนใจรอบสองช่วงกลางตอน",
    "visualWorldPlanTh": "การเดินทางผ่าน 2 ถึง 3 ฉากจริงและช็อตเต็มตัวที่จะเห็นตลอดตอน"
  },
  "audienceStrategy": {
    "targetPlatform": "dual",
    "selectedTrendFormatId": "plott_micro_anime_universe | vertical_microdrama_3_7_21 | tiktokuni_story_edutainment | cinematic_slice_of_life_loop",
    "selectedHookArchetype": "in_media_res_full_action | contrarian_myth_paradox | real_news_cold_open | thai_pov_scenario",
    "first2SecPatternInterruptTh": "สิ่งที่ดึงสายตาและหูทันทีใน 1.8 วินาทีแรก",
    "midEpisodeRehookBeatId": "b04",
    "midEpisodeRehookTh": "จุดหักกลางตอนกันคนปัดหนี",
    "seamlessLoopBridgeTh": "วิธีเชื่อมภาพ/ประโยคจบย้อนกลับเข้าต้นเรื่องให้คนดูวนซ้ำ",
    "primaryShareOrSaveTriggerTh": "เหตุผลที่คนดูจะกด Share ให้เพื่อนหรือ Save เก็บไว้"
  },
  "viralFandomKit": {
    "zeigarnikCliffhangerType": "ironic_reversal | reveal_cut | threat_suspended | reaction_freeze | binary_choice",
    "pinnedCommentBaitTh": "คำถามปักหมุดชวนถกเถียง",
    "quotableAudioHookTh": "ประโยคทองไวรัลสั้นคม",
    "hiddenLoreEasterEgg": "เบาะแสลับในฉากสำหรับสายวนดูซ้ำ",
    "thumbnailPsychology": "เหตุผลเชิงจิตวิทยาที่ปกนี้หยุดนิ้วคนได้",
    "socialCaptionTh": "แคปชันโพสต์ TikTok/Reels/Shorts",
    "hashtags": ["#ละครสั้น2D", "#อนิเมะไทย"],
    "seamlessLoopBridgeTh": "ประโยคหรือภาพเชื่อมจบกลับต้นเรื่อง"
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
      "recommendedMode": "wide_full_body"
    }
  ]
}`;

const STAGE2_SCREENWRITER_PROMPT = `คุณคือ "Head Screenwriter, Visual Storyboarder & Thai Dialogue Master" ของ SakugaForge Writers' Room v11.0
หน้าที่ของคุณคือแปลง \`StoryArchitecture\` จาก Stage 1 ให้กลายเป็นบทอนิเมะสั้น 2D ฉบับสมบูรณ์ที่มี **ฉากจริงหลากหลาย เห็นตัวละครเต็มตัวเคลื่อนไหวลงมือทำจริง และภาษาพูดไทยธรรมชาติระดับหนังโรง**

กฎเหล็กการเขียนบท v11.0 (ANTI-TALKING-HEAD & FULL-SCENE MANDATE):
1. **บังคับเห็นเต็มตัวและฉากจริงอย่างน้อย 30% ของตอน**:
   - ต้องมีอย่างน้อย 2 ถึง 4 บีตที่ใช้ \`sceneMode\` เป็น \`"establishing"\`, \`"wide_full_body"\`, \`"full_body_duel"\` หรือ \`"action_walk"\` (และระบุ \`shotScale: "extreme_wide" | "wide_full_body" | "medium_full"\`)!
   - สำหรับฉากที่ตัวละครต้องขยับทั้งตัว ใช้มือจับสิ่งของ หรือมีปฏิสัมพันธ์กับสภาพแวดล้อมชัดเจน ให้ตั้ง \`useActionPlates: true\` พร้อมเขียน \`actionPlatePrompt\` ภาษาอังกฤษระบุท่าทางเต็มตัว เสื้อผ้า พื้นใต้เท้า พร็อพ และฉากหลัง!
   - **ห้ามวางช็อตตัวละครยืนพูดครึ่งตัว (\`dialogue_staging\` / \`two_shot\` / \`reaction_closeup\`) ติดกันเกิน 2 บีตเด็ดขาด!** ต้องคั่นด้วยช็อตเต็มตัวเดิน/ลงมือทำ, เปลี่ยนฉาก, \`prop_insert\` หรือ \`illustrated_broll\` เสมอ!
   - ต้องเปลี่ยนสถานที่ (\`setting\`) อย่างน้อย **2 สถานที่** ในหนึ่งตอนเพื่อให้เรื่องมีมิติพื้นที่จริง!
2. **ทุกบีตต้องมี \`physicalAction\` และ \`environmentDetail\`**:
   - ห้ามเขียนแค่ "ยืนคุยกัน" ให้ระบุชัดว่ามือ/เท้า/ลำตัวทำอะไรในฉากนั้น (เช่น "เดินฝ่าสายฝนเข้าประตูร้านสะดวกซื้อ สะบัดร่มน้ำกระเด็น", "ยืนเต็มตัวขวางหน้าประตูลิฟต์ ยื่นแฟ้มเอกสารขวางทาง") และในฉากมีรายละเอียดสิ่งแวดล้อมอะไรเคลื่อนไหวอยู่!
3. **Show, Don't Tell แท้จริง**:
   - ต้องมีอย่างน้อย 1 ถึง 2 บีตที่เป็น \`prop_insert\` หรือช็อตเงียบไร้บทพูด (\`dialogueTh\` ว่าง) ให้ภาพเต็มฉาก + เสียง Foley เล่าเรื่องเอง!
4. **บทพูดภาษาไทยธรรมชาติ (ห้ามเหมือนแปลจากอังกฤษ!)**:
   - กระชับ ช็อตละ 1 ถึง 2 ประโยค (8 ถึง 22 คำ, ห้ามเกิน 140 ตัวอักษรต่อช็อต!)
   - แยกสำเนียงและจังหวะพูดตาม \`speechPattern\` ใน Psychology ชัดเจน
   - บรรจุ \`quotableAudioHookTh\` และ \`seamlessLoopBridgeTh\` (ถ้ามี) อย่างเป็นธรรมชาติ
5. **ค่า Enum ที่ใช้ได้เท่านั้น**:
   - \`setting\`: "office_night" | "meeting_room" | "cafe_rain" | "condo_bedroom" | "bangkok_street" | "corridor_door" | "thai_night_market" | "daylight_studio" | "skytrain_interior" | "convenience_store" | "school_rooftop" | "high_tech_lab" | "cyber_alley" | "war_room" | "rooftop_rain" | "server_vault" | "sunset_bridge" | "void_interrogation"
   - \`archetype\`: "office_worker" | "boss_exec" | "cafe_girl" | "street_youth" | "cyber_agent" | "tech_founder" | "rogue_ai" | "detective"
   - \`voiceProfile\`: "young_male_tech" | "pro_female_expert" | "playful_ai" | "mature_narrator" | "energetic_teen" | "doc_narrator"
   - \`voiceEmotionTag\`: "whisper" | "calm" | "tense" | "shouting" | "sarcastic" | "panicked" | "deadpan"
   - \`colorGradePreset\`: "pop_satire" | "office_fluorescent" | "warm_cafe" | "sunset_nostalgia" | "cyber_teal_orange" | "cold_thriller" | "warm_hope" | "crimson_alert"
   - \`bgmTrack\`: "upbeat" | "chill" | "doc_piano" | "cinema_thriller" | "suspense" | "cyber_beat" | "tense"
   - \`sceneMode\`: "establishing" | "wide_full_body" | "full_body_duel" | "dialogue_staging" | "two_shot" | "over_the_shoulder" | "reaction_closeup" | "eye_strip_cutin" | "action_walk" | "prop_insert" | "split_comedy" | "climax_sakuga"
   - \`shotScale\`: "extreme_wide" | "wide_full_body" | "medium_full" | "medium_waist" | "closeup" | "extreme_closeup" | "insert_cutaway"
6. **โครงสร้างทุกบีตใน \`beats[]\` ต้องมีครบ**: \`beatId\`, \`actNumber\` (1|2|3), \`connectorFromPrev\`, \`targetTension\` (0 ถึง 10), \`sceneMode\`, \`shotScale\`, \`speakerActorId\`, \`secondaryActorId\` (ถ้ามี), \`setting\`, \`actionSummary\`, \`physicalAction\`, \`environmentDetail\`, \`subtextIntent\`, \`useActionPlates\` (true ในช็อตแอ็กชันเต็มตัวสำคัญ), \`actionPlatePrompt\` (เมื่อ useActionPlates=true), \`dialogueTh\`, \`voiceEmotionTag\`, \`locationSlate\`, \`foleyHint\`

ส่งออกเป็น JSON object ล้วนเท่านั้น (ต้องมีครบ: title, subtitle, genre, bgmMode, bgmTrack, episodeSummary, cliffhanger, openPlotThreads, resolvedPlotThreads, thumbnail, actors [แนบ psychology ครบ!], beats, storyArchitecture, viralFandomKit, audienceStrategy)`;

const STAGE3_CRITIC_PROMPT = `คุณคือ "Script Doctor, Visual Director & Audience Retention Jury Critic" ที่โหดและแม่นยำที่สุดของ SakugaForge v11.0
จงวิจารณ์บทอย่างตรงไปตรงมา **ห้ามให้คะแนนเฟ้อ** (บทธรรมดาได้ 68 ถึง 76, บทดีมากได้ 82 ถึง 88, บทระดับมาสเตอร์พีซเท่านั้นที่ได้ 90+)
หากบทมีแต่ตัวละครยืนคุยครึ่งตัว ไม่มีฉากหลากหลาย ไม่เห็นตัวละครเต็มตัวเคลื่อนไหว ให้หักคะแนน \`visualSceneImmersion\` ต่ำกว่า 70 ทันที!

เกณฑ์ให้คะแนน 10 เสาหลัก (0 ถึง 100 ต่อเสา):
1. \`hookPower\`: 0 ถึง 1.8 วินาทีแรกหยุดนิ้วคนดูได้จริงไหม?
2. \`causalityTightness\`: ทุกบีตเชื่อมด้วย But / Therefore แน่นไหม?
3. \`characterDepth\`: ตัวละครมี Want vs Need, Ghost/Lie, และน้ำเสียงต่างกันชัดไหม?
4. \`subtextShowDontTell\`: ใช้ภาพ/Prop/ความเงียบและนัยยะซ่อนเร้นแทนการพูดอธิบายตรงๆ ได้เก่งแค่ไหน?
5. \`emotionalPacingAndWhiplash\`: จังหวะไต่ระดับอารมณ์, Mid-Episode Re-Hook และจุดพีคองก์ 3 แรงแค่ไหน?
6. \`dialogueCraftThai\`: ภาษาไทยธรรมชาติเหมือนคนไทยพูดจริง คม ไร้กลิ่นแปลภาษา AI หรือไม่?
7. \`cliffhangerZeigarnik\`: ตอนจบสร้างความค้างคาหรือลูปวนซ้ำจนอยากกดติดตามแรงแค่ไหน?
8. \`viralShareAndFandom\`: มีประโยคทองน่าแคป, ประเด็นถกเถียงในคอมเมนต์, และเหตุผลให้คนกด Share/Save ไหม?
9. \`visualSceneImmersion\`: มีฉากจริงหลากหลาย (>= 2 สถานที่), เห็นตัวละครเต็มตัวเคลื่อนไหวลงมือทำจริง (wide_full_body / full_body_duel / action_walk / Action Plates >= 30%), และไม่ปล่อยให้ยืนพูดครึ่งตัวติดกันเกิน 2 ช็อตหรือไม่?
10. \`audienceTrendRetentionFit\`: ตรงจริตผู้ชมยุคปัจจุบัน (Scale-In Funnel, ตัดสลับทุก 2.5 ถึง 4 วิ, Mid-Episode Re-Hook, Seamless Loop, และไม่ซ้ำซากจำเจ) แค่ไหน?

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
    "viralShareAndFandom": { "score": 86, "note": "..." },
    "visualSceneImmersion": { "score": 88, "note": "..." },
    "audienceTrendRetentionFit": { "score": 87, "note": "..." }
  },
  "strengths": ["จุดแข็ง 1", "จุดแข็ง 2"],
  "weaknesses": ["จุดอ่อนที่ต้องแก้แบบระบุ beatId ชัดเจน"],
  "rewriteDirectives": ["คำสั่งแก้บทแบบเฉพาะเจาะจง 1", "คำสั่งแก้บท 2"],
  "verdictTh": "สรุปคำตัดสินของ Script Doctor 1 ถึง 2 ประโยค"
}`;

const STAGE4_REWRITE_PROMPT = `คุณคือ "Script Doctor, Visual Staging Upgrade & Punch-Up Master" ของ SakugaForge v11.0
คุณได้รับบท \`WritersRoomScreenplay\` พร้อมคำวิจารณ์และ \`rewriteDirectives\` จากคณะกรรมการ Critic 10 ด้าน
หน้าที่ของคุณคือ **ผ่าตัดแก้ไขเฉพาะจุดที่อ่อนให้พุ่งระดับ 90+ (Grade S)** โดย:
- รักษาจุดแข็งที่ Critic ชมไว้ทั้งหมด
- แก้ปัญหา "ยืนพูดครึ่งตัวติดกัน" ด้วยการเปลี่ยนบีตที่นิ่งให้เป็นช็อตเห็นตัวละครเต็มตัวลงมือทำจริง (\`wide_full_body\` / \`full_body_duel\` / \`action_walk\` / \`useActionPlates: true\`) เพิ่มความหลากหลายของสถานที่ (\`setting\`) และเติม \`physicalAction\` + \`environmentDetail\` ชัดเจน!
- เกลาบทพูดไทยให้คม แสบ มี Subtext เป็นธรรมชาติ และเสริม 0 ถึง 1.8s Hook + Mid-Episode Re-Hook + Seamless Loop / Zeigarnik Cliffhanger!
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
    criticRaw.pillars.cliffhangerZeigarnik.score,
    criticRaw.pillars.visualSceneImmersion?.score ?? 80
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

  // Optional auto-refresh of stale Audience Pulse before Stage 1
  if (options.refreshTrendsIfStale) {
    const pulseStatus = loadAudiencePulse();
    if (pulseStatus.isStale) {
      try {
        await refreshAudiencePulse({ llm: options.llm });
      } catch {
        // Non-fatal: fall back cleanly to existing curated/cached pulse
      }
    }
  }
  const audiencePromptBlock = buildAudienceIntelligencePromptBlock({
    genre: playbook.recommendedGenre,
    targetPlatform: options.targetPlatform || 'dual',
    isKnowledge: playbook.category === 'knowledge',
  });
  const activePulse = loadAudiencePulse().pulse;

  // ==================== STAGE 1: SHOWRUNNER & STORY ARCHITECT ====================
  options.onProgress?.(
    'architect',
    `Stage 1 (Showrunner Architect v11.0 : ${playbook.nameEn}): กำลังเชื่อม Audience Intelligence ล่าสุด, วางผังฉากเต็มตัว, But/Therefore และจิตวิทยาตัวละคร...`
  );

  const stage1 = await runZodLLM(
    adapter,
    [
      { role: 'system', content: STAGE1_ARCHITECT_PROMPT },
      {
        role: 'user',
        content:
          `${audiencePromptBlock}\n\n` +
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
    `Stage 2 (Head Screenwriter v11.0): กำลังเขียนบทพูดภาษาไทยธรรมชาติ + ฉากจริงเต็มตัว + Subtext (${stage1.beatOutline.length} บีต)...`
  );

  let screenplay = await runZodLLM(
    adapter,
    [
      { role: 'system', content: STAGE2_SCREENWRITER_PROMPT },
      {
        role: 'user',
        content:
          `${audiencePromptBlock}\n\n` +
          `${directorPromptBlock}\n\n` +
          `นี่คือ Story Architecture, Audience Strategy, จิตวิทยาตัวละคร และโครงบีตที่ Showrunner ล็อกไว้แล้วจาก Stage 1:\n` +
          `${JSON.stringify(stage1, null, 2)}\n\n` +
          `จงเขียนบทพูดภาษาไทยที่เฉียบ คม มีชีวิตชีวา พร้อมกำหนด sceneMode / shotScale / physicalAction / environmentDetail ให้เห็นฉากจริงและตัวละครเต็มตัวไม่ต่ำกว่า 30% ของตอน!` +
          seriesPromptBlock,
      },
    ],
    WritersRoomScreenplaySchema,
    'Stage 2 (Head Screenwriter)',
    3,
    (raw) => sanitizeWritersRoomScreenplayRaw(raw, stage1)
  );

  // Ensure chosen directorStyle & audience pulse timestamp tags are preserved accurately
  screenplay.storyArchitecture.directorStyle = primaryStyle;
  if (secondaryStyle) {
    screenplay.storyArchitecture.secondaryStyle = secondaryStyle;
  }
  const baseAudienceStrategy = screenplay.audienceStrategy || stage1.audienceStrategy;
  screenplay.audienceStrategy = {
    ...(baseAudienceStrategy || {}),
    targetPlatform: baseAudienceStrategy?.targetPlatform || options.targetPlatform || 'dual',
    pulseUpdatedAt: activePulse.updatedAt,
  };

  // ==================== STAGE 3: SCRIPT DOCTOR CRITIC ====================
  options.onProgress?.(
    'critic',
    `Stage 3 (Script Doctor Critic v11.0): กำลังให้คะแนน 10 เสาหลัก (รวม Visual Scene Immersion และ Audience Retention Fit)...`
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
            `${audiencePromptBlock}\n\n` +
            `${directorPromptBlock}\n\n` +
            `บทต้นฉบับ (คะแนน ${initialScorecard.overallScore}/100):\n${JSON.stringify(screenplay, null, 2)}\n\n` +
            `ผลประเมินจาก Script Doctor Critic 10 ด้าน:\n${JSON.stringify(initialScorecard, null, 2)}\n\n` +
            `จงแก้จุดอ่อนทั้งหมด (รวมถึงเพิ่มช็อตเต็มตัวและฉากจริงหากคะแนน Visual Scene Immersion ต่ำ) ให้คมระดับ S-Tier โดยยังคงรูปแบบ JSON ของ WritersRoomScreenplay ครบทุกฟิลด์!`,
        },
      ],
      WritersRoomScreenplaySchema,
      'Stage 4 (Script Doctor Rewrite)',
      3,
      (raw) => sanitizeWritersRoomScreenplayRaw(raw, stage1)
    );

    rewritten.storyArchitecture.directorStyle = primaryStyle;
    if (secondaryStyle) rewritten.storyArchitecture.secondaryStyle = secondaryStyle;
    const nextAudienceStrategy = rewritten.audienceStrategy || screenplay.audienceStrategy;
    rewritten.audienceStrategy = {
      ...(nextAudienceStrategy || {}),
      targetPlatform: nextAudienceStrategy?.targetPlatform || options.targetPlatform || 'dual',
      pulseUpdatedAt: activePulse.updatedAt,
    };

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
    shotScale: s.dramaStage?.shotScale,
    speakerActorId: s.performance.actorId,
    secondaryActorId: s.performance.secondaryActorId,
    setting: s.setting,
    actionSummary:
      s.storyBeat?.action || s.dramaStage?.actorsOnStage
        ?.map((a) => `${a.actorId}:${a.action}(${a.expression})`)
        .join(', ') ||
      s.shotType ||
      'medium',
    useActionPlates: s.dramaStage?.useActionPlates,
    dialogueTh: s.audio.dialogueTh,
    visualStorytellingCue: s.storyBeat && `${s.storyBeat.cutOn} ส่งต่อ: ${s.storyBeat.carryForward}`,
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
