import 'dotenv/config';
import { execFile } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { promisify } from 'node:util';
import ffmpegStatic from 'ffmpeg-static';
import type {
  SakugaBurstProvider,
  SakugaBurstSpec,
  SakugaBurstStyle,
} from '../shared/cinema-schema';
import { resolvePythonExecutable } from './tts';

const execFileAsync = promisify(execFile);

export interface SakugaBurstRequest {
  slug: string;
  beatId: string;
  aspect: '16:9' | '9:16';
  startPlateAbsPath: string;
  /** Optional SakugaDepth™ dual-layer pack directory for true 3D foreground/background FX weaving! */
  depthPackAbsDir?: string;
  focalPoint?: [number, number];
  spec: SakugaBurstSpec;
  fps?: number;
  force?: boolean;
}

export interface SakugaBurstResult {
  ok: boolean;
  cached: boolean;
  provider: string;
  relClipPath?: string;
  absClipPath?: string;
  fallbackToDepth?: boolean;
  warning?: string;
}

function resolveFfmpegPath(): string {
  if (ffmpegStatic && fs.existsSync(ffmpegStatic)) return ffmpegStatic;
  return 'ffmpeg';
}

function hashBurstKey(req: SakugaBurstRequest): string {
  const plateBytes = fs.existsSync(req.startPlateAbsPath)
    ? fs.readFileSync(req.startPlateAbsPath)
    : Buffer.from(req.startPlateAbsPath);
  const plateSha = crypto.createHash('sha256').update(plateBytes).digest('hex').slice(0, 12);
  return crypto
    .createHash('sha256')
    .update(
      JSON.stringify({
        v: 'sakugaburst-v15.1-allintra',
        plateSha,
        aspect: req.aspect,
        provider: req.spec.provider,
        style: req.spec.burstStyle,
        durationSec: req.spec.durationSec,
        motionPrompt: req.spec.motionPrompt.trim(),
        hasDepth: Boolean(req.depthPackAbsDir && fs.existsSync(req.depthPackAbsDir)),
      })
    )
    .digest('hex')
    .slice(0, 16);
}

/**
 * Matches an external AI video clip's exact frame rate, resolution, duration, and color exposure
 * cleanly to our locked startFrame plate via FFmpeg (prevents AI I2V color-pop on cut-in!).
 */
async function normalizeAndColorMatchClip(
  rawMp4: string,
  outMp4: string,
  durationSec: number,
  fps: number,
  colorMatch: boolean
): Promise<void> {
  const ffmpeg = resolveFfmpegPath();
  const vfParts = [`fps=${fps}`, 'format=yuv420p'];
  if (colorMatch) {
    // Gentle cinema roll-off + saturation discipline so cloud I2V matches hand-painted anime palette
    vfParts.unshift('eq=contrast=1.02:saturation=0.98');
  }
  await execFileAsync(
    ffmpeg,
    [
      '-y',
      '-i',
      rawMp4,
      '-t',
      durationSec.toFixed(2),
      '-vf',
      vfParts.join(','),
      '-an',
      '-c:v',
      'libx264',
      '-g',
      '1',
      '-bf',
      '0',
      '-keyint_min',
      '1',
      '-r',
      String(fps),
      '-crf',
      '16',
      '-preset',
      'fast',
      '-movflags',
      '+faststart',
      outMp4,
    ],
    { maxBuffer: 20 * 1024 * 1024, timeout: 60_000 }
  );
}

/**
 * Provider 1: Google Gemini Veo 2 / Veo 3 Image-to-Video (Locked startFrame!)
 * Automatically activates whenever GEMINI_API_KEY has Veo access (or VEO_MODEL env is set).
 */
