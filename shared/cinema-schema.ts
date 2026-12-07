import { z } from 'zod';
import {
  EpisodeAudienceStrategySchema,
  EpisodeVisualStoryAuditSchema,
} from './audience-intelligence-schema';
import { CaptionChunkSchema, VoiceProfileSchema } from './schema';
import {
  CharacterPsychologySchema,
  DirectorStyleIdSchema,
  KnowledgeBlueprintSchema,
  ScriptScorecardSchema,
  StoryArchitectureSchema,
  ViralFandomKitSchema,
} from './writers-room-schema';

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
  'pan_left',
  'pan_right',
  'tilt_down',
  'tilt_up',
  'handheld_stalk',
  'crash_zoom',
]);

export const CinemaOverlayEffectSchema = z.enum([
  'none',
  'rain_heavy',
  'rain_mist',
  'pulse_radar',
  'hologram_scan',
  'red_alarm_strobe',
  'golden_flare',
  'dust_motes',
  // v16.0 Blockbuster Vertical Cinema Optical FX
  'lightning_storm',
  'flashlight_beam',
  'deduction_web',
  'anamorphic_flare',
  'viper_strike_fx',
]);

export const PresentationModeSchema = z.enum([
  'standard',
  'blockbuster_vertical',
]);

export const DepthCameraMotionPresetSchema = z.enum([
  'dolly_push_3d',
  'truck_left',
  'truck_right',
  'orbit_subtle',
  'vertigo_dolly_zoom',
  'rack_focus_fg_to_bg',
  'rack_focus_bg_to_fg',
]);

export const DepthCameraSpecSchema = z.object({
  enabled: z.boolean().default(true),
  /** Optional shared depth pack dir under public/ */
  depthPackDir: z.string().optional(),
  /** Dedicated 16:9 depth pack dir under public/ (auto-hydrated by SakugaDepth builder) */
  depthPackDir16x9: z.string().optional(),
  /** Dedicated 9:16 depth pack dir under public/ (auto-hydrated by SakugaDepth builder) */
  depthPackDir9x16: z.string().optional(),
  motionPreset: DepthCameraMotionPresetSchema.default('dolly_push_3d'),
  parallaxStrength: z.number().min(0).max(2.5).default(1.0),
  focusDepthStart: z.number().min(0).max(1).optional(),
  focusDepthEnd: z.number().min(0).max(1).optional(),
  apertureBlurPx: z.number().min(0).max(18).default(6.0),
  dollyZoomStrength: z.number().min(0).max(2.0).default(1.0),
});

export const DirectorEyeAutoFixPatchSchema = z.object({
  shotId: z.string().min(1),
  issueType: z.enum([
    'visual_dead_zone',
    'ui_collision',
    'flat_staging',
    'framing_crop',
    'pacing_drag',
  ]),
  severity: z.enum(['low', 'medium', 'high']).default('medium'),
  reasonTh: z.string().min(1),
  patchType: z.enum([
    'enable_depth_camera',
    'add_camera_punch_subbeat',
    'adjust_focal_point',
    'upgrade_camera_move',
  ]),
  params: z.record(z.string(), z.unknown()).default({}),
});

export const DirectorEyeReportSchema = z.object({
  version: z.string().default('12.0'),
  auditedAt: z.string(),
  videoPath: z.string().optional(),
  contactSheetPath: z.string().optional(),
  visionUsed: z.boolean().default(false),
  overallScore: z.number().min(0).max(100),
  passedDirectorBar: z.boolean(),
  deadZones: z.array(
    z.object({
      startSec: z.number(),
      endSec: z.number(),
      durationSec: z.number(),
      meanMotion: z.number(),
      noteTh: z.string(),
    })
  ),
  collisionAlerts: z.array(z.string()),
  retentionRisksTh: z.array(z.string()),
  strengthsTh: z.array(z.string()),
  autoFixPatches: z.array(DirectorEyeAutoFixPatchSchema),
  summaryTh: z.string(),
});

export const SakugaBurstProviderSchema = z.enum([
  'auto',
  'veo',
  'kling',
  'local_wan',
  'local_sakuga',
]);

export const SakugaBurstStyleSchema = z.enum([
  'hologram_shatter',
  'rain_splash_rush',
  'speed_charge',
  'impact_flash',
  'chromatic_glitch',
  'golden_wind',
]);

export const SakugaBurstSpecSchema = z.object({
  enabled: z.boolean().default(true),
  provider: SakugaBurstProviderSchema.default('auto'),
  burstStyle: SakugaBurstStyleSchema.default('hologram_shatter'),
  /** Duration of the surgical climax burst clip in seconds (default 2.0s per 85/15 Rule) */
  durationSec: z.number().min(1.0).max(4.0).default(2.0),
  /** Where inside the beat/shot the burst fires [0..0.75] (default 0.14 right as beat settles) */
  startRatio: z.number().min(0).max(0.75).default(0.14),
  /** Optical cross-dissolve bridge frames entering & exiting the burst clip */
  crossfadeFrames: z.number().int().min(2).max(12).default(5),
  /** Descriptive English motion prompt for Veo / Kling / Wan2.1 I2V or Local Sakuga FX */
  motionPrompt: z.string().min(1),
  /** Cached relative MP4 paths under public/cinema/<slug>/sakuga_bursts/ */
  cachedClip16x9: z.string().optional(),
  cachedClip9x16: z.string().optional(),
  /** Provider actually used to bake the cached clip */
  resolvedProvider: z.string().optional(),
  /** Match output color mean/contrast back to startFrame plate via FFmpeg LUT normalization */
  colorMatch: z.boolean().default(true),
});

export const ProjectLanguageSchema = z.enum([
  'th',
  'en',
  'ja',
  'id',
  'es',
  'ko',
  'zh',
  'vi',
  'fr',
  'de',
]);

export const DubMetadataSchema = z.object({
  sourceSlug: z.string().min(1),
  sourceLanguage: ProjectLanguageSchema.default('th'),
  targetLanguage: ProjectLanguageSchema,
  localizedAt: z.string().optional(),
  localizedTitle: z.string().optional(),
  uploadPackPath: z.string().optional(),
  transcreationModel: z.string().optional(),
});

