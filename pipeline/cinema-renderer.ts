import { execFile } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { promisify } from 'node:util';
import ffmpegStatic from 'ffmpeg-static';
import {
  getEffectiveMotionBlurSamples,
  type CinemaProject,
  type CinemaShot,
} from '../shared/cinema-schema';
import type { VideoFormat } from '../shared/schema';
import { resolvePythonExecutable } from '../connectors/tts';
import type { CinemaAudioMasterResult } from './cinema-audio';

const execFileAsync = promisify(execFile);

export interface RenderCinemaOptions {
  slug: string;
  project: CinemaProject;
  audioMaster: CinemaAudioMasterResult;
  formats?: VideoFormat[];
  concurrency?: number;
  onProgress?: (
    stage: 'bundle' | 'shots' | 'mux' | 'thumbnail',
    message: string,
    stats?: { done: number; total: number; cacheHits: number }
  ) => void;
}

export interface RenderedFormatOutput {
  format: VideoFormat;
  videoPath: string;
  thumbnailPath: string;
  shotFiles: string[];
  cacheHits: number;
  renderedShots: number;
}

export interface RenderCinemaResult {
  outputDir: string;
  projectJsonPath: string;
  masterAudioPath: string;
  outputs: Partial<Record<VideoFormat, RenderedFormatOutput>>;
  primaryVideoPath: string;
  primaryThumbnailPath: string;
  totalCacheHits: number;
  totalRenderedShots: number;
}

function resolveFfmpegPath(): string {
  if (ffmpegStatic && fs.existsSync(ffmpegStatic)) return ffmpegStatic;
  return 'ffmpeg';
}

function resolveRemotionBin(): { cmd: string; prefixArgs: string[] } {
  const localBin = path.resolve(
    process.cwd(),
    'node_modules',
    '@remotion',
    'cli',
    'remotion-cli.js'
  );
  if (fs.existsSync(localBin)) {
    return { cmd: process.execPath, prefixArgs: [localBin] };
  }
  const npxCmd = process.platform === 'win32' ? 'npx.cmd' : 'npx';
  return { cmd: npxCmd, prefixArgs: ['remotion'] };
}

function hashFileQuick(filePath: string): string {
  if (!fs.existsSync(filePath)) return 'none';
  return crypto.createHash('sha256').update(fs.readFileSync(filePath)).digest('hex').slice(0, 16);
}

/**
 * Computes a deterministic SHA-256 content hash for a single CinemaShot + format + actors + audio file.
 * Any untouched shot hits cache immediately (0ms render time during iterative fine-tuning!).
 */
