import 'dotenv/config';
import cors from 'cors';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { getSupportedProviders, resolveLLMConfig, type LLMProviderName } from '../connectors/llm';
import { THAI_VOICE_OPTIONS } from '../connectors/tts';
import { runCinemaPipeline } from '../pipeline/cinema-index';
import { runAutoCartoonPipeline, type PipelineEvent } from '../pipeline/index';
import {
  getNextEpisodeNumber,
  listSeriesBibles,
  saveSeriesBible,
} from '../pipeline/series-manager';
import type { VideoFormat } from '../shared/schema';

const app = express();
const PORT = Number(process.env.PORT || 3456);

app.use(cors());
app.use(express.json({ limit: '10mb' }));

const dashboardPublicDir = path.resolve(process.cwd(), 'dashboard', 'public');
const outputRootDir = path.resolve(process.cwd(), 'output');
fs.mkdirSync(outputRootDir, { recursive: true });

app.use(express.static(dashboardPublicDir));
app.use('/output', express.static(outputRootDir));

interface JobRecord {
  id: string;
  status: 'running' | 'done' | 'error';
  stage: PipelineEvent['stage'];
  stepNumber: 1 | 2 | 3 | 4;
  progress: number;
  message: string;
  logs: Array<{ time: string; step: number; progress: number; message: string }>;
  result?: {
    slug: string;
    title: string;
    format: VideoFormat;
    videoUrl: string;
    thumbnailUrl: string;
    scriptUrl: string;
    video9x16Url?: string;
    video16x9Url?: string;
  };
  error?: string;
  clients: Set<express.Response>;
}

const jobs = new Map<string, JobRecord>();

function broadcastJob(job: JobRecord) {
  const payload = JSON.stringify({
    id: job.id,
    status: job.status,
    stage: job.stage,
    stepNumber: job.stepNumber,
    progress: job.progress,
    message: job.message,
    logs: job.logs.slice(-30),
    result: job.result,
    error: job.error,
  });
  for (const res of job.clients) {
    res.write(`data: ${payload}\n\n`);
  }
}

app.get('/api/config', (_req, res) => {
  const activeLlm = resolveLLMConfig();
  res.json({
    voices: THAI_VOICE_OPTIONS,
    providers: getSupportedProviders(),
    activeProvider: activeLlm.provider,
    activeModel: activeLlm.model,
    hasEnvApiKey: Boolean(activeLlm.apiKey && activeLlm.apiKey !== 'ollama'),
  });
});

app.get('/api/sample-script', (_req, res) => {
  const tiktokSample = path.resolve(process.cwd(), 'episodes', 'tiktok-ai-viral-30s.json');
  const aiSamplePath = path.resolve(process.cwd(), 'episodes', 'ai-tech-demo-30s.json');
  const fallbackPath = path.resolve(process.cwd(), 'episodes', 'sample-30s.json');
  const chosen = fs.existsSync(tiktokSample)
    ? tiktokSample
    : fs.existsSync(aiSamplePath)
      ? aiSamplePath
      : fallbackPath;
  if (fs.existsSync(chosen)) {
    res.type('application/json').send(fs.readFileSync(chosen, 'utf-8'));
    return;
  }
  res.status(404).json({ error: 'Sample script not found' });
});

app.get('/api/series', (_req, res) => {
  const bibles = listSeriesBibles().map((b) => ({
    ...b,
    nextEpisodeNumber: getNextEpisodeNumber(b),
  }));
  res.json({ series: bibles });
});

app.post('/api/series', (req, res) => {
  try {
    const filePath = saveSeriesBible(req.body);
    res.json({ ok: true, filePath });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : String(err) });
  }
});

