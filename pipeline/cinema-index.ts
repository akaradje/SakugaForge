import fs from 'node:fs';
import path from 'node:path';
import { hydrateAndSyncScoopCues } from '../connectors/scoop-media';
import type { LLMConfig } from '../connectors/llm';
import type { TTSProviderName } from '../connectors/tts';
import type { TargetPlatform } from '../shared/audience-intelligence-schema';
import {
  CinemaProjectSchema,
  type CinemaProject,
} from '../shared/cinema-schema';
import type { VideoFormat } from '../shared/schema';
import type { DirectorStyleId } from '../shared/writers-room-schema';
import {
  auditAndRefineCinemaContinuity,
  generateCinemaProjectWithAgents,
} from './cinema-agents';
import {
  buildCinemaAudioMaster,
  type CinemaAudioMasterResult,
} from './cinema-audio';
import {
  renderCinemaProject,
  type RenderCinemaResult,
} from './cinema-renderer';
import { hydrateCinemaVisuals, hydrateLivePortraitClips } from './cinema-visuals';
import { recordEpisodeIntoSeriesBible } from './series-manager';

export interface CinemaPipelineEvent {
  stage: 'agents' | 'audio' | 'render' | 'done' | 'error';
  stepNumber: 1 | 2 | 3 | 4;
  progress: number;
  message: string;
}

export interface RunCinemaPipelineOptions {
  /** Plot/topic for the 3-Agent Director Crew (omit if passing scriptPath or project) */
  concept?: string;
  /** Existing CinemaProject JSON file path */
  scriptPath?: string;
  /** Pre-built CinemaProject object */
  project?: CinemaProject;
  /** Optional Series Bible ID (e.g. "zero-day-chronicles") for multi-episode continuity & cliffhangers */
  seriesId?: string;
  episodeNumber?: number;
  /** v9 Auteur Director DNA style (Hollywood/Pixar, Bong/GDH, A24/Shinkai, Sorkin, Satoshi Kon, Micro-Drama, Hybrid) */
  directorStyle?: DirectorStyleId;
  /** Optional secondary director style to blend with primary */
  secondaryStyle?: DirectorStyleId;
  /** Automatically trigger Stage 4 Script Doctor Rewrite if critic score < minScriptScore (default true) */
  enableRewritePass?: boolean;
  minScriptScore?: number;
  slug?: string;
  targetSeconds?: number;
  targetPlatform?: TargetPlatform;
  refreshTrendsIfStale?: boolean;
  fps?: number;
  formats?: VideoFormat[];
  voice?: string;
  ttsProvider?: TTSProviderName;
  concurrency?: number;
  llm?: Partial<LLMConfig>;
  onEvent?: (event: CinemaPipelineEvent) => void;
}

export interface RunCinemaPipelineResult {
  slug: string;
  project: CinemaProject;
  audioMaster: CinemaAudioMasterResult;
  render: RenderCinemaResult;
}

function slugify(input: string): string {
  const ascii = input
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 36);
  const stamp = new Date().toISOString().replace(/[-:TZ.]/g, '').slice(0, 12);
  return ascii ? `cinema-${ascii}-${stamp.slice(-6)}` : `cinema-${stamp}`;
}

/**
 * Full-Scale 2D Cinema Engine Orchestrator (All 5 Engines Working in Harmony):
 * Step 1 (Engine 1): 3-Agent Director Crew (Screenwriter -> Cinematographer -> Continuity Reviewer)
 * Step 2 (Engine 4): Audio-First Timeline TTS + 3-Stem Assembly + FFmpeg Sidechain Ducking (-14 LUFS)
 * Step 3 (Engine 2/3/5): 2.5D 4-Plane Camera Rig + Spectral Visemes + Conditional Motion Blur + Shot-Hash Cache
 * Step 4 (Export): Dual-Aspect 9:16 (TikTok) & 16:9 (YouTube/Cinema) MP4s + Poster Thumbnails
 */
