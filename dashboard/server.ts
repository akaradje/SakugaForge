import 'dotenv/config';
import cors from 'cors';
import express from 'express';
import { execFile } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';
import ffmpegStatic from 'ffmpeg-static';
import {
  getSupportedProviders,
  LLMAdapter,
  resolveLLMConfig,
  type LLMProviderName,
} from '../connectors/llm';
import { resolvePythonExecutable, THAI_VOICE_OPTIONS } from '../connectors/tts';
import {
  auditVisualImmersionAndStaging,
  buildAudienceIntelligencePromptBlock,
  loadAudienceMemory,
  loadAudiencePulse,
  recordAudienceFeedback,
  refreshAudiencePulse,
} from '../pipeline/audience-intelligence';
import {
  generateCinemaProjectWithAgents,
  punchUpCinemaProjectEndToEnd,
} from '../pipeline/cinema-agents';
import { auditionCinemaLine } from '../pipeline/cinema-audio';
import { runCinemaPipeline } from '../pipeline/cinema-index';
import { applyDirectorEyePatches, runDirectorEyeQA } from '../pipeline/director-eye-qa';
import { dubCinemaEpisode } from '../pipeline/polyglot-dubber';
import { generateSakugaBurstClip, inferBurstStyleFromPrompt } from '../connectors/sakuga-burst';
import {
  isSupportedDubLanguage,
  SUPPORTED_DUB_LANGUAGE_CODES,
  type SupportedDubLanguage,
} from '../shared/polyglot-languages';
import { listDirectorStyles, listKnowledgeFormats } from '../pipeline/director-styles';
import { generateKnowledgeStoryEpisode } from '../pipeline/knowledge-engine';
import {
  formatDossierAsCustomFacts,
  researchNewsForKnowledgeStory,
} from '../pipeline/news-researcher';
import { runAutoCartoonPipeline, type PipelineEvent } from '../pipeline/index';
import {
  deleteSeriesBible,
  getNextEpisodeNumber,
  listSeriesBibles,
  loadSeriesBible,
  saveSeriesBible,
} from '../pipeline/series-manager';
import {
  loadStudioSettings,
  saveStudioSettings,
  type StudioSettings,
} from '../pipeline/studio-settings';
import {
  auditExistingCinemaProject,
  forgeSeriesUniverseWithWritersRoom,
} from '../pipeline/writers-room';
import type { TargetPlatform } from '../shared/audience-intelligence-schema';
import {
  CinemaProjectSchema,
  type AcousticSpace,
  type CinemaProject,
  type VoiceEmotionTag,
} from '../shared/cinema-schema';
import type { VideoFormat, VoiceProfile } from '../shared/schema';
import {
  NewsResearchDossierSchema,
  type DirectorStyleId,
  type KnowledgeAudienceLevel,
  type KnowledgeFormatId,
  type KnowledgeHookAngle,
  type NewsResearchDossier,
} from '../shared/writers-room-schema';

const execFileAsync = promisify(execFile);

const app = express();
const PORT = Number(process.env.PORT || 3456);

app.use(cors());
app.use(express.json({ limit: '15mb' }));

const dashboardPublicDir = path.resolve(process.cwd(), 'dashboard', 'public');
const outputRootDir = path.resolve(process.cwd(), 'output');
const episodesDir = path.resolve(process.cwd(), 'episodes');
const publicMediaDir = path.resolve(process.cwd(), 'public');
fs.mkdirSync(outputRootDir, { recursive: true });
fs.mkdirSync(episodesDir, { recursive: true });

// Hydrate process fallback settings on boot
const bootSettings = loadStudioSettings();
if (bootSettings.fallbackModelsCsv.trim() && !process.env.LLM_FALLBACK_MODELS) {
  process.env.LLM_FALLBACK_MODELS = bootSettings.fallbackModelsCsv.trim();
}

app.use(express.static(dashboardPublicDir));
app.use('/output', express.static(outputRootDir));
app.use('/media', express.static(publicMediaDir));

type JobKind =
  | 'cinema_render'
  | 'fast_render'
  | 'writers_episode'
  | 'writers_knowledge'
  | 'writers_series'
  | 'writers_punchup';

interface JobRecord {
  id: string;
  kind: JobKind;
  title: string;
  status: 'running' | 'done' | 'error';
  stage:
    | PipelineEvent['stage']
    | 'researcher'
    | 'alchemist'
    | 'architect'
    | 'screenwriter'
    | 'critic'
    | 'rewrite'
    | 'cinematographer'
    | 'reviewer';
  stepNumber: 0 | 1 | 2 | 3 | 4 | 5;
  progress: number;
  message: string;
  createdAt: string;
  finishedAt?: string;
  logs: Array<{ time: string; step: number; progress: number; message: string }>;
  result?: Record<string, unknown>;
  error?: string;
  clients: Set<express.Response>;
}

const jobs = new Map<string, JobRecord>();

function serializeJob(job: JobRecord) {
  return {
    id: job.id,
    kind: job.kind,
    title: job.title,
    status: job.status,
    stage: job.stage,
    stepNumber: job.stepNumber,
    progress: job.progress,
    message: job.message,
    createdAt: job.createdAt,
    finishedAt: job.finishedAt,
    logs: job.logs.slice(-50),
    result: job.result,
    error: job.error,
  };
}

function broadcastJob(job: JobRecord) {
  const payload = JSON.stringify(serializeJob(job));
  for (const res of job.clients) {
    res.write(`data: ${payload}\n\n`);
  }
}

function pushJobLog(
  job: JobRecord,
  stepNumber: 0 | 1 | 2 | 3 | 4 | 5,
  progress: number,
  message: string,
  stage?: JobRecord['stage']
) {
  if (stage) job.stage = stage;
  job.stepNumber = stepNumber;
  job.progress = progress;
  job.message = message;
  job.logs.push({
    time: new Date().toLocaleTimeString('th-TH'),
    step: stepNumber,
    progress,
    message,
  });
  broadcastJob(job);
}

