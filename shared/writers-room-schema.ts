import { z } from 'zod';

/**
 * 7 Synthesized Award-Winning Director & Viral Showrunner DNA Styles
 * Combines Hollywood (Pixar, Harmon, Gilligan, Sorkin), Indie/Festival (A24, Bong Joon-ho, GDH,
 * Makoto Shinkai, Satoshi Kon), and Short-Form Viral Serialized Retention Psychology.
 */
export const DirectorStyleIdSchema = z.enum([
  'hybrid_viral_auteur',
  'hollywood_pixar_prestige',
  'bong_parasite_satire',
  'a24_indie_subtext',
  'sorkin_verbal_duel',
  'satoshi_kon_mindbender',
  'microdrama_retention_max',
  'blockbuster_noir_detective',
  // Next-Gen Knowledge Storytelling Lenses (Edutainment Auteur)
  'anime_edu_mythbuster',
  'kurzgesagt_metaphor_fable',
  'forensic_deep_decode',
  'thai_street_wisdom_duel',
]);

export type DirectorStyleId = z.infer<typeof DirectorStyleIdSchema>;

export const KnowledgeFormatIdSchema = z.enum([
  'anime_edu_mythbuster',
  'kurzgesagt_metaphor_fable',
  'forensic_deep_decode',
  'thai_street_wisdom_duel',
]);

export type KnowledgeFormatId = z.infer<typeof KnowledgeFormatIdSchema>;

export const KnowledgeAudienceLevelSchema = z.enum(['beginner', 'curious', 'pro']);
export type KnowledgeAudienceLevel = z.infer<typeof KnowledgeAudienceLevelSchema>;

export const KnowledgeHookAngleSchema = z.enum([
  'myth_buster',
  'paradox_question',
  'personification',
  'stat_shock',
]);
export type KnowledgeHookAngle = z.infer<typeof KnowledgeHookAngleSchema>;

export const NewsResearchSourceSchema = z.object({
  title: z.string().min(1),
  url: z.string().min(1),
  kind: z.enum(['user_url', 'web_search', 'wikipedia']).default('web_search'),
  fetchedOk: z.boolean().default(true),
  excerpt: z.string().optional(),
});

export type NewsResearchSource = z.infer<typeof NewsResearchSourceSchema>;

export const NewsResearchTimelineItemSchema = z.object({
  yearOrStep: z.string().min(1),
  eventTh: z.string().min(1),
});

export const NewsResearchMythPairSchema = z.object({
  mythTh: z.string().min(1),
  realityTh: z.string().min(1),
});

export const NewsResearchDossierSchema = z.object({
  headlineTh: z.string().min(1),
  newsSummaryTh: z.string().min(1),
  whyItMattersTh: z.string().min(1),
  deepBackgroundTh: z.string().min(1),
  timelineEvents: z.array(NewsResearchTimelineItemSchema).default([]),
  keyStatsAndFacts: z.array(z.string()).default([]),
  misconceptionsVsReality: z.array(NewsResearchMythPairSchema).default([]),
  recommendedStoryAngleTh: z.string().min(1),
  recommendedFormat: KnowledgeFormatIdSchema.default('forensic_deep_decode'),
  searchQueriesUsed: z.array(z.string()).default([]),
  sources: z.array(NewsResearchSourceSchema).default([]),
  researchMethod: z
    .enum(['gemini_google_search', 'url_plus_wiki_search', 'llm_synthesis'])
    .default('url_plus_wiki_search'),
  researchedAt: z.string().optional(),
});

export type NewsResearchDossier = z.infer<typeof NewsResearchDossierSchema>;

export const KnowledgeBlueprintSchema = z.object({
  topic: z.string().min(1),
  format: KnowledgeFormatIdSchema.default('anime_edu_mythbuster'),
  audienceLevel: KnowledgeAudienceLevelSchema.default('curious'),
  hookAngle: KnowledgeHookAngleSchema.default('myth_buster'),
  /** The common misconception viewers hold before watching */
  coreMythTh: z.string().min(1),
  /** The counter-intuitive reality / scientific or practical truth */
  coreRealityTh: z.string().min(1),
  /** Unforgettable anime visual metaphor / personification turning abstract concept into story */
  visualMetaphorTh: z.string().min(1),
  /** Punchy 1-line "Aha!" formula viewers remember forever */
  ahaFormulaTh: z.string().min(1),
  /** 2-4 crisp bite-sized facts/stats woven into the visual inserts */
  keyFactsTh: z.array(z.string()).default([]),
  /** Practical next-day superpower or takeaway that triggers TikTok/Reels Saves */
  actionableTakeawayTh: z.string().min(1),
  /** Optional reference/domain cue (e.g., "Behavioral Neuroscience", "Thai Labor Law") */
  knowledgeDomainTh: z.string().optional(),
  /** Optional excerpt of original pasted news text */
  sourceNewsExcerpt: z.string().optional(),
  /** Verified source URLs researched before scripting */
  researchSources: z
    .array(z.object({ title: z.string().min(1), url: z.string().min(1) }))
    .default([]),
});