app.get('/api/cinema/sample', (_req, res) => {
  const ep2Sample = path.resolve(process.cwd(), 'episodes', 'thai-office-ot-drama-ep2.json');
  const dramaSample = path.resolve(process.cwd(), 'episodes', 'thai-office-ot-drama-v4.json');
  const samplePath = fs.existsSync(ep2Sample)
    ? ep2Sample
    : fs.existsSync(dramaSample)
      ? dramaSample
      : path.resolve(process.cwd(), 'episodes', 'cinema-demo.json');
  if (fs.existsSync(samplePath)) {
    res.type('application/json').send(fs.readFileSync(samplePath, 'utf-8'));
    return;
  }
  res.status(404).json({ error: 'Cinema sample script not found' });
});

app.get('/api/episodes', (_req, res) => {
  if (!fs.existsSync(outputRootDir)) {
    res.json({ episodes: [] });
    return;
  }

  const dirs = fs
    .readdirSync(outputRootDir, { withFileTypes: true })
    .filter((d) => d.isDirectory());

  const episodes = dirs
    .map((dir) => {
      const epDir = path.join(outputRootDir, dir.name);
      const videoPath = path.join(epDir, 'final.mp4');
      const thumbPath = path.join(epDir, 'thumbnail.png');
      const metaPath = path.join(epDir, 'meta.json');
      const scriptPath = path.join(epDir, 'episode.json');

      if (!fs.existsSync(videoPath)) return null;

      let meta: Record<string, unknown> = {};
      if (fs.existsSync(metaPath)) {
        try {
          meta = JSON.parse(fs.readFileSync(metaPath, 'utf-8'));
        } catch {
          // ignore
        }
      } else if (fs.existsSync(scriptPath)) {
        try {
          const sc = JSON.parse(fs.readFileSync(scriptPath, 'utf-8'));
          meta = { title: sc.title, format: sc.format };
        } catch {
          // ignore
        }
      }

      const stat = fs.statSync(videoPath);
      return {
        slug: dir.name,
        title: String(meta.title || dir.name),
        subtitle: String(meta.subtitle || ''),
        format: String(meta.format || '16:9'),
        durationSeconds: Number(meta.durationSeconds || 0),
        chapters: Number(meta.chapters || 1),
        scenes: Number(meta.scenes || 1),
        createdAt: String(meta.createdAt || stat.mtime.toISOString()),
        sizeMB: Math.round((stat.size / (1024 * 1024)) * 100) / 100,
        videoUrl: `/output/${encodeURIComponent(dir.name)}/final.mp4`,
        thumbnailUrl: fs.existsSync(thumbPath)
          ? `/output/${encodeURIComponent(dir.name)}/thumbnail.png`
          : null,
        scriptUrl: fs.existsSync(scriptPath)
          ? `/output/${encodeURIComponent(dir.name)}/episode.json`
          : null,
      };
    })
    .filter(Boolean)
    .sort((a, b) =>
      String(b!.createdAt).localeCompare(String(a!.createdAt))
    );

  res.json({ episodes });
});

app.get('/api/download/:slug/:file', (req, res) => {
  const { slug, file } = req.params;
  const allowed = new Set([
    'final.mp4',
    'final_9x16.mp4',
    'final_16x9.mp4',
    'thumbnail.png',
    'thumbnail_9x16.png',
    'thumbnail_16x9.png',
    'episode.json',
    'cinema.json',
  ]);
  if (!allowed.has(file) || slug.includes('..') || slug.includes('/') || slug.includes('\\')) {
    res.status(400).json({ error: 'Invalid download request' });
    return;
  }
  const fullPath = path.join(outputRootDir, slug, file);
  if (!fs.existsSync(fullPath)) {
    res.status(404).json({ error: 'File not found' });
    return;
  }
  const downloadName = file.endsWith('.mp4')
    ? `${slug}-${file}`
    : file.endsWith('.png')
      ? `${slug}-${file}`
      : `${slug}-${file}`;
  res.download(fullPath, downloadName);
});