function createJob(kind: JobKind, title: string, initialMsg: string): JobRecord {
  const id = `${kind}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  const job: JobRecord = {
    id,
    kind,
    title,
    status: 'running',
    stage: 'script',
    stepNumber: 1,
    progress: 3,
    message: initialMsg,
    createdAt: new Date().toISOString(),
    logs: [
      {
        time: new Date().toLocaleTimeString('th-TH'),
        step: 1,
        progress: 3,
        message: initialMsg,
      },
    ],
    clients: new Set(),
  };
  jobs.set(id, job);
  // Keep latest 40 jobs in memory
  if (jobs.size > 40) {
    const oldest = Array.from(jobs.keys())[0];
    const oldJob = jobs.get(oldest);
    if (oldJob && oldJob.status !== 'running') {
      jobs.delete(oldest);
    }
  }
  return job;
}

function sanitizeJsonFilename(name: string): string {
  const base = path.basename(name).replace(/[^a-zA-Z0-9._-]/g, '-');
  if (!base || base.includes('..')) {
    throw new Error('Invalid script filename');
  }
  return base.endsWith('.json') ? base : `${base}.json`;
}

function buildAutoScriptFilename(project: CinemaProject): string {
  if (project.seriesId) {
    const ep = project.episodeNumber ? `ep${project.episodeNumber}` : `ep-${Date.now().toString().slice(-4)}`;
    return sanitizeJsonFilename(`${project.seriesId}-${ep}.json`);
  }
  const ascii = (project.slug || project.title)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 32);
  const stamp = new Date().toISOString().replace(/[-:TZ.]/g, '').slice(2, 12);
  return sanitizeJsonFilename(`${ascii || 'episode'}-${stamp}.json`);
}

function resolveEffectiveLlm(body: {
  llmProvider?: LLMProviderName;
  llmApiKey?: string;
  llmModel?: string;
  llmBaseUrl?: string;
}) {
  const settings = loadStudioSettings();
  return {
    provider: body.llmProvider || settings.defaultLlmProvider || undefined,
    apiKey: body.llmApiKey || undefined,
    model: body.llmModel || settings.defaultLlmModel || undefined,
    baseUrl: body.llmBaseUrl || undefined,
  };
}

// ==================== SYSTEM DIAGNOSTICS & SETTINGS ====================
let cachedPythonDiag: {
  checkedAt: number;
  pythonOk: boolean;
  edgeTtsOk: boolean;
  earshotOk: boolean;
  pythonVersion: string;
} | null = null;

async function checkPythonStack() {
  const now = Date.now();
  if (cachedPythonDiag && now - cachedPythonDiag.checkedAt < 60_000) {
    return cachedPythonDiag;
  }
  let pythonOk = false;
  let edgeTtsOk = false;
  let earshotOk = false;
  let pythonVersion = 'ไม่พบ Python';

  const pythonCandidates = Array.from(
    new Set([resolvePythonExecutable(), 'python', 'python3', 'py'].filter(Boolean))
  );

  for (const bin of pythonCandidates) {
    try {
      const { stdout } = await execFileAsync(
        bin,
        [
          '-c',
          'import sys, importlib.util; print(sys.version.split()[0], bool(importlib.util.find_spec("edge_tts")), bool(importlib.util.find_spec("earshot")))',
        ],
        { timeout: 6000 }
      );
      const parts = stdout.trim().split(/\s+/);
      pythonOk = true;
      pythonVersion = parts[0] || '3.x';
      edgeTtsOk = parts[1] === 'True';
      earshotOk = parts[2] === 'True';
      break;
    } catch {
      // try next python executable
    }
  }

  cachedPythonDiag = {
    checkedAt: now,
    pythonOk,
    edgeTtsOk,
    earshotOk,
    pythonVersion,
  };
  return cachedPythonDiag;
}

function getDirStats(dirPath: string): { files: number; bytes: number } {
  let files = 0;
  let bytes = 0;
  if (!fs.existsSync(dirPath)) return { files, bytes };
  const walk = (p: string) => {
    for (const entry of fs.readdirSync(p, { withFileTypes: true })) {
      const full = path.join(p, entry.name);
      if (entry.isDirectory()) {
        walk(full);
      } else {
        files++;
        try {
          bytes += fs.statSync(full).size;
        } catch {
          // ignore
        }
      }
    }
  };
  walk(dirPath);
  return { files, bytes };
}

function scanCinemaAssets() {
  const cinemaRoot = path.join(publicMediaDir, 'cinema');
  const sprites: Array<{ series: string; name: string; relPath: string; url: string; hasV7Rig: boolean }> = [];
  const sets: Array<{ series: string; name: string; relPath: string; url: string }> = [];

  if (!fs.existsSync(cinemaRoot)) {
    return { sprites, sets };
  }

  for (const folder of fs.readdirSync(cinemaRoot, { withFileTypes: true })) {
    if (!folder.isDirectory()) continue;
    const seriesName = folder.name;
    const spritesDir = path.join(cinemaRoot, seriesName, 'sprites');
    const setsDir = path.join(cinemaRoot, seriesName, 'sets');

    if (fs.existsSync(spritesDir)) {
      const v7Root = path.join(spritesDir, 'v7_rig');
      for (const f of fs.readdirSync(spritesDir, { withFileTypes: true })) {
        if (f.isFile() && /\.(png|webp)$/i.test(f.name)) {
          const base = f.name.replace(/\.(png|webp)$/i, '');
          const hasV7Rig = fs.existsSync(path.join(v7Root, base, 'rig.json'));
          const relPath = `cinema/${seriesName}/sprites/${f.name}`;
          sprites.push({
            series: seriesName,
            name: f.name,
            relPath,
            url: `/media/${relPath}`,
            hasV7Rig,
          });
        }
      }
    }

    if (fs.existsSync(setsDir)) {
      for (const f of fs.readdirSync(setsDir, { withFileTypes: true })) {
        if (f.isFile() && /\.(jpg|jpeg|png|webp)$/i.test(f.name)) {
          const relPath = `cinema/${seriesName}/sets/${f.name}`;
          sets.push({
            series: seriesName,
            name: f.name,
            relPath,
            url: `/media/${relPath}`,
          });
        }
      }
    }
  }

  return { sprites, sets };
}

app.get('/api/config', (_req, res) => {
  const settings = loadStudioSettings();
  const activeLlm = resolveLLMConfig({
    provider: settings.defaultLlmProvider,
    model: settings.defaultLlmModel || undefined,
  });
  res.json({
    voices: THAI_VOICE_OPTIONS,
    providers: getSupportedProviders(),
    directorStyles: listDirectorStyles(),
    knowledgeFormats: listKnowledgeFormats(),
    activeProvider: activeLlm.provider,
    activeModel: activeLlm.model,
    hasEnvApiKey: Boolean(activeLlm.apiKey && activeLlm.apiKey !== 'ollama'),
    settings,
  });
});

app.get('/api/system/settings', (_req, res) => {
  res.json({ settings: loadStudioSettings() });
});

app.put('/api/system/settings', (req, res) => {
  try {
    const saved = saveStudioSettings(req.body as Partial<StudioSettings>);
    res.json({ ok: true, settings: saved });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : String(err) });
  }
});

app.get('/api/system/health', async (_req, res) => {
  const settings = loadStudioSettings();
  const activeLlm = resolveLLMConfig({
    provider: settings.defaultLlmProvider,
    model: settings.defaultLlmModel || undefined,
  });
  const py = await checkPythonStack();
  const ffmpegOk = Boolean(ffmpegStatic && fs.existsSync(ffmpegStatic));
  const bibles = listSeriesBibles();
  const scriptFiles = fs.existsSync(episodesDir)
    ? fs.readdirSync(episodesDir).filter((f) => f.endsWith('.json'))
    : [];
  const outputDirs = fs.existsSync(outputRootDir)
    ? fs
        .readdirSync(outputRootDir, { withFileTypes: true })
        .filter(
          (d) =>
            d.isDirectory() &&
            !d.name.startsWith('_') &&
            (fs.existsSync(path.join(outputRootDir, d.name, 'final.mp4')) ||
              fs.existsSync(path.join(outputRootDir, d.name, 'final_9x16.mp4')) ||
              fs.existsSync(path.join(outputRootDir, d.name, 'final_16x9.mp4')))
        )
    : [];
  const outStats = getDirStats(outputRootDir);
  const auditionStats = getDirStats(path.join(outputRootDir, '_auditions'));
  const assets = scanCinemaAssets();
  const runningJobs = Array.from(jobs.values()).filter((j) => j.status === 'running').length;

  res.json({
    ok: true,
    llm: {
      provider: activeLlm.provider,
      model: activeLlm.model,
      fallbackModels: settings.fallbackModelsCsv,
      hasApiKey: Boolean(activeLlm.apiKey && activeLlm.apiKey !== 'ollama'),
      maxTokens: activeLlm.maxTokens,
    },
    runtime: {
      nodeVersion: process.version,
      ffmpegOk,
      pythonOk: py.pythonOk,
      pythonVersion: py.pythonVersion,
      edgeTtsOk: py.edgeTtsOk,
      earshotOk: py.earshotOk,
    },
    counts: {
      seriesBibles: bibles.length,
      savedScripts: scriptFiles.length,
      renderedEpisodes: outputDirs.length,
      paintedSprites: assets.sprites.length,
      paintedSets: assets.sets.length,
      runningJobs,
      outputTotalMB: Math.round((outStats.bytes / (1024 * 1024)) * 10) / 10,
      auditionCacheFiles: auditionStats.files,
      auditionCacheMB: Math.round((auditionStats.bytes / (1024 * 1024)) * 100) / 100,
    },
  });
});

app.post('/api/system/test-llm', async (req, res) => {
  const started = Date.now();
  try {
    const adapter = new LLMAdapter(resolveEffectiveLlm(req.body || {}));
    const raw = await adapter.completeJSON([
      { role: 'system', content: 'Respond strictly with JSON: {"ok": true, "greeting": "พร้อมทำงาน"}' },
      { role: 'user', content: 'ping' },
    ]);
    const latencyMs = Date.now() - started;
    res.json({
      ok: true,
      provider: adapter.getConfig().provider,
      model: adapter.getConfig().model,
      latencyMs,
      reply: raw.slice(0, 120),
    });
  } catch (err) {
    res.status(500).json({
      ok: false,
      latencyMs: Date.now() - started,
      error: err instanceof Error ? err.message : String(err),
    });
  }
});

app.post('/api/system/clear-auditions', (_req, res) => {
  try {
    const audDir = path.join(outputRootDir, '_auditions');
    const before = getDirStats(audDir);
    if (fs.existsSync(audDir)) {
      for (const f of fs.readdirSync(audDir)) {
        const full = path.join(audDir, f);
        if (fs.statSync(full).isFile()) {
          fs.unlinkSync(full);
        }
      }
    }
    res.json({
      ok: true,
      clearedFiles: before.files,
      freedMB: Math.round((before.bytes / (1024 * 1024)) * 100) / 100,
    });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : String(err) });
  }
});

app.get('/api/assets', (_req, res) => {
  res.json(scanCinemaAssets());
});

// ==================== v11.0 LIVE AUDIENCE INTELLIGENCE & VISUAL AUDIT API ====================
app.get('/api/audience/pulse', (_req, res) => {
  const pulseState = loadAudiencePulse();
  const memory = loadAudienceMemory();
  res.json({
    ...pulseState,
    memory,
    promptBrief: buildAudienceIntelligencePromptBlock(),
  });
});

app.post('/api/audience/refresh', async (req, res) => {
  const { focusNiche, market, llmProvider, llmApiKey, llmModel, llmBaseUrl } = (req.body || {}) as {
    focusNiche?: string;
    market?: string;
    llmProvider?: LLMProviderName;
    llmApiKey?: string;
    llmModel?: string;
    llmBaseUrl?: string;
  };
  try {
    const progressLog: string[] = [];
    const result = await refreshAudiencePulse({
      focusNiche,
      market,
      llm: resolveEffectiveLlm({ llmProvider, llmApiKey, llmModel, llmBaseUrl }),
      onProgress: (msg) => progressLog.push(msg),
    });
    res.json({
      ok: true,
      ...result,
      progressLog,
    });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : String(err) });
  }
});

app.post('/api/audience/feedback', (req, res) => {
  try {
    const body = req.body as Record<string, unknown>;
    if (!body?.slug || !body?.title) {
      res.status(400).json({ error: 'กรุณาระบุ slug และ title ของตอนที่ต้องการบันทึกผลลัพธ์' });
      return;
    }
    const saved = recordAudienceFeedback({
      slug: String(body.slug),
      title: String(body.title),
      platform: (body.platform as TargetPlatform) || 'tiktok_9x16',
      genre: body.genre ? String(body.genre) : undefined,
      directorStyle: body.directorStyle ? String(body.directorStyle) : undefined,
      hookType: body.hookType ? String(body.hookType) : undefined,
      views: body.views ? Number(body.views) : 0,
      completionRatePct: body.completionRatePct !== undefined ? Number(body.completionRatePct) : undefined,
      avgWatchSec: body.avgWatchSec !== undefined ? Number(body.avgWatchSec) : undefined,
      shares: body.shares ? Number(body.shares) : 0,
      saves: body.saves ? Number(body.saves) : 0,
      comments: body.comments ? Number(body.comments) : 0,
      followsGained: body.followsGained ? Number(body.followsGained) : 0,
      sceneDiversityScore: body.sceneDiversityScore !== undefined ? Number(body.sceneDiversityScore) : undefined,
      notesTh: body.notesTh ? String(body.notesTh) : undefined,
    });
    res.json({ ok: true, entry: saved.entry, totalLogged: saved.store.entries.length });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : String(err) });
  }
});

app.get('/api/scripts/:filename/visual-audit', (req, res) => {
  try {
    const safe = sanitizeJsonFilename(req.params.filename);
    const fullPath = path.join(episodesDir, safe);
    if (!fs.existsSync(fullPath)) {
      res.status(404).json({ error: `ไม่พบไฟล์บท episodes/${safe}` });
      return;
    }
    const project = CinemaProjectSchema.parse(JSON.parse(fs.readFileSync(fullPath, 'utf-8')));
    const audit = auditVisualImmersionAndStaging(project);
    res.json({ ok: true, filename: safe, title: project.title, audit });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : String(err) });
  }
});

// ==================== v12.0 AI DIRECTOR'S EYE CLOSED-LOOP VISION QA API ====================
app.post('/api/director-eye/inspect', async (req, res) => {
  const { slug, format, applyFixesToFilename } = (req.body || {}) as {
    slug?: string;
    format?: '9:16' | '16:9';
    applyFixesToFilename?: string;
  };
  if (!slug) {
    res.status(400).json({ error: 'กรุณาระบุ slug ของวิดีโอที่ต้องการตรวจสอบด้วย AI Director Eye' });
    return;
  }
  try {
    const cleanSlug = String(slug).replace(/[^a-zA-Z0-9_-]/g, '');
    const tag = format === '16:9' ? '16x9' : '9x16';
    const videoPath = path.join(process.cwd(), 'output', cleanSlug, `final_${tag}.mp4`);
    const report = await runDirectorEyeQA({ videoPath });
    let applied: string[] = [];
    if (applyFixesToFilename) {
      const safe = sanitizeJsonFilename(applyFixesToFilename);
      const fullPath = path.join(episodesDir, safe);
      if (fs.existsSync(fullPath)) {
        const project = CinemaProjectSchema.parse(JSON.parse(fs.readFileSync(fullPath, 'utf-8')));
        const patched = applyDirectorEyePatches(project, report);
        fs.writeFileSync(fullPath, JSON.stringify(patched.project, null, 2), 'utf-8');
        applied = patched.applied;
      }
    }
    res.json({ ok: true, slug: cleanSlug, report, applied });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : String(err) });
  }
});

// ==================== ANTIGRAVITY TWO-WAY BRIDGE ====================
function getAntigravityEnv() {
  const lsAddress = process.env.ANTIGRAVITY_LS_ADDRESS || '';
  const csrfToken = process.env.ANTIGRAVITY_CSRF_TOKEN || '';
  const projectId = process.env.ANTIGRAVITY_PROJECT_ID || '';
  const pluginManifest = path.join(os.homedir(), '.gemini', 'config', 'plugins', 'sakugaforge', 'plugin.json');
  const pluginInstalled = fs.existsSync(pluginManifest);
  return {
    lsAddress,
    csrfToken,
    projectId,
    connected: Boolean(lsAddress && csrfToken),
    pluginInstalled,
  };
}

app.get('/api/antigravity/status', async (_req, res) => {
  const agy = getAntigravityEnv();
  let conversations: Array<{
    id: string;
    title: string;
    runState: string;
    updateTime: string;
  }> = [];
  let liveReachable = false;

  if (agy.connected) {
    try {
      const r = await fetch(
        `http://${agy.lsAddress}/product.v1.ConversationService/ListConversations`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Connect-Protocol-Version': '1',
            'x-antigravity-csrf-token': agy.csrfToken,
          },
          body: JSON.stringify({ pageSize: 8, includeArchived: false }),
        }
      );
      if (r.ok) {
        liveReachable = true;
        const data = (await r.json()) as {
          conversations?: Array<{
            id?: string;
            annotations?: { title?: string };
            state?: { summary?: string; runState?: string; updateTime?: string };
          }>;
        };
        conversations = (data.conversations || []).map((c) => ({
          id: String(c.id || ''),
          title: String(c.annotations?.title || c.state?.summary || c.id || 'Untitled'),
          runState: String(c.state?.runState || 'RUN_STATE_IDLE'),
          updateTime: String(c.state?.updateTime || ''),
        }));
      }
    } catch {
      liveReachable = false;
    }
  }

  res.json({
    ok: true,
    pluginInstalled: agy.pluginInstalled,
    pluginDir: 'sakugaforge',
    mcpServerName: 'sakugaforge_studio',
    liveConnected: liveReachable,
    hasProjectId: Boolean(agy.projectId),
    conversations,
  });
});

