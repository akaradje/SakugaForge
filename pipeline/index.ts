import fs from 'node:fs';
import path from 'node:path';
import type { LLMConfig } from '../connectors/llm';
import {
  generateEpisodeAudio,
  type TTSProviderName,
} from '../connectors/tts';
import {
  EpisodeScriptSchema,
  slugifyEpisode,
  type EpisodeScript,
  type VideoFormat,
} from '../shared/schema';
import { generateEpisodeScript } from './director';
import { renderEpisode, type RenderEpisodeResult } from './renderer';

export type PipelineStage =
  | 'script'
  | 'tts'
  | 'render'
  | 'concat'
  | 'done'
  | 'error';

export interface PipelineEvent {
  stage: PipelineStage;
  stepNumber: 1 | 2 | 3 | 4;
  progress: number; // 0-100
  message: string;
  detail?: string;
}

export interface RunPipelineOptions {
  mode: 'ai' | 'json';
  topic?: string;
  targetMinutes?: number;
  format?: VideoFormat;
  voice?: string;
  ttsProvider?: TTSProviderName;
  llmConfig?: Partial<LLMConfig>;
  rawScript?: unknown;
  episodeSlug?: string;
  onEvent?: (event: PipelineEvent) => void;
}

export interface PipelineRunOutput {
  slug: string;
  script: EpisodeScript;
  render: RenderEpisodeResult;
}

export async function runAutoCartoonPipeline(
  options: RunPipelineOptions
): Promise<PipelineRunOutput> {
  const emit = (ev: PipelineEvent) => options.onEvent?.(ev);

  // STAGE 1: Script (AI Director or User JSON)
  let script: EpisodeScript;
  if (options.mode === 'json') {
    emit({
      stage: 'script',
      stepNumber: 1,
      progress: 10,
      message: 'กำลังตรวจสอบความถูกต้องของบท JSON (Zod Validation)...',
    });

    const raw =
      typeof options.rawScript === 'string'
        ? JSON.parse(options.rawScript)
        : options.rawScript;

    script = EpisodeScriptSchema.parse(raw);
    if (options.format) script.format = options.format;
    if (options.voice) script.voice = options.voice;

    emit({
      stage: 'script',
      stepNumber: 1,
      progress: 25,
      message: `ตรวจสอบบท "${script.title}" ผ่าน 100% (${script.chapters.length} บท)`,
    });
  } else {
    if (!options.topic?.trim()) {
      throw new Error('กรุณาระบุหัวข้อเรื่อง (topic) สำหรับโหมด AI');
    }

    emit({
      stage: 'script',
      stepNumber: 1,
      progress: 5,
      message: `ผู้กำกับ AI กำลังเขียนบทและจัดคิวฉากสำหรับ "${options.topic}"...`,
    });

    script = await generateEpisodeScript({
      topic: options.topic.trim(),
      targetMinutes: options.targetMinutes ?? 1,
      format: options.format ?? '16:9',
      voice: options.voice ?? 'th-TH-NiwatNeural',
      llmConfig: options.llmConfig,
      maxRetries: 3,
      onAttempt: (attempt, maxRetries, prevError) => {
        emit({
          stage: 'script',
          stepNumber: 1,
          progress: 5 + attempt * 5,
          message:
            attempt === 1
              ? 'กำลังสร้างบทพากย์และคิวฉาก JSON...'
              : `กำลังให้ AI แก้ไขโครงสร้างบทอัตโนมัติ (ครั้งที่ ${attempt}/${maxRetries})...`,
          detail: prevError,
        });
      },
    });

    emit({
      stage: 'script',
      stepNumber: 1,
      progress: 25,
      message: `เขียนบทเสร็จสิ้น: "${script.title}" (${script.chapters.length} บท)`,
    });
  }

  const slug =
    options.episodeSlug || script.slug || slugifyEpisode(script.title);
  script.slug = slug;

  // Save initial script
  const outputDir = path.resolve(process.cwd(), 'output', slug);
  fs.mkdirSync(outputDir, { recursive: true });
  fs.writeFileSync(
    path.join(outputDir, 'episode.json'),
    JSON.stringify(script, null, 2),
    'utf-8'
  );

  // STAGE 2: TTS Voiceover + Duration Measurement
  const totalScenes = script.chapters.reduce(
    (sum, ch) => sum + ch.scenes.length,
    0
  );
  emit({
    stage: 'tts',
    stepNumber: 2,
    progress: 30,
    message: `กำลังสร้างเสียงพากย์ภาษาไทย ${totalScenes} ฉาก (${script.voice})...`,
  });

  const voicedScript = await generateEpisodeAudio(script, {
    episodeSlug: slug,
    voice: options.voice || script.voice,
    provider: options.ttsProvider,
    onProgress: (done, total, sceneId) => {
      const pct = 30 + Math.round((done / Math.max(1, total)) * 20);
      emit({
        stage: 'tts',
        stepNumber: 2,
        progress: pct,
        message: `สร้างเสียงพากย์แล้ว ${done}/${total} ฉาก (${sceneId})`,
      });
    },
  });

  emit({
    stage: 'tts',
    stepNumber: 2,
    progress: 50,
    message: 'สร้างเสียงพากย์และคำนวณเฟรมอัตโนมัติครบทุกฉากแล้ว',
  });

  // STAGE 3 & 4: Chapter Render + FFmpeg Concat + Thumbnail
  const render = await renderEpisode({
    episodeSlug: slug,
    script: voicedScript,
    onChapterProgress: (idx, total, title) => {
      const pct = 52 + Math.round(((idx - 1) / Math.max(1, total)) * 33);
      emit({
        stage: 'render',
        stepNumber: 3,
        progress: pct,
        message: `กำลังเรนเดอร์บทที่ ${idx}/${total}: ${title}`,
      });
    },
    onStage: (substage, msg) => {
      if (substage === 'concat') {
        emit({
          stage: 'concat',
          stepNumber: 4,
          progress: 88,
          message: msg,
        });
      } else if (substage === 'thumbnail') {
        emit({
          stage: 'concat',
          stepNumber: 4,
          progress: 94,
          message: msg,
        });
      }
    },
  });

  emit({
    stage: 'done',
    stepNumber: 4,
    progress: 100,
    message: `ผลิตวิดีโอเสร็จสมบูรณ์! บันทึกที่ output/${slug}/final.mp4`,
  });

  return {
    slug,
    script: voicedScript,
    render,
  };
}