export const CinemaVisualBeatSchema = z.object({
  beatId: z.string().min(1),
  /** Fraction [0..0.95] of the shot duration when this visual cut begins */
  atRatio: z.number().min(0).max(0.95).default(0),
  /** Visual plate kind: painted cinema still, diegetic evidence/casefile insert, or fallback vector stage */
  kind: z.enum(['illustrated', 'casefile_insert', 'vector_stage']).default('illustrated'),
  /** Prompt for Gemini ImageGen (Nano Banana 2.1) when generating missing dual-aspect plates */
  imagePrompt: z.string().optional(),
  /** Relative path under public/ for 16:9 widescreen cinema still */
  still16x9: z.string().optional(),
  /** Relative path under public/ for 9:16 vertical cinema still */
  still9x16: z.string().optional(),
  /** v18.0 SakugaAlive™ Neural 3D LivePortrait animated character clip (16:9, cached MP4 under public/) */
  liveClip16x9: z.string().optional(),
  /** v18.0 SakugaAlive™ Neural 3D LivePortrait animated character clip (9:16, cached MP4 under public/) */
  liveClip9x16: z.string().optional(),
  /** Camera choreography specific to this visual cut */
  cameraMove: CameraMoveSchema.default('slow_push_in'),
  /** Normalized focal point [x, y] in [0..1] for push-in/zoom locking */
  focalPoint: z.tuple([z.number().min(0).max(1), z.number().min(0).max(1)]).default([0.5, 0.45]),
  /** Optional base zoom multiplier (e.g. 1.55 for dramatic macro eyes-closeup or 2.2 for deep vault door reveal) */
  baseScale: z.number().min(1).max(2.8).optional(),
  /** Hold the complete painting inside the cinema matte, including the actor's feet. */
  holdFullFrame: z.boolean().optional(),
  /** Optional backlit mystery silhouette emerging inside a golden doorway reveal */
  silhouetteReveal: z.boolean().optional(),
  /** Cut transition style entering this beat */
  cutStyle: z
    .enum([
      'hard_cut',
      'flash_cut',
      'dissolve',
      'whip_cut',
      'luma_fade',
      'shutter_slam',
      'match_cut_zoom',
    ])
    .default('hard_cut'),
  /** v17.0 SakugaAlive™: Which detected face speaks on this beat (0=foreground primary, 1=secondary actor, -1=silent listener blink/breathe only) */
  aliveSpeakerFaceIndex: z.number().int().min(-1).max(1).optional(),
  /** v17.0 SakugaAlive™: Acting intensity multiplier [0..1.5] (default 1.0; set 0 to disable facial motion on a beat) */
  aliveActingIntensity: z.number().min(0).max(1.5).optional(),
  /** Atmospheric living overlay composited over the painted still */
  fxOverlay: CinemaOverlayEffectSchema.default('none'),
  /** v16.0 Damped camera impact shake strength [0..1] triggered on thunder, strikes, or shock cuts */
  impactShake: z.number().min(0).max(1).optional(),
  /** v16.0 ufotable-style forensic deduction clue pins & glowing threads anchored directly onto the plate */
  deductionNodes: z
    .array(
      z.object({
        x: z.number().min(0.05).max(0.95),
        y: z.number().min(0.08).max(0.88),
        label: z.string().min(1),
        atRatio: z.number().min(0).max(0.9).default(0.1),
      })
    )
    .optional(),
  /** v12.0 SakugaDepth™ 2.5D Neural Depth-Parallax Camera & Optical Bokeh Rack Focus */
  depthCamera: DepthCameraSpecSchema.optional(),
  /** v15.0 SakugaHybrid™ Surgical 2s Locked-Frame AI / Depth Sakuga Climax Burst */
  sakugaBurst: SakugaBurstSpecSchema.optional(),
  /** Optional diegetic insert metadata (casefile stamp, biometric lock, live ECG BPM) */
  insertMeta: z
    .object({
      tag: z.string().optional(),
      stamp: z.string().optional(),
      subtext: z.string().optional(),
      ecgBpm: z.number().min(30).max(200).optional(),
    })
    .optional(),
});

export const CinemaShotTypeSchema = z.enum([
  'dialogue',
  'action_silent',
  'insert_evidence',
  'reveal_climax',
]);

export const CinemaVisualStyleSchema = z.object({
  artDirection: z.string().min(1),
  characterSheetPrompt: z.string().optional(),
  negativePrompt: z.string().optional(),
  referenceImagePath: z.string().optional(),
  imageModel: z.string().default('gemini-nano-banana-2.1'),
  imageSize: z.enum(['512', '1K', '2K']).default('2K'),
});

export const ProsodyGestureStyleSchema = z.enum([
  'calm_explainer',
  'energetic_debate',
  'dramatic_reveal',
  'deadpan',
]);

export const ProsodyActingSpecSchema = z.object({
  enabled: z.boolean().default(true),
  gestureStyle: ProsodyGestureStyleSchema.default('energetic_debate'),
  emphasisThreshold: z.number().min(0.35).max(0.95).default(0.68),
  secondaryPhysicsDamping: z.number().min(0.1).max(1.0).default(0.45),
  armGestureGain: z.number().min(0).max(2.0).default(1.0),
  leanGain: z.number().min(0).max(2.0).default(1.0),
});

export const ShotProsodyTrackSchema = z.object({
  fps: z.number().int().min(12).max(60).default(24),
  /** Per-frame normalized RMS loudness energy [0..1] */
  energy: z.array(z.number()),
  /** Per-frame normalized vocal brightness / pitch-excitement proxy [0..1] */
  excitement: z.array(z.number()),
  /** Per-frame onset / syllable punch impulse [0..1] */
  onset: z.array(z.number()),
  /** Frame indices where strong Thai speech emphasis peaks occur (triggers arm gestures & listener recoil!) */
  emphasisPeakFrames: z.array(z.number().int()),
});

export const SceneLightPulseModeSchema = z.enum([
  'steady',
  'audio_reactive',
  'neon_flicker',
  'hologram_sweep',
  'lightning',
]);

export const SceneLightSourceSchema = z.object({
  id: z.string().min(1),
  /** Hex color of the light source (e.g. "#06B6D4" hologram cyan, "#F59E0B" sunset gold) */
  color: z.string().default('#38BDF8'),
  /** Normalized 3D position [x (0=left..1=right), y (0=top..1=bottom), z (0.1=grazing..1.0=frontal)] */
  pos: z.tuple([z.number().min(-0.5).max(1.5), z.number().min(-0.5).max(1.5), z.number().min(0.05).max(1.5)]),
  intensity: z.number().min(0).max(2.5).default(0.95),
  rimBoost: z.number().min(0).max(2.5).default(0.85),
  /** Distance falloff radius in normalized screen units (higher = global sun, lower = local hologram/lamp) */
  radius: z.number().min(0.15).max(4.0).default(1.6),
  pulseMode: SceneLightPulseModeSchema.default('steady'),
});

