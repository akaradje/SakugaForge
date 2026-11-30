import { execFile } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { promisify } from 'node:util';
import ffmpegStatic from 'ffmpeg-static';
import {
  getChapterDurationInFrames,
  type EpisodeScript,
} from '../shared/schema';

const execFileAsync = promisify(execFile);

export interface RenderEpisodeOptions {
  episodeSlug: string;
  script: EpisodeScript;
  onChapterProgress?: (chapterIdx: number, totalChapters: number, title: string) => void;
  onStage?: (stage: 'chapters' | 'concat' | 'thumbnail', message: string) => void;
}

export interface RenderEpisodeResult {
  episodeDir: string;
  videoPath: string;
  thumbnailPath: string;
  scriptPath: string;
  chapterFiles: string[];
}

function resolveFfmpegPath(): string {
  if (ffmpegStatic && fs.existsSync(ffmpegStatic)) {
    return ffmpegStatic;
  }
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

/**
 * Compute starting HUD state at the beginning of each chapter so chapter-by-chapter
 * rendering keeps HUD counters (DAY / ฿) continuous across chapter cuts.
 */
function computeChapterStartHud(
  script: EpisodeScript,
  chapterIdx: number
): { startDay: number; startValue: number } {
  let currentDay = script.hudConfig.initialDay;
  let currentValue = script.hudConfig.initialValue;

  for (let c = 0; c < chapterIdx; c++) {
    for (const scene of script.chapters[c].scenes) {
      if (scene.hudUpdate) {
        if (typeof scene.hudUpdate.day === 'number') {
          currentDay = scene.hudUpdate.day;
        }
        if (typeof scene.hudUpdate.value === 'number') {
          currentValue = scene.hudUpdate.value;
        } else if (typeof scene.hudUpdate.delta === 'number') {
          currentValue += scene.hudUpdate.delta;
        }
      }
    }
  }

  return { startDay: currentDay, startValue: currentValue };
}

/**
 * Renders an episode chapter-by-chapter via Remotion CLI, concatenates them using ffmpeg
 * into `output/<slug>/final.mp4`, and renders `output/<slug>/thumbnail.png`.
 */
export async function renderEpisode(
  options: RenderEpisodeOptions
): Promise<RenderEpisodeResult> {
  const { episodeSlug, script } = options;
  const outputDir = path.resolve(process.cwd(), 'output', episodeSlug);
  const chaptersDir = path.join(outputDir, 'chapters');
  const propsDir = path.join(outputDir, 'props');

  fs.mkdirSync(chaptersDir, { recursive: true });
  fs.mkdirSync(propsDir, { recursive: true });

  // Persist final hydrated script (with audioPaths & measured durationInFrames)
  const scriptPath = path.join(outputDir, 'episode.json');
  fs.writeFileSync(scriptPath, JSON.stringify(script, null, 2), 'utf-8');

  const remotionEntry = path.resolve(process.cwd(), 'remotion', 'index.ts');
  const { cmd: remotionCmd, prefixArgs } = resolveRemotionBin();
  const isVertical = script.format === '9:16';
  const chapterCompId = isVertical ? 'Chapter9x16' : 'Chapter16x9';
  const thumbCompId = isVertical ? 'Thumbnail9x16' : 'Thumbnail16x9';

  const chapterFiles: string[] = [];
  const totalChapters = script.chapters.length;

  options.onStage?.('chapters', `กำลังเรนเดอร์ ${totalChapters} บทผ่าน Remotion CLI...`);

  for (let i = 0; i < totalChapters; i++) {
    const chapter = script.chapters[i];
    const startHud = computeChapterStartHud(script, i);
    const chapterFrames = getChapterDurationInFrames(chapter);

    options.onChapterProgress?.(i + 1, totalChapters, chapter.title);

    const chapterFile = path.join(
      chaptersDir,
      `chapter_${String(i + 1).padStart(2, '0')}.mp4`
    );
    const propsFile = path.join(
      propsDir,
      `chapter_${String(i + 1).padStart(2, '0')}.json`
    );

    const inputProps = {
      script,
      chapterIndex: i,
      startDay: startHud.startDay,
      startValue: startHud.startValue,
      durationInFrames: chapterFrames,
    };
    fs.writeFileSync(propsFile, JSON.stringify(inputProps), 'utf-8');

    const args = [
      ...prefixArgs,
      'render',
      remotionEntry,
      chapterCompId,
      chapterFile,
      `--props=${propsFile}`,
      '--codec=h264',
      '--pixel-format=yuv420p',
      '--audio-codec=aac',
      '--log=error',
      '--overwrite',
    ];

    await execFileAsync(remotionCmd, args, {
      cwd: process.cwd(),
      maxBuffer: 50 * 1024 * 1024,
      env: { ...process.env },
    });

    if (!fs.existsSync(chapterFile)) {
      throw new Error(`Expected rendered chapter file not found: ${chapterFile}`);
    }
    chapterFiles.push(chapterFile);
  }

  // Concatenate chapters via ffmpeg into final.mp4
  options.onStage?.('concat', 'กำลังรวมไฟล์ทุกบทเป็น final.mp4 ด้วย ffmpeg...');
  const finalVideoPath = path.join(outputDir, 'final.mp4');

  if (chapterFiles.length === 1) {
    fs.copyFileSync(chapterFiles[0], finalVideoPath);
  } else {
    const concatListPath = path.join(outputDir, 'concat_list.txt');
    const concatLines = chapterFiles.map((f) => {
      const normalized = f.replace(/\\/g, '/').replace(/'/g, "'\\''");
      return `file '${normalized}'`;
    });
    fs.writeFileSync(concatListPath, concatLines.join('\n'), 'utf-8');

    const ffmpegPath = resolveFfmpegPath();
    try {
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
          '-c',
          'copy',
          '-movflags',
          '+faststart',
          finalVideoPath,
        ],
        { maxBuffer: 20 * 1024 * 1024 }
      );
    } catch {
      // Fallback re-encode if stream parameters ever differ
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
          '-c:v',
          'libx264',
          '-pix_fmt',
          'yuv420p',
          '-c:a',
          'aac',
          '-movflags',
          '+faststart',
          finalVideoPath,
        ],
        { maxBuffer: 20 * 1024 * 1024 }
      );
    }
  }

  // Render thumbnail.png using Remotion still
  options.onStage?.('thumbnail', 'กำลังเรนเดอร์ภาพปก thumbnail.png...');
  const thumbnailPath = path.join(outputDir, 'thumbnail.png');
  const thumbPropsFile = path.join(propsDir, 'thumbnail.json');
  fs.writeFileSync(thumbPropsFile, JSON.stringify({ script }), 'utf-8');

  await execFileAsync(
    remotionCmd,
    [
      ...prefixArgs,
      'still',
      remotionEntry,
      thumbCompId,
      thumbnailPath,
      `--props=${thumbPropsFile}`,
      '--image-format=png',
      '--log=error',
      '--overwrite',
    ],
    {
      cwd: process.cwd(),
      maxBuffer: 20 * 1024 * 1024,
      env: { ...process.env },
    }
  );

  // Write episode metadata summary for Dashboard history
  const metaPath = path.join(outputDir, 'meta.json');
  const totalFrames = script.chapters.reduce(
    (sum, ch) => sum + getChapterDurationInFrames(ch),
    0
  );
  const meta = {
    slug: episodeSlug,
    title: script.title,
    subtitle: script.subtitle || '',
    format: script.format,
    voice: script.voice,
    chapters: script.chapters.length,
    scenes: script.chapters.reduce((s, c) => s + c.scenes.length, 0),
    durationSeconds: Math.round((totalFrames / (script.fps || 30)) * 10) / 10,
    createdAt: new Date().toISOString(),
    videoFile: 'final.mp4',
    thumbnailFile: 'thumbnail.png',
  };
  fs.writeFileSync(metaPath, JSON.stringify(meta, null, 2), 'utf-8');

  return {
    episodeDir: outputDir,
    videoPath: finalVideoPath,
    thumbnailPath,
    scriptPath,
    chapterFiles,
  };
}