export type KnowledgeBlueprint = z.infer<typeof KnowledgeBlueprintSchema>;

/**
 * Hollywood Writers' Room Character Psychology Profile
 * Built on Want vs. Need, The Ghost (Wound), The Lie, Fatal Flaw, Distinct Voice Cadence,
 * and Indie Animated Fandom Mechanics (Silhouette Prop + Quotable Catchphrase + Hidden Secret).
 */
export const CharacterPsychologySchema = z.object({
  /** Surface tangible goal driving external plot actions */
  externalWant: z.string().min(1),
  /** Unconscious internal healing/growth required for a resonant arc */
  internalNeed: z.string().min(1),
  /** Formative past wound still shaping present reactions ("The Ghost") */
  ghostWound: z.string().min(1),
  /** False survival belief the character protects at all costs ("The Lie") */
  theLie: z.string().min(1),
  /** Exploitable weakness creating authentic friction and comedy/drama */
  fatalFlaw: z.string().min(1),
  /** Ethical boundary tested under pressure */
  moralLine: z.string().optional(),
  /** Recognizable Thai speech rhythm, slang, cadence, and deflection habits */
  speechPattern: z.string().min(1),
  /** Iconic repeatable Thai signature line (memeable & TikTok audio-bait!) */
  catchphrase: z.string().optional(),
  /** Instantly recognizable silhouette / prop / physical tic */
  visualSignatureProp: z.string().optional(),
  /** Hidden truth or trump card reserved for dramatic irony & later reveals */
  secretOrHiddenCard: z.string().optional(),
  /** Current macro character arc state across episodes */
  arcStage: z
    .enum(['status_quo', 'cracking', 'escalation', 'breaking_point', 'transformed'])
    .default('status_quo'),
});

export type CharacterPsychology = z.infer<typeof CharacterPsychologySchema>;

/**
 * Dynamic Character Relationship Matrix (Surface Mask vs. Hidden Subtext Warfare)
 */
export const RelationshipEdgeSchema = z.object({
  fromActorId: z.string().min(1),
  toActorId: z.string().min(1),
  /** Polite or visible dynamic on the surface */
  surfaceDynamic: z.string().min(1),
  /** Unspoken emotional / power tension underneath (Iceberg subtext) */
  hiddenSubtext: z.string().min(1),
  powerBalance: z.enum(['dominant', 'subordinate', 'rival_equal', 'shifting']).default('shifting'),
  trustLevel: z.number().min(-10).max(10).default(0),
});

export type RelationshipEdge = z.infer<typeof RelationshipEdgeSchema>;

/**
 * Macro Season Episode Outline inside Series Bible
 */
export const SeasonEpisodePlanSchema = z.object({
  episodeNumber: z.number().int().min(1),
  workingTitle: z.string().min(1),
  arcFunction: z.string().min(1), // e.g., "Pilot Hook", "Escalation & Reversal", "Mid-Season Twist"
  coreConflict: z.string().min(1),
  keyTwistOrPayoff: z.string().min(1),
  cliffhangerSeed: z.string().min(1),
});

export type SeasonEpisodePlan = z.infer<typeof SeasonEpisodePlanSchema>;

/**
 * Series-Wide Viral Fandom & Community Retention Blueprint
 */
export const SeriesFandomStrategySchema = z.object({
  targetAudienceHook: z.string().min(1),
  coreEmotionalFantasy: z.string().min(1), // e.g., "ความสะใจของมนุษย์เงินเดือนไทยที่เอาคืนระบบท็อกซิกได้อย่างมีชั้นเชิง"
  recurringMotifs: z.array(z.string()).default([]),
  fandomDebateTopics: z.array(z.string()).default([]),
  easterEggSystem: z.string().optional(),
});

export type SeriesFandomStrategy = z.infer<typeof SeriesFandomStrategySchema>;

/**
 * Causality Connector (Enforces South Park / Hollywood "But / Therefore" rule — bans episodic "And then...")
 */
export const CausalityConnectorSchema = z.enum([
  'HOOK',
  'THEREFORE',
  'BUT',
  'MEANWHILE_IRONY',
  'TWIST_REVERSAL',
]);

export type CausalityConnector = z.infer<typeof CausalityConnectorSchema>;

export const SetupPayoffPairSchema = z.object({
  id: z.string().min(1),
  setupBeatId: z.string().min(1),
  setupCue: z.string().min(1),
  payoffBeatId: z.string().min(1),
  payoffTwist: z.string().min(1),
});

export type SetupPayoffPair = z.infer<typeof SetupPayoffPairSchema>;