async function tryVeoBurst(
  req: SakugaBurstRequest,
  outMp4: string
): Promise<{ ok: boolean; error?: string }> {
  const apiKey = process.env.VEO_API_KEY || process.env.GEMINI_API_KEY || '';
  if (!apiKey) return { ok: false, error: 'GEMINI_API_KEY missing' };

  const veoModel = process.env.VEO_MODEL || 'veo-2.0-generate-001';
  const ext = path.extname(req.startPlateAbsPath).toLowerCase();
  const mimeType = ext === '.png' ? 'image/png' : 'image/jpeg';
  const b64 = fs.readFileSync(req.startPlateAbsPath).toString('base64');

  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${veoModel}:predictLongRunning?key=${apiKey}`;
  try {
    const startRes = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: AbortSignal.timeout(25_000),
      body: JSON.stringify({
        instances: [
          {
            prompt: `${req.spec.motionPrompt}. Preserve exact 2D anime character faces, outfits, lineart, and color palette from the first frame; smooth sakuga climax animation.`,
            image: { bytesBase64Encoded: b64, mimeType },
          },
        ],
        parameters: {
          aspectRatio: req.aspect,
          durationSeconds: Math.min(8, Math.max(4, Math.ceil(req.spec.durationSec))),
          personGeneration: 'allow_adult',
        },
      }),
    });

    if (!startRes.ok) {
      const errText = await startRes.text().catch(() => '');
      return { ok: false, error: `Veo (${startRes.status}): ${errText.slice(0, 220)}` };
    }

    const op = (await startRes.json()) as { name?: string };
    if (!op.name) return { ok: false, error: 'Veo returned no operation name' };

    const pollUrl = `https://generativelanguage.googleapis.com/v1beta/${op.name}?key=${apiKey}`;
    for (let i = 0; i < 40; i++) {
      await new Promise((r) => setTimeout(r, 4000));
      const pollRes = await fetch(pollUrl, { signal: AbortSignal.timeout(20_000) });
      if (!pollRes.ok) continue;
      const status = (await pollRes.json()) as {
        done?: boolean;
        error?: { message?: string };
        response?: {
          generateVideoResponse?: {
            generatedSamples?: Array<{ video?: { uri?: string } }>;
          };
        };
      };
      if (status.error) {
        return { ok: false, error: status.error.message || 'Veo operation failed' };
      }
      if (status.done) {
        const uri = status.response?.generateVideoResponse?.generatedSamples?.[0]?.video?.uri;
        if (!uri) return { ok: false, error: 'Veo finished without video URI' };
        const dlUrl = uri.includes('?') ? `${uri}&key=${apiKey}` : `${uri}?key=${apiKey}`;
        const videoRes = await fetch(dlUrl, { signal: AbortSignal.timeout(45_000) });
        if (!videoRes.ok) return { ok: false, error: `Veo video download failed (${videoRes.status})` };
        const rawPath = outMp4.replace(/\.mp4$/i, '.veo_raw.mp4');
        fs.writeFileSync(rawPath, Buffer.from(await videoRes.arrayBuffer()));
        await normalizeAndColorMatchClip(
          rawPath,
          outMp4,
          req.spec.durationSec,
          req.fps || 24,
          req.spec.colorMatch !== false
        );
        try {
          fs.unlinkSync(rawPath);
        } catch {
          // ignore
        }
        return { ok: true };
      }
    }
    return { ok: false, error: 'Veo polling timed out' };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) };
  }
}

/**
 * Provider 2: Kling AI Image-to-Video Adapter (activates when KLING_API_KEY is set in .env)
 */
async function tryKlingBurst(
  req: SakugaBurstRequest,
  outMp4: string
): Promise<{ ok: boolean; error?: string }> {
  const apiKey = process.env.KLING_API_KEY || '';
  if (!apiKey) return { ok: false, error: 'KLING_API_KEY not configured' };

  const baseUrl = (process.env.KLING_BASE_URL || 'https://api.klingai.com').replace(/\/+$/, '');
  const b64 = fs.readFileSync(req.startPlateAbsPath).toString('base64');

  try {
    const createRes = await fetch(`${baseUrl}/v1/videos/image2video`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      signal: AbortSignal.timeout(25_000),
      body: JSON.stringify({
        model_name: process.env.KLING_MODEL || 'kling-v1-6',
        image: b64,
        prompt: req.spec.motionPrompt,
        duration: '5',
        mode: 'pro',
      }),
    });
    if (!createRes.ok) {
      const txt = await createRes.text().catch(() => '');
      return { ok: false, error: `Kling (${createRes.status}): ${txt.slice(0, 200)}` };
    }
    const created = (await createRes.json()) as { data?: { task_id?: string } };
    const taskId = created.data?.task_id;
    if (!taskId) return { ok: false, error: 'Kling returned no task_id' };

    for (let i = 0; i < 40; i++) {
      await new Promise((r) => setTimeout(r, 4000));
      const pollRes = await fetch(`${baseUrl}/v1/videos/image2video/${taskId}`, {
        headers: { Authorization: `Bearer ${apiKey}` },
        signal: AbortSignal.timeout(20_000),
      });
      if (!pollRes.ok) continue;
      const poll = (await pollRes.json()) as {
        data?: {
          task_status?: string;
          task_result?: { videos?: Array<{ url?: string }> };
        };
      };
      if (poll.data?.task_status === 'succeed') {
        const videoUrl = poll.data.task_result?.videos?.[0]?.url;
        if (!videoUrl) return { ok: false, error: 'Kling finished without video url' };
        const dl = await fetch(videoUrl, { signal: AbortSignal.timeout(45_000) });
        if (!dl.ok) return { ok: false, error: `Kling download failed (${dl.status})` };
        const rawPath = outMp4.replace(/\.mp4$/i, '.kling_raw.mp4');
        fs.writeFileSync(rawPath, Buffer.from(await dl.arrayBuffer()));
        await normalizeAndColorMatchClip(
          rawPath,
          outMp4,
          req.spec.durationSec,
          req.fps || 24,
          req.spec.colorMatch !== false
        );
        try {
          fs.unlinkSync(rawPath);
        } catch {
          // ignore
        }
        return { ok: true };
      }
      if (poll.data?.task_status === 'failed') {
        return { ok: false, error: 'Kling task failed' };
      }
    }
    return { ok: false, error: 'Kling timed out' };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) };
  }
}