app.post('/api/cinema/generate', (req, res) => {
  const {
    concept,
    rawProject,
    seriesId,
    formats = ['9:16', '16:9'],
    targetSeconds = 60,
    fps = 24,
    voice = 'th-TH-NiwatNeural',
    llmProvider,
    llmApiKey,
    llmModel,
    llmBaseUrl,
  } = req.body as {
    concept?: string;
    rawProject?: unknown;
    seriesId?: string;
    formats?: VideoFormat[];
    targetSeconds?: number;
    fps?: number;
    voice?: string;
    llmProvider?: LLMProviderName;
    llmApiKey?: string;
    llmModel?: string;
    llmBaseUrl?: string;
  };

  if (!rawProject && (!concept || !concept.trim())) {
    res.status(400).json({ error: 'กรุณากรอกพล็อตเรื่องหรือวาง Cinema JSON ก่อนเริ่ม' });
    return;
  }

  const jobId = `cinema_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const job: JobRecord = {
    id: jobId,
    status: 'running',
    stage: 'script',
    stepNumber: 1,
    progress: 2,
    message: 'เริ่มต้น Full-Scale 2D Cinema Engine (5 เอนจิน Audio-First)...',
    logs: [
      {
        time: new Date().toLocaleTimeString('th-TH'),
        step: 1,
        progress: 2,
        message: 'เปิดกองถ่ายอัตโนมัติ 5 เอนจิน (Multi-Agent → Audio-First → 2.5D Rig → Dual Export)',
      },
    ],
    clients: new Set(),
  };
  jobs.set(jobId, job);
  res.json({ jobId });

  void (async () => {
    try {
      const output = await runCinemaPipeline({
        concept: rawProject ? undefined : concept,
        project: rawProject ? (rawProject as never) : undefined,
        seriesId: seriesId || undefined,
        formats: Array.isArray(formats) && formats.length > 0 ? formats : ['9:16', '16:9'],
        targetSeconds: Number(targetSeconds) || 60,
        fps: Number(fps) || 24,
        voice,
        llm:
          !rawProject
            ? {
                provider: llmProvider || undefined,
                apiKey: llmApiKey || undefined,
                model: llmModel || undefined,
                baseUrl: llmBaseUrl || undefined,
              }
            : undefined,
        onEvent: (ev) => {
          job.stage =
            ev.stage === 'agents'
              ? 'script'
              : ev.stage === 'audio'
                ? 'tts'
                : ev.stage === 'render'
                  ? 'render'
                  : ev.stage;
          job.stepNumber = ev.stepNumber;
          job.progress = ev.progress;
          job.message = ev.message;
          job.logs.push({
            time: new Date().toLocaleTimeString('th-TH'),
            step: ev.stepNumber,
            progress: ev.progress,
            message: ev.message,
          });
          broadcastJob(job);
        },
      });

      const primaryFmt: VideoFormat = output.render.outputs['9:16'] ? '9:16' : '16:9';
      job.status = 'done';
      job.stage = 'done';
      job.stepNumber = 4;
      job.progress = 100;
      job.result = {
        slug: output.slug,
        title: output.project.title,
        format: primaryFmt,
        videoUrl: `/output/${encodeURIComponent(output.slug)}/final.mp4`,
        thumbnailUrl: `/output/${encodeURIComponent(output.slug)}/thumbnail.png`,
        scriptUrl: `/output/${encodeURIComponent(output.slug)}/cinema.json`,
        video9x16Url: output.render.outputs['9:16']
          ? `/output/${encodeURIComponent(output.slug)}/final_9x16.mp4`
          : undefined,
        video16x9Url: output.render.outputs['16:9']
          ? `/output/${encodeURIComponent(output.slug)}/final_16x9.mp4`
          : undefined,
      };
      broadcastJob(job);
    } catch (err) {
      job.status = 'error';
      job.stage = 'error';
      job.error = err instanceof Error ? err.message : String(err);
      job.message = `เกิดข้อผิดพลาด: ${job.error}`;
      job.logs.push({
        time: new Date().toLocaleTimeString('th-TH'),
        step: job.stepNumber,
        progress: job.progress,
        message: `❌ ${job.error}`,
      });
      broadcastJob(job);
    }
  })();
});

app.post('/api/generate', (req, res) => {
  const {
    mode = 'ai',
    topic,
    targetMinutes = 1,
    format = '16:9',
    voice = 'th-TH-NiwatNeural',
    rawScript,
    llmProvider,
    llmApiKey,
    llmModel,
    llmBaseUrl,
  } = req.body as {
    mode?: 'ai' | 'json';
    topic?: string;
    targetMinutes?: number;
    format?: VideoFormat;
    voice?: string;
    rawScript?: unknown;
    llmProvider?: LLMProviderName;
    llmApiKey?: string;
    llmModel?: string;
    llmBaseUrl?: string;
  };

  if (mode === 'ai' && (!topic || !topic.trim())) {
    res.status(400).json({ error: 'กรุณากรอกหัวข้อเรื่องก่อนเริ่มสร้างวิดีโอ' });
    return;
  }
  if (mode === 'json' && !rawScript) {
    res.status(400).json({ error: 'กรุณาวางหรืออัปโหลดข้อมูล JSON บทก่อนเริ่ม' });
    return;
  }

  const jobId = `job_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const job: JobRecord = {
    id: jobId,
    status: 'running',
    stage: 'script',
    stepNumber: 1,
    progress: 2,
    message: 'เริ่มต้นกระบวนการผลิตวิดีโออัตโนมัติ...',
    logs: [
      {
        time: new Date().toLocaleTimeString('th-TH'),
        step: 1,
        progress: 2,
        message: 'เริ่มต้นคิวงานใน AutoCartoon Studio',
      },
    ],
    clients: new Set(),
  };
  jobs.set(jobId, job);

  res.json({ jobId });

  void (async () => {
    try {
      const output = await runAutoCartoonPipeline({
        mode,
        topic,
        targetMinutes: Number(targetMinutes) || 1,
        format,
        voice,
        rawScript,
        llmConfig:
          mode === 'ai'
            ? {
                provider: llmProvider || undefined,
                apiKey: llmApiKey || undefined,
                model: llmModel || undefined,
                baseUrl: llmBaseUrl || undefined,
              }
            : undefined,
        onEvent: (ev) => {
          job.stage = ev.stage;
          job.stepNumber = ev.stepNumber;
          job.progress = ev.progress;
          job.message = ev.message;
          job.logs.push({
            time: new Date().toLocaleTimeString('th-TH'),
            step: ev.stepNumber,
            progress: ev.progress,
            message: ev.message,
          });
          broadcastJob(job);
        },
      });

      job.status = 'done';
      job.stage = 'done';
      job.stepNumber = 4;
      job.progress = 100;
      job.result = {
        slug: output.slug,
        title: output.script.title,
        format: output.script.format,
        videoUrl: `/output/${encodeURIComponent(output.slug)}/final.mp4`,
        thumbnailUrl: `/output/${encodeURIComponent(output.slug)}/thumbnail.png`,
        scriptUrl: `/output/${encodeURIComponent(output.slug)}/episode.json`,
      };
      broadcastJob(job);
    } catch (err) {
      job.status = 'error';
      job.stage = 'error';
      job.error = err instanceof Error ? err.message : String(err);
      job.message = `เกิดข้อผิดพลาด: ${job.error}`;
      job.logs.push({
        time: new Date().toLocaleTimeString('th-TH'),
        step: job.stepNumber,
        progress: job.progress,
        message: `❌ ${job.error}`,
      });
      broadcastJob(job);
    }
  })();
});

app.get('/api/jobs/:id/events', (req, res) => {
  const job = jobs.get(req.params.id);
  if (!job) {
    res.status(404).json({ error: 'Job not found' });
    return;
  }

  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders();

  job.clients.add(res);
  broadcastJob(job);

  req.on('close', () => {
    job.clients.delete(res);
  });
});

app.listen(PORT, () => {
  console.log(`\n🎬 AutoCartoon Studio is running!`);
  console.log(`👉 Open in browser: http://localhost:${PORT}\n`);
});
