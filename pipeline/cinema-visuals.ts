import fs from 'node:fs';
import path from 'node:path';
import {
  generateCinemaPlate,
  type CinemaAspectRatio,
  type CinemaImageSize,
} from '../connectors/image-gen';
import type { CinemaProject, CinemaVisualBeat } from '../shared/cinema-schema';
import type { VideoFormat } from '../shared/schema';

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
  return fs.existsSync(abs) && fs.statSync(abs).size > 4096 ? abs : null;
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
      return currentRel;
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

  for (const shot of cloned.shots) {
    // Engine v4/v5: Hydrate EMPTY painted anime set plates for DramaLivingStage (deduplicated per setting!)
    if (shot.dramaStage && (shot.dramaStage.backgroundPlate16x9 || shot.dramaStage.backgroundPlatePrompt)) {
      totalBeats++;
      const cacheKey = `${shot.setting}:${shot.dramaStage.backgroundPlate16x9 || shot.dramaStage.backgroundPlatePrompt}`;
      if (hydratedSettingPlate.has(cacheKey)) {
        shot.dramaStage.backgroundPlate16x9 = hydratedSettingPlate.get(cacheKey);
        cachedPlates++;
      } else {
        const prompt = shot.dramaStage.backgroundPlatePrompt
          ? `${shot.dramaStage.backgroundPlatePrompt}. EMPTY background environment art with ZERO people and ZERO characters, high-budget Makoto Shinkai painted 2D anime style.`
          : undefined;
        const resolvedSet = await ensurePlate(
          `set_${shot.setting}`,
          '16:9',
          shot.dramaStage.backgroundPlate16x9,
          prompt
        );
        if (resolvedSet && resolvePublicFile(resolvedSet)) {
          shot.dramaStage.backgroundPlate16x9 = resolvedSet;
          hydratedSettingPlate.set(cacheKey, resolvedSet);
        }
      }
    }

    if (!shot.visualBeats || shot.visualBeats.length === 0) continue;

    for (const beat of shot.visualBeats as CinemaVisualBeat[]) {
      if (beat.kind === 'vector_stage') continue;
      totalBeats++;

      if (options.formats.includes('16:9') || !beat.still16x9) {
        const resolved16 = await ensurePlate(beat.beatId, '16:9', beat.still16x9, beat.imagePrompt);
        if (resolved16 && resolvePublicFile(resolved16)) {
          beat.still16x9 = resolved16;
        }
      }

      if (options.formats.includes('9:16')) {
        const resolved9 = await ensurePlate(beat.beatId, '9:16', beat.still9x16, beat.imagePrompt);
        if (resolved9 && resolvePublicFile(resolved9)) {
          beat.still9x16 = resolved9;
        }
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

  return {
    project: cloned,
    totalBeats,
    cachedPlates,
    generatedPlates,
    missingPlates,
    warnings,
  };
}
