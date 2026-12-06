import { z } from 'zod';

/**
 * SakugaForge v11.0 Audience Intelligence & Visual Immersion Contracts
 * Tracks live short-form viewer retention psychology, Thai/Global storytelling trends,
 * channel-specific performance memory, and deterministic full-scene staging audits.
 */

export const TargetPlatformSchema = z.enum([
  'tiktok_9x16',
  'youtube_shorts',
  'youtube_16x9',
  'dual',
]);

export type TargetPlatform = z.infer<typeof TargetPlatformSchema>;

export const TrendingFormatSignalSchema = z.object({
  id: z.string().min(1),
  nameTh: z.string().min(1),
  category: z.enum(['drama', 'knowledge', 'hybrid']),
  whyViewersWatchTh: z.string().min(1),
  recommendedShotMixTh: z.string().min(1),
  idealDurationSec: z.tuple([z.number().int().min(15), z.number().int().max(180)]),
  retentionLevers: z.array(z.string()).default([]),
});

export type TrendingFormatSignal = z.infer<typeof TrendingFormatSignalSchema>;

export const HookArchetypeSignalSchema = z.object({
  id: z.string().min(1),
  nameTh: z.string().min(1),
  firstTwoSecVisualTh: z.string().min(1),
  examplePatternTh: z.string().min(1),
  bestFor: z.array(z.string()).default([]),
});

export type HookArchetypeSignal = z.infer<typeof HookArchetypeSignalSchema>;

export const AudiencePulseSourceSchema = z.object({
  title: z.string().min(1),
  url: z.string().min(1),
  capturedAt: z.string().optional(),
});

export const AudiencePulseSnapshotSchema = z.object({
  version: z.string().default('11.0'),
  market: z.string().default('Thailand + Global Short-Form (TikTok / YouTube Shorts / Reels)'),
  updatedAt: z.string().min(1),
  expiresAfterDays: z.number().int().min(1).max(60).default(7),
  sourceMethod: z
    .enum(['curated_research_baseline', 'gemini_google_search', 'open_web_synthesis'])
    .default('curated_research_baseline'),
  retentionBenchmarks: z.object({
    firstCutMaxSec: z.number().min(0.8).max(4).default(1.8),
    visualShiftEverySec: z.tuple([z.number().min(1.5), z.number().max(6)]).default([2.5, 4.0]),
    shortUnder30sCompletionPct: z.number().min(40).max(100).default(65),
    mid30to65sCompletionPct: z.number().min(30).max(100).default(52),
    sweetSpotSeconds: z.tuple([z.number().int(), z.number().int()]).default([35, 65]),
    rehookWindowRatio: z.tuple([z.number().min(0.2), z.number().max(0.7)]).default([0.35, 0.55]),
  }),
  engagementPriorityOrder: z
    .array(z.string())
    .default([
      'Shares / Direct Sends (ส่งต่อให้เพื่อนเพราะอินหรือมีประโยชน์)',
      'Saves / Bookmarks (เซฟเก็บสูตรหรือความรู้ไว้ใช้จริง)',
      'Comment Velocity (ความเร็วคอมเมนต์ถกเถียงหลังโพสต์)',
      'Completion & Rewatch Loop (ดูจนจบและวนดูซ้ำแบบไร้รอยต่อ)',
      'Follow from Episodic Universe (กดติดตามเพราะผูกพันตัวละครและรอตอนหน้า)',
    ]),
  visualStagingMandatesTh: z.array(z.string()).min(3),
  trendingFormats: z.array(TrendingFormatSignalSchema).min(3),
  hookArchetypes: z.array(HookArchetypeSignalSchema).min(3),
  thaiAudienceSignalsTh: z.array(z.string()).min(3),
  antiFatigueDirectivesTh: z.array(z.string()).min(2),
  emergingTechAndCraftTh: z.array(z.string()).default([]),
  sources: z.array(AudiencePulseSourceSchema).default([]),
});

export type AudiencePulseSnapshot = z.infer<typeof AudiencePulseSnapshotSchema>;

export const AudienceFeedbackEntrySchema = z.object({
  id: z.string().min(1),
  recordedAt: z.string().min(1),
  slug: z.string().min(1),
  title: z.string().min(1),
  platform: TargetPlatformSchema.default('tiktok_9x16'),
  genre: z.string().optional(),
  directorStyle: z.string().optional(),
  hookType: z.string().optional(),
  views: z.number().int().min(0).default(0),
  completionRatePct: z.number().min(0).max(150).optional(),
  avgWatchSec: z.number().min(0).optional(),
  shares: z.number().int().min(0).default(0),
  saves: z.number().int().min(0).default(0),
  comments: z.number().int().min(0).default(0),
  followsGained: z.number().int().min(0).default(0),
  sceneDiversityScore: z.number().min(0).max(100).optional(),
  notesTh: z.string().optional(),
});

export type AudienceFeedbackEntry = z.infer<typeof AudienceFeedbackEntrySchema>;

export const AudienceMemoryStoreSchema = z.object({
  channelName: z.string().default('รู้บ้าง อินบ้าง'),
  channelHandle: z.string().default('@roobanginbang'),
  updatedAt: z.string().min(1),
  entries: z.array(AudienceFeedbackEntrySchema).default([]),
});

export type AudienceMemoryStore = z.infer<typeof AudienceMemoryStoreSchema>;

export const EpisodeAudienceStrategySchema = z.object({
  targetPlatform: TargetPlatformSchema.default('dual'),
  selectedTrendFormatId: z.string().optional(),
  selectedHookArchetype: z.string().optional(),
  first2SecPatternInterruptTh: z.string().optional(),
  midEpisodeRehookBeatId: z.string().optional(),
  midEpisodeRehookTh: z.string().optional(),
  seamlessLoopBridgeTh: z.string().optional(),
  primaryShareOrSaveTriggerTh: z.string().optional(),
  pulseUpdatedAt: z.string().optional(),
});

export type EpisodeAudienceStrategy = z.infer<typeof EpisodeAudienceStrategySchema>;

export const EpisodeVisualStoryAuditSchema = z.object({
  totalShots: z.number().int().min(0),
  uniqueSettings: z.number().int().min(0),
  settingsUsed: z.array(z.string()).default([]),
  fullBodyOrWideShots: z.number().int().min(0),
  actionPlateShots: z.number().int().min(0),
  brollOrPropCutawayShots: z.number().int().min(0),
  talkingHeadOnlyShots: z.number().int().min(0),
  talkingHeadRatioPct: z.number().min(0).max(100),
  maxConsecutiveTalkingHeads: z.number().int().min(0),
  paintedSceneCoveragePct: z.number().min(0).max(100),
  shotScaleVarietyCount: z.number().int().min(0),
  visualImmersionScore: z.number().min(0).max(100),
  passedCinematicBar: z.boolean(),
  strengthsTh: z.array(z.string()).default([]),
  issuesTh: z.array(z.string()).default([]),
  autoUpgradesApplied: z.array(z.string()).default([]),
});

export type EpisodeVisualStoryAudit = z.infer<typeof EpisodeVisualStoryAuditSchema>;