export const ColorGradePresetSchema = z.enum([
  'cyber_teal_orange',
  'cold_thriller',
  'warm_hope',
  'crimson_alert',
  'warm_cafe',
  'office_fluorescent',
  'pop_satire',
  'sunset_nostalgia',
  'noir_mansion_gold',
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
  'sarcastic',
  'panicked',
  'deadpan',
]);

export const SfxStingerSchema = z.enum([
  'none',
  'sub_drop',
  'riser_whoosh',
  'heartbeat',
  'glitch_hit',
  'pop',
  'whoosh_hit',
  'tick',
  'alert',
  'ding',
  'fail',
  'success',
]);

export const AudioTransitionTypeSchema = z.enum([
  'hard_cut',
  'j_cut',
  'l_cut',
]);

export const BgmIntensitySchema = z.enum([
  'auto',
  'act1',
  'act2',
  'act3',
  'silence_drop',
]);

export const CinemaSettingSchema = z.enum([
  'cyber_alley',
  'war_room',
  'rooftop_rain',
  'server_vault',
  'sunset_bridge',
  'void_interrogation',
  // v4 Everyday / Viral Thai Short Drama Living Sets
  'office_night',
  'cafe_rain',
  'condo_bedroom',
  'bangkok_street',
  'meeting_room',
  'corridor_door',
  // v11.0 Expanded Immersive Thai & Modern Anime Environments
  'thai_night_market',
  'daylight_studio',
  'skytrain_interior',
  'convenience_store',
  'school_rooftop',
  'high_tech_lab',
  // v16.0 Blockbuster Literary Detective Environments
  'heritage_mansion',
]);

export const CinemaActorArchetypeSchema = z.enum([
  'cyber_agent',
  'tech_founder',
  'rogue_ai',
  'detective',
  // v4 Everyday Thai Drama Archetypes
  'office_worker',
  'boss_exec',
  'cafe_girl',
  'street_youth',
]);

export const CinemaBgmTrackSchema = z.enum([
  'cinema_thriller',
  'cinema_act1_ambient',
  'cinema_act2_pulse',
  'cinema_act3_climax',
  'suspense',
  'cyber_beat',
  'doc_piano',
  'tense',
  'chill',
  'upbeat',
]);

// ==================== v4 HYBRID 2D SHORT DRAMA & EARSHOT SOUND DESIGN SCHEMAS ====================