app.post('/api/antigravity/dispatch', async (req, res) => {
  const { title, prompt, model = 'flash', tags = ['sakugaforge-studio'] } = req.body as {
    title?: string;
    prompt?: string;
    model?: string;
    tags?: string[];
  };
  if (!prompt || !prompt.trim()) {
    res.status(400).json({ error: 'กรุณากรอกคำสั่งที่จะส่งให้ Antigravity ก่อนครับ' });
    return;
  }

  const agy = getAntigravityEnv();
  if (!agy.connected) {
    res.json({
      ok: false,
      offline: true,
      prompt: prompt.trim(),
      message: 'Web Studio ไม่ได้ถูกเปิดจากภายใน Antigravity session โดยตรง — คัดลอกคำสั่งไปวางในแชท Antigravity ได้เลยครับ',
    });
    return;
  }

  try {
    const body: Record<string, unknown> = {
      title: title || `SakugaForge: ${prompt.trim().slice(0, 42)}`,
      model,
      tags,
      prompt: [{ text: prompt.trim() }],
    };
    if (agy.projectId) {
      body.projectId = agy.projectId;
    }

    const r = await fetch(
      `http://${agy.lsAddress}/product.v1.ConversationService/CreateConversation`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Connect-Protocol-Version': '1',
          'x-antigravity-csrf-token': agy.csrfToken,
        },
        body: JSON.stringify(body),
      }
    );
    if (!r.ok) {
      const txt = await r.text().catch(() => '');
      throw new Error(`Antigravity RPC (${r.status}): ${txt.slice(0, 240)}`);
    }
    const created = (await r.json()) as { conversation?: { id?: string } };
    res.json({
      ok: true,
      conversationId: created.conversation?.id || null,
      message: 'ส่งคำสั่งเปิดแชทใหม่ใน Antigravity เรียบร้อยแล้ว!',
    });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : String(err) });
  }
});

// ==================== UNIFIED JOB QUEUE ====================
app.get('/api/jobs', (_req, res) => {
  const list = Array.from(jobs.values())
    .map(serializeJob)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  res.json({ jobs: list });
});

app.delete('/api/jobs', (_req, res) => {
  let cleared = 0;
  for (const [id, job] of jobs.entries()) {
    if (job.status !== 'running') {
      jobs.delete(id);
      cleared++;
    }
  }
  res.json({ ok: true, cleared });
});

app.delete('/api/jobs/:id', (req, res) => {
  const job = jobs.get(req.params.id);
  if (!job) {
    res.status(404).json({ error: 'Job not found' });
    return;
  }
  if (job.status === 'running') {
    res.status(409).json({ error: 'ไม่สามารถลบงานที่กำลังรันอยู่ได้' });
    return;
  }
  jobs.delete(req.params.id);
  res.json({ ok: true });
});