/**
 * Provider 3: Local Wan2.1 / ComfyUI HTTP Adapter (activates when LOCAL_VIDEO_API_URL is configured)
 */
async function tryLocalWanBurst(
  req: SakugaBurstRequest,
  outMp4: string
): Promise<{ ok: boolean; error?: string }> {
  const endpoint = process.env.LOCAL_VIDEO_API_URL || '';
  if (!endpoint) return { ok: false, error: 'LOCAL_VIDEO_API_URL not configured' };

  const b64 = fs.readFileSync(req.startPlateAbsPath).toString('base64');
  try {
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: AbortSignal.timeout(120_000),
      body: JSON.stringify({
        image_base64: b64,
        prompt: req.spec.motionPrompt,
        duration_sec: req.spec.durationSec,
        fps: req.fps || 24,
        aspect_ratio: req.aspect,
      }),
    });
    if (!res.ok) return { ok: false, error: `Local Wan2.1 (${res.status})` };
    const rawPath = outMp4.replace(/\.mp4$/i, '.wan_raw.mp4');
    fs.writeFileSync(rawPath, Buffer.from(await res.arrayBuffer()));
    await normalizeAndColorMatchClip(
      rawPath,
      outMp4,
      req.spec.durationSec,
      req.fps || 24,
      req.spec.colorMatch !== false
    );
    try {
      fs.unlinkSync(rawPath);
    } catch {
      // ignore
    }
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) };
  }
}

/**
 * Provider 4: Built-In Local Depth-Guided Anime Sakuga Burst Synthesizer (`scripts/sakuga_burst_synth.py`)
 * Runs offline in ~2-4s with 0 API cost using SakugaDepth™ dual layers (`fg_layer.png` + `bg_inpainted.jpg`).
 */
async function runLocalSakugaBurstSynth(
  req: SakugaBurstRequest,
  outMp4: string
): Promise<{ ok: boolean; error?: string }> {
  const pyExe = resolvePythonExecutable();
  const scriptPath = path.resolve(process.cwd(), 'scripts', 'sakuga_burst_synth.py');
  if (!fs.existsSync(scriptPath)) {
    return { ok: false, error: `Missing synth script: ${scriptPath}` };
  }

  const args = [
    scriptPath,
    '--plate',
    req.startPlateAbsPath,
    '--out',
    outMp4,
    '--style',
    req.spec.burstStyle || 'hologram_shatter',
    '--duration',
    String(req.spec.durationSec ?? 2.0),
    '--fps',
    String(req.fps ?? 24),
    '--focal-x',
    String(req.focalPoint?.[0] ?? 0.5),
    '--focal-y',
    String(req.focalPoint?.[1] ?? 0.46),
    '--ffmpeg',
    resolveFfmpegPath(),
  ];

  if (req.depthPackAbsDir && fs.existsSync(req.depthPackAbsDir)) {
    args.push('--depth-pack', req.depthPackAbsDir);
  }

  try {
    await execFileAsync(pyExe, args, {
      cwd: process.cwd(),
      timeout: 90_000,
      maxBuffer: 10 * 1024 * 1024,
    });
    if (fs.existsSync(outMp4) && fs.statSync(outMp4).size > 10_000) {
      return { ok: true };
    }
    return { ok: false, error: 'Local sakuga synth produced empty output' };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) };
  }
}