export const DramaSceneModeSchema = z.enum([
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

export const DramaShotScaleSchema = z.enum([
  'extreme_wide',
  'wide_full_body',
  'medium_full',
  'medium_waist',
  'closeup',
  'extreme_closeup',
  'insert_cutaway',
]);

export const DramaTimeOfDaySchema = z.enum([
  'day',
  'sunset',
  'night',
  'late_night',
]);

export const DramaWeatherSchema = z.enum([
  'clear',
  'rain_light',
  'rain_heavy',
  'wind_leaves',
  'dust_shafts',
  'steam_cozy',
]);

export const DramaActorAngleSchema = z.enum([
  'front',
  'three_quarter_left',
  'three_quarter_right',
  'side_left',
  'side_right',
  'back_silhouette',
]);

export const DramaActorActionSchema = z.enum([
  'idle',
  'walk_in',
  'walk_across',
  'sit_typing',
  'sip_coffee',
  'check_phone',
  'slam_desk',
  'lean_in',
  'step_back',
  'turn_shock',
  'sigh_slump',
  'point_accuse',
  'clasp_hands',
]);

export const DramaActorExpressionSchema = z.enum([
  'neutral',
  'forced_smile',
  'smug',
  'deadpan',
  'sweat_panic',
  'shock_wide',
  'angry_vein',
  'exhausted',
  'scheming_glasses',
  'heartbreak',
]);

export const DramaHeldPropSchema = z.enum([
  'none',
  'smartphone',
  'coffee_cup',
  'laptop',
  'document',
  'umbrella',
  'cash_envelope',
  'car_keys',
]);

export const DramaAnimeFxSchema = z.enum([
  'none',
  'sweat_drop',
  'anger_vein',
  'gloom_lines',
  'sparkle_smug',
  'shock_bolts',
  'glasses_glint',
  'soul_leaving',
]);

export const DramaStagedActorSchema = z.object({
  actorId: z.string().min(1),
  roleInShot: z.enum(['speaker', 'listener', 'background_passerby']).default('speaker'),
  angle: DramaActorAngleSchema.default('three_quarter_right'),
  /** Normalized horizontal position [0..1] across stage */
  xStart: z.number().min(-0.2).max(1.2).default(0.5),
  xEnd: z.number().min(-0.2).max(1.2).optional(),
  /** Vertical offset in pixels (+ down, - up) relative to grounded stage plane */
  yOffset: z.number().min(-300).max(300).default(0),
  depthZ: z.enum(['background', 'midground', 'foreground']).default('midground'),
  action: DramaActorActionSchema.default('idle'),
  expression: DramaActorExpressionSchema.default('neutral'),
  /** Optional expression shift mid-shot (e.g. forced_smile -> shock_wide at 55%!) */
  expressionAfter: DramaActorExpressionSchema.optional(),
  expressionShiftRatio: z.number().min(0.1).max(0.95).default(0.55),
  heldProp: DramaHeldPropSchema.default('none'),
  animeFx: DramaAnimeFxSchema.default('none'),
  scaleMultiplier: z.number().min(0.4).max(2.2).default(1),
});

export const DramaInsertMessageSchema = z.object({
  from: z.enum(['other', 'me', 'system']).default('other'),
  senderName: z.string().optional(),
  text: z.string().min(1),
  time: z.string().optional(),
  /** Fraction [0..0.9] of shot when this message pops in */
  atRatio: z.number().min(0).max(0.9).default(0.12),
});

export const DramaKnowledgeStepSchema = z.object({
  label: z.string().min(1),
  detail: z.string().optional(),
  icon: z.string().optional(),
  value: z.string().optional(),
  atRatio: z.number().min(0).max(0.95).optional(),
});

export const DramaPropInsertSchema = z.object({
  type: z.enum([
    'phone_chat',
    'incoming_call',
    'wall_clock',
    'laptop_slide',
    'bank_balance',
    'door_creak',
    'eye_flash',
    // Next-Gen Animated 2D Knowledge Storytelling Visual Explainers
    'myth_vs_fact',
    'stat_explosion',
    'metaphor_diagram',
    'timeline_zoom',
    'aha_takeaway',
    // v10.0 Real News Evidence & Bespoke Editorial Illustrated B-Roll Cutaways
    'news_evidence',
    'illustrated_broll',
  ]),
  title: z.string().optional(),
  sender: z.string().optional(),
  headline: z.string().optional(),
  subtext: z.string().optional(),
  badge: z.string().optional(),
  badgeAtRatio: z.number().min(0).max(1).optional(),
  clockFrom: z.string().optional(),
  clockTo: z.string().optional(),
  accentColor: z.string().optional(),
  messages: z.array(DramaInsertMessageSchema).optional(),
  // Structured fields for Animated Knowledge Inserts
  mythText: z.string().optional(),
  factText: z.string().optional(),
  statValue: z.string().optional(),
  statUnit: z.string().optional(),
  statComparison: z.string().optional(),
  steps: z.array(DramaKnowledgeStepSchema).optional(),
  sourceNote: z.string().optional(),
  // v10.0 Visual Media Fields (Real News Screenshots / Photos + Bespoke Content B-Roll)
  imagePath: z.string().optional(),
  /** Optional prompt so hydrateCinemaVisuals auto-generates bespoke illustrated_broll artwork */
  imagePrompt: z.string().optional(),
  secondaryImagePath: z.string().optional(),
  imageFit: z.enum(['cover', 'contain']).optional(),
  artReveal: z.literal('paper_unfold').optional(),
  kenBurns: z
    .enum(['zoom_in', 'zoom_out', 'pan_left', 'pan_right', 'focus_top', 'focus_bottom'])
    .optional(),
  quoteText: z.string().optional(),
  newsDate: z.string().optional(),
  newsSource: z.string().optional(),
  calloutTags: z.array(z.string()).optional(),
  showSpeakerPip: z.boolean().optional(),
});

export const DramaTransitionInSchema = z.enum([
  'hard_cut',
  'whip_pan',
  'flash_impact',
  'shutter_wipe',
  'dissolve',
  'iris_in',
  'freeze_record_scratch',
]);

export const DramaSakugaFxSchema = z.enum([
  'none',
  'speed_lines',
  'impact_flash_bw',
  'dramatic_letterbox_squeeze',
  'comic_freeze_tint',
  'heartbeat_vignette',
]);

export const DramaSubBeatSchema = z.object({
  beatId: z.string().min(1),
  /** Normalized start ratio [0.05..0.92] inside the shot when this dynamic camera cut-in activates */
  atRatio: z.number().min(0.05).max(0.92),
  /** Optional normalized end ratio [0.15..1.0]; if omitted, holds until next subBeat or shot end */
  endRatio: z.number().min(0.15).max(1.0).optional(),
  cutType: z
    .enum(['camera_punch', 'reaction_cutaway', 'prop_flash', 'split_clash'])
    .default('reaction_cutaway'),
  /** Actor to cut to (e.g. listener reacting mid-sentence while speaker keeps talking!) */
  targetActorId: z.string().optional(),
  targetAngle: DramaActorAngleSchema.optional(),
  overrideExpression: DramaActorExpressionSchema.optional(),
  overrideAnimeFx: DramaAnimeFxSchema.optional(),
  overrideAction: DramaActorActionSchema.optional(),
  overrideCameraMove: CameraMoveSchema.optional(),
  zoomMultiplier: z.number().min(1.0).max(2.2).optional(),
  transition: z.enum(['hard_cut', 'flash_impact', 'whip_pan']).default('hard_cut'),
  sakugaFx: DramaSakugaFxSchema.optional(),
  impactText: z.string().optional(),
  /** Optional mid-shot cutaway insert (e.g. flashing a phone notification or anime eye-strip mid-sentence!) */
  propInsert: DramaPropInsertSchema.optional(),
});

export const PaintedSpriteRigSchema = z.object({
  /** Default transparent painted anime PNG path under public/ */
  defaultSprite: z.string().min(1),
  /** Expression -> transparent painted PNG path map (e.g. deadpan, shock_wide, smug, scheming_glasses) */
  expressions: z.record(z.string(), z.string()).default({}),
  /** Optional head-to-toe full-body painted PNG under public/ for wide_full_body & establishing shots */
  fullBodySprite: z.string().optional(),
  /** Optional expression -> full-body transparent painted PNG map */
  fullBodyExpressions: z.record(z.string(), z.string()).optional(),
  /** Framing crop of defaultSprite so DramaLivingStage knows whether to anchor waist-up or ground feet on floor */
  spriteCrop: z.enum(['waist_up', 'three_quarter', 'full_body']).default('waist_up'),
  /** Natural horizontal facing of the base painted sprite so Remotion mirrors cleanly when needed */
  naturalFacing: z.enum(['right', 'left', 'front']).default('right'),
  /** Normalized [0..1] eye-line height on sprite for anchoring anime FX (sweat_drop, anger_vein, soul_leaving) */
  eyeLineY: z.number().min(0.1).max(0.6).default(0.27),
  /** Normalized [0..1] mouth height on sprite for anchoring audio-reactive speech pulse & soul_leaving */
  mouthLineY: z.number().min(0.15).max(0.7).default(0.36),
});

export const ScoopLayoutSchema = z.enum([
  'anchor_monitor',
  'full_bleed_scoop',
  'split_board',
  'document_zoom',
]);

export const ScoopToneSchema = z.enum(['crimson', 'gold', 'emerald', 'cyan']);

/**
 * SakugaScoop™ v16.0 — Live Entity-Synced Broadcast Scoop & Real-Photo Overlay Cue
 * Automatically fetches verified real-world photographs via Wikimedia/Wikipedia and synchronizes
 * entrance timing directly to the exact spoken Thai word in `shot.captions`!
 */
export const ScoopCueSchema = z.object({
  cueId: z.string().min(1),
  layout: ScoopLayoutSchema.default('anchor_monitor'),
  /** Thai/EN keyword inside dialogue; SakugaScoop resolves exact millisecond atRatio from captions! */
  triggerWord: z.string().optional(),
  /** Fallback/resolved normalized start time [0..0.96] inside the shot */
  atRatio: z.number().min(0).max(0.96).default(0.1),
  /** Normalized end time [0.08..1.0] inside the shot */
  endRatio: z.number().min(0.08).max(1.0).default(0.96),
  /** Entity search query (e.g. "Roberto Mancini", "Mansour bin Zayed Al Nahyan", "Etihad Stadium") */
  entityQuery: z.string().optional(),
  /** Optional second entity query for `split_board` comparison (e.g. Chairman vs CEO) */
  secondaryEntityQuery: z.string().optional(),
  /** Cached local relative path under public/ (auto-hydrated by SakugaScoop when omitted) */
  imagePath: z.string().optional(),
  secondaryImagePath: z.string().optional(),
  /** Auto-detected OpenCV face focal point [fx, fy] so portraits never slice off heads */
  faceFocalPoint: z.tuple([z.number().min(0).max(1), z.number().min(0).max(1)]).optional(),
  secondaryFaceFocalPoint: z.tuple([z.number().min(0).max(1), z.number().min(0).max(1)]).optional(),
  /** Broadcast news identity labels */
  eyebrow: z.string().optional(),
  headline: z.string().min(1),
  secondaryEyebrow: z.string().optional(),
  secondaryHeadline: z.string().optional(),
  subtext: z.string().optional(),
  /** Key quote highlighted live with an animated yellow marker stroke */
  highlightQuote: z.string().optional(),
  /** Archival rubber verdict stamp (e.g. "CLEARED", "NAMED IN REPORT", "£8.87M SECRET DEAL") */
  verdictStamp: z.string().optional(),
  verdictTone: ScoopToneSchema.default('crimson'),
  /** Verified photo attribution printed cleanly in broadcast micro-credit */
  sourceCredit: z.string().optional(),
  kenBurns: z.enum(['zoom_in', 'zoom_out', 'pan_left', 'pan_right']).default('zoom_in'),
});

export const DramaStageSchema = z.object({
  sceneMode: DramaSceneModeSchema.default('dialogue_staging'),
  /** v11.0 Explicit cinematic shot scale controlling full-body grounding, room depth & lens blur */
  shotScale: DramaShotScaleSchema.optional(),
  /** Use the shot's illustrated beats when the full sequence is available. */
  useActionPlates: z.boolean().optional(),
  actingCels: z.array(z.object({
    imagePath: z.string().min(1),
    atRatio: z.number().min(0).lt(1),
    framing: z.enum(['full', 'hands']).default('full'),
  })).min(1).refine(cels => cels[0].atRatio === 0 &&
    cels.every((cel, i) => i === 0 || cel.atRatio > cels[i - 1].atRatio),
  'Start the first acting cel at zero and place subsequent cels in increasing time order').optional(),
  /** Authentic 2D anime "on-twos" (12fps) character acting cadence over smooth 24fps camera! */
  animateOnTwos: z.boolean().default(true),
  timeOfDay: DramaTimeOfDaySchema.default('night'),
  weather: DramaWeatherSchema.default('clear'),
  /** Optional hybrid painted matte plate underneath live 2D actors & animated foregrounds */
  backgroundPlate16x9: z.string().optional(),
  backgroundPlate9x16: z.string().optional(),
  /** Optional prompt to auto-generate an EMPTY painted anime background set via Gemini ImageGen */
  backgroundPlatePrompt: z.string().optional(),
  /** Optional clean filmic time/location slate (e.g. "วันศุกร์ 21:59 น. • ออฟฟิศชั้น 18") */
  locationSlate: z.string().optional(),
  /** Optional comic/anime onomatopoeia stamp (e.g. "ติ๊ง!", "ตึง!!", "ช็อค!") */
  impactText: z.string().optional(),
  impactAtRatio: z.number().min(0).max(0.95).default(0.15),
  transitionIn: DramaTransitionInSchema.default('hard_cut'),
  sakugaFx: DramaSakugaFxSchema.default('none'),
  /** Staged 2D actors inhabiting the scene simultaneously */
  actorsOnStage: z.array(DramaStagedActorSchema).default([]),
  /** Optional animated 2D prop cutaway insert (LINE chat, wall clock, laptop, bank screen, etc.) */
  propInsert: DramaPropInsertSchema.optional(),
  /** v6 Dynamic Mid-Shot Camera Cut-ins & Listener Reaction Beats (cuts visually mid-sentence while dialogue flows!) */
  subBeats: z.array(DramaSubBeatSchema).optional(),
  /** v16.0 SakugaScoop™ Live Entity-Synced Real-Photo Broadcast Overlays (auto-fetched + word-synced!) */
  scoopCues: z.array(ScoopCueSchema).optional(),
});

export const AcousticSpaceSchema = z.enum([
  'studio_clean',
  'office_room',
  'cafe_warm',
  'street_outdoor',
  'tunnel_echo',
  'phone_speaker',
  'inner_monologue',
  'mansion_hall',
]);

export const EarshotFoleyEventSchema = z.object({
  id: z.string().min(1),
  /** Descriptive English sound prompt for Leonxlnx/earshot (e.g. "smartphone vibrating on wooden desk") */
  prompt: z.string().min(1),
  /** Optional exact Earshot catalogue ID (e.g. "keyboard/mechanical", "notify/pair", "step/concrete") */
  soundId: z.string().optional(),
  /** Timing inside the shot: normalized fraction [0..0.98] OR explicit seconds via atSec */
  atRatio: z.number().min(0).max(0.98).optional(),
  atSec: z.number().min(0).max(30).optional(),
  /** Gain multiplier (0.1..1.6) */
  volume: z.number().min(0.05).max(1.6).default(0.85),
  /** Optional max duration trim in seconds */
  maxDurationSec: z.number().min(0.1).max(12).optional(),
  /** Optional legacy SFX fallback if earshot is unavailable offline */
  fallbackSfx: SfxStingerSchema.optional(),
});

export const CinemaSoundDesignSchema = z.object({
  /** Continuous scene ambience bed prompt for Earshot (e.g. "rain on office window glass ambience loop") */
  ambiencePrompt: z.string().optional(),
  /** Optional exact Earshot ambience catalogue ID (e.g. "rain/window", "city/street", "cafe/busy", "room_tone/quiet") */
  ambienceSoundId: z.string().optional(),
  ambienceVolume: z.number().min(0).max(1).default(0.24),
  /** Optional Earshot physical-instrument BGM bed for this shot/scene (e.g. "bed/playful", "bed/warm", "pad/strings", "drone/dark") */
  bgmPrompt: z.string().optional(),
  bgmSoundId: z.string().optional(),
  /** Spatial acoustic treatment applied to dialogue voice so characters sound INSIDE the scene */
  acousticSpace: AcousticSpaceSchema.default('studio_clean'),
  /** Frame-accurate diegetic foley events synced to visual animation beats */
  foleyEvents: z.array(EarshotFoleyEventSchema).default([]),
  /** Optional custom Earshot prompt for transition/impact stinger */
  stingerPrompt: z.string().optional(),
  stingerSoundId: z.string().optional(),
  stingerVolume: z.number().min(0.1).max(1.5).default(0.85),
});

/**
 * Engine 1 — Master Timeline Contract (CinemaShotSchema v2.2)
 * Locks exact camera framing (dual 9:16 & 16:9), lighting, procedural performance,
 * J-Cut/L-Cut cross-shot audio transitions, Dynamic 3-Act BGM intensity & Hard Silence Drops.
 */
export const CinemaShotSchema = z.object({
  shotId: z.string().min(1),
  storyBeat: z.object({
    action: z.string().min(1),
    cutOn: z.string().min(1),
    carryForward: z.string().min(1),
  }).optional(),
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
    /** v13.0 SakugaLight™ real-time 2D normal-map multi-light cel relighting (auto-defaults by setting when omitted) */
    sakugaLightEnabled: z.boolean().optional(),
    /** Optional shadow tint hex for 2-tone anime cel shadow band */
    celShadowTint: z.string().optional(),
    /** Optional explicit scene lights overriding setting defaults (up to 3 hardware-accelerated lights) */
    sceneLights: z.array(SceneLightSourceSchema).max(3).optional(),
  }),
  performance: z.object({
    actorId: z.string().min(1),
    secondaryActorId: z.string().optional(),
    rigState: RigStateSchema,
    eyeDartTarget: EyeDartTargetSchema,
    prePauseSec: z.number().min(0).max(3).default(0.4),
    postHoldSec: z.number().min(0).max(4).default(1.0),
    /** v14.0 SakugaMotion™ audio-driven procedural full-body & skeletal acting controls */
    prosodyActing: ProsodyActingSpecSchema.optional(),
  }),
  audio: z.object({
    dialogueTh: z.string().optional(),
    voiceEmotionTag: VoiceEmotionTagSchema.default('calm'),
    sfxStinger: SfxStingerSchema.default('none'),
    /** Hollywood cross-shot audio transition: j_cut (voice leads 0.25-0.4s before visual cut) or l_cut (prev voice carries over cut) */
    transition: z
      .object({
        type: AudioTransitionTypeSchema.default('hard_cut'),
        overlapSec: z.number().min(0).max(0.8).default(0),
      })
      .default({ type: 'hard_cut', overlapSec: 0 }),
    /** Override Dynamic 3-Act music stem intensity or force a full silence drop */
    bgmIntensity: BgmIntensitySchema.default('auto'),
    /** Hard Silence Drop duration (e.g. 0.8s): surgically mutes BGM right before this shot's revelation line! */
    hardSilenceDropSec: z.number().min(0).max(2.0).default(0),
  }),
  // Scene stage & diegetic overlay
  shotType: CinemaShotTypeSchema.optional(),
  setting: CinemaSettingSchema.default('war_room'),
  hudNote: z.string().optional(),
  /** Optional explicit duration (seconds) for wordless action/insert/title shots */
  silentDurationSec: z.number().min(0.8).max(8).optional(),
  /** Optional sleek end/title card overlay (used on cold opens or cliffhanger closers) */
  titleCard: z
    .object({
      eyebrow: z.string().optional(),
      headline: z.string().min(1),
      subline: z.string().optional(),
      /** v16.0 Theatrical blockbuster title card choreography mode */
      style: z.enum(['standard', 'blockbuster_opening', 'blockbuster_cliffhanger']).optional(),
      /** Literary adaptation / studio credit line shown cleanly below subline */
      creditLine: z.string().optional(),
      /** Next episode cliffhanger teaser badge */
      nextEpisodeTeaser: z.string().optional(),
    })
    .optional(),
  /** Cinema Engine v3: Multi-Cut AI-Illustrated visual beats (renders painted cinema plates + living FX instead of talking-head SVGs) */
  visualBeats: z.array(CinemaVisualBeatSchema).optional(),
  /** Cinema Engine v4: Hybrid 2D Short Drama Living Stage (multi-plane 2.5D sets + live multi-pose acting + animated inserts + 12fps cel cadence) */
  dramaStage: DramaStageSchema.optional(),
  /** Cinema Engine v4: Leonxlnx/earshot Spatial Sound Design (Scene Ambience + Frame-Synced Foley + Room Acoustics) */
  soundDesign: CinemaSoundDesignSchema.optional(),
  // Audio-First Hydrated Timeline fields (populated automatically by Engine 4)
  audioPath: z.string().optional(),
  audioDurationSec: z.number().min(0).optional(),
  durationInFrames: z.number().int().min(12).optional(),
  /** Exact offset of voice relative to shot frame 0: positive = pause after cut, NEGATIVE = J-Cut audio lead before cut! */
  voiceOffsetSec: z.number().optional(),
  captions: z.array(CaptionChunkSchema).optional(),
  /** Dedicated mobile-shaped Thai captions (max ~20 glyphs/phrase, 1-2 lines) for 9:16 TikTok/Reels */
  captions9x16: z.array(CaptionChunkSchema).optional(),
  voiceEnvelope: z.array(z.number()).optional(),
  /** v14.0 SakugaMotion™ 24fps speech prosody telemetry (energy, excitement, onsets, emphasis peaks) */
  prosodyTrack: ShotProsodyTrackSchema.optional(),
  /** v15.0 SakugaHybrid™ shot-level 2s climax burst override (applies cleanly to primary visual beat) */
  sakugaBurst: SakugaBurstSpecSchema.optional(),
});