// ==================== LIVE VOICE AUDITION ====================
app.post('/api/audio/audition', async (req, res) => {
  try {
    const {
      text,
      voiceProfile,
      voiceEmotionTag,
      acousticSpace,
      defaultVoice,
      customVoiceId,
    } = req.body as {
      text?: string;
      voiceProfile?: VoiceProfile;
      voiceEmotionTag?: VoiceEmotionTag;
      acousticSpace?: AcousticSpace;
      defaultVoice?: string;
      customVoiceId?: string;
    };
    if (!text || !text.trim()) {
      res.status(400).json({ error: 'กรุณากรอกบทพูดภาษาไทยก่อนฟังเสียงครับ' });
      return;
    }
    const settings = loadStudioSettings();
    const result = await auditionCinemaLine({
      text: text.trim(),
      voiceProfile,
      voiceEmotionTag,
      acousticSpace,
      defaultVoice: defaultVoice || settings.defaultVoice,
      customVoiceId,
    });
    res.json({
      ok: true,
      audioUrl: `/output/_auditions/${encodeURIComponent(result.fileName)}`,
      durationSec: result.durationSec,
      cached: result.cached,
    });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : String(err) });
  }
});

// ==================== SERIES BIBLE STUDIO (FULL CRUD) ====================
app.get('/api/series', (_req, res) => {
  const bibles = listSeriesBibles().map((b) => ({
    ...b,
    nextEpisodeNumber: getNextEpisodeNumber(b),
  }));
  res.json({ series: bibles });
});

app.get('/api/series/:seriesId', (req, res) => {
  try {
    const bible = loadSeriesBible(req.params.seriesId);
    res.json({ bible, nextEpisodeNumber: getNextEpisodeNumber(bible) });
  } catch (err) {
    res.status(404).json({ error: err instanceof Error ? err.message : String(err) });
  }
});

app.post('/api/series', (req, res) => {
  try {
    const filePath = saveSeriesBible(req.body);
    res.json({ ok: true, filePath });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : String(err) });
  }
});

app.put('/api/series/:seriesId', (req, res) => {
  try {
    const payload = { ...req.body, seriesId: req.params.seriesId };
    const filePath = saveSeriesBible(payload);
    const bible = loadSeriesBible(req.params.seriesId);
    res.json({ ok: true, filePath, bible, nextEpisodeNumber: getNextEpisodeNumber(bible) });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : String(err) });
  }
});

app.delete('/api/series/:seriesId', (req, res) => {
  try {
    const deleted = deleteSeriesBible(req.params.seriesId);
    if (!deleted) {
      res.status(404).json({ error: 'Series Bible not found' });
      return;
    }
    res.json({ ok: true });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : String(err) });
  }
});

// ==================== EPISODE SCRIPT LIBRARY (FULL CRUD) ====================
app.get('/api/scripts', (_req, res) => {
  if (!fs.existsSync(episodesDir)) {
    res.json({ scripts: [] });
    return;
  }
  const files = fs.readdirSync(episodesDir).filter((f) => f.endsWith('.json'));
  const scripts = files
    .map((filename) => {
      const fullPath = path.join(episodesDir, filename);
      try {
        const raw = JSON.parse(fs.readFileSync(fullPath, 'utf-8')) as Record<string, unknown>;
        const isCinema = Array.isArray(raw.shots);
        if (!isCinema) return null;
        const stat = fs.statSync(fullPath);
        const scorecard = raw.scriptScorecard as
          | { overallScore?: number; grade?: string; passedGreenlight?: boolean }
          | undefined;
        const kb = raw.knowledgeBlueprint as { knowledgeDomainTh?: string; format?: string } | undefined;
        return {
          filename,
          title: String(raw.title || filename),
          subtitle: String(raw.subtitle || ''),
          genre: String(raw.genre || 'satire_comedy'),
          isKnowledge: Boolean(kb || raw.genre === 'knowledge_explainer'),
          knowledgeDomain: kb?.knowledgeDomainTh ? String(kb.knowledgeDomainTh) : null,
          knowledgeFormat: kb?.format ? String(kb.format) : null,
          seriesId: raw.seriesId ? String(raw.seriesId) : null,
          episodeNumber: typeof raw.episodeNumber === 'number' ? raw.episodeNumber : null,
          directorStyle: raw.directorStyle ? String(raw.directorStyle) : null,
          shotsCount: Array.isArray(raw.shots) ? raw.shots.length : 0,
          actorsCount: Array.isArray(raw.actors) ? raw.actors.length : 0,
          score: scorecard?.overallScore ?? null,
          grade: scorecard?.grade ?? null,
          passedGreenlight: scorecard?.passedGreenlight ?? null,
          updatedAt: stat.mtime.toISOString(),
        };
      } catch {
        return null;
      }
    })
    .filter(Boolean)
    .sort((a, b) => String(b!.updatedAt).localeCompare(String(a!.updatedAt)));

  res.json({ scripts });
});

app.get('/api/scripts/:filename', (req, res) => {
  try {
    const safe = sanitizeJsonFilename(req.params.filename);
    const fullPath = path.join(episodesDir, safe);
    if (!fs.existsSync(fullPath)) {
      res.status(404).json({ error: 'Script not found' });
      return;
    }
    const raw = JSON.parse(fs.readFileSync(fullPath, 'utf-8'));
    res.json({ filename: safe, project: raw });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : String(err) });
  }
});

app.put('/api/scripts/:filename', (req, res) => {
  try {
    const safe = sanitizeJsonFilename(req.params.filename);
    const parsed = CinemaProjectSchema.parse(req.body.project ?? req.body);
    const fullPath = path.join(episodesDir, safe);
    fs.writeFileSync(fullPath, JSON.stringify(parsed, null, 2), 'utf-8');
    res.json({ ok: true, filename: safe, project: parsed });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : String(err) });
  }
});

app.post('/api/scripts', (req, res) => {
  try {
    const parsed = CinemaProjectSchema.parse(req.body.project ?? req.body);
    const safe = req.body.filename
      ? sanitizeJsonFilename(String(req.body.filename))
      : buildAutoScriptFilename(parsed);
    const fullPath = path.join(episodesDir, safe);
    fs.writeFileSync(fullPath, JSON.stringify(parsed, null, 2), 'utf-8');
    res.json({ ok: true, filename: safe, project: parsed });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : String(err) });
  }
});

app.post('/api/scripts/:filename/duplicate', (req, res) => {
  try {
    const safeSrc = sanitizeJsonFilename(req.params.filename);
    const srcPath = path.join(episodesDir, safeSrc);
    if (!fs.existsSync(srcPath)) {
      res.status(404).json({ error: 'Script not found' });
      return;
    }
    const raw = JSON.parse(fs.readFileSync(srcPath, 'utf-8')) as Record<string, unknown>;
    const parsed = CinemaProjectSchema.parse(raw);
    const base = safeSrc.replace(/\.json$/i, '');
    const customName = req.body?.newFilename ? String(req.body.newFilename) : `${base}-copy-${Date.now().toString().slice(-4)}.json`;
    const safeDst = sanitizeJsonFilename(customName);
    const cloned = {
      ...parsed,
      title: req.body?.newTitle ? String(req.body.newTitle) : `${parsed.title} (Copy)`,
    };
    fs.writeFileSync(path.join(episodesDir, safeDst), JSON.stringify(cloned, null, 2), 'utf-8');
    res.json({ ok: true, filename: safeDst, project: cloned });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : String(err) });
  }
});

app.delete('/api/scripts/:filename', (req, res) => {
  try {
    const safe = sanitizeJsonFilename(req.params.filename);
    const fullPath = path.join(episodesDir, safe);
    if (!fs.existsSync(fullPath)) {
      res.status(404).json({ error: 'Script not found' });
      return;
    }
    fs.unlinkSync(fullPath);
    res.json({ ok: true });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : String(err) });
  }
});