export function computeCinemaShotHash(
  project: CinemaProject,
  shot: CinemaShot,
  format: VideoFormat
): string {
  const primaryActor =
    project.actors.find((a) => a.id === shot.performance.actorId) || project.actors[0];
  const secondaryActor = shot.performance.secondaryActorId
    ? project.actors.find((a) => a.id === shot.performance.secondaryActorId)
    : project.actors.find((a) => a.id !== primaryActor.id);

  const audioFileHash = shot.audioPath
    ? hashFileQuick(path.resolve(process.cwd(), 'public', shot.audioPath))
    : 'silent';

  const visualBeatHashes = (shot.visualBeats || []).map((b) => {
    const primaryPlate = format === '9:16' ? b.still9x16 || b.still16x9 : b.still16x9 || b.still9x16;
    const depthDir = b.depthCamera?.enabled
      ? format === '9:16'
        ? b.depthCamera.depthPackDir9x16 || b.depthCamera.depthPackDir || b.depthCamera.depthPackDir16x9
        : b.depthCamera.depthPackDir16x9 || b.depthCamera.depthPackDir || b.depthCamera.depthPackDir9x16
      : undefined;
    const burstClip =
      b.sakugaBurst?.enabled !== false
        ? format === '9:16'
          ? b.sakugaBurst?.cachedClip9x16 || b.sakugaBurst?.cachedClip16x9
          : b.sakugaBurst?.cachedClip16x9 || b.sakugaBurst?.cachedClip9x16
        : undefined;
    const liveClip =
      format === '9:16'
        ? b.liveClip9x16 || b.liveClip16x9
        : b.liveClip16x9 || b.liveClip9x16;
    return {
      beatId: b.beatId,
      plateHash: primaryPlate
        ? hashFileQuick(path.resolve(process.cwd(), 'public', primaryPlate.replace(/^\/+/, '')))
        : 'none',
      liveClipHash: liveClip
        ? hashFileQuick(path.resolve(process.cwd(), 'public', liveClip.replace(/^\/+/, '')))
        : 'none',
      depthPackHash: depthDir
        ? hashFileQuick(path.resolve(process.cwd(), 'public', depthDir.replace(/^\/+/, ''), 'meta.json'))
        : 'none',
      aliveRigHash: depthDir
        ? hashFileQuick(path.resolve(process.cwd(), 'public', depthDir.replace(/^\/+/, ''), 'alive_rig.json'))
        : 'none',
      depthCamera: b.depthCamera || null,
      aliveSpeakerFaceIndex: b.aliveSpeakerFaceIndex ?? null,
      aliveActingIntensity: b.aliveActingIntensity ?? null,
      sakugaBurstHash: burstClip
        ? hashFileQuick(path.resolve(process.cwd(), 'public', burstClip.replace(/^\/+/, '')))
        : 'none',
      sakugaBurst: b.sakugaBurst || null,
    };
  });

  const dramaBgPlate = shot.dramaStage
    ? format === '9:16'
      ? shot.dramaStage.backgroundPlate9x16 || shot.dramaStage.backgroundPlate16x9
      : shot.dramaStage.backgroundPlate16x9 || shot.dramaStage.backgroundPlate9x16
    : undefined;
  const dramaBgHash = dramaBgPlate
    ? hashFileQuick(path.resolve(process.cwd(), 'public', dramaBgPlate.replace(/^\/+/, '')))
    : 'procedural';

  const stagedIds = new Set<string>([
    primaryActor.id,
    ...(secondaryActor ? [secondaryActor.id] : []),
    ...(shot.dramaStage?.actorsOnStage || []).map((a) => a.actorId),
  ]);
  const involvedActors = project.actors.filter((a) => stagedIds.has(a.id));

  const spriteHashes = involvedActors.map((a) => {
    const rig = a.spriteRig;
    if (!rig) return 'svg';
    const paths = [
      rig.defaultSprite,
      ...Object.values(rig.expressions || {}),
      ...(rig.fullBodySprite ? [rig.fullBodySprite] : []),
      ...Object.values(rig.fullBodyExpressions || {}),
    ];
    return paths
      .map((p) => hashFileQuick(path.resolve(process.cwd(), 'public', p.replace(/^\/+/, ''))))
      .join(',');
  });

  const inserts = [shot.dramaStage?.propInsert, ...(shot.dramaStage?.subBeats ?? []).map(b => b.propInsert)];
  const propInsertImagePaths = inserts
    .flatMap(insert => [insert?.imagePath, insert?.secondaryImagePath])
    .filter((p): p is string => Boolean(p && p.trim().length > 0));
  const propInsertImageHashes = propInsertImagePaths.map((p) =>
    hashFileQuick(path.resolve(process.cwd(), 'public', p.replace(/^\/+/, '')))
  );

  const rigManifestHash = hashFileQuick(
    path.resolve(process.cwd(), 'remotion', 'drama', 'v7RigManifest.ts')
  );

  return crypto
    .createHash('sha256')
    .update(
      JSON.stringify({
        engineVersion:
          project.presentationMode === 'blockbuster_vertical'
            ? '2d-drama-v18.1-liveportrait-24fps'
            : '2d-drama-v18.1-ndce-liveportrait',
        presentationMode: project.presentationMode,
        blockingRevision:
          shot.dramaStage?.useActionPlates ||
          ['action_walk', 'establishing', 'wide_full_body', 'full_body_duel'].includes(
            shot.dramaStage?.sceneMode ?? ''
          )
            ? 'grounded-fullbody-3'
            : undefined,
        artworkRevision: inserts.some(i => i?.type === 'illustrated_broll' && i.imageFit === 'contain')
          ? 'uncropped-contain'
          : undefined,
        format,
        fps: project.fps || 24,
        shot,
        primaryActor,
        secondaryActor,
        involvedActors,
        audioFileHash,
        visualBeatHashes,
        dramaBgHash,
        propInsertImageHashes,
        actingCelHashes: shot.dramaStage?.actingCels?.map(cel =>
          hashFileQuick(path.resolve(process.cwd(), 'public', cel.imagePath.replace(/^\/+/, '')))),
        spriteHashes,
        rigManifestHash,
      })
    )
    .digest('hex')
    .slice(0, 14);
}