export const CinemaActorSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  gender: z.enum(['male', 'female']).optional(),
  role: z.enum(['protagonist', 'antagonist', 'ally', 'ai_entity']).default('protagonist'),
  archetype: CinemaActorArchetypeSchema.default('cyber_agent'),
  voiceProfile: VoiceProfileSchema.default('young_male_tech'),
  primaryColor: z.string().default('#0F172A'),
  accentColor: z.string().default('#06B6D4'),
  hairColor: z.string().default('#0B1120'),
  skinTone: z.string().default('#F4C9A8'),
  customVoiceId: z.string().optional(),
  /** Default vocal emotion tag & visual signature cues for Series Bible continuity */
  voiceEmotionDefault: VoiceEmotionTagSchema.optional(),
  signatureVisual: z.string().optional(),
  /** Optional path inside public/ to a .riv Rive character file (powered by @remotion/rive) */
  riveSrc: z.string().optional(),
  /** Optional Rive Artboard name inside the .riv file */
  riveArtboard: z.string().optional(),
  /** Optional mapping from RigState / MouthViseme to Rive linear animation names */
  riveAnimationMap: z.record(z.string(), z.string()).optional(),
  /** v6 Studio Anime Painted Layered Sprite Rig (Live2D-style cutout sprites with expression switching & procedural motion!) */
  spriteRig: PaintedSpriteRigSchema.optional(),
  /** v9 Hollywood Writers' Room Character Psychology Profile (Want vs Need, Ghost, The Lie, Catchphrase, Secret) */
  psychology: CharacterPsychologySchema.optional(),
});