// ==================== v9 AUTEUR WRITERS' ROOM (LIVE SSE JOBS + SYNC COMPAT) ====================
app.post('/api/writers-room/jobs/episode', (req, res) => {
  const {
    concept,
    seriesId,
    episodeNumber,
    directorStyle,
    secondaryStyle,
    targetSeconds,
    targetPlatform,
    refreshTrendsIfStale,
    enableRewritePass,
    minScriptScore,
    saveToLibrary = true,
    filename,
    llmProvider,
    llmApiKey,
    llmModel,
    llmBaseUrl,
  } = req.body as {
    concept?: string;
    seriesId?: string;
    episodeNumber?: number;
    directorStyle?: DirectorStyleId;
    secondaryStyle?: DirectorStyleId;
    targetSeconds?: number;
    targetPlatform?: TargetPlatform;
    refreshTrendsIfStale?: boolean;
    enableRewritePass?: boolean;
    minScriptScore?: number;
    saveToLibrary?: boolean;
    filename?: string;
    llmProvider?: LLMProviderName;
    llmApiKey?: string;
    llmModel?: string;
    llmBaseUrl?: string;
  };

  if (!concept || !concept.trim()) {
    res.status(400).json({ error: 'กรุณากรอกพล็อตตอนก่อนเริ่มห้องเขียนบทครับ' });
    return;
  }

  const settings = loadStudioSettings();
  const job = createJob(
    'writers_episode',
    `ห้องเขียนบท AI: ${concept.trim().slice(0, 46)}`,
    'เปิดห้องประชุม Auteur Writers’ Room v9 (5 ขั้นตอน)...'
  );
  res.json({ jobId: job.id });

  void (async () => {
    try {
      const project = await generateCinemaProjectWithAgents({
        concept: concept.trim(),
        seriesId: seriesId || undefined,
        episodeNumber: episodeNumber ? Number(episodeNumber) : undefined,
        directorStyle: directorStyle || settings.defaultDirectorStyle,
        secondaryStyle: secondaryStyle || undefined,
        targetSeconds: Number(targetSeconds) || settings.defaultTargetSeconds,
        targetPlatform: targetPlatform || 'dual',
        refreshTrendsIfStale: Boolean(refreshTrendsIfStale),
        enableRewritePass:
          enableRewritePass !== undefined ? Boolean(enableRewritePass) : settings.autoRewritePass,
        minScriptScore: Number(minScriptScore) || settings.minGreenlightScore,
        voice: settings.defaultVoice,
        llm: resolveEffectiveLlm({ llmProvider, llmApiKey, llmModel, llmBaseUrl }),
        onAgentProgress: (agent, msg) => {
          const map: Record<string, { step: 1 | 2 | 3 | 4 | 5; pct: number }> = {
            architect: { step: 1, pct: 18 },
            screenwriter: { step: 2, pct: 40 },
            critic: { step: 3, pct: 60 },
            rewrite: { step: 4, pct: 74 },
            cinematographer: { step: 5, pct: 86 },
            reviewer: { step: 5, pct: 95 },
          };
          const meta = map[agent] || { step: 1, pct: 25 };
          pushJobLog(job, meta.step, meta.pct, msg, agent);
        },
      });

      let savedFilename: string | undefined;
      if (saveToLibrary) {
        savedFilename = filename
          ? sanitizeJsonFilename(filename)
          : buildAutoScriptFilename(project);
        fs.writeFileSync(
          path.join(episodesDir, savedFilename),
          JSON.stringify(project, null, 2),
          'utf-8'
        );
      }

      job.status = 'done';
      job.finishedAt = new Date().toISOString();
      job.title = `บทเสร็จแล้ว: ${project.title}`;
      job.result = {
        project,
        savedFilename,
        scorecard: project.scriptScorecard,
        storyArchitecture: project.storyArchitecture,
        viralFandomKit: project.viralFandomKit,
      };
      pushJobLog(
        job,
        5,
        100,
        `✅ เขียนบทเสร็จสมบูรณ์! คะแนน ${project.scriptScorecard?.overallScore ?? '?'}/100 (Grade ${project.scriptScorecard?.grade ?? '-'})${savedFilename ? ` • บันทึกที่ episodes/${savedFilename}` : ''}`,
        'done'
      );
    } catch (err) {
      job.status = 'error';
      job.finishedAt = new Date().toISOString();
      job.error = err instanceof Error ? err.message : String(err);
      pushJobLog(job, job.stepNumber, job.progress, `❌ ${job.error}`, 'error');
    }
  })();
});

app.post('/api/knowledge/research', async (req, res) => {
  const {
    rawInput,
    extraUrls,
    audienceLevel = 'curious',
    llmProvider,
    llmApiKey,
    llmModel,
    llmBaseUrl,
  } = req.body as {
    rawInput?: string;
    extraUrls?: string[];
    audienceLevel?: KnowledgeAudienceLevel;
    llmProvider?: LLMProviderName;
    llmApiKey?: string;
    llmModel?: string;
    llmBaseUrl?: string;
  };

  if (!rawInput || !rawInput.trim()) {
    res.status(400).json({ error: 'กรุณาวางข้อความข่าว หัวข้อ หรือลิงก์ก่อนเริ่มค้นคว้า' });
    return;
  }

  try {
    const progressLog: string[] = [];
    const dossier = await researchNewsForKnowledgeStory({
      rawInput: rawInput.trim(),
      extraUrls: Array.isArray(extraUrls) ? extraUrls.map((u) => String(u).trim()).filter(Boolean) : undefined,
      audienceLevel,
      llm: resolveEffectiveLlm({ llmProvider, llmApiKey, llmModel, llmBaseUrl }),
      onProgress: (msg) => progressLog.push(msg),
    });

    res.json({
      dossier,
      formattedFacts: formatDossierAsCustomFacts(dossier),
      progressLog,
    });
  } catch (err) {
    res.status(500).json({
      error: err instanceof Error ? err.message : String(err),
    });
  }
});

app.post('/api/writers-room/jobs/knowledge', (req, res) => {
  const {
    topic,
    knowledgeFormat = 'anime_edu_mythbuster',
    secondaryStyle,
    audienceLevel = 'curious',
    hookAngle = 'myth_buster',
    customFacts,
    enableResearch,
    sourceUrls,
    prefetchedDossier,
    seriesId,
    episodeNumber,
    targetSeconds,
    targetPlatform,
    refreshTrendsIfStale,
    minScriptScore,
    enableRewritePass,
    saveToLibrary = true,
    filename,
    llmProvider,
    llmApiKey,
    llmModel,
    llmBaseUrl,
  } = req.body as {
    topic?: string;
    knowledgeFormat?: KnowledgeFormatId;
    secondaryStyle?: DirectorStyleId;
    audienceLevel?: KnowledgeAudienceLevel;
    hookAngle?: KnowledgeHookAngle;
    customFacts?: string;
    enableResearch?: boolean;
    sourceUrls?: string[];
    prefetchedDossier?: unknown;
    seriesId?: string;
    episodeNumber?: number;
    targetSeconds?: number;
    targetPlatform?: TargetPlatform;
    refreshTrendsIfStale?: boolean;
    minScriptScore?: number;
    enableRewritePass?: boolean;
    saveToLibrary?: boolean;
    filename?: string;
    llmProvider?: LLMProviderName;
    llmApiKey?: string;
    llmModel?: string;
    llmBaseUrl?: string;
  };

  if (!topic || !topic.trim()) {
    res.status(400).json({ error: 'กรุณากรอกหัวข้อความรู้หรือวางข้อความข่าวก่อนเริ่มสร้างคลิป' });
    return;
  }

  let parsedDossier: NewsResearchDossier | undefined;
  if (prefetchedDossier) {
    const check = NewsResearchDossierSchema.safeParse(prefetchedDossier);
    if (check.success) parsedDossier = check.data;
  }

  const settings = loadStudioSettings();
  const job = createJob(
    'writers_knowledge',
    `คลิปความรู้: ${topic.trim().slice(0, 44)}`,
    enableResearch !== false
      ? 'เปิดห้อง Knowledge Auteur (Stage 0-R ค้นคว้าข่าวและเว็บ, Stage 0 แปรธาตุความรู้, ห้องเขียนบท 5 ขั้นตอน)...'
      : 'เปิดห้อง Knowledge Auteur (Stage 0 แปรธาตุความรู้, ห้องเขียนบท 5 ขั้นตอน)...'
  );
  res.json({ jobId: job.id });

  void (async () => {
    try {
      const { project, blueprint, researchDossier } = await generateKnowledgeStoryEpisode({
        topic: topic.trim(),
        knowledgeFormat,
        secondaryStyle: secondaryStyle || undefined,
        audienceLevel,
        hookAngle,
        customFacts: customFacts?.trim() || undefined,
        enableResearch,
        sourceUrls: Array.isArray(sourceUrls) ? sourceUrls.map((u) => String(u).trim()).filter(Boolean) : undefined,
        prefetchedDossier: parsedDossier,
        seriesId: seriesId || undefined,
        episodeNumber: episodeNumber ? Number(episodeNumber) : undefined,
        targetSeconds: Number(targetSeconds) || settings.defaultTargetSeconds,
        targetPlatform: targetPlatform || 'dual',
        refreshTrendsIfStale: Boolean(refreshTrendsIfStale),
        minScriptScore: Number(minScriptScore) || settings.minGreenlightScore,
        enableRewritePass:
          enableRewritePass !== undefined ? Boolean(enableRewritePass) : settings.autoRewritePass,
        voice: settings.defaultVoice,
        llm: resolveEffectiveLlm({ llmProvider, llmApiKey, llmModel, llmBaseUrl }),
        onProgress: (stage, msg) => {
          const map: Record<string, { step: 0 | 1 | 2 | 3 | 4 | 5; pct: number }> = {
            researcher: { step: 0, pct: 8 },
            alchemist: { step: 1, pct: 18 },
            architect: { step: 1, pct: 28 },
            screenwriter: { step: 2, pct: 48 },
            critic: { step: 3, pct: 66 },
            rewrite: { step: 4, pct: 78 },
            cinematographer: { step: 5, pct: 89 },
            reviewer: { step: 5, pct: 96 },
          };
          const meta = map[stage] || { step: 2, pct: 35 };
          pushJobLog(job, meta.step, meta.pct, msg, stage);
        },
      });

      let savedFilename: string | undefined;
      if (saveToLibrary) {
        const autoName = buildAutoScriptFilename({
          ...project,
          slug: project.slug || `knowledge-${Date.now().toString().slice(-6)}`,
        });
        savedFilename = filename ? sanitizeJsonFilename(filename) : autoName.startsWith('knowledge-') ? autoName : `knowledge-${autoName}`;
        fs.writeFileSync(
          path.join(episodesDir, savedFilename),
          JSON.stringify(project, null, 2),
          'utf-8'
        );
      }

      job.status = 'done';
      job.finishedAt = new Date().toISOString();
      job.title = `บทความรู้เสร็จแล้ว: ${project.title}`;
      job.result = {
        project,
        blueprint,
        researchDossier,
        savedFilename,
        scorecard: project.scriptScorecard,
        storyArchitecture: project.storyArchitecture,
        viralFandomKit: project.viralFandomKit,
      };
      pushJobLog(
        job,
        5,
        100,
        `สร้างคลิปสั้นให้ความรู้เสร็จสมบูรณ์ คะแนน ${project.scriptScorecard?.overallScore ?? '?'}/100 (Grade ${project.scriptScorecard?.grade ?? '-'})${savedFilename ? ` | บันทึกที่ episodes/${savedFilename}` : ''}`,
        'done'
      );
    } catch (err) {
      job.status = 'error';
      job.finishedAt = new Date().toISOString();
      job.error = err instanceof Error ? err.message : String(err);
      pushJobLog(job, job.stepNumber, job.progress, `ผิดพลาด: ${job.error}`, 'error');
    }
  })();
});