async function runPool<T>(
  items: T[],
  concurrency: number,
  worker: (item: T, index: number) => Promise<void>
): Promise<void> {
  const limit = Math.max(1, Math.min(concurrency, items.length || 1));
  let nextIdx = 0;

  const workers = Array.from({ length: limit }, async () => {
    while (true) {
      const idx = nextIdx++;
      if (idx >= items.length) break;
      await worker(items[idx], idx);
    }
  });

  await Promise.all(workers);
}

/**
 * Engine 5 — Shot-Level Content-Hash Caching & Parallel Dual-Aspect (9:16 + 16:9) Cinema Renderer
 * 1. Bundles Remotion project ONCE per render job (5x-10x faster than re-bundling per shot!)
 * 2. Hashes every shot JSON + audio file -> reuses cached shot .mp4 files automatically
 * 3. Renders uncached shots in parallel via bounded local workers (24fps + conditional Motion Blur)
 * 4. Concatenates shots losslessly and muxes FFmpeg -14 LUFS sidechain-ducked audio master
 * 5. Exports BOTH 9:16 (TikTok) and 16:9 (YouTube/Cinema) videos + poster thumbnails!
 */
export async function renderCinemaProject(
  options: RenderCinemaOptions
): Promise<RenderCinemaResult> {
  const { slug, project, audioMaster } = options;
  const formats: VideoFormat[] =
    options.formats && options.formats.length > 0 ? options.formats : ['9:16', '16:9'];
  const concurrency = Math.max(1, Math.min(4, options.concurrency ?? 2));

  const outputDir = path.resolve(process.cwd(), 'output', slug);
  const shotsCacheDir = path.join(outputDir, 'shots_cache');
  const propsDir = path.join(outputDir, 'props');
  const bundleDir = path.join(outputDir, '.cinema_bundle');

  fs.mkdirSync(outputDir, { recursive: true });
  fs.mkdirSync(shotsCacheDir, { recursive: true });
  fs.mkdirSync(propsDir, { recursive: true });

  const projectJsonPath = path.join(outputDir, 'cinema.json');
  fs.writeFileSync(projectJsonPath, JSON.stringify(project, null, 2), 'utf-8');

  const remotionEntry = path.resolve(process.cwd(), 'remotion', 'index.ts');
  const { cmd: remotionCmd, prefixArgs } = resolveRemotionBin();
  const ffmpegPath = resolveFfmpegPath();

  // Check if any shot or thumbnail actually needs Remotion rendering
  const shotPlanByFormat = new Map<
    VideoFormat,
    Array<{
      shotIndex: number;
      shot: CinemaShot;
      hash: string;
      cacheFile: string;
      cached: boolean;
    }>
  >();

  let totalUncached = 0;
  let totalShotsAcrossFormats = 0;

  for (const format of formats) {
    const tag = format === '9:16' ? '9x16' : '16x9';
    const plan = project.shots.map((shot, shotIndex) => {
      const hash = computeCinemaShotHash(project, shot, format);
      const safeId = shot.shotId.replace(/[^a-zA-Z0-9_-]/g, '');
      const cacheFile = path.join(shotsCacheDir, `${tag}_${safeId}_${hash}.mp4`);
      const cached = fs.existsSync(cacheFile) && fs.statSync(cacheFile).size > 8192;
      if (!cached) totalUncached++;
      totalShotsAcrossFormats++;
      return { shotIndex, shot, hash, cacheFile, cached };
    });
    shotPlanByFormat.set(format, plan);
  }

  // Check if thumbnails are also cached by content hash
  const thumbHashByFormat = new Map<VideoFormat, { hash: string; cached: boolean; thumbPath: string; hashFile: string }>();
  let anyThumbNeedsRender = false;
  for (const format of formats) {
    const tag = format === '9:16' ? '9x16' : '16x9';
    const thumbPath = path.join(outputDir, `thumbnail_${tag}.png`);
    const hashFile = path.join(shotsCacheDir, `thumb_${tag}.hash`);
    const thumbPlate =
      format === '9:16'
        ? project.thumbnail?.still9x16 || project.thumbnail?.still16x9
        : project.thumbnail?.still16x9 || project.thumbnail?.still9x16;
    const thumbPlateHash = thumbPlate
      ? hashFileQuick(path.resolve(process.cwd(), 'public', thumbPlate.replace(/^\/+/, '')))
      : 'vector';
    const thumbMediaHashes = [
      project.thumbnail?.newsImagePath,
      project.thumbnail?.newsPostImagePath,
      project.thumbnail?.brollBackdropPath,
    ]
      .filter((p): p is string => Boolean(p && p.trim().length > 0))
      .map((p) => hashFileQuick(path.resolve(process.cwd(), 'public', p.replace(/^\/+/, ''))));
    const rigManifestThumbHash = hashFileQuick(
      path.resolve(process.cwd(), 'remotion', 'drama', 'v7RigManifest.ts')
    );
    const thumbHash = crypto
      .createHash('sha256')
      .update(
        JSON.stringify({
          v:
            project.thumbnail?.posterStyle === 'blockbuster_imax'
              ? '16.0-blockbuster-imax-poster'
              : '10.0.1-news-magazine-poster',
          format,
          title: project.title,
          subtitle: project.subtitle,
          thumbnail: project.thumbnail,
          thumbPlateHash,
          thumbMediaHashes,
          rigManifestThumbHash,
          actors: project.actors,
        })
      )
      .digest('hex')
      .slice(0, 14);
    const cached =
      fs.existsSync(thumbPath) &&
      fs.existsSync(hashFile) &&
      fs.readFileSync(hashFile, 'utf-8').trim() === thumbHash;
    if (!cached) anyThumbNeedsRender = true;
    thumbHashByFormat.set(format, { hash: thumbHash, cached, thumbPath, hashFile });
  }

  // Step 1: Bundle Remotion Entry ONCE — or SKIP entirely when 100% of shots & thumbnails hit cache!
  const needsRemotion = totalUncached > 0 || anyThumbNeedsRender;
  if (needsRemotion) {
    options.onProgress?.(
      'bundle',
      `กำลังสร้าง Remotion Cinema Bundle ครั้งเดียว (เพื่อเรนเดอร์ ${formats.join(' + ')} แบบเร็วสุด)...`
    );

    await execFileAsync(
      remotionCmd,
      [...prefixArgs, 'bundle', remotionEntry, '--out-dir', bundleDir, '--log=error'],
      { cwd: process.cwd(), maxBuffer: 25 * 1024 * 1024 }
    );
  } else {
    options.onProgress?.(
      'bundle',
      `100% CACHE HIT — ข้ามขั้น Remotion Bundle และเรนเดอร์ซ้ำทั้งหมด!`
    );
  }

  // Step 2: Render all uncached shots with bounded parallel workers
  let doneCount = 0;
  let totalCacheHits = 0;
  let totalRenderedShots = 0;

  const outputs: Partial<Record<VideoFormat, RenderedFormatOutput>> = {};

  for (const format of formats) {
    const tag = format === '9:16' ? '9x16' : '16x9';
    const shotCompId = format === '9:16' ? 'CinemaShot9x16' : 'CinemaShot16x9';
    const thumbCompId = format === '9:16' ? 'CinemaThumb9x16' : 'CinemaThumb16x9';
    const plan = shotPlanByFormat.get(format)!;

    let formatCacheHits = 0;
    let formatRendered = 0;

    // Count cache hits up front
    for (const item of plan) {
      if (item.cached) {
        formatCacheHits++;
        totalCacheHits++;
        doneCount++;
      }
    }

    const uncachedItems = plan.filter((item) => !item.cached);

    if (uncachedItems.length > 0) {
      options.onProgress?.(
        'shots',
        `[${format}] กำลังเรนเดอร์ ${uncachedItems.length} ช็อตใหม่ (${formatCacheHits} ช็อตใช้จากแคช Hash) ด้วย ${concurrency} Worker...`,
        { done: doneCount, total: totalShotsAcrossFormats, cacheHits: totalCacheHits }
      );

      await runPool(uncachedItems, concurrency, async (item) => {
        const propsFile = path.join(propsDir, `shot_${tag}_${item.shotIndex}.json`);
        fs.writeFileSync(
          propsFile,
          JSON.stringify({
            project,
            shotIndex: item.shotIndex,
            enablePreviewAudio: false,
          }),
          'utf-8'
        );

        const blurSamples = getEffectiveMotionBlurSamples(item.shot);
        const blurLabel = blurSamples > 0 ? `MotionBlur:${blurSamples}x` : 'Crisp';

        await execFileAsync(
          remotionCmd,
          [
            ...prefixArgs,
            'render',
            bundleDir,
            shotCompId,
            item.cacheFile,
            `--props=${propsFile}`,
            '--muted',
            '--codec=h264',
            '--pixel-format=yuv420p',
            '--crf=16',
            '--concurrency=2',
            '--gl=angle',
            '--log=error',
          ],
          { cwd: process.cwd(), maxBuffer: 25 * 1024 * 1024 }
        );

        formatRendered++;
        totalRenderedShots++;
        doneCount++;
        options.onProgress?.(
          'shots',
          `[${format}] เสร็จช็อต ${item.shot.shotId} (${item.shot.framing.cameraMove} | ${blurLabel}) [${doneCount}/${totalShotsAcrossFormats}]`,
          { done: doneCount, total: totalShotsAcrossFormats, cacheHits: totalCacheHits }
        );
      });
    } else {
      options.onProgress?.(
        'shots',
        `[${format}] CACHE HIT 100%! ทุก ${plan.length} ช็อตดึงจากแคชทันที!`,
        { done: doneCount, total: totalShotsAcrossFormats, cacheHits: totalCacheHits }
      );
    }

    // Step 3: Concatenate ordered shot clips + mux FFmpeg -14 LUFS audio master
    options.onProgress?.(
      'mux',
      `[${format}] กำลังต่อไฟล์ ${plan.length} ช็อตและสวมเสียง Cinema Master (-14 LUFS)...`
    );

    const concatListPath = path.join(outputDir, `concat_${tag}.txt`);
    const concatBody = plan
      .map((item) => `file '${item.cacheFile.replace(/\\/g, '/').replace(/'/g, "'\\''")}'`)
      .join('\n');
    fs.writeFileSync(concatListPath, concatBody, 'utf-8');

    const finalVideoPath = path.join(outputDir, `final_${tag}.mp4`);
    await execFileAsync(
      ffmpegPath,
      [
        '-y',
        '-f',
        'concat',
        '-safe',
        '0',
        '-i',
        concatListPath,
        '-i',
        audioMaster.masterAudioPath,
        '-map',
        '0:v:0',
        '-map',
        '1:a:0',
        '-c:v',
        'copy',
        '-c:a',
        'copy',
        '-movflags',
        '+faststart',
        '-shortest',
        finalVideoPath,
      ],
      { maxBuffer: 20 * 1024 * 1024 }
    );

    // Step 3.5: Optional 3-Layer Channel Watermark Shield (Visible Anti-Crop Orbit + Invisible 2D-DCT Forensic + Signed MP4 Metadata)
    const defaultLogoAbs = path.resolve(
      process.cwd(),
      'public',
      'branding',
      'roobanginbang',
      'roobang_watermark_transparent.png'
    );
    const wmCfg = project.channelWatermark;
    const shouldShield =
      wmCfg?.enabled === true || (wmCfg?.enabled !== false && fs.existsSync(defaultLogoAbs));
    const shieldScript = path.resolve(process.cwd(), 'scripts', 'forensic_watermark.py');
    if (shouldShield && fs.existsSync(shieldScript)) {
      const ownerHandle = wmCfg?.handle || '@roobanginbang';
      const channelName = wmCfg?.channelName || 'รู้บ้าง อินบ้าง';
      const logoAbs = wmCfg?.logoPath
        ? path.resolve(process.cwd(), wmCfg.logoPath)
        : defaultLogoAbs;
      options.onProgress?.(
        'mux',
        `[${format}] กำลังฝังลายน้ำ 3 ชั้น (${ownerHandle}: Visible Anti-Crop + Invisible 2D-DCT Forensic)...`
      );
      try {
        const pyExe = resolvePythonExecutable();
        const wmArgs = [
          shieldScript,
          'stamp',
          '--input',
          finalVideoPath,
          '--output',
          finalVideoPath,
          '--owner',
          ownerHandle,
          '--name',
          channelName,
          '--orbit',
          String(wmCfg?.orbitSeconds ?? 15),
          '--strength',
          String(wmCfg?.forensicStrength ?? 3.2),
        ];
        if (fs.existsSync(logoAbs)) {
          wmArgs.push('--logo', logoAbs);
        }
        if (wmCfg?.visibleBug === false) wmArgs.push('--no-visible');
        if (wmCfg?.forensicInvisible === false) wmArgs.push('--no-forensic');

        await execFileAsync(pyExe, wmArgs, {
          maxBuffer: 25 * 1024 * 1024,
          env: { ...process.env, PYTHONIOENCODING: 'utf-8' },
        });
      } catch (wmErr) {
        console.warn(
          `[CinemaRenderer] Watermark shield skipped for ${format}: ${wmErr instanceof Error ? wmErr.message : String(wmErr)}`
        );
      }
    }

    // Step 4: Render Poster Thumbnail Still for this Aspect Ratio (with content-hash cache!)
    const thumbMeta = thumbHashByFormat.get(format)!;
    const finalThumbPath = thumbMeta.thumbPath;
    if (thumbMeta.cached) {
      options.onProgress?.(
        'thumbnail',
        `[${format}] ปกภาพยนตร์ตรงกับแคช — ใช้ไฟล์เดิมทันที`
      );
    } else {
      options.onProgress?.(
        'thumbnail',
        `[${format}] กำลังเรนเดอร์ปกภาพยนตร์อัตโนมัติ (${thumbCompId})...`
      );
      const thumbPropsFile = path.join(propsDir, `thumb_${tag}.json`);
      fs.writeFileSync(thumbPropsFile, JSON.stringify({ project }), 'utf-8');

      await execFileAsync(
        remotionCmd,
        [
          ...prefixArgs,
          'still',
          bundleDir,
          thumbCompId,
          finalThumbPath,
          `--props=${thumbPropsFile}`,
          '--log=error',
        ],
        { cwd: process.cwd(), maxBuffer: 25 * 1024 * 1024 }
      );
      fs.writeFileSync(thumbMeta.hashFile, thumbMeta.hash, 'utf-8');
    }

    outputs[format] = {
      format,
      videoPath: finalVideoPath,
      thumbnailPath: finalThumbPath,
      shotFiles: plan.map((p) => p.cacheFile),
      cacheHits: formatCacheHits,
      renderedShots: formatRendered,
    };
  }

  // Also mirror primary format to `final.mp4` & `thumbnail.png` + write `meta.json` for Studio Gallery
  const primaryFormat: VideoFormat = outputs['9:16'] ? '9:16' : formats[0];
  const primaryOut = outputs[primaryFormat]!;
  const primaryVideoPath = path.join(outputDir, 'final.mp4');
  const primaryThumbnailPath = path.join(outputDir, 'thumbnail.png');
  fs.copyFileSync(primaryOut.videoPath, primaryVideoPath);
  fs.copyFileSync(primaryOut.thumbnailPath, primaryThumbnailPath);

  const meta = {
    engine: project.engine || '2d-cinema-v3',
    slug,
    title: project.title,
    subtitle: project.subtitle,
    format: primaryFormat,
    formatsRendered: formats,
    fps: project.fps || 24,
    durationSeconds: Math.round(audioMaster.totalDurationSec * 10) / 10,
    chapters: 3,
    scenes: project.shots.length,
    shots: project.shots.length,
    cacheHits: totalCacheHits,
    renderedShots: totalRenderedShots,
    continuityReport: project.continuityReport,
    createdAt: new Date().toISOString(),
  };
  fs.writeFileSync(path.join(outputDir, 'meta.json'), JSON.stringify(meta, null, 2), 'utf-8');

  // Auto-generate ready-to-paste TikTok Upload Pack (Description + Hashtags + Pinned Comment) alongside final_9x16.mp4
  const kit = project.viralFandomKit;
  const rawHashtags =
    kit?.hashtags && kit.hashtags.length > 0
      ? kit.hashtags
      : ['#รู้บ้างอินบ้าง', '#ความรู้รอบตัว', '#อนิเมะเล่าเรื่อง', '#ข่าวเทคโนโลยี'];
  const seenTag = new Set<string>();
  const dedupedTags: string[] = [];
  for (const rawTag of [...rawHashtags, '#รู้บ้างอินบ้าง']) {
    const clean = String(rawTag || '').trim();
    if (!clean) continue;
    const normalized = clean.startsWith('#') ? clean : `#${clean}`;
    const key = normalized.toLowerCase();
    if (seenTag.has(key)) continue;
    seenTag.add(key);
    dedupedTags.push(normalized);
  }
  // Keep 5-6 concise hashtags while ensuring #รู้บ้างอินบ้าง is always included once
  const brandTag = '#รู้บ้างอินบ้าง';
  const finalTags =
    dedupedTags.length <= 6
      ? dedupedTags
      : [...dedupedTags.filter((t) => t !== brandTag).slice(0, 5), brandTag];
  const tagsLine = finalTags.join(' ');
  const shortDesc =
    kit?.socialCaptionTh?.trim() ||
    `${project.title}${project.subtitle ? ` | ${project.subtitle}` : ''}`;
  const pinnedComment =
    kit?.pinnedCommentBaitTh?.trim() ||
    'ดูจบแล้วคิดยังไง หรืออยากให้เล่าเรื่องไหนต่อ คอมเมนต์ไว้ได้เลยครับ';
  const uploadPackText = [
    `=== TikTok Upload Pack : ${project.title} ===`,
    `Video (9:16): ${outputs['9:16']?.videoPath || primaryVideoPath}`,
    `Cover (9:16): ${outputs['9:16']?.thumbnailPath || primaryThumbnailPath}`,
    ...(outputs['16:9']
      ? [
          `Video (16:9): ${outputs['16:9'].videoPath}`,
          `Cover (16:9): ${outputs['16:9'].thumbnailPath}`,
        ]
      : []),
    '',
    '--- DESCRIPTION (ก๊อปวางช่อง Description บน TikTok) ---',
    `${shortDesc}`,
    tagsLine,
    '',
    '--- PINNED COMMENT (ปักหมุดหลังโพสต์) ---',
    pinnedComment,
    '',
  ].join('\n');
  fs.writeFileSync(path.join(outputDir, 'tiktok_upload_pack.txt'), uploadPackText, 'utf-8');

  // Clean up temporary webpack bundle directory (keep shots_cache & audio for instant re-renders!)
  try {
    fs.rmSync(bundleDir, { recursive: true, force: true });
  } catch {
    // ignore cleanup failure on Windows file lock
  }

  return {
    outputDir,
    projectJsonPath,
    masterAudioPath: audioMaster.masterAudioPath,
    outputs,
    primaryVideoPath,
    primaryThumbnailPath,
    totalCacheHits,
    totalRenderedShots,
  };
}