export const ContinuityReportSchema = z.object({
  passed: z.boolean(),
  fixesApplied: z.array(z.string()).default([]),
  tensionCurve: z.array(z.number()).default([]),
  reviewerNotes: z.string().optional(),
});

export const CinemaProjectSchema = z.object({
  engine: z.enum(['2d-cinema-v2', '2d-cinema-v3', '2d-drama-v4']).default('2d-drama-v4'),
  /** v16.0 Presentation mode: blockbuster_vertical activates theatrical film captions, anamorphic lens post-FX & clean slates */
  presentationMode: PresentationModeSchema.optional(),
  title: z.string().min(1),
  subtitle: z.string().default(''),
  slug: z.string().optional(),
  fps: z.number().int().min(24).max(60).default(24),
  /** earshot_adaptive = Earshot physical-instrument per-scene score; dynamic_3act = 3-act stems; single_track = 1 BGM */
  bgmMode: z.enum(['dynamic_3act', 'single_track', 'earshot_adaptive']).default('dynamic_3act'),
  bgmTrack: CinemaBgmTrackSchema.default('cinema_thriller'),
  voice: z.string().default('th-TH-NiwatNeural'),
  /** Optional genre hint for v4 Short Drama Director & BGM/Color defaults */
  genre: z
    .enum([
      'thriller',
      'satire_comedy',
      'slice_of_life',
      'romance',
      'anime_action',
      'knowledge_explainer',
    ])
    .optional(),
  // Optional Cinema v3 Visual Style Bible (locks art direction & Gemini ImageGen model)
  visualStyle: CinemaVisualStyleSchema.optional(),
  // Optional Serialized Mini-Series Metadata (linked to Series Bible JSON)
  seriesId: z.string().optional(),
  episodeNumber: z.number().int().min(1).optional(),
  episodeSummary: z.string().optional(),
  cliffhanger: z.string().optional(),
  openPlotThreads: z.array(z.string()).optional(),
  resolvedPlotThreads: z.array(z.string()).optional(),
  thumbnail: z
    .object({
      headline: z.string().min(1),
      badge: z.string().default('CINEMA SHORT'),
      colorGradePreset: ColorGradePresetSchema.default('cyber_teal_orange'),
      heroActorId: z.string().optional(),
      setting: CinemaSettingSchema.default('cyber_alley'),
      imagePrompt: z.string().optional(),
      still16x9: z.string().optional(),
      still9x16: z.string().optional(),
      // v10.0.1 Real-News Magazine Cover Fields
      newsImagePath: z.string().optional(),
      newsPostImagePath: z.string().optional(),
      brollBackdropPath: z.string().optional(),
      newsSourceBadge: z.string().optional(),
      kickerText: z.string().optional(),
      highlightPhrase: z.string().optional(),
      newsQuoteCaption: z.string().optional(),
      // v16.0 Blockbuster Vertical IMAX Movie Poster Fields
      posterStyle: z.enum(['standard', 'blockbuster_imax']).optional(),
      tagline: z.string().optional(),
      billingLine: z.string().optional(),
    })
    .optional(),
  actors: z.array(CinemaActorSchema).min(1),
  shots: z.array(CinemaShotSchema).min(1),
  continuityReport: ContinuityReportSchema.optional(),
  /** v9 Auteur Writers' Room Metadata (Director DNA, But/Therefore Architecture, Viral Fandom Kit & 8-Pillar Scorecard) */
  directorStyle: DirectorStyleIdSchema.optional(),
  storyArchitecture: StoryArchitectureSchema.optional(),
  viralFandomKit: ViralFandomKitSchema.optional(),
  scriptScorecard: ScriptScorecardSchema.optional(),
  /** v9.7 Next-Gen Knowledge Storytelling Blueprint (Myth vs Reality, Metaphor, Key Facts & Saveable Takeaway) */
  knowledgeBlueprint: KnowledgeBlueprintSchema.optional(),
  /** v11.0 Live Audience Retention Strategy & Seamless Loop Engineering Metadata */
  audienceStrategy: EpisodeAudienceStrategySchema.optional(),
  /** v11.0 Deterministic Full-Scene & Full-Body Visual Immersion Audit Telemetry */
  visualImmersionAudit: EpisodeVisualStoryAuditSchema.optional(),
  /** v12.0 AI Director's Eye Closed-Loop Vision QA Report */
  directorEyeReport: DirectorEyeReportSchema.optional(),
  /** v15.0 Polyglot Empire™ target episode language & dubbing provenance */
  language: ProjectLanguageSchema.optional(),
  dubMeta: DubMetadataSchema.optional(),
  /** v9.9 3-Layer Channel Watermark Shield (Glass-Etched Anti-Crop Bug + Invisible 2D-DCT Spread-Spectrum + Signed MP4 Metadata) */
  channelWatermark: z
    .object({
      enabled: z.boolean().default(true),
      channelName: z.string().default('รู้บ้าง อินบ้าง'),
      handle: z.string().default('@roobanginbang'),
      logoPath: z.string().optional(),
      visibleBug: z.boolean().default(true),
      forensicInvisible: z.boolean().default(true),
      orbitSeconds: z.number().min(5).max(60).default(15),
      forensicStrength: z.number().min(1.5).max(6.0).default(3.2),
    })
    .optional(),
});