app.post('/api/writers-room/jobs/series', (req, res) => {
  const { premise, directorStyle, secondaryStyle, llmProvider, llmApiKey, llmModel, llmBaseUrl } =
    req.body as {
      premise?: string;
      directorStyle?: DirectorStyleId;
      secondaryStyle?: DirectorStyleId;
      llmProvider?: LLMProviderName;
      llmApiKey?: string;
      llmModel?: string;
      llmBaseUrl?: string;
    };

  if (!premise || !premise.trim()) {
    res.status(400).json({ error: 'กรุณากรอกไอเดียตั้งต้นซีรีส์ก่อนครับ' });
    return;
  }

  const settings = loadStudioSettings();
  const job = createJob(
    'writers_series',
    `สร้างจักรวาลซีรีส์: ${premise.trim().slice(0, 44)}`,
    'เริ่มสร้างคัมภีร์ซีรีส์ + ตัวละครเชิงจิตวิทยา 3 ตัว + ผังซีซั่น 5 ตอน...'
  );
  res.json({ jobId: job.id });

  void (async () => {
    try {
      const result = await forgeSeriesUniverseWithWritersRoom({
        premise: premise.trim(),
        directorStyle: directorStyle || settings.defaultDirectorStyle,
        secondaryStyle: secondaryStyle || undefined,
        saveToDisk: true,
        llm: resolveEffectiveLlm({ llmProvider, llmApiKey, llmModel, llmBaseUrl }),
        onProgress: (msg) => pushJobLog(job, 2, 45, msg, 'architect'),
      });

      job.status = 'done';
      job.finishedAt = new Date().toISOString();
      job.title = `ซีรีส์ใหม่: ${result.bible.seriesTitle}`;
      job.result = { bible: result.bible, savedPath: result.savedPath };
      pushJobLog(
        job,
        5,
        100,
        `✅ สร้างคัมภีร์ซีรีส์ "${result.bible.seriesTitle}" (${result.bible.seriesId}) สำเร็จ!`,
        'done'
      );
    } catch (err) {
      job.status = 'error';
      job.finishedAt = new Date().toISOString();
      job.error = err instanceof Error ? err.message : String(err);
      pushJobLog(job, job.stepNumber, job.progress, `❌ ${job.error}`, 'error');
    }
  })();
});

app.post('/api/writers-room/jobs/punchup', (req, res) => {
  const {
    rawProject,
    filename,
    directorStyle,
    secondaryStyle,
    minScriptScore,
    saveBack = true,
    llmProvider,
    llmApiKey,
    llmModel,
    llmBaseUrl,
  } = req.body as {
    rawProject?: unknown;
    filename?: string;
    directorStyle?: DirectorStyleId;
    secondaryStyle?: DirectorStyleId;
    minScriptScore?: number;
    saveBack?: boolean;
    llmProvider?: LLMProviderName;
    llmApiKey?: string;
    llmModel?: string;
    llmBaseUrl?: string;
  };

  let project: CinemaProject;
  try {
    if (rawProject) {
      project = CinemaProjectSchema.parse(rawProject);
    } else if (filename) {
      const safe = sanitizeJsonFilename(filename);
      const raw = JSON.parse(fs.readFileSync(path.join(episodesDir, safe), 'utf-8'));
      project = CinemaProjectSchema.parse(raw);
    } else {
      res.status(400).json({ error: 'กรุณาระบุไฟล์บทหรือส่ง CinemaProject JSON' });
      return;
    }
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : String(err) });
    return;
  }

  const settings = loadStudioSettings();
  const job = createJob(
    'writers_punchup',
    `AI ผ่าตัดเกลาบท: ${project.title}`,
    `เริ่มผ่าตัดเกลาบท "${project.title}" (Script Doctor → Surgical Rewrite → Re-Direct)...`
  );
  res.json({ jobId: job.id });

  void (async () => {
    try {
      const result = await punchUpCinemaProjectEndToEnd(project, {
        directorStyle: directorStyle || project.directorStyle || settings.defaultDirectorStyle,
        secondaryStyle: secondaryStyle || undefined,
        minScriptScore: Number(minScriptScore) || settings.minGreenlightScore,
        llm: resolveEffectiveLlm({ llmProvider, llmApiKey, llmModel, llmBaseUrl }),
        onAgentProgress: (agent, msg) => {
          const map: Record<string, { step: 1 | 2 | 3 | 4 | 5; pct: number }> = {
            critic: { step: 2, pct: 28 },
            rewrite: { step: 3, pct: 55 },
            cinematographer: { step: 4, pct: 82 },
            reviewer: { step: 5, pct: 95 },
          };
          const meta = map[agent] || { step: 3, pct: 50 };
          pushJobLog(job, meta.step, meta.pct, msg, agent);
        },
      });

      let savedFilename: string | undefined;
      if (saveBack && filename) {
        savedFilename = sanitizeJsonFilename(filename);
        fs.writeFileSync(
          path.join(episodesDir, savedFilename),
          JSON.stringify(result.project, null, 2),
          'utf-8'
        );
      }

      job.status = 'done';
      job.finishedAt = new Date().toISOString();
      job.result = {
        project: result.project,
        savedFilename,
        beforeScorecard: result.beforeScorecard,
        afterScorecard: result.afterScorecard,
        scorecard: result.afterScorecard,
        improved: result.improved,
      };
      pushJobLog(
        job,
        5,
        100,
        `✅ ผ่าตัดเกลาบทเสร็จสิ้น! คะแนน ${result.beforeScorecard.overallScore} (${result.beforeScorecard.grade}) ➜ ${result.afterScorecard.overallScore} (${result.afterScorecard.grade})`,
        'done'
      );
    } catch (err) {
      job.status = 'error';
      job.finishedAt = new Date().toISOString();
      job.error = err instanceof Error ? err.message : String(err);
      pushJobLog(job, job.stepNumber, job.progress, `❌ ${job.error}`, 'error');
    }
  })();
});

// Sync endpoints retained for direct API scripting & fast audits
app.post('/api/writers-room/series', async (req, res) => {
  try {
    const { premise, directorStyle, secondaryStyle, llmProvider, llmApiKey, llmModel, llmBaseUrl } =
      req.body;
    if (!premise || !String(premise).trim()) {
      res.status(400).json({ error: 'กรุณากรอกไอเดียตั้งต้นซีรีส์ก่อนครับ' });
      return;
    }
    const result = await forgeSeriesUniverseWithWritersRoom({
      premise: String(premise).trim(),
      directorStyle: directorStyle || loadStudioSettings().defaultDirectorStyle,
      secondaryStyle: secondaryStyle || undefined,
      saveToDisk: true,
      llm: resolveEffectiveLlm({ llmProvider, llmApiKey, llmModel, llmBaseUrl }),
    });
    res.json({ ok: true, bible: result.bible, savedPath: result.savedPath });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : String(err) });
  }
});

app.post('/api/writers-room/episode', async (req, res) => {
  try {
    const {
      concept,
      seriesId,
      directorStyle,
      secondaryStyle,
      targetSeconds = 65,
      enableRewritePass = true,
      minScriptScore = 85,
      llmProvider,
      llmApiKey,
      llmModel,
      llmBaseUrl,
    } = req.body;
    if (!concept || !String(concept).trim()) {
      res.status(400).json({ error: 'กรุณากรอกพล็อตตอนก่อนเริ่มห้องเขียนบทครับ' });
      return;
    }
    const logs: string[] = [];
    const project = await generateCinemaProjectWithAgents({
      concept: String(concept).trim(),
      seriesId: seriesId || undefined,
      directorStyle: directorStyle || loadStudioSettings().defaultDirectorStyle,
      secondaryStyle: secondaryStyle || undefined,
      targetSeconds: Number(targetSeconds) || 65,
      enableRewritePass: Boolean(enableRewritePass),
      minScriptScore: Number(minScriptScore) || 85,
      llm: resolveEffectiveLlm({ llmProvider, llmApiKey, llmModel, llmBaseUrl }),
      onAgentProgress: (agent, msg) => logs.push(`[${agent}] ${msg}`),
    });
    res.json({
      ok: true,
      project,
      scorecard: project.scriptScorecard,
      storyArchitecture: project.storyArchitecture,
      viralFandomKit: project.viralFandomKit,
      logs,
    });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : String(err) });
  }
});