export async function runCinemaPipeline(
  options: RunCinemaPipelineOptions
): Promise<RunCinemaPipelineResult> {
  const emit = (
    stage: CinemaPipelineEvent['stage'],
    stepNumber: CinemaPipelineEvent['stepNumber'],
    progress: number,
    message: string
  ) => {
    options.onEvent?.({ stage, stepNumber, progress, message });
  };

  // ==================== STEP 1: ENGINE 1 (MULTI-AGENT DIRECTOR / SCHEMA VALIDATION) ====================
  let project: CinemaProject;

  if (options.project) {
    emit('agents', 1, 8, 'กำลังตรวจสอบสคีมา CinemaProject และความต่อเนื่องของช็อต...');
    const parsed = CinemaProjectSchema.parse(options.project);
    project = auditAndRefineCinemaContinuity(parsed).project;
  } else if (options.scriptPath) {
    emit('agents', 1, 8, `กำลังโหลดไฟล์ Cinema Script จาก ${path.basename(options.scriptPath)}...`);
    const raw = JSON.parse(fs.readFileSync(options.scriptPath, 'utf-8'));
    const parsed = CinemaProjectSchema.parse(raw);
    project = auditAndRefineCinemaContinuity(parsed).project;
  } else if (options.concept && options.concept.trim()) {
    emit('agents', 1, 4, 'เริ่ม Auteur Writers’ Room v9 (Story Architect → Screenwriter → Script Doctor → Cinematographer → Continuity)...');
    project = await generateCinemaProjectWithAgents({
      concept: options.concept.trim(),
      seriesId: options.seriesId,
      episodeNumber: options.episodeNumber,
      directorStyle: options.directorStyle,
      secondaryStyle: options.secondaryStyle,
      enableRewritePass: options.enableRewritePass,
      minScriptScore: options.minScriptScore,
      targetSeconds: options.targetSeconds ?? 60,
      targetPlatform: options.targetPlatform,
      refreshTrendsIfStale: options.refreshTrendsIfStale,
      fps: options.fps ?? 24,
      voice: options.voice,
      llm: options.llm,
      onAgentProgress: (agent, msg) => {
        const p =
          agent === 'architect'
            ? 8
            : agent === 'screenwriter'
              ? 13
              : agent === 'critic'
                ? 17
                : agent === 'rewrite'
                  ? 20
                  : agent === 'cinematographer'
                    ? 24
                    : 27;
        emit('agents', 1, p, msg);
      },
    });
  } else {
    throw new Error('Must supply either concept, scriptPath, or project to runCinemaPipeline.');
  }

  if (options.fps) project.fps = options.fps;
  if (options.voice) project.voice = options.voice;

  const slug = options.slug || project.slug || slugify(project.title);
  project.slug = slug;

  emit(
    'agents',
    1,
    28,
    `ล็อก Master Timeline เรียบร้อย: "${project.title}" (${project.shots.length} ช็อต | ${project.fps}fps)`
  );

  const formats: VideoFormat[] =
    options.formats && options.formats.length > 0 ? options.formats : ['9:16', '16:9'];

  // ==================== STEP 1.5: ENGINE v3 HYBRID VISUAL HYDRATION ====================
  const visualHydration = await hydrateCinemaVisuals(project, {
    slug,
    formats,
    onProgress: (msg) => emit('agents', 1, 30, msg),
  });
  project = visualHydration.project;
  if (visualHydration.totalBeats > 0) {
    emit(
      'agents',
      1,
      32,
      `Hybrid Visual Plates พร้อมแล้ว (${visualHydration.cachedPlates} แคช | ${visualHydration.generatedPlates} สร้างใหม่ | ${visualHydration.totalBeats} คีย์บีต)`
    );
  }

  // ==================== STEP 2: ENGINE 4 (AUDIO-FIRST + FFMPEG SIDECHAIN -14 LUFS) ====================
  const audioMaster = await buildCinemaAudioMaster(project, {
    slug,
    voice: options.voice || project.voice,
    provider: options.ttsProvider,
    onProgress: (stage, msg) => {
      const p = stage === 'tts' ? 38 : stage === 'stems' ? 48 : 56;
      emit('audio', 2, p, msg);
    },
  });

  project = audioMaster.project;
  emit(
    'audio',
    2,
    60,
    `มาสเตอร์เสียงภาพยนตร์สำเร็จ (${audioMaster.totalDurationSec.toFixed(1)}s | Sidechain Ducking + -14 LUFS)`
  );

  // ==================== STEP 2.5: v16.0 SAKUGASCOOP™ LIVE REAL-PHOTO & WORD-SYNC ====================
  const scoopHydration = await hydrateAndSyncScoopCues(project, {
    slug,
    onProgress: (msg) => emit('audio', 2, 62, msg),
  });
  project = scoopHydration.project;

  // ==================== STEP 2.6: v18.0 SAKUGAALIVE™ NEURAL 3D LIVEPORTRAIT ====================
  const liveHydration = await hydrateLivePortraitClips(project, {
    slug,
    formats,
    onProgress: (msg) => emit('audio', 2, 63, msg),
  });
  project = liveHydration.project;
  for (const w of liveHydration.warnings) {
    console.warn(`   ⚠️  ${w}`);
  }
  if (liveHydration.totalClips > 0) {
    emit(
      'audio',
      2,
      63,
      `SakugaAlive v18.0 พร้อมแล้ว (${liveHydration.cachedClips} แคช | ${liveHydration.generatedClips} สร้างใหม่จาก LivePortrait 3D GPU)`
    );
  }

  // ==================== STEP 3 & 4: ENGINES 2, 3 & 5 (HYBRID STAGE + CACHE + DUAL EXPORT) ====================

  const render = await renderCinemaProject({
    slug,
    project,
    audioMaster,
    formats,
    concurrency: options.concurrency ?? 2,
    onProgress: (stage, msg, stats) => {
      if (stage === 'bundle') {
        emit('render', 3, 64, msg);
      } else if (stage === 'shots') {
        const ratio = stats && stats.total > 0 ? stats.done / stats.total : 0.5;
        emit('render', 3, Math.min(90, Math.round(66 + ratio * 24)), msg);
      } else if (stage === 'mux') {
        emit('render', 4, 93, msg);
      } else if (stage === 'thumbnail') {
        emit('render', 4, 97, msg);
      }
    },
  });

  // Auto-save episode summary & cliffhanger back into Series Bible when linked to a series
  const activeSeriesId = options.seriesId || project.seriesId;
  if (activeSeriesId) {
    try {
      recordEpisodeIntoSeriesBible(activeSeriesId, project, slug);
    } catch {
      // Non-fatal if standalone JSON referenced a non-existent local bible
    }
  }

  emit(
    'done',
    4,
    100,
    `ผลิตภาพยนตร์ 2D Cinema เสร็จสมบูรณ์! (${formats.join(' + ')} | J-Cut:${audioMaster.jCutCount} L-Cut:${audioMaster.lCutCount} SilenceDrop:${audioMaster.silenceDropCount} | Cache Hits:${render.totalCacheHits})`
  );

  return {
    slug,
    project,
    audioMaster,
    render,
  };
}
