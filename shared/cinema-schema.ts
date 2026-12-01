import { z } from 'zod';
import { CaptionChunkSchema, VoiceProfileSchema } from './schema';

export const Layout9x16Schema = z.enum([
  'full_vertical_scale',
  'split_duel',
  'extreme_closeup',
]);

export const Layout16x9Schema = z.enum([
  'wide_establishing',
  'over_the_shoulder',
  'extreme_closeup',
]);

export const CameraMoveSchema = z.enum([
  'static_hold',
  'slow_push_in',
  'pull_back_reveal',
  'whip_pan',
]);

export const ColorGradePresetSchema = z.enum([
  'cyber_teal_orange',
  'cold_thriller',
  'warm_hope',
  'crimson_alert',
]);

export const RigStateSchema = z.enum([
  'idle_tense',
  'speaking_urgent',
  'shock_recoil',
  'looking_down',
]);

export const EyeDartTargetSchema = z.enum([
  'camera',
  'left',
  'right',
  'up_threat',
]);

export const VoiceEmotionTagSchema = z.enum([
  'whisper',
  'calm',
  'tense',
  'shouting',
]);

export const SfxStingerSchema = z.enum([
  'none',
  'sub_drop',
  'riser_whoosh',
  'heartbeat',
  'glitch_hit',
]);

export const CinemaSettingSchema = z.enum([
  'cyber_alley',
  'war_room',
  'rooftop_rain',
  'server_vault',
  'sunset_bridge',
  'void_interrogation',
]);

export const CinemaActorArchetypeSchema = z.enum([
  'cyber_agent',
  'tech_founder',
  'rogue_ai',
  'detective',
]);

export const CinemaBgmTrackSchema = z.enum([
  'cinema_thriller',
  'suspense',
  'cyber_beat',
  'doc_piano',
  'tense',
  'chill',
]);

/**
 * Engine 1 — Master Timeline Contract (CinemaShotSchema)
 * Locks exact camera framing (dual 9:16 & 16:9), lighting, procedural performance,
 * and audio-first fields emitted by the Multi-Agent Director crew.
 */
export const CinemaShotSchema = z.object({
  shotId: z.string().min(1),
  actNumber: z.union([z.literal(1), z.literal(2), z.literal(3)]),
  emotionalTension: z.number().min(0).max(10),
  framing: z.object({
    layout9x16: Layout9x16Schema,
    layout16x9: Layout16x9Schema,
    cameraMove: CameraMoveSchema,
    dutchAngleDeg: z.number().min(-15).max(15).default(0),
    motionBlurSamples: z.number().int().min(0).max(16).default(8),
  }),
  lighting: z.object({
    colorGradePreset: ColorGradePresetSchema,
    rimLightIntensity: z.number().min(0).max(1),
    vignetteStrength: z.number().min(0).max(1),
  }),
  performance: z.object({
    actorId: z.string().min(1),
    secondaryActorId: z.string().optional(),
    rigState: RigStateSchema,
    eyeDartTarget: EyeDartTargetSchema,
    prePauseSec: z.number().min(0).max(3).default(0.4),
    postHoldSec: z.number().min(0).max(4).default(1.0),
  }),
  audio: z.object({
    dialogueTh: z.string().optional(),
    voiceEmotionTag: VoiceEmotionTagSchema.default('calm'),
    sfxStinger: SfxStingerSchema.default('none'),
  }),
  // Scene stage & diegetic overlay (optional defaults so strict shot JSON stays clean)
  setting: CinemaSettingSchema.default('war_room'),
  hudNote: z.string().optional(),
  // Audio-First Hydrated Timeline fields (populated automatically by Engine 4)
  audioPath: z.string().optional(),
  audioDurationSec: z.number().min(0).optional(),
  durationInFrames: z.number().int().min(12).optional(),
  captions: z.array(CaptionChunkSchema).optional(),
  voiceEnvelope: z.array(z.number()).optional(),
});

export const CinemaActorSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  role: z.enum(['protagonist', 'antagonist', 'ally', 'ai_entity']).default('protagonist'),
  archetype: CinemaActorArchetypeSchema.default('cyber_agent'),
  voiceProfile: VoiceProfileSchema.default('young_male_tech'),
  primaryColor: z.string().default('#0F172A'),
  accentColor: z.string().default('#06B6D4'),
  hairColor: z.string().default('#0B1120'),
  skinTone: z.string().default('#F4C9A8'),
  customVoiceId: z.string().optional(),
  /** Optional path inside public/ to a .riv Rive character file (Rive-ready adapter hook) */
  riveSrc: z.string().optional(),
});