app.post('/api/writers-room/audit', async (req, res) => {
  try {
    const { rawProject, filename, directorStyle, llmProvider, llmApiKey, llmModel, llmBaseUrl } =
      req.body;
    const raw =
      rawProject ||
      (filename
        ? JSON.parse(fs.readFileSync(path.join(episodesDir, sanitizeJsonFilename(filename)), 'utf-8'))
        : null);
    const project = CinemaProjectSchema.parse(raw);
    const scorecard = await auditExistingCinemaProject(project, {
      directorStyle,
      llm: resolveEffectiveLlm({ llmProvider, llmApiKey, llmModel, llmBaseUrl }),
    });
    res.json({ ok: true, scorecard });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : String(err) });
  }
});

// ==================== SAMPLES & RENDERED OUTPUT GALLERY ====================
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

app.get('/api/cinema/sample', (_req, res) => {
  const ep3Sample = path.resolve(process.cwd(), 'episodes', 'thai-office-ot-drama-ep3.json');
  const ep2Sample = path.resolve(process.cwd(), 'episodes', 'thai-office-ot-drama-ep2.json');
  const dramaSample = path.resolve(process.cwd(), 'episodes', 'thai-office-ot-drama-v4.json');
  const samplePath = fs.existsSync(ep3Sample)
    ? ep3Sample
    : fs.existsSync(ep2Sample)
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
    .filter((d) => d.isDirectory() && !d.name.startsWith('_'));

  const episodes = dirs
    .map((dir) => {
      const epDir = path.join(outputRootDir, dir.name);
      const videoPath = path.join(epDir, 'final.mp4');
      const v9Path = path.join(epDir, 'final_9x16.mp4');
      const v16Path = path.join(epDir, 'final_16x9.mp4');
      const thumbPath = path.join(epDir, 'thumbnail.png');
      const thumb9Path = path.join(epDir, 'thumbnail_9x16.png');
      const thumb16Path = path.join(epDir, 'thumbnail_16x9.png');
      const metaPath = path.join(epDir, 'meta.json');
      const cinemaJsonPath = path.join(epDir, 'cinema.json');
      const scriptPath = path.join(epDir, 'episode.json');

      if (!fs.existsSync(videoPath) && !fs.existsSync(v9Path) && !fs.existsSync(v16Path)) return null;

      let meta: Record<string, unknown> = {};
      if (fs.existsSync(metaPath)) {
        try {
          meta = JSON.parse(fs.readFileSync(metaPath, 'utf-8'));
        } catch {
          // ignore
        }
      }

      let cinemaMeta: Record<string, unknown> = {};
      if (fs.existsSync(cinemaJsonPath)) {
        try {
          cinemaMeta = JSON.parse(fs.readFileSync(cinemaJsonPath, 'utf-8'));
        } catch {
          // ignore
        }
      } else if (fs.existsSync(scriptPath)) {
        try {
          cinemaMeta = JSON.parse(fs.readFileSync(scriptPath, 'utf-8'));
        } catch {
          // ignore
        }
      }

      const primaryFile = fs.existsSync(videoPath)
        ? videoPath
        : fs.existsSync(v9Path)
          ? v9Path
          : v16Path;
      const stat = fs.statSync(primaryFile);
      const encSlug = encodeURIComponent(dir.name);

      return {
        slug: dir.name,
        title: String(meta.title || cinemaMeta.title || dir.name),
        subtitle: String(meta.subtitle || cinemaMeta.subtitle || ''),
        format: String(meta.format || (fs.existsSync(v9Path) ? '9:16' : '16:9')),
        durationSeconds: Number(meta.durationSeconds || 0),
        shotsCount: Array.isArray(cinemaMeta.shots) ? cinemaMeta.shots.length : Number(meta.scenes || 1),
        seriesId: cinemaMeta.seriesId ? String(cinemaMeta.seriesId) : null,
        episodeNumber: typeof cinemaMeta.episodeNumber === 'number' ? cinemaMeta.episodeNumber : null,
        directorStyle: cinemaMeta.directorStyle ? String(cinemaMeta.directorStyle) : null,
        scriptScorecard: cinemaMeta.scriptScorecard || null,
        viralFandomKit: cinemaMeta.viralFandomKit || null,
        createdAt: String(meta.createdAt || stat.mtime.toISOString()),
        sizeMB: Math.round((stat.size / (1024 * 1024)) * 100) / 100,
        videoUrl: fs.existsSync(videoPath)
          ? `/output/${encSlug}/final.mp4`
          : fs.existsSync(v9Path)
            ? `/output/${encSlug}/final_9x16.mp4`
            : `/output/${encSlug}/final_16x9.mp4`,
        video9x16Url: fs.existsSync(v9Path) ? `/output/${encSlug}/final_9x16.mp4` : null,
        video16x9Url: fs.existsSync(v16Path) ? `/output/${encSlug}/final_16x9.mp4` : null,
        thumbnailUrl: fs.existsSync(thumbPath)
          ? `/output/${encSlug}/thumbnail.png`
          : fs.existsSync(thumb9Path)
            ? `/output/${encSlug}/thumbnail_9x16.png`
            : fs.existsSync(thumb16Path)
              ? `/output/${encSlug}/thumbnail_16x9.png`
              : null,
        thumb9x16Url: fs.existsSync(thumb9Path) ? `/output/${encSlug}/thumbnail_9x16.png` : null,
        thumb16x9Url: fs.existsSync(thumb16Path) ? `/output/${encSlug}/thumbnail_16x9.png` : null,
        scriptUrl: fs.existsSync(cinemaJsonPath)
          ? `/output/${encSlug}/cinema.json`
          : fs.existsSync(scriptPath)
            ? `/output/${encSlug}/episode.json`
            : null,
      };
    })
    .filter(Boolean)
    .sort((a, b) => String(b!.createdAt).localeCompare(String(a!.createdAt)));

  res.json({ episodes });
});

app.delete('/api/episodes/:slug', (req, res) => {
  const { slug } = req.params;
  if (!slug || slug.startsWith('_') || slug.includes('..') || slug.includes('/') || slug.includes('\\')) {
    res.status(400).json({ error: 'Invalid episode slug' });
    return;
  }
  const targetDir = path.join(outputRootDir, slug);
  if (!fs.existsSync(targetDir)) {
    res.status(404).json({ error: 'Episode output not found' });
    return;
  }
  fs.rmSync(targetDir, { recursive: true, force: true });
  res.json({ ok: true });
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
  res.download(fullPath, `${slug}-${file}`);
});

// ==================== CINEMA & FAST RENDER ENDPOINTS ====================
app.post('/api/cinema/generate', (req, res) => {
  const settings = loadStudioSettings();
  const {
    concept,
    rawProject,
    scriptFilename,
    seriesId,
    directorStyle,
    secondaryStyle,
    formats = settings.defaultFormats,
    targetSeconds = settings.defaultTargetSeconds,
    fps = settings.defaultFps,
    voice = settings.defaultVoice,
    concurrency = settings.renderConcurrency,
    llmProvider,
    llmApiKey,
    llmModel,
    llmBaseUrl,
  } = req.body as {
    concept?: string;
    rawProject?: unknown;
    scriptFilename?: string;
    seriesId?: string;
    directorStyle?: DirectorStyleId;
    secondaryStyle?: DirectorStyleId;
    formats?: VideoFormat[];
    targetSeconds?: number;
    fps?: number;
    voice?: string;
    concurrency?: number;
    llmProvider?: LLMProviderName;
    llmApiKey?: string;
    llmModel?: string;
    llmBaseUrl?: string;
  };

  let resolvedProject: unknown = rawProject;
  if (!resolvedProject && scriptFilename) {
    try {
      const safe = sanitizeJsonFilename(scriptFilename);
      resolvedProject = JSON.parse(fs.readFileSync(path.join(episodesDir, safe), 'utf-8'));
    } catch (err) {
      res.status(400).json({ error: `ไม่สามารถอ่านไฟล์บท ${scriptFilename}: ${err instanceof Error ? err.message : String(err)}` });
      return;
    }
  }

  if (!resolvedProject && (!concept || !concept.trim())) {
    res.status(400).json({ error: 'กรุณากรอกพล็อตเรื่องหรือเลือกไฟล์บทก่อนเริ่มเรนเดอร์' });
    return;
  }

  const label =
    (resolvedProject as { title?: string } | undefined)?.title ||
    (concept ? concept.trim().slice(0, 46) : '2D Cinema Episode');
  const job = createJob(
    'cinema_render',
    `เรนเดอร์ 2D Cinema: ${label}`,
    'เปิดกองถ่าย 2D Cinema Engine (Audio-First + Studio Anime Rig + Dual Export)...'
  );
  res.json({ jobId: job.id });

  void (async () => {
    try {
      const output = await runCinemaPipeline({
        concept: resolvedProject ? undefined : concept,
        project: resolvedProject ? (resolvedProject as never) : undefined,
        seriesId: seriesId || undefined,
        directorStyle: directorStyle || settings.defaultDirectorStyle,
        secondaryStyle: secondaryStyle || undefined,
        enableRewritePass: settings.autoRewritePass,
        minScriptScore: settings.minGreenlightScore,
        formats: Array.isArray(formats) && formats.length > 0 ? formats : ['9:16', '16:9'],
        targetSeconds: Number(targetSeconds) || 60,
        fps: Number(fps) || 24,
        voice,
        concurrency: Number(concurrency) || settings.renderConcurrency,
        llm: !resolvedProject
          ? resolveEffectiveLlm({ llmProvider, llmApiKey, llmModel, llmBaseUrl })
          : undefined,
        onEvent: (ev) => {
          const st =
            ev.stage === 'agents'
              ? 'script'
              : ev.stage === 'audio'
                ? 'tts'
                : ev.stage === 'render'
                  ? 'render'
                  : ev.stage;
          pushJobLog(job, ev.stepNumber, ev.progress, ev.message, st);
        },
      });

      const primaryFmt: VideoFormat = output.render.outputs['9:16'] ? '9:16' : '16:9';
      job.status = 'done';
      job.finishedAt = new Date().toISOString();
      job.title = `เรนเดอร์สำเร็จ: ${output.project.title}`;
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
      pushJobLog(job, 4, 100, `✅ เรนเดอร์ "${output.project.title}" เสร็จสมบูรณ์!`, 'done');
    } catch (err) {
      job.status = 'error';
      job.finishedAt = new Date().toISOString();
      job.error = err instanceof Error ? err.message : String(err);
      pushJobLog(job, job.stepNumber, job.progress, `❌ ${job.error}`, 'error');
    }
  })();
});