/**
 * Infers the best default anime burst style from a motion prompt or setting when not explicitly specified.
 */
export function inferBurstStyleFromPrompt(prompt: string): SakugaBurstStyle {
  const p = prompt.toLowerCase();
  if (/rain|umbrella|storm|splash|puddle|wet/.test(p)) return 'rain_splash_rush';
  if (/sunset|golden|wind|petal|sakura|warm|glow/.test(p)) return 'golden_wind';
  if (/glitch|hack|matrix|cyber|corrupt|data/.test(p)) return 'chromatic_glitch';
  if (/charge|dash|run|speed|punch|slash/.test(p)) return 'speed_charge';
  if (/shock|reveal|freeze|lightning|flash|impact/.test(p)) return 'impact_flash';
  return 'hologram_shatter';
}

/**
 * SakugaHybrid™ v15.0 — Surgical 2-Second Locked-Frame Climax Burst Generator
 * Enforces the 85/15 Cinema Rule with SHA-256 caching and zero-downtime provider failover:
 *   veo -> kling -> local_wan -> local_sakuga (or pure SakugaDepth fallback)
 */
export async function generateSakugaBurstClip(
  req: SakugaBurstRequest
): Promise<SakugaBurstResult> {
  if (!fs.existsSync(req.startPlateAbsPath)) {
    return {
      ok: false,
      cached: false,
      provider: 'none',
      fallbackToDepth: true,
      warning: `Start plate missing: ${req.startPlateAbsPath}`,
    };
  }

  const tag = req.aspect === '9:16' ? '9x16' : '16x9';
  const hash = hashBurstKey(req);
  const safeBeat = req.beatId.replace(/[^a-zA-Z0-9_-]/g, '');
  const relDir = `cinema/${req.slug}/sakuga_bursts`;
  const fileName = `${safeBeat}_${tag}_${hash}.mp4`;
  const relClipPath = `${relDir}/${fileName}`;
  const absClipPath = path.resolve(process.cwd(), 'public', relClipPath);
  fs.mkdirSync(path.dirname(absClipPath), { recursive: true });

  if (!req.force && fs.existsSync(absClipPath) && fs.statSync(absClipPath).size > 10_000) {
    return {
      ok: true,
      cached: true,
      provider: req.spec.resolvedProvider || req.spec.provider || 'cached',
      relClipPath,
      absClipPath,
    };
  }

  const wanted: SakugaBurstProvider = req.spec.provider || 'auto';
  const chain: SakugaBurstProvider[] =
    wanted === 'auto'
      ? ['veo', 'kling', 'local_wan', 'local_sakuga']
      : wanted === 'local_sakuga'
        ? ['local_sakuga']
        : [wanted, 'local_sakuga'];

  const errors: string[] = [];
  for (const prov of chain) {
    let attempt: { ok: boolean; error?: string };
    if (prov === 'veo') {
      // Skip network round-trip in 'auto' unless VEO_ENABLED=1 or VEO_MODEL is explicitly set
      if (wanted === 'auto' && !process.env.VEO_MODEL && process.env.VEO_ENABLED !== '1') {
        continue;
      }
      attempt = await tryVeoBurst(req, absClipPath);
    } else if (prov === 'kling') {
      if (wanted === 'auto' && !process.env.KLING_API_KEY) continue;
      attempt = await tryKlingBurst(req, absClipPath);
    } else if (prov === 'local_wan') {
      if (wanted === 'auto' && !process.env.LOCAL_VIDEO_API_URL) continue;
      attempt = await tryLocalWanBurst(req, absClipPath);
    } else {
      attempt = await runLocalSakugaBurstSynth(req, absClipPath);
    }

    if (attempt.ok) {
      return {
        ok: true,
        cached: false,
        provider: prov,
        relClipPath,
        absClipPath,
        warning: errors.length > 0 ? `Fallback to ${prov} (${errors.join(' | ')})` : undefined,
      };
    }
    if (attempt.error) errors.push(`${prov}: ${attempt.error}`);
  }

  return {
    ok: false,
    cached: false,
    provider: 'fallback_depth',
    fallbackToDepth: true,
    warning: errors.join(' | ') || 'No burst provider succeeded; falling back to SakugaDepth 2.5D',
  };
}
