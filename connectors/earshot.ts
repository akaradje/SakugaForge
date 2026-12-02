import { execFile } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

export interface EarshotSoundJob {
  id: string;
  /** Descriptive English sound request for Leonxlnx/earshot (e.g. "rain on office window ambience loop") */
  want: string;
  /** Optional explicit catalogue sound id (e.g. "rain/window", "keyboard/mechanical") */
  sound?: string;
  /** Target duration in seconds (used for ambiences, loops, whooshes, counted foley) */
  dur?: number;
  /** True for seamless looping ambience beds */
  loop?: boolean;
  /** Optional repeat count for rhythmic actions (e.g. 3 footsteps, 2 knocks) */
  events?: number;
  /** Target loudness in LUFS */
  lufs?: number;
  /** Deterministic variation seed */
  seed?: number;
}

export interface EarshotRenderedSound {
  id: string;
  ok: boolean;
  file?: string;
  cached: boolean;
  soundId?: string;
  durSec?: number;
  peakSec?: number;
  onsetSec?: number;
  lufsMax?: number;
  auditOk?: boolean;
  warnings?: string[];
  error?: string;
}

export interface EarshotBatchResponse {
  available: boolean;
  generatedCount: number;
  cachedCount: number;
  results: Map<string, EarshotRenderedSound>;
  error?: string;
}

interface CacheEntry {
  file: string;
  soundId: string;
  durSec: number;
  peakSec: number;
  onsetSec: number;
  lufsMax: number;
  auditOk: boolean;
}

function getCacheDir(): string {
  const dir = path.resolve(process.cwd(), 'public', 'assets', 'earshot_cache');
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

function computeJobKey(job: EarshotSoundJob): string {
  return crypto
    .createHash('sha256')
    .update(
      JSON.stringify({
        v: 'earshot-v1',
        want: job.want.trim().toLowerCase(),
        sound: job.sound || null,
        dur: job.dur ? Number(job.dur.toFixed(2)) : null,
        loop: job.loop ?? null,
        events: job.events ?? null,
        lufs: job.lufs ?? null,
        seed: job.seed ?? 0,
      })
    )
    .digest('hex')
    .slice(0, 16);
}

function safeSlug(text: string): string {
  return (
    text
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '')
      .slice(0, 32) || 'sfx'
  );
}

/**
 * Leonxlnx/earshot Bridge for AutoCartoon v4
 * - Batches ALL uncached foley, ambience, stinger & score requests into ONE Python worker call
 *   (avoiding per-sound cold starts while preserving full physical-synthesis quality on CPU!)
 * - Content-hashes every sound under `public/assets/earshot_cache/` for instant 0ms reuse
 * - Gracefully degrades without crashing if `earshot` is not installed on a machine
 */