app.post('/api/generate', (req, res) => {
  const settings = loadStudioSettings();
  const {
    mode = 'ai',
    topic,
    targetMinutes = 1,
    format = '16:9',
    voice = settings.defaultVoice,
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

  const job = createJob(
    'fast_render',
    `การ์ตูนเร็ว: ${topic ? topic.trim().slice(0, 42) : 'JSON Script'}`,
    'เริ่มต้นกระบวนการผลิตวิดีโออัตโนมัติ...'
  );
  res.json({ jobId: job.id });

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
            ? resolveEffectiveLlm({ llmProvider, llmApiKey, llmModel, llmBaseUrl })
            : undefined,
        onEvent: (ev) => pushJobLog(job, ev.stepNumber, ev.progress, ev.message, ev.stage),
      });

      job.status = 'done';
      job.finishedAt = new Date().toISOString();
      job.result = {
        slug: output.slug,
        title: output.script.title,
        format: output.script.format,
        videoUrl: `/output/${encodeURIComponent(output.slug)}/final.mp4`,
        thumbnailUrl: `/output/${encodeURIComponent(output.slug)}/thumbnail.png`,
        scriptUrl: `/output/${encodeURIComponent(output.slug)}/episode.json`,
      };
      pushJobLog(job, 4, 100, `✅ สร้างวิดีโอ "${output.script.title}" เสร็จสมบูรณ์!`, 'done');
    } catch (err) {
      job.status = 'error';
      job.finishedAt = new Date().toISOString();
      job.error = err instanceof Error ? err.message : String(err);
      pushJobLog(job, job.stepNumber, job.progress, `❌ ${job.error}`, 'error');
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

app.post('/api/sakuga-burst/generate', async (req, res) => {
  try {
    const {
      filename,
      shotId,
      burstStyle,
      provider = 'auto',
      durationSec = 2.0,
      motionPrompt,
      saveBack = true,
    } = req.body as {
      filename?: string;
      shotId?: string;
      burstStyle?: string;
      provider?: string;
      durationSec?: number;
      motionPrompt?: string;
      saveBack?: boolean;
    };
    if (!filename || !shotId) {
      res.status(400).json({ error: 'filename and shotId are required.' });
      return;
    }
    const safeName = path.basename(filename);
    const absScript = path.join(process.cwd(), 'episodes', safeName);
    if (!fs.existsSync(absScript)) {
      res.status(404).json({ error: `Script not found: episodes/${safeName}` });
      return;
    }
    const project = CinemaProjectSchema.parse(JSON.parse(fs.readFileSync(absScript, 'utf-8')));
    const slug = project.slug || safeName.replace(/\.json$/i, '');
    const shot = project.shots.find((s) => s.shotId === shotId);
    const beat = shot?.visualBeats?.[0];
    if (!shot || !beat) {
      res.status(404).json({ error: `Shot ${shotId} with visualBeats not found.` });
      return;
    }
    const promptText =
      motionPrompt?.trim() ||
      beat.sakugaBurst?.motionPrompt ||
      beat.imagePrompt ||
      'Anime sakuga climax burst with dynamic energy shards and 3D depth parallax';
    const spec = {
      enabled: true,
      provider: provider as 'auto' | 'veo' | 'kling' | 'local_wan' | 'local_sakuga',
      burstStyle: (burstStyle as ReturnType<typeof inferBurstStyleFromPrompt>) || inferBurstStyleFromPrompt(promptText),
      durationSec: Math.max(1.0, Math.min(4.0, Number(durationSec) || 2.0)),
      startRatio: beat.sakugaBurst?.startRatio ?? 0.14,
      crossfadeFrames: beat.sakugaBurst?.crossfadeFrames ?? 5,
      motionPrompt: promptText,
      colorMatch: true,
      cachedClip16x9: beat.sakugaBurst?.cachedClip16x9,
      cachedClip9x16: beat.sakugaBurst?.cachedClip9x16,
      resolvedProvider: beat.sakugaBurst?.resolvedProvider,
    };
    const clips: Record<string, string> = {};
    for (const aspect of ['16:9', '9:16'] as const) {
      const plateRel = aspect === '9:16' ? beat.still9x16 : beat.still16x9;
      if (!plateRel) continue;
      const plateAbs = path.resolve(process.cwd(), 'public', plateRel.replace(/^\/+/, ''));
      if (!fs.existsSync(plateAbs)) continue;
      const depthRel =
        aspect === '9:16'
          ? beat.depthCamera?.depthPackDir9x16 || beat.depthCamera?.depthPackDir
          : beat.depthCamera?.depthPackDir16x9 || beat.depthCamera?.depthPackDir;
      const depthAbs = depthRel
        ? path.resolve(process.cwd(), 'public', depthRel.replace(/^\/+/, ''))
        : undefined;
      const out = await generateSakugaBurstClip({
        slug,
        beatId: beat.beatId,
        aspect,
        startPlateAbsPath: plateAbs,
        depthPackAbsDir: depthAbs && fs.existsSync(depthAbs) ? depthAbs : undefined,
        focalPoint: beat.focalPoint,
        spec,
        fps: project.fps || 24,
      });
      if (out.ok && out.relClipPath) {
        if (aspect === '9:16') spec.cachedClip9x16 = out.relClipPath;
        else spec.cachedClip16x9 = out.relClipPath;
        spec.resolvedProvider = out.provider;
        clips[aspect] = out.relClipPath;
      }
    }
    beat.sakugaBurst = spec;
    if (saveBack) {
      fs.writeFileSync(absScript, JSON.stringify(project, null, 2), 'utf-8');
    }
    res.json({ ok: true, shotId, spec, clips });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : String(err) });
  }
});

app.post('/api/polyglot/dub', async (req, res) => {
  try {
    const {
      filename,
      languages = ['en'],
      render = false,
      buildAudioOnly = false,
      formats = ['9:16', '16:9'],
      shotFilter,
      forceTranscreate = false,
    } = req.body as {
      filename?: string;
      languages?: string[];
      render?: boolean;
      buildAudioOnly?: boolean;
      formats?: VideoFormat[];
      shotFilter?: string[];
      forceTranscreate?: boolean;
    };
    if (!filename) {
      res.status(400).json({ error: 'filename is required.' });
      return;
    }
    const safeName = path.basename(filename);
    const absScript = path.join(process.cwd(), 'episodes', safeName);
    if (!fs.existsSync(absScript)) {
      res.status(404).json({ error: `Script not found: episodes/${safeName}` });
      return;
    }
    const validLangs: SupportedDubLanguage[] = (Array.isArray(languages) ? languages : ['en'])
      .map((l) => String(l).toLowerCase())
      .filter(isSupportedDubLanguage);
    if (validLangs.length === 0) {
      res.status(400).json({ error: `Supported languages: ${SUPPORTED_DUB_LANGUAGE_CODES.join(', ')}` });
      return;
    }
    const results = await dubCinemaEpisode({
      scriptPath: absScript,
      languages: validLangs,
      render: Boolean(render),
      buildAudioOnly: Boolean(buildAudioOnly),
      formats,
      shotFilter,
      forceTranscreate: Boolean(forceTranscreate),
    });
    res.json({
      ok: true,
      results: results.map((r) => ({
        language: r.language,
        slug: r.slug,
        scriptPath: r.scriptPath,
        uploadPackPath: r.uploadPackPath,
        title: r.project.title,
        outputs: r.render?.outputs,
      })),
    });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : String(err) });
  }
});

app.listen(PORT, () => {
  console.log(`\n⚡ SakugaForge Studio Command Center is running!`);
  console.log(`👉 Open in browser: http://localhost:${PORT}\n`);
});
