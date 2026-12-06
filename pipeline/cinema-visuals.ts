import { execFile } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';
import {
  generateCinemaPlate,
  type CinemaAspectRatio,
  type CinemaImageSize,
} from '../connectors/image-gen';
import {
  generateSakugaBurstClip,
  inferBurstStyleFromPrompt,
} from '../connectors/sakuga-burst';
import { resolvePythonExecutable } from '../connectors/tts';
import type { CinemaProject, CinemaVisualBeat } from '../shared/cinema-schema';
import type { VideoFormat } from '../shared/schema';
import { DEFAULT_SETTING_PLATE_PROMPTS } from './audience-intelligence';

const execFileAsync = promisify(execFile);

export interface HydrateVisualsOptions {
  slug: string;
  formats: VideoFormat[];
  /** Set false to skip API calls and only bind existing local plates */
  allowImageGen?: boolean;
  onProgress?: (message: string) => void;
}

export interface HydrateVisualsResult {
  project: CinemaProject;
  totalBeats: number;
  cachedPlates: number;
  generatedPlates: number;
  missingPlates: number;
  warnings: string[];
}

function resolvePublicFile(relPath: string | undefined): string | null {
  if (!relPath || !relPath.trim()) return null;
  const cleaned = relPath.replace(/^\/+/, '');
  const abs = path.resolve(process.cwd(), 'public', cleaned);
  const stat = fs.statSync(abs, { throwIfNoEntry: false });
  return stat?.isFile() && stat.size > 0 ? abs : null;
}

function defaultPlateRelPath(slug: string, beatId: string, format: VideoFormat): string {
  const tag = format === '9:16' ? '9x16' : '16x9';
  const safeId = beatId.replace(/[^a-zA-Z0-9_-]/g, '');
  // Check both .png and .jpg so studio-generated or API-generated plates bind seamlessly
  const baseRel = `cinema/${slug}/frames/${safeId}_${tag}`;
  for (const ext of ['.png', '.jpg', '.jpeg', '.webp']) {
    if (resolvePublicFile(`${baseRel}${ext}`)) {
      return `${baseRel}${ext}`;
    }
  }
  return `${baseRel}.png`;
}

/**
 * Cinema Engine v3 — Hybrid Visual Asset Hydrator
 * 1. Scans all `shot.visualBeats` + `project.thumbnail` for requested aspect ratios (16:9 / 9:16)
 * 2. Binds existing painted plates under `public/cinema/<slug>/frames/` with 0 API calls
 * 3. For any beat with `imagePrompt` missing its local plate, invokes Gemini Nano Banana 2.1
 *    (passing `visualStyle.referenceImagePath` for locked character & world consistency!)
 * 4. If a 9:16 plate is absent while a 16:9 plate exists, leaves `still9x16` undefined so
 *    `CinemaIllustratedStage` applies Smart Focal-Point Vertical Framing cleanly.
 */