export async function synthesizeEarshotBatch(
  jobs: EarshotSoundJob[],
  options?: { onProgress?: (msg: string) => void }
): Promise<EarshotBatchResponse> {
  const results = new Map<string, EarshotRenderedSound>();
  if (!jobs.length) {
    return { available: true, generatedCount: 0, cachedCount: 0, results };
  }

  const cacheDir = getCacheDir();
  const indexPath = path.join(cacheDir, '_index.json');
  const cacheIndex: Record<string, CacheEntry> = fs.existsSync(indexPath)
    ? (() => {
        try {
          return JSON.parse(fs.readFileSync(indexPath, 'utf-8'));
        } catch {
          return {};
        }
      })()
    : {};

  // Deduplicate identical requests within the same batch
  const pendingByKey = new Map<
    string,
    { key: string; job: EarshotSoundJob; outPath: string; ids: string[] }
  >();
  let cachedCount = 0;

  for (const job of jobs) {
    const key = computeJobKey(job);
    const cached = cacheIndex[key];
    if (cached && cached.file && fs.existsSync(cached.file) && fs.statSync(cached.file).size > 256) {
      cachedCount++;
      results.set(job.id, {
        id: job.id,
        ok: true,
        file: cached.file,
        cached: true,
        soundId: cached.soundId,
        durSec: cached.durSec,
        peakSec: cached.peakSec,
        onsetSec: cached.onsetSec,
        lufsMax: cached.lufsMax,
        auditOk: cached.auditOk,
      });
      continue;
    }

    const existingPending = pendingByKey.get(key);
    if (existingPending) {
      existingPending.ids.push(job.id);
    } else {
      const fileName = `${safeSlug(job.want)}_${key}.wav`;
      pendingByKey.set(key, {
        key,
        job,
        outPath: path.join(cacheDir, fileName),
        ids: [job.id],
      });
    }
  }

  const pendingList = Array.from(pendingByKey.values());
  if (pendingList.length === 0) {
    options?.onProgress?.(
      `Earshot Foley/Ambience Cache Hit 100% (${cachedCount} เสียงพร้อมใช้ทันที!)`
    );
    return { available: true, generatedCount: 0, cachedCount, results };
  }

  options?.onProgress?.(
    `Earshot Sound Engine: กำลังสังเคราะห์เสียง Foley & Ambience ใหม่ ${pendingList.length} เสียง (แคช ${cachedCount} เสียง)...`
  );

  const workerScript = path.resolve(process.cwd(), 'scripts', 'earshot_worker.py');
  const tempSpecPath = path.join(cacheDir, `_batch_${Date.now()}.json`);
  const specPayload = {
    jobs: pendingList.map((item) => ({
      id: item.key,
      want: item.job.want,
      sound: item.job.sound,
      out: item.outPath,
      dur: item.job.dur,
      loop: item.job.loop,
      events: item.job.events,
      lufs: item.job.lufs,
      seed: item.job.seed ?? 0,
      sr: 48000,
    })),
  };

  fs.writeFileSync(tempSpecPath, JSON.stringify(specPayload, null, 2), 'utf-8');

  let generatedCount = 0;
  try {
    const pythonCmd = process.env.PYTHON_BIN || 'python';
    const { stdout } = await execFileAsync(pythonCmd, [workerScript, '--spec', tempSpecPath], {
      cwd: process.cwd(),
      maxBuffer: 25 * 1024 * 1024,
      timeout: 180_000,
    });

    const parsed = JSON.parse(stdout.trim()) as {
      available: boolean;
      error?: string;
      results: Array<{
        id: string;
        ok: boolean;
        file?: string;
        soundId?: string;
        durSec?: number;
        peakSec?: number;
        onsetSec?: number;
        lufsMax?: number;
        auditOk?: boolean;
        warnings?: string[];
        error?: string;
      }>;
    };

    if (!parsed.available) {
      return {
        available: false,
        generatedCount: 0,
        cachedCount,
        results,
        error: parsed.error,
      };
    }

    const byKey = new Map(parsed.results.map((r) => [r.id, r]));
    for (const item of pendingList) {
      const r = byKey.get(item.key);
      if (r && r.ok && r.file && fs.existsSync(r.file)) {
        generatedCount++;
        cacheIndex[item.key] = {
          file: r.file,
          soundId: r.soundId || 'custom',
          durSec: r.durSec || 0,
          peakSec: r.peakSec || 0,
          onsetSec: r.onsetSec || 0,
          lufsMax: r.lufsMax || -14,
          auditOk: r.auditOk ?? true,
        };
        for (const origId of item.ids) {
          results.set(origId, {
            id: origId,
            ok: true,
            file: r.file,
            cached: false,
            soundId: r.soundId,
            durSec: r.durSec,
            peakSec: r.peakSec,
            onsetSec: r.onsetSec,
            lufsMax: r.lufsMax,
            auditOk: r.auditOk,
            warnings: r.warnings,
          });
        }
      } else {
        for (const origId of item.ids) {
          results.set(origId, {
            id: origId,
            ok: false,
            cached: false,
            error: r?.error || 'Earshot failed to render sound',
          });
        }
      }
    }

    fs.writeFileSync(indexPath, JSON.stringify(cacheIndex, null, 2), 'utf-8');
    return { available: true, generatedCount, cachedCount, results };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    return {
      available: false,
      generatedCount,
      cachedCount,
      results,
      error: msg,
    };
  } finally {
    try {
      if (fs.existsSync(tempSpecPath)) fs.unlinkSync(tempSpecPath);
    } catch {
      // ignore temp cleanup errors
    }
  }
}

/**
 * Runs model-free Earshot acoustic audit (`earshot measure`) on a rendered episode audio master.
 */
export async function measureMasterAudioWithEarshot(
  audioPath: string
): Promise<{ ok: boolean; measurement?: Record<string, unknown>; error?: string }> {
  try {
    const workerScript = path.resolve(process.cwd(), 'scripts', 'earshot_worker.py');
    const pythonCmd = process.env.PYTHON_BIN || 'python';
    const { stdout } = await execFileAsync(pythonCmd, [workerScript, '--measure', audioPath], {
      cwd: process.cwd(),
      maxBuffer: 10 * 1024 * 1024,
      timeout: 60_000,
    });
    return JSON.parse(stdout.trim());
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) };
  }
}
