import { z } from 'zod';

export const VideoFormatSchema = z.enum(['16:9', '9:16']);
export type VideoFormat = z.infer<typeof VideoFormatSchema>;

export const BackgroundTypeSchema = z.enum([
  'street',
  'room',
  'shop',
  'office',
  'abstract',
  'lab',
  'ocean',
  'campus',
  'cosmos',
  'split_studio',
  'hometown',
]);
export type BackgroundType = z.infer<typeof BackgroundTypeSchema>;

export const TimeOfDaySchema = z.enum(['day', 'sunset', 'night']);
export type TimeOfDay = z.infer<typeof TimeOfDaySchema>;

export const CameraMoveSchema = z.enum([
  'wide',
  'medium',
  'closeup',
  'zoom_in',
  'zoom_out',
  'pan_left',
  'pan_right',
]);
export type CameraMove = z.infer<typeof CameraMoveSchema>;

export const ExpressionSchema = z.enum([
  'neutral',
  'happy',
  'sad',
  'worried',
  'shock',
]);
export type CharacterExpression = z.infer<typeof ExpressionSchema>;

export const PoseSchema = z.enum(['idle', 'walk', 'sleep', 'point', 'hold_hands']);
export type CharacterPose = z.infer<typeof PoseSchema>;

export const PropSchema = z.enum([
  'none',
  'cash',
  'phone',
  'tools',
  'chart',
  'laptop',
  'ai_orb',
  'chip',
  'camera',
]);
export type CharacterProp = z.infer<typeof PropSchema>;

export const CharacterArchetypeSchema = z.enum([
  'tech_host',
  'ai_bot',
  'dev_npc',
  'top_filmmaker',
  'top_child',
  'partner_female',
]);
export type CharacterArchetype = z.infer<typeof CharacterArchetypeSchema>;

export const VoiceProfileSchema = z.enum([
  'young_male_tech',
  'playful_ai',
  'pro_female_expert',
  'mature_narrator',
  'energetic_teen',
  'doc_narrator',
]);
export type VoiceProfile = z.infer<typeof VoiceProfileSchema>;

export const DeliveryStyleSchema = z.enum([
  'hook_intense',
  'curious_whisper',
  'energetic_fast',
  'serious_dramatic',
  'warm_conversational',
  'excited_reveal',
  'playful_quip',
]);
export type DeliveryStyle = z.infer<typeof DeliveryStyleSchema>;

export const SfxTypeSchema = z.enum([
  'none',
  'pop',
  'cash',
  'whoosh',
  'whoosh_hit',
  'ding',
  'alert',
  'fail',
  'success',
  'riser',
  'boom',
  'glitch',
  'tick',
  'shutter',
  'ocean_wave',
]);
export type SfxType = z.infer<typeof SfxTypeSchema>;

export const BuildSfxTypeSchema = z.enum(['none', 'riser', 'tick', 'ocean_wave']);
export type BuildSfxType = z.infer<typeof BuildSfxTypeSchema>;

export const BgmModeSchema = z.enum(['normal', 'duck', 'silence_drop']);
export type BgmMode = z.infer<typeof BgmModeSchema>;

export const SuspenseFxSchema = z.enum([
  'none',
  'shake',
  'glitch',
  'flash',
  'vignette_pulse',
  'speed_lines',
  'spotlight',
]);
export type SuspenseFx = z.infer<typeof SuspenseFxSchema>;

export const ColorGradeSchema = z.enum([
  'normal',
  'slog3',
  'slog3_wipe',
  'teal_amber',
]);
export type ColorGrade = z.infer<typeof ColorGradeSchema>;

export const ViewfinderModeSchema = z.enum(['none', 'slog3_hud', 'rec_outro']);
export type ViewfinderMode = z.infer<typeof ViewfinderModeSchema>;

export const LowerThirdSchema = z.object({
  title: z.string().min(1),
  subtitle: z.string().optional(),
});
export type SceneLowerThird = z.infer<typeof LowerThirdSchema>;

export const TitleCardSchema = z.object({
  kicker: z.string().optional(),
  main: z.string().min(1),
  sub: z.string().optional(),
});
export type SceneTitleCard = z.infer<typeof TitleCardSchema>;

export const BgmTrackSchema = z.enum([
  'upbeat',
  'chill',
  'tense',
  'suspense',
  'cyber_beat',
  'doc_piano',
  'none',
]);
export type BgmTrack = z.infer<typeof BgmTrackSchema>;

export const CaptionWordSchema = z.object({
  text: z.string().min(1),
  startSec: z.number().min(0),
  endSec: z.number().min(0),
  spaceAfter: z.boolean().optional().default(false),
});
export type CaptionWord = z.infer<typeof CaptionWordSchema>;

export const CaptionChunkSchema = z.object({
  text: z.string().min(1),
  startSec: z.number().min(0),
  endSec: z.number().min(0),
  emphasis: z.boolean().optional().default(false),
  words: z.array(CaptionWordSchema).optional(),
});
export type CaptionChunk = z.infer<typeof CaptionChunkSchema>;

export const CharacterSchema = z.object({
  id: z.string().min(1).default('hero'),
  name: z.string().min(1).default('นีโอ'),
  role: z.enum(['main', 'npc']).default('main'),
  archetype: CharacterArchetypeSchema.optional(),
  voiceProfile: VoiceProfileSchema.optional(),
  customVoiceId: z.string().optional(),
  position: z
    .enum(['left', 'center_left', 'center', 'center_right', 'right'])
    .default('center'),
  flip: z.boolean().optional().default(false),
  expression: ExpressionSchema.default('neutral'),
  pose: PoseSchema.default('idle'),
  prop: PropSchema.default('none'),
  shirtColor: z.string().optional(),
  accentColor: z.string().optional(),
  hairColor: z.string().optional(),
  speaking: z.boolean().optional().default(true),
});
export type SceneCharacter = z.infer<typeof CharacterSchema>;

