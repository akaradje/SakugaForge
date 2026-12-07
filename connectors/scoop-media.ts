import { execFileSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { CinemaProject, CinemaShot, ScoopCue } from '../shared/cinema-schema';
import type { CaptionChunk } from '../shared/schema';

export interface ScoopHydrationOptions {
  slug: string;
  onProgress?: (msg: string) => void;
}

export interface ScoopHydrationResult {
  project: CinemaProject;
  totalCues: number;
  fetchedPhotos: number;
  cachedPhotos: number;
  wordSyncedCount: number;
}

interface FetchScriptResultItem {
  id: string;
  query: string;
  ok: boolean;
  cached?: boolean;
  imagePath?: string;
  faceFocalPoint?: [number, number];
  wikiTitle?: string;
  bioRole?: string;
  sourceCredit?: string;
  error?: string;
}

function makeEntityId(shotId: string, cueId: string, suffix: string, query: string): string {
  const clean = query
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 28);
  const hash = crypto.createHash('sha1').update(query.toLowerCase().trim()).digest('hex').slice(0, 6);
  return clean ? `${clean}_${hash}` : `${shotId}_${cueId}_${suffix}_${hash}`;
}

function normalizeMatch(s: string): string {
  return s.toLowerCase().replace(/\s+/g, '');
}

/**
 * Resolves exact shot-relative normalized start ratio [0.04..0.86] when a triggerWord
 * is spoken inside `shot.captions9x16` or `shot.captions` (with subtle -0.18s visual lead).
 */
export function resolveSpokenWordRatio(
  shot: CinemaShot,
  triggerWord: string,
  fps = 24
): number | null {
  const needle = normalizeMatch(triggerWord);
  if (!needle) return null;

  const shotDurSec =
    shot.durationInFrames && shot.durationInFrames > 0
      ? shot.durationInFrames / fps
      : (shot.voiceOffsetSec ?? shot.performance.prePauseSec ?? 0.2) +
        (shot.audioDurationSec ?? 6) +
        (shot.performance.postHoldSec ?? 0.2);

  if (shotDurSec <= 0.5) return null;

  const lists: CaptionChunk[][] = [];
  if (shot.captions9x16 && shot.captions9x16.length > 0) lists.push(shot.captions9x16);
  if (shot.captions && shot.captions.length > 0) lists.push(shot.captions);

  for (const chunks of lists) {
    // Pass 1: exact word-level stream match across chunk.words
    const flatWords: Array<{ norm: string; startSec: number; endSec: number }> = [];
    for (const ch of chunks) {
      if (ch.words && ch.words.length > 0) {
        for (const w of ch.words) {
          const nw = normalizeMatch(w.text);
          if (nw) flatWords.push({ norm: nw, startSec: w.startSec, endSec: w.endSec });
        }
      } else {
        const nc = normalizeMatch(ch.text);
        if (nc) flatWords.push({ norm: nc, startSec: ch.startSec, endSec: ch.endSec });
      }
    }

    if (flatWords.length > 0) {
      let concat = '';
      const spans: Array<{ startIdx: number; endIdx: number; startSec: number; endSec: number }> = [];
      for (const fw of flatWords) {
        const startIdx = concat.length;
        concat += fw.norm;
        spans.push({ startIdx, endIdx: concat.length, startSec: fw.startSec, endSec: fw.endSec });
      }

      const hit = concat.indexOf(needle);
      if (hit >= 0) {
        const matchedSpan = spans.find((sp) => hit >= sp.startIdx && hit < sp.endIdx);
        if (matchedSpan) {
          const localFrac =
            matchedSpan.endIdx > matchedSpan.startIdx
              ? (hit - matchedSpan.startIdx) / (matchedSpan.endIdx - matchedSpan.startIdx)
              : 0;
          const exactSec =
            matchedSpan.startSec + localFrac * Math.max(0, matchedSpan.endSec - matchedSpan.startSec);
          // 0.18s broadcast anticipation lead so the real photo lands right on the spoken syllable
          const leadSec = Math.max(0.08, exactSec - 0.18);
          return Number(Math.max(0.02, Math.min(0.86, leadSec / shotDurSec)).toFixed(4));
        }
      }
    }
  }

  return null;
}