export type Layout9x16 = z.infer<typeof Layout9x16Schema>;
export type Layout16x9 = z.infer<typeof Layout16x9Schema>;
export type CameraMove = z.infer<typeof CameraMoveSchema>;
export type CinemaOverlayEffect = z.infer<typeof CinemaOverlayEffectSchema>;
export type PresentationMode = z.infer<typeof PresentationModeSchema>;
export type DepthCameraMotionPreset = z.infer<typeof DepthCameraMotionPresetSchema>;
export type DepthCameraSpec = z.infer<typeof DepthCameraSpecSchema>;
export type SakugaBurstProvider = z.infer<typeof SakugaBurstProviderSchema>;
export type SakugaBurstStyle = z.infer<typeof SakugaBurstStyleSchema>;
export type SakugaBurstSpec = z.infer<typeof SakugaBurstSpecSchema>;
export type ProjectLanguage = z.infer<typeof ProjectLanguageSchema>;
export type DubMetadata = z.infer<typeof DubMetadataSchema>;
export type DirectorEyeAutoFixPatch = z.infer<typeof DirectorEyeAutoFixPatchSchema>;
export type DirectorEyeReport = z.infer<typeof DirectorEyeReportSchema>;
export type CinemaVisualBeat = z.infer<typeof CinemaVisualBeatSchema>;
export type CinemaShotType = z.infer<typeof CinemaShotTypeSchema>;
export type CinemaVisualStyle = z.infer<typeof CinemaVisualStyleSchema>;
export type ColorGradePreset = z.infer<typeof ColorGradePresetSchema>;
export type SceneLightPulseMode = z.infer<typeof SceneLightPulseModeSchema>;
export type SceneLightSource = z.infer<typeof SceneLightSourceSchema>;
export type ProsodyGestureStyle = z.infer<typeof ProsodyGestureStyleSchema>;
export type ProsodyActingSpec = z.infer<typeof ProsodyActingSpecSchema>;
export type ShotProsodyTrack = z.infer<typeof ShotProsodyTrackSchema>;
export type RigState = z.infer<typeof RigStateSchema>;
export type EyeDartTarget = z.infer<typeof EyeDartTargetSchema>;
export type VoiceEmotionTag = z.infer<typeof VoiceEmotionTagSchema>;
export type SfxStinger = z.infer<typeof SfxStingerSchema>;
export type AudioTransitionType = z.infer<typeof AudioTransitionTypeSchema>;
export type BgmIntensity = z.infer<typeof BgmIntensitySchema>;
export type CinemaSetting = z.infer<typeof CinemaSettingSchema>;
export type CinemaActorArchetype = z.infer<typeof CinemaActorArchetypeSchema>;
export type CinemaBgmTrack = z.infer<typeof CinemaBgmTrackSchema>;
export type CinemaShot = z.infer<typeof CinemaShotSchema>;
export type CinemaActor = z.infer<typeof CinemaActorSchema>;
export type ContinuityReport = z.infer<typeof ContinuityReportSchema>;
export type CinemaProject = z.infer<typeof CinemaProjectSchema>;
export type DramaSceneMode = z.infer<typeof DramaSceneModeSchema>;
export type DramaShotScale = z.infer<typeof DramaShotScaleSchema>;
export type DramaTimeOfDay = z.infer<typeof DramaTimeOfDaySchema>;
export type DramaWeather = z.infer<typeof DramaWeatherSchema>;
export type DramaActorAngle = z.infer<typeof DramaActorAngleSchema>;
export type DramaActorAction = z.infer<typeof DramaActorActionSchema>;
export type DramaActorExpression = z.infer<typeof DramaActorExpressionSchema>;
export type DramaHeldProp = z.infer<typeof DramaHeldPropSchema>;
export type DramaAnimeFx = z.infer<typeof DramaAnimeFxSchema>;
export type DramaStagedActor = z.infer<typeof DramaStagedActorSchema>;
export type DramaInsertMessage = z.infer<typeof DramaInsertMessageSchema>;
export type DramaPropInsert = z.infer<typeof DramaPropInsertSchema>;
export type DramaTransitionIn = z.infer<typeof DramaTransitionInSchema>;
export type DramaSakugaFx = z.infer<typeof DramaSakugaFxSchema>;
export type DramaSubBeat = z.infer<typeof DramaSubBeatSchema>;
export type PaintedSpriteRig = z.infer<typeof PaintedSpriteRigSchema>;
export type ScoopLayout = z.infer<typeof ScoopLayoutSchema>;
export type ScoopTone = z.infer<typeof ScoopToneSchema>;
export type ScoopCue = z.infer<typeof ScoopCueSchema>;
export type DramaStage = z.infer<typeof DramaStageSchema>;
export type AcousticSpace = z.infer<typeof AcousticSpaceSchema>;
export type EarshotFoleyEvent = z.infer<typeof EarshotFoleyEventSchema>;
export type CinemaSoundDesign = z.infer<typeof CinemaSoundDesignSchema>;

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
  const hasDialogue = Boolean(shot.audio.dialogueTh && shot.audio.dialogueTh.trim().length > 0);
  if (!hasDialogue && shot.silentDurationSec) {
    return Math.max(24, Math.ceil(shot.silentDurationSec * fps));
  }
  const offset = shot.voiceOffsetSec ?? shot.performance.prePauseSec ?? 0.4;
  const post = shot.performance.postHoldSec ?? 1.0;
  const audioSec =
    shot.audioDurationSec ??
    (hasDialogue
      ? Math.max(1.2, shot.audio.dialogueTh!.trim().length / 11)
      : 1.6);
  return Math.max(24, Math.ceil((Math.max(-0.5, offset) + audioSec + post) * fps));
}

export function getCinemaDurationInFrames(project: CinemaProject): number {
  const fps = project.fps || 24;
  return project.shots.reduce(
    (sum, shot) => sum + getCinemaShotDurationInFrames(shot, fps),
    0
  );
}