export const CalloutSchema = z.object({
  text: z.string().min(1),
  style: z.enum(['speech', 'thought', 'shout', 'badge']).default('speech'),
  position: z.enum(['top', 'left', 'right']).default('top'),
});
export type SceneCallout = z.infer<typeof CalloutSchema>;

export const InfoCardItemSchema = z.object({
  label: z.string().min(1),
  value: z.string().min(1),
  numericValue: z.number().optional(),
  highlight: z.boolean().optional().default(false),
});

export const InfoCardSchema = z.object({
  title: z.string().min(1),
  chartType: z.enum(['summary', 'bar']).default('summary'),
  items: z.array(InfoCardItemSchema).min(1).max(6),
  footer: z.string().optional(),
});
export type SceneInfoCard = z.infer<typeof InfoCardSchema>;

export const HudUpdateSchema = z.object({
  day: z.number().optional(),
  value: z.number().optional(),
  delta: z.number().optional(),
  deltaText: z.string().optional(),
});
export type HudUpdate = z.infer<typeof HudUpdateSchema>;

export const SceneSchema = z.object({
  id: z.string().min(1),
  narration: z.string().min(1),
  delivery: DeliveryStyleSchema.optional().default('warm_conversational'),
  voiceStylePrompt: z.string().optional(),
  background: BackgroundTypeSchema.default('lab'),
  timeOfDay: TimeOfDaySchema.default('night'),
  camera: CameraMoveSchema.default('medium'),
  characters: z.array(CharacterSchema).max(3).default([]),
  callout: CalloutSchema.nullable().optional(),
  infoCard: InfoCardSchema.nullable().optional(),
  hudUpdate: HudUpdateSchema.nullable().optional(),
  sfx: SfxTypeSchema.default('none'),
  buildSfx: BuildSfxTypeSchema.optional().default('none'),
  bgmMode: BgmModeSchema.optional().default('normal'),
  fx: SuspenseFxSchema.optional().default('none'),
  colorGrade: ColorGradeSchema.optional().default('normal'),
  viewfinder: ViewfinderModeSchema.optional().default('none'),
  lowerThird: LowerThirdSchema.nullable().optional(),
  titleCard: TitleCardSchema.nullable().optional(),
  cinemaBars: z.boolean().optional().default(false),
  hideSpeakerTag: z.boolean().optional().default(false),
  audioPath: z.string().optional().default(''),
  captions: z.array(CaptionChunkSchema).optional().default([]),
  voiceEnvelope: z.array(z.number()).optional().default([]),
  durationInFrames: z.number().int().min(30).default(120),
});
export type EpisodeScene = z.infer<typeof SceneSchema>;

export const ChapterSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  scenes: z.array(SceneSchema).min(1),
});
export type EpisodeChapter = z.infer<typeof ChapterSchema>;

export const HudConfigSchema = z.object({
  enabled: z.boolean().default(true),
  dayLabel: z.string().default('STEP'),
  metricLabel: z.string().default('AI SPEED'),
  currencySymbol: z.string().default('x'),
  initialDay: z.number().default(1),
  initialValue: z.number().default(1),
});
export type HudConfig = z.infer<typeof HudConfigSchema>;

export const ThemeSchema = z.object({
  primaryColor: z.string().default('#06B6D4'),
  accentColor: z.string().default('#FACC15'),
  inkColor: z.string().default('#0F172A'),
  bgmTrack: BgmTrackSchema.default('cyber_beat'),
});
export type EpisodeTheme = z.infer<typeof ThemeSchema>;

export const ThumbnailConfigSchema = z.object({
  headline: z.string().optional(),
  badge: z.string().optional(),
  expression: ExpressionSchema.default('shock'),
  prop: PropSchema.default('ai_orb'),
  background: BackgroundTypeSchema.default('abstract'),
});
export type ThumbnailConfig = z.infer<typeof ThumbnailConfigSchema>;

export const EpisodeScriptSchema = z.object({
  title: z.string().min(1),
  subtitle: z.string().optional(),
  slug: z.string().optional(),
  format: VideoFormatSchema.default('9:16'),
  fps: z.number().int().min(24).max(60).default(30),
  voice: z.string().default('th-TH-NiwatNeural'),
  theme: ThemeSchema.default({}),
  hudConfig: HudConfigSchema.default({}),
  thumbnail: ThumbnailConfigSchema.optional(),
  chapters: z.array(ChapterSchema).min(1),
});

export type EpisodeScript = z.infer<typeof EpisodeScriptSchema>;

export function getVideoDimensions(format: VideoFormat): {
  width: number;
  height: number;
} {
  return format === '9:16'
    ? { width: 1080, height: 1920 }
    : { width: 1920, height: 1080 };
}

export function slugifyEpisode(title: string): string {
  const ascii = title
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-')
    .slice(0, 40);
  const stamp = new Date()
    .toISOString()
    .replace(/[-:T.Z]/g, '')
    .slice(2, 14);
  return ascii.length >= 3 ? `${ascii}-${stamp}` : `episode-${stamp}`;
}

export function getChapterDurationInFrames(chapter: EpisodeChapter): number {
  return chapter.scenes.reduce((sum, s) => sum + s.durationInFrames, 0);
}

export function getEpisodeDurationInFrames(script: EpisodeScript): number {
  return script.chapters.reduce(
    (sum, ch) => sum + getChapterDurationInFrames(ch),
    0
  );
}