export const ContinuityReportSchema = z.object({
  passed: z.boolean(),
  fixesApplied: z.array(z.string()).default([]),
  tensionCurve: z.array(z.number()).default([]),
  reviewerNotes: z.string().optional(),
});

export const CinemaProjectSchema = z.object({
  engine: z.literal('2d-cinema-v2').default('2d-cinema-v2'),
  title: z.string().min(1),
  subtitle: z.string().default(''),
  slug: z.string().optional(),
  fps: z.number().int().min(24).max(60).default(24),
  bgmTrack: CinemaBgmTrackSchema.default('cinema_thriller'),
  voice: z.string().default('th-TH-NiwatNeural'),
  thumbnail: z
    .object({
      headline: z.string().min(1),
      badge: z.string().default('CINEMA SHORT'),
      colorGradePreset: ColorGradePresetSchema.default('cyber_teal_orange'),
      heroActorId: z.string().optional(),
      setting: CinemaSettingSchema.default('cyber_alley'),
    })
    .optional(),
  actors: z.array(CinemaActorSchema).min(1),
  shots: z.array(CinemaShotSchema).min(1),
  continuityReport: ContinuityReportSchema.optional(),
});

export type Layout9x16 = z.infer<typeof Layout9x16Schema>;
export type Layout16x9 = z.infer<typeof Layout16x9Schema>;
export type CameraMove = z.infer<typeof CameraMoveSchema>;
export type ColorGradePreset = z.infer<typeof ColorGradePresetSchema>;
export type RigState = z.infer<typeof RigStateSchema>;
export type EyeDartTarget = z.infer<typeof EyeDartTargetSchema>;
export type VoiceEmotionTag = z.infer<typeof VoiceEmotionTagSchema>;
export type SfxStinger = z.infer<typeof SfxStingerSchema>;
export type CinemaSetting = z.infer<typeof CinemaSettingSchema>;
export type CinemaActorArchetype = z.infer<typeof CinemaActorArchetypeSchema>;
export type CinemaBgmTrack = z.infer<typeof CinemaBgmTrackSchema>;
export type CinemaShot = z.infer<typeof CinemaShotSchema>;
export type CinemaActor = z.infer<typeof CinemaActorSchema>;
export type ContinuityReport = z.infer<typeof ContinuityReportSchema>;
export type CinemaProject = z.infer<typeof CinemaProjectSchema>;

/**
 * Production rule: Only enable costly multi-sample CameraMotionBlur on genuinely
 * fast-moving shots (whip_pan, or explosive high-tension pull_back_reveal bursts),
 * keeping static and calm dialogue shots crisp and lightning-fast to render.
 */
export function shouldEnableMotionBlur(shot: CinemaShot): boolean {
  const samples = shot.framing.motionBlurSamples ?? 0;
  if (samples <= 0) return false;
  if (shot.framing.cameraMove === 'whip_pan') return true;
  if (
    shot.framing.cameraMove === 'pull_back_reveal' &&
    shot.emotionalTension >= 8.5
  ) {
    return true;
  }
  return false;
}

export function getEffectiveMotionBlurSamples(shot: CinemaShot): number {
  if (!shouldEnableMotionBlur(shot)) return 0;
  return Math.max(4, Math.min(8, shot.framing.motionBlurSamples));
}

export function getCinemaShotDurationInFrames(shot: CinemaShot, fps = 24): number {
  if (shot.durationInFrames && shot.durationInFrames >= 12) {
    return shot.durationInFrames;
  }
  const pre = shot.performance.prePauseSec ?? 0.4;
  const post = shot.performance.postHoldSec ?? 1.0;
  const audioSec =
    shot.audioDurationSec ??
    (shot.audio.dialogueTh && shot.audio.dialogueTh.trim().length > 0
      ? Math.max(1.2, shot.audio.dialogueTh.trim().length / 11)
      : 0.8);
  return Math.max(24, Math.ceil((pre + audioSec + post) * fps));
}

export function getCinemaDurationInFrames(project: CinemaProject): number {
  const fps = project.fps || 24;
  return project.shots.reduce(
    (sum, shot) => sum + getCinemaShotDurationInFrames(shot, fps),
    0
  );
}