export async function hydrateCinemaVisuals(
  project: CinemaProject,
  options: HydrateVisualsOptions
): Promise<HydrateVisualsResult> {
  const cloned: CinemaProject = structuredClone(project);
  const style = cloned.visualStyle;
  const allowGen = options.allowImageGen !== false;

  const refPaths: string[] = [];
  const mainRef = resolvePublicFile(style?.referenceImagePath);
  if (mainRef) refPaths.push(mainRef);

  let totalBeats = 0;
  let cachedPlates = 0;
  let generatedPlates = 0;
  let missingPlates = 0;
  const warnings: string[] = [];
  let apiQuotaBlocked = false;

  const ensurePlate = async (
    beatId: string,
    format: VideoFormat,
    currentRel: string | undefined,
    prompt: string | undefined
  ): Promise<string | undefined> => {
    const candidateRel = currentRel?.trim() || defaultPlateRelPath(options.slug, beatId, format);
    const existingAbs = resolvePublicFile(candidateRel);
    if (existingAbs) {
      cachedPlates++;
      // If we didn't have a reference anchor yet, promote the first existing plate as style reference
      if (refPaths.length === 0) refPaths.push(existingAbs);
      return candidateRel;
    }

    if (!prompt?.trim() || !allowGen || apiQuotaBlocked) {
      missingPlates++;
      return undefined;
    }

    const outAbs = path.resolve(process.cwd(), 'public', candidateRel);
    options.onProgress?.(`กำลังสร้างภาพคีย์เฟรม ${beatId} (${format}) ด้วย Gemini ImageGen...`);

    const res = await generateCinemaPlate({
      prompt,
      artDirection: style?.artDirection,
      negativePrompt: style?.negativePrompt,
      aspectRatio: format as CinemaAspectRatio,
      imageSize: (style?.imageSize || '2K') as CinemaImageSize,
      model: style?.imageModel || 'gemini-nano-banana-2.1',
      referenceImages: refPaths,
      outputPath: outAbs,
    });

    if (res.generated) {
      generatedPlates++;
      if (refPaths.length === 0) refPaths.push(outAbs);
      return candidateRel;
    }

    if (res.cached) {
      cachedPlates++;
      return candidateRel;
    }

    missingPlates++;
    if (res.skippedReason) {
      warnings.push(`${beatId} (${format}): ${res.skippedReason}`);
      if (/limit:\s*0|free tier|quota|429/i.test(res.skippedReason)) {
        apiQuotaBlocked = true;
      }
    }
    return undefined;
  };

  const hydratedSettingPlate = new Map<string, string>();
  const hydratedBrollPlate = new Map<string, string>();

  for (const shot of cloned.shots) {
    const missingCel = shot.dramaStage?.actingCels?.find(cel => !resolvePublicFile(cel.imagePath));
    if (missingCel && shot.dramaStage) {
      warnings.push(`${shot.shotId}: missing acting cel ${missingCel.imagePath}, using staged actors`);
      missingPlates++;
      delete shot.dramaStage.actingCels;
    }

    // Engine v4/v11: Hydrate DUAL-ASPECT (16:9 + 9:16) EMPTY painted anime set plates for DramaLivingStage!
    if (shot.dramaStage && !shot.dramaStage.useActionPlates) {
      const effectiveBgPrompt =
        shot.dramaStage.backgroundPlatePrompt?.trim() ||
        (!shot.dramaStage.backgroundPlate16x9 &&
        !shot.dramaStage.backgroundPlate9x16 &&
        shot.dramaStage.sceneMode !== 'prop_insert'
          ? DEFAULT_SETTING_PLATE_PROMPTS[shot.setting]
          : undefined);

      if (shot.dramaStage.backgroundPlate16x9 || effectiveBgPrompt) {
        totalBeats++;
        const cacheKey16 = `16:9:${shot.setting}:${shot.dramaStage.backgroundPlate16x9 || effectiveBgPrompt}`;
        if (hydratedSettingPlate.has(cacheKey16)) {
          shot.dramaStage.backgroundPlate16x9 = hydratedSettingPlate.get(cacheKey16);
          cachedPlates++;
        } else {
          const prompt16 = effectiveBgPrompt
            ? `${effectiveBgPrompt}. Wide 16:9 EMPTY anime background environment with visible floor plane and architectural depth, ZERO people and ZERO characters, high-budget Makoto Shinkai painted 2D anime style.`
            : undefined;
          const resolvedSet16 = await ensurePlate(
            `set_${shot.setting}`,
            '16:9',
            shot.dramaStage.backgroundPlate16x9,
            prompt16
          );
          if (resolvedSet16 && resolvePublicFile(resolvedSet16)) {
            shot.dramaStage.backgroundPlate16x9 = resolvedSet16;
            hydratedSettingPlate.set(cacheKey16, resolvedSet16);
          }
        }
      }

      if (options.formats.includes('9:16') && (shot.dramaStage.backgroundPlate9x16 || effectiveBgPrompt)) {
        totalBeats++;
        const cacheKey9 = `9:16:${shot.setting}:${shot.dramaStage.backgroundPlate9x16 || effectiveBgPrompt}`;
        if (hydratedSettingPlate.has(cacheKey9)) {
          shot.dramaStage.backgroundPlate9x16 = hydratedSettingPlate.get(cacheKey9);
          cachedPlates++;
        } else {
          const prompt9 = effectiveBgPrompt
            ? `${effectiveBgPrompt}. Tall vertical 9:16 EMPTY anime background environment composed for mobile full-body staging with visible floor plane at bottom and ceiling/sky overhead, ZERO people and ZERO characters, Makoto Shinkai painted 2D anime style.`
            : undefined;
          const resolvedSet9 = await ensurePlate(
            `set_${shot.setting}`,
            '9:16',
            shot.dramaStage.backgroundPlate9x16,
            prompt9
          );
          if (resolvedSet9 && resolvePublicFile(resolvedSet9)) {
            shot.dramaStage.backgroundPlate9x16 = resolvedSet9;
            hydratedSettingPlate.set(cacheKey9, resolvedSet9);
          }
        }
      }
    }

    // Engine v11.0: Auto-hydrate bespoke editorial illustrated_broll artwork from propInsert.imagePrompt!
    const propInsert = shot.dramaStage?.propInsert;
    if (
      propInsert &&
      propInsert.type === 'illustrated_broll' &&
      propInsert.imagePrompt?.trim() &&
      !resolvePublicFile(propInsert.imagePath)
    ) {
      totalBeats++;
      const brollKey = propInsert.imagePrompt.trim();
      const targetFmt: VideoFormat = options.formats.includes('16:9') ? '16:9' : '9:16';
      if (hydratedBrollPlate.has(brollKey)) {
        propInsert.imagePath = hydratedBrollPlate.get(brollKey);
        cachedPlates++;
      } else {
        const resolvedBroll = await ensurePlate(
          `broll_${shot.shotId}`,
          targetFmt,
          propInsert.imagePath,
          `${brollKey}. Editorial feature-film 2D anime illustration, crisp storytelling composition, rich lighting, NO text or watermarks.`
        );
        if (resolvedBroll && resolvePublicFile(resolvedBroll)) {
          propInsert.imagePath = resolvedBroll;
          hydratedBrollPlate.set(brollKey, resolvedBroll);
        }
      }
    }

    if (!shot.visualBeats || shot.visualBeats.length === 0) continue;

    for (const beat of shot.visualBeats as CinemaVisualBeat[]) {
      if (beat.kind === 'vector_stage') continue;
      totalBeats++;

      const fullBodySuffix = beat.holdFullFrame
        ? ' Full-body framing from head to shoes with generous floor margin visible beneath feet, clear environmental storytelling background, never crop feet or hands.'
        : '';
      const effectiveBeatPrompt = beat.imagePrompt ? `${beat.imagePrompt}${fullBodySuffix}` : undefined;

      if (options.formats.includes('16:9') || !beat.still16x9) {
        const resolved16 = await ensurePlate(beat.beatId, '16:9', beat.still16x9, effectiveBeatPrompt);
        if (resolved16 && resolvePublicFile(resolved16)) {
          beat.still16x9 = resolved16;
        }
      }

      if (options.formats.includes('9:16')) {
        const resolved9 = await ensurePlate(beat.beatId, '9:16', beat.still9x16, effectiveBeatPrompt);
        if (resolved9 && resolvePublicFile(resolved9)) {
          beat.still9x16 = resolved9;
        }
      }
      if (shot.dramaStage?.useActionPlates) {
        if (!resolvePublicFile(beat.still9x16)) delete beat.still9x16;
        if (!resolvePublicFile(beat.still16x9)) delete beat.still16x9;
      }
    }
  }

  // Also hydrate cinematic poster thumbnail stills if configured
  if (cloned.thumbnail) {
    if (options.formats.includes('16:9') && (cloned.thumbnail.still16x9 || cloned.thumbnail.imagePrompt)) {
      const t16 = await ensurePlate(
        'poster_thumb',
        '16:9',
        cloned.thumbnail.still16x9,
        cloned.thumbnail.imagePrompt
      );
      if (t16 && resolvePublicFile(t16)) cloned.thumbnail.still16x9 = t16;
    }
    if (options.formats.includes('9:16') && (cloned.thumbnail.still9x16 || cloned.thumbnail.imagePrompt)) {
      const t9 = await ensurePlate(
        'poster_thumb',
        '9:16',
        cloned.thumbnail.still9x16,
        cloned.thumbnail.imagePrompt
      );
      if (t9 && resolvePublicFile(t9)) cloned.thumbnail.still9x16 = t9;
    }
  }

  // Stage 1.5 (v12.0 SakugaDepth™): Auto-hydrate 2.5D Neural Depth Packs for beats with depthCamera enabled
  const depthJobs: Array<{
    input: string;
    outDir: string;
    relOutDir: string;
    beat: CinemaVisualBeat;
    aspect: '16x9' | '9x16';
  }> = [];

  for (const shot of cloned.shots) {
    for (const beat of (shot.visualBeats || []) as CinemaVisualBeat[]) {
      if (!beat.depthCamera || beat.depthCamera.enabled === false) continue;

      const enqueue = (plateRel: string | undefined, aspect: '16x9' | '9x16') => {
        if (!plateRel) return;
        const absPlate = resolvePublicFile(plateRel);
        if (!absPlate) return;

        const existingDir =
          aspect === '9x16'
            ? beat.depthCamera?.depthPackDir9x16 || beat.depthCamera?.depthPackDir
            : beat.depthCamera?.depthPackDir16x9 || beat.depthCamera?.depthPackDir;
        const stem = path.basename(plateRel, path.extname(plateRel));
        const targetRelDir = existingDir?.trim()
          ? existingDir.replace(/^\/+/, '').replace(/\/+$/, '')
          : `cinema/${options.slug}/depth_packs/${stem}`;
        const absOutDir = path.resolve(process.cwd(), 'public', targetRelDir);

        // Assign path immediately even if cached
        if (aspect === '9x16') beat.depthCamera!.depthPackDir9x16 = targetRelDir;
        else beat.depthCamera!.depthPackDir16x9 = targetRelDir;

        const metaAbs = path.join(absOutDir, 'meta.json');
        if (!fs.existsSync(metaAbs)) {
          depthJobs.push({
            input: absPlate,
            outDir: absOutDir,
            relOutDir: targetRelDir,
            beat,
            aspect,
          });
        }
      };

      if (options.formats.includes('16:9') || beat.still16x9) {
        enqueue(beat.still16x9, '16x9');
      }
      if (options.formats.includes('9:16') || beat.still9x16) {
        enqueue(beat.still9x16, '9x16');
      }
    }
  }

  if (depthJobs.length > 0) {
    const depthScript = path.resolve(process.cwd(), 'scripts', 'depth_pack_builder.py');
    if (fs.existsSync(depthScript)) {
      options.onProgress?.(
        `SakugaDepth v12.0: กำลังสร้างแผนที่ความลึก 2.5D Neural Depth Pack สำหรับ ${depthJobs.length} ภาพ...`
      );
      const batchFile = path.join(os.tmpdir(), `sakuga_depth_batch_${Date.now()}.json`);
      try {
        fs.writeFileSync(
          batchFile,
          JSON.stringify(depthJobs.map((j) => ({ input: j.input, outDir: j.outDir }))),
          'utf-8'
        );
        const pyExe = resolvePythonExecutable();
        await execFileAsync(pyExe, [depthScript, '--batch', batchFile], {
          cwd: process.cwd(),
          timeout: 180_000,
          maxBuffer: 10 * 1024 * 1024,
        });
      } catch (err) {
        warnings.push(
          `SakugaDepth pre-bake warning (falling back cleanly to 2D where missing): ${
            err instanceof Error ? err.message : String(err)
          }`
        );
      } finally {
        try {
          fs.unlinkSync(batchFile);
        } catch {
          // ignore cleanup failure
        }
      }
    }
  }

  // Stage 1.6 (v15.0 SakugaHybrid™): Auto-hydrate 2s locked-frame AI / Depth Sakuga Climax Bursts
  for (const shot of cloned.shots) {
    const beats = (shot.visualBeats || []) as CinemaVisualBeat[];
    for (let bIdx = 0; bIdx < beats.length; bIdx++) {
      const beat = beats[bIdx];
      const spec = beat.sakugaBurst ?? (bIdx === 0 ? shot.sakugaBurst : undefined);
      if (!spec || spec.enabled === false) continue;

      const hydrateBurstAspect = async (
        aspect: '16:9' | '9:16',
        plateRel: string | undefined,
        depthDirRel: string | undefined
      ) => {
        const absPlate = resolvePublicFile(plateRel);
        if (!absPlate) return;

        const existingClip = aspect === '9:16' ? spec.cachedClip9x16 : spec.cachedClip16x9;
        if (existingClip && resolvePublicFile(existingClip)) {
          cachedPlates++;
          return;
        }

        const absDepthDir = depthDirRel
          ? path.resolve(process.cwd(), 'public', depthDirRel.replace(/^\/+/, ''))
          : undefined;
        const resolvedSpec = {
          ...spec,
          burstStyle: spec.burstStyle || inferBurstStyleFromPrompt(spec.motionPrompt),
        };
        options.onProgress?.(
          `SakugaHybrid v15.0: กำลังสร้างช็อต Climax Burst (${resolvedSpec.burstStyle}, ${aspect}) สำหรับ ${shot.shotId}...`
        );
        const res = await generateSakugaBurstClip({
          slug: options.slug,
          beatId: beat.beatId,
          aspect,
          startPlateAbsPath: absPlate,
          depthPackAbsDir: absDepthDir && fs.existsSync(absDepthDir) ? absDepthDir : undefined,
          focalPoint: beat.focalPoint,
          spec: resolvedSpec,
          fps: cloned.fps || 24,
        });
        if (res.ok && res.relClipPath) {
          if (aspect === '9:16') spec.cachedClip9x16 = res.relClipPath;
          else spec.cachedClip16x9 = res.relClipPath;
          spec.resolvedProvider = res.provider;
          if (res.cached) cachedPlates++;
          else generatedPlates++;
        } else if (res.warning) {
          warnings.push(`SakugaBurst ${shot.shotId}/${beat.beatId} (${aspect}): ${res.warning}`);
        }
      };

      if (options.formats.includes('16:9') || beat.still16x9) {
        await hydrateBurstAspect(
          '16:9',
          beat.still16x9 || beat.still9x16,
          beat.depthCamera?.depthPackDir16x9 || beat.depthCamera?.depthPackDir
        );
      }
      if (options.formats.includes('9:16') && (beat.still9x16 || beat.still16x9)) {
        await hydrateBurstAspect(
          '9:16',
          beat.still9x16 || beat.still16x9,
          beat.depthCamera?.depthPackDir9x16 || beat.depthCamera?.depthPackDir
        );
      }
    }
  }

  return {
    project: cloned,
    totalBeats,
    cachedPlates,
    generatedPlates,
    missingPlates,
    warnings,
  };
}