export const ViralFandomKitSchema = z.object({
  zeigarnikCliffhangerType: z
    .enum(['reveal_cut', 'threat_suspended', 'reaction_freeze', 'binary_choice', 'ironic_reversal'])
    .default('ironic_reversal'),
  /** Ready-to-pin Thai comment designed to trigger high-volume viewer debate */
  pinnedCommentBaitTh: z.string().min(1),
  /** Single sharpest memeable / quotable Thai line for TikTok sound reuse */
  quotableAudioHookTh: z.string().min(1),
  /** Subtle background/prop/dialogue detail for theory-crafters & rewatch loops */
  hiddenLoreEasterEgg: z.string().min(1),
  /** Psychological breakdown of why the thumbnail stops scrolling */
  thumbnailPsychology: z.string().min(1),
  /** Ready-to-post TikTok / Reels / Shorts Thai caption */
  socialCaptionTh: z.string().min(1),
  hashtags: z.array(z.string()).default([]),
  /** Optional seamless rewatch loop closing bridge back into the opening 0-2s frame/line */
  seamlessLoopBridgeTh: z.string().optional(),
});

export type ViralFandomKit = z.infer<typeof ViralFandomKitSchema>;

/**
 * Master Episode Story Architecture produced by Stage 1 (Showrunner & Story Architect)
 */
export const StoryArchitectureSchema = z.object({
  directorStyle: DirectorStyleIdSchema.default('hybrid_viral_auteur'),
  secondaryStyle: DirectorStyleIdSchema.optional(),
  /** 1-sentence Hollywood pitch (Character + Inciting Shock + Stakes + Ironic Hook) */
  logline: z.string().min(1),
  /** Moral/social question explored through action, never preached */
  themeQuestion: z.string().min(1),
  /** 0–2.5 second scroll-stopping entry strategy */
  openingHook: z.object({
    type: z
      .enum(['in_media_res', 'visual_prop_shock', 'ironic_contrast', 'moral_injustice', 'mystery_question'])
      .default('visual_prop_shock'),
    first2SecVisual: z.string().min(1),
    hookLineTh: z.string().optional(),
  }),
  /** Explicit dramatic irony: what the audience knows that the victim/target character does not */
  dramaticIrony: z.string().min(1),
  /** Pressure-cooker choice between two competing values or costs */
  moralDilemma: z.string().min(1),
  /** Visual/spatial metaphor carrying subtext (Bong Joon-ho / GDH / A24 style) */
  spatialOrVisualMetaphor: z.string().min(1),
  /** Chekhov's Gun setup & payoff chains */
  setupPayoffs: z.array(SetupPayoffPairSchema).default([]),
  /** Scenes where surface words mask deeper subtext */
  subtextHighlights: z.array(z.string()).default([]),
  /** Selected winning angle vs rejected clichés (shows writers' room deliberation!) */
  rejectedClicheNote: z.string().optional(),
  /** v11.0 Mid-episode retention re-hook planned around 35-55% of runtime */
  midEpisodeRehookTh: z.string().optional(),
  /** v11.0 World & full-body spatial progression plan across 2+ settings/zones */
  visualWorldPlanTh: z.string().optional(),
});

export type StoryArchitecture = z.infer<typeof StoryArchitectureSchema>;

export const PillarScoreSchema = z.object({
  score: z.number().min(0).max(100),
  note: z.string().min(1),
});

/**
 * 8-Pillar Award + Viral Retention Critic Scorecard (Stage 3 Script Doctor)
 */
export const ScriptScorecardSchema = z.object({
  overallScore: z.number().min(0).max(100),
  grade: z.enum(['S+', 'S', 'A', 'B', 'C']),
  passedGreenlight: z.boolean(),
  rewriteRoundsPerformed: z.number().int().min(0).default(0),
  pillars: z.object({
    hookPower: PillarScoreSchema,
    causalityTightness: PillarScoreSchema,
    characterDepth: PillarScoreSchema,
    subtextShowDontTell: PillarScoreSchema,
    emotionalPacingAndWhiplash: PillarScoreSchema,
    dialogueCraftThai: PillarScoreSchema,
    cliffhangerZeigarnik: PillarScoreSchema,
    viralShareAndFandom: PillarScoreSchema,
    /** v11.0 Pillar 9: Real environments, full-body staging & anti-talking-head discipline */
    visualSceneImmersion: PillarScoreSchema.optional(),
    /** v11.0 Pillar 10: Alignment with live audience retention, re-hook & loop trends */
    audienceTrendRetentionFit: PillarScoreSchema.optional(),
  }),
  deterministicChecks: z.array(z.string()).default([]),
  strengths: z.array(z.string()).default([]),
  weaknesses: z.array(z.string()).default([]),
  rewriteDirectives: z.array(z.string()).default([]),
  verdictTh: z.string().min(1),
});

export type ScriptScorecard = z.infer<typeof ScriptScorecardSchema>;

export function computeLetterGrade(score: number): 'S+' | 'S' | 'A' | 'B' | 'C' {
  if (score >= 94) return 'S+';
  if (score >= 88) return 'S';
  if (score >= 80) return 'A';
  if (score >= 70) return 'B';
  return 'C';
}