/**
 * SakugaScoop™ v16.0 — Automatically hydrates real verified photographs via Wikipedia/Wikimedia Commons
 * (with OpenCV face-centered focal points) AND locks cue entrance timing to exact spoken words!
 */
export async function hydrateAndSyncScoopCues(
  project: CinemaProject,
  options: ScoopHydrationOptions
): Promise<ScoopHydrationResult> {
  const publicDir = path.resolve(process.cwd(), 'public');
  const scriptPath = path.resolve(process.cwd(), 'scripts', 'fetch_news_media.py');
  const fps = project.fps || 24;

  // Deep clone shots cleanly so we never mutate caller reference unexpectedly
  const cloned: CinemaProject = JSON.parse(JSON.stringify(project));

  const batchJobs: Array<{
    id: string;
    query: string;
    targets: Array<{ shotIdx: number; cueIdx: number; slot: 'primary' | 'secondary' }>;
  }> = [];
  const jobByQuery = new Map<string, (typeof batchJobs)[number]>();

  let totalCues = 0;
  let cachedPhotos = 0;

  cloned.shots.forEach((shot, shotIdx) => {
    const cues = shot.dramaStage?.scoopCues;
    if (!cues || cues.length === 0) return;

    cues.forEach((cue, cueIdx) => {
      totalCues += 1;

      const checkSlot = (slot: 'primary' | 'secondary') => {
        const relPath = slot === 'primary' ? cue.imagePath : cue.secondaryImagePath;
        const query = slot === 'primary' ? cue.entityQuery : cue.secondaryEntityQuery;

        if (relPath && relPath.trim()) {
          const abs = path.join(publicDir, relPath.replace(/^\/+/, ''));
          if (fs.existsSync(abs)) {
            cachedPhotos += 1;
            return;
          }
        }
        if (!query || !query.trim()) return;

        const key = query.trim().toLowerCase();
        const existing = jobByQuery.get(key);
        if (existing) {
          existing.targets.push({ shotIdx, cueIdx, slot });
        } else {
          const job = {
            id: makeEntityId(shot.shotId, cue.cueId, slot, query),
            query: query.trim(),
            targets: [{ shotIdx, cueIdx, slot }],
          };
          jobByQuery.set(key, job);
          batchJobs.push(job);
        }
      };

      checkSlot('primary');
      checkSlot('secondary');
    });
  });

  if (totalCues === 0) {
    return {
      project: cloned,
      totalCues: 0,
      fetchedPhotos: 0,
      cachedPhotos: 0,
      wordSyncedCount: 0,
    };
  }

  let fetchedPhotos = 0;

  if (batchJobs.length > 0 && fs.existsSync(scriptPath)) {
    options.onProgress?.(
      `SakugaScoop™: กำลังดึงภาพข่าวจริงและตรวจจุดโฟกัสใบหน้า (${batchJobs.length} รายการจาก Wikipedia/Wikimedia)...`
    );

    const tmpBatchPath = path.join(os.tmpdir(), `sakugascoop_${options.slug}_${Date.now()}.json`);
    try {
      fs.writeFileSync(
        tmpBatchPath,
        JSON.stringify(
          batchJobs.map((j) => ({ id: j.id, query: j.query })),
          null,
          2
        ),
        'utf-8'
      );

      const pyExe = process.env.PYTHON_BIN || 'python';
      const stdout = execFileSync(
        pyExe,
        [scriptPath, '--slug', options.slug, '--batch', tmpBatchPath],
        {
          encoding: 'utf-8',
          timeout: 120_000,
          maxBuffer: 8 * 1024 * 1024,
        }
      );

      // Parse final JSON object line from stdout
      const lines = stdout.trim().split(/\r?\n/);
      const lastJsonLine = [...lines].reverse().find((l) => l.trim().startsWith('{'));
      if (lastJsonLine) {
        const parsed = JSON.parse(lastJsonLine) as { results?: FetchScriptResultItem[] };
        const byId = new Map<string, FetchScriptResultItem>();
        for (const r of parsed.results || []) byId.set(r.id, r);

        for (const job of batchJobs) {
          const res = byId.get(job.id);
          if (!res || !res.ok || !res.imagePath) continue;
          if (res.cached) cachedPhotos += 1;
          else fetchedPhotos += 1;

          for (const tgt of job.targets) {
            const cue: ScoopCue | undefined =
              cloned.shots[tgt.shotIdx]?.dramaStage?.scoopCues?.[tgt.cueIdx];
            if (!cue) continue;

            if (tgt.slot === 'primary') {
              cue.imagePath = res.imagePath;
              if (!cue.faceFocalPoint && res.faceFocalPoint) {
                cue.faceFocalPoint = res.faceFocalPoint;
              }
              if (!cue.sourceCredit && res.sourceCredit) {
                cue.sourceCredit = res.sourceCredit;
              }
              if (!cue.eyebrow && res.bioRole) {
                cue.eyebrow = res.bioRole.toUpperCase().slice(0, 46);
              }
            } else {
              cue.secondaryImagePath = res.imagePath;
              if (!cue.secondaryFaceFocalPoint && res.faceFocalPoint) {
                cue.secondaryFaceFocalPoint = res.faceFocalPoint;
              }
            }
          }
        }
      }
    } catch (err) {
      console.warn('[SakugaScoop] Photo fetch warning (continuing gracefully):', err);
    } finally {
      try {
        if (fs.existsSync(tmpBatchPath)) fs.unlinkSync(tmpBatchPath);
      } catch {
        // ignore
      }
    }
  }

  // Pass 2: Lock cue entrance timestamps directly onto exact spoken triggerWords + prevent cue collisions!
  let wordSyncedCount = 0;

  for (const shot of cloned.shots) {
    const cues = shot.dramaStage?.scoopCues;
    if (!cues || cues.length === 0) continue;

    for (const cue of cues) {
      if (cue.triggerWord && cue.triggerWord.trim()) {
        const resolved = resolveSpokenWordRatio(shot, cue.triggerWord, fps);
        if (resolved !== null) {
          const prevSpan = Math.max(0.22, (cue.endRatio ?? 0.96) - (cue.atRatio ?? 0.1));
          cue.atRatio = resolved;
          cue.endRatio = Math.min(0.99, Math.max(resolved + 0.18, resolved + prevSpan));
          wordSyncedCount += 1;
        }
      }
    }

    // Sort cues chronologically and cleanly hand off consecutive cues without overlap
    cues.sort((a, b) => (a.atRatio ?? 0) - (b.atRatio ?? 0));
    for (let i = 0; i < cues.length - 1; i++) {
      const cur = cues[i];
      const next = cues[i + 1];
      if ((cur.endRatio ?? 1) > (next.atRatio ?? 1) - 0.01) {
        cur.endRatio = Math.max((cur.atRatio ?? 0) + 0.08, (next.atRatio ?? 1) - 0.01);
      }
    }
  }

  options.onProgress?.(
    `SakugaScoop™ พร้อมแล้ว (${totalCues} คิวข่าว | โหลดภาพจริงใหม่ ${fetchedPhotos} | แคช ${cachedPhotos} | ซิงก์คำพูดเป๊ะ ${wordSyncedCount} จุด)`
  );

  return {
    project: cloned,
    totalCues,
    fetchedPhotos,
    cachedPhotos,
    wordSyncedCount,
  };
}
