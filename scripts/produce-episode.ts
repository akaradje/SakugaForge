import 'dotenv/config';
import { execFile } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { promisify } from 'node:util';
import type { TTSProviderName } from '../connectors/tts';
import { resolvePythonExecutable } from '../connectors/tts';
import { runCinemaPipeline } from '../pipeline/cinema-index';
import { CinemaProjectSchema, type CinemaProject } from '../shared/cinema-schema';
import type { VideoFormat } from '../shared/schema';

const execFileAsync = promisify(execFile);

/**
 * SakugaForge v17.0 : Continuous Serialized Blockbuster Drama Production Orchestrator
 * -----------------------------------------------------------------------------------
 * Single-command end-to-end producer for EP.1 -> EP.2 -> EP.N:
 *   1. Pre-flight Director Audit (Zod schema, Series Bible lock, Forbidden "ding" SFX check, plate check)
 *   2. Full 5-Engine Pipeline (SakugaDepth 2.5D -> SakugaAlive v17.0 Face Rigs -> SakugaHybrid Bursts -> 5-Stem Audio -> Render + Watermark + IMAX Cover)
 *   3. Automated TikTok Upload Kit generation (`output/<slug>/tiktok_upload_pack.txt`)
 *   4. Automated Motion Entropy QA Contact Sheet (`output/<slug>/qa/contact_sheet.jpg`)
 *   5. Optional Series Bible Continuity Handoff (`--update-bible`) for the next episode!
 */

const FORBIDDEN_DRAMA_STINGERS = new Set(['alert', 'ding', 'glitch_hit', 'pop', 'fail']);
const FORBIDDEN_EARSHOT_IDS = new Set(['coin/bright', 'note/fm_bell', 'ui/chime', 'bell/ding']);

function parseArgs(argv: string[]) {
  const args: Record<string, string> = {};
  for (let i = 0; i < argv.length; i++) {
    const token = argv[i];
    if (token.startsWith('--')) {
      const key = token.slice(2);
      const next = argv[i + 1];
      if (next && !next.startsWith('--')) {
        args[key] = next;
        i++;
      } else {
        args[key] = 'true';
      }
    }
  }
  return args;
}

function runPreflightAudit(project: CinemaProject, formats: VideoFormat[]) {
  const errors: string[] = [];
  const warnings: string[] = [];
  const missingPlates: string[] = [];

  // 1. Series Bible continuity verification
  if (project.seriesId) {
    const biblePath = path.resolve(process.cwd(), 'series', `${project.seriesId}.bible.json`);
    if (fs.existsSync(biblePath)) {
      try {
        const bible = JSON.parse(fs.readFileSync(biblePath, 'utf-8'));
        const bibleActorIds = new Set<string>((bible.cast || bible.actors || []).map((a: { id: string }) => a.id));
        if (bibleActorIds.size > 0) {
          for (const actor of project.actors) {
            if (!bibleActorIds.has(actor.id)) {
              warnings.push(`New cast member '${actor.id}' (${actor.name}) not yet registered in series/${project.seriesId}.bible.json`);
            }
          }
        }
      } catch (err) {
        warnings.push(`Could not parse Series Bible ${biblePath}: ${err instanceof Error ? err.message : String(err)}`);
      }
    } else {
      warnings.push(`Series Bible not found at series/${project.seriesId}.bible.json`);
    }
  }

  // 2. Hollywood Blockbuster Audio Hygiene Gate (Zero "Ding-Ding" Law!)
  const isDrama =
    project.presentationMode === 'blockbuster_vertical' ||
    project.genre === 'thriller' ||
    project.genre === 'anime_action';
  if (isDrama && project.bgmMode !== 'earshot_adaptive') {
    warnings.push(`Blockbuster drama uses bgmMode='${project.bgmMode}' instead of recommended 'earshot_adaptive'`);
  }

  for (const shot of project.shots) {
    if (isDrama && shot.audio.sfxStinger && FORBIDDEN_DRAMA_STINGERS.has(shot.audio.sfxStinger)) {
      errors.push(`${shot.shotId}: Forbidden UI/electronic sfxStinger='${shot.audio.sfxStinger}' in blockbuster drama (use pinned Earshot stingerSoundId instead!)`);
    }
    const sd = shot.soundDesign;
    if (sd) {
      if (sd.stingerSoundId && FORBIDDEN_EARSHOT_IDS.has(sd.stingerSoundId)) {
        errors.push(`${shot.shotId}: Forbidden metallic chime stingerSoundId='${sd.stingerSoundId}'`);
      }
      for (const f of sd.foleyEvents || []) {
        if (f.soundId && FORBIDDEN_EARSHOT_IDS.has(f.soundId)) {
          errors.push(`${shot.shotId}/${f.id}: Forbidden metallic chime foley soundId='${f.soundId}'`);
        }
      }
    }

    // 3. Visual plate availability & SakugaAlive readiness check
    for (const beat of shot.visualBeats || []) {
      if (beat.kind === 'vector_stage') continue;
      if (formats.includes('9:16') && beat.still9x16) {
        const abs = path.resolve(process.cwd(), 'public', beat.still9x16.replace(/^\/+/, ''));
        if (!fs.existsSync(abs)) missingPlates.push(`${shot.shotId}/${beat.beatId} -> public/${beat.still9x16}`);
      }
      if (formats.includes('16:9') && beat.still16x9) {
        const abs = path.resolve(process.cwd(), 'public', beat.still16x9.replace(/^\/+/, ''));
        if (!fs.existsSync(abs)) missingPlates.push(`${shot.shotId}/${beat.beatId} -> public/${beat.still16x9}`);
      }
    }
  }

  return { errors, warnings, missingPlates };
}

function writeTiktokUploadPack(project: CinemaProject, outputDir: string, primaryVideoPath: string, primaryThumbPath: string): string {
  const kit = project.viralFandomKit;
  const channel = project.channelWatermark?.channelName || 'รู้บ้าง อินบ้าง';
  const handle = project.channelWatermark?.handle || '@roobanginbang';
  const caption =
    kit?.socialCaptionTh ||
    `${project.title}${project.subtitle ? ` — ${project.subtitle}` : ''}`;
  const hashtags = (kit?.hashtags && kit.hashtags.length > 0
    ? kit.hashtags
    : ['#รู้บ้างอินบ้าง', '#ละครสั้นแนวตั้ง', '#อนิเมะสืบสวน', '#หนังสั้นอนิเมะ', '#SakugaForge']
  ).join(' ');
  const pinned =
    kit?.pinnedCommentBaitTh ||
    `ดูจบแล้วจับเบาะแสได้ตั้งแต่ช็อตไหนครับ? คอมเมนต์เดาตอนต่อไปกันเลย! 🔍👇`;

  const txt = [
    `================================================================`,
    `TIKTOK UPLOAD KIT — ${channel} (${handle})`,
    `Title   : ${project.title}`,
    `Engine  : SakugaForge v19.1 (ElevenLabs v3 Cinema Audio + SakugaAlive™ v19.1 Natural-Lip 24fps + SakugaDepth™)`,
    `Video   : ${primaryVideoPath}`,
    `Cover   : ${primaryThumbPath}`,
    `================================================================`,
    ``,
    `[1] TIKTOK DESCRIPTION + HASHTAGS (ก๊อปวางทันที)`,
    `----------------------------------------------------------------`,
    `${caption}`,
    `${hashtags}`,
    ``,
    `[2] PINNED COMMENT (ปักหมุดชวนคอมเมนต์)`,
    `----------------------------------------------------------------`,
    `${pinned}`,
    ``,
    ...(kit?.quotableAudioHookTh
      ? [
          `[3] QUOTABLE HOOK / COVER LINE`,
          `----------------------------------------------------------------`,
          `"${kit.quotableAudioHookTh}"`,
          ``,
        ]
      : []),
    ...(project.cliffhanger
      ? [
          `[4] NEXT EPISODE CLIFFHANGER HANDOFF`,
          `----------------------------------------------------------------`,
          `${project.cliffhanger}`,
          ``,
        ]
      : []),
  ].join('\n');

  const outPath = path.join(outputDir, 'tiktok_upload_pack.txt');
  fs.writeFileSync(outPath, txt, 'utf-8');
  return outPath;
}

function updateSeriesBibleContinuity(project: CinemaProject): string | null {
  if (!project.seriesId) return null;
  const biblePath = path.resolve(process.cwd(), 'series', `${project.seriesId}.bible.json`);
  if (!fs.existsSync(biblePath)) return null;

  const bible = JSON.parse(fs.readFileSync(biblePath, 'utf-8'));
  const epNum = project.episodeNumber || 1;
  bible.episodes = Array.isArray(bible.episodes) ? bible.episodes : [];
  const entry = {
    episodeNumber: epNum,
    slug: project.slug,
    title: project.title,
    summary: project.episodeSummary || '',
    cliffhanger: project.cliffhanger || '',
    producedAt: new Date().toISOString(),
  };
  const existingIdx = bible.episodes.findIndex((e: { episodeNumber?: number; slug?: string }) => e.episodeNumber === epNum || e.slug === project.slug);
  if (existingIdx >= 0) bible.episodes[existingIdx] = entry;
  else bible.episodes.push(entry);

  if (project.openPlotThreads && project.openPlotThreads.length > 0) {
    bible.openPlotThreads = project.openPlotThreads;
  }
  if (project.resolvedPlotThreads && project.resolvedPlotThreads.length > 0) {
    const prev = Array.isArray(bible.resolvedPlotThreads) ? bible.resolvedPlotThreads : [];
    bible.resolvedPlotThreads = Array.from(new Set([...prev, ...project.resolvedPlotThreads]));
  }
  bible.lastCliffhanger = project.cliffhanger || bible.lastCliffhanger;
  bible.updatedAt = new Date().toISOString();

  fs.writeFileSync(biblePath, JSON.stringify(bible, null, 2), 'utf-8');
  return biblePath;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (!args.script) {
    console.log(`
SakugaForge v17.0 — Continuous Serialized Blockbuster Drama Producer
--------------------------------------------------------------------
Usage:
  npm.cmd run produce -- --script episodes/locked-room-whistle-3am-ep1.json --formats 9:16 --tts-provider edge-tts --concurrency 2

Options:
  --script <path>        Episode CinemaProject JSON path (required)
  --formats <mode>       9:16 (default for vertical drama) | 16:9 | both
  --tts-provider <p>     edge-tts | gemini-tts | elevenlabs | openai-tts
  --concurrency <1-4>    Parallel shot workers (default: 2)
  --force-alive          Force-rebuild SakugaAlive v17.0 face rigs before rendering
  --skip-qa              Skip post-render Motion Entropy contact sheet QA
  --update-bible         Write episode summary & cliffhanger back into series/<seriesId>.bible.json
  --audit-only           Run pre-flight Director & Audio Hygiene audit without rendering
`);
    process.exit(1);
  }

  const scriptAbs = path.resolve(process.cwd(), args.script);
  if (!fs.existsSync(scriptAbs)) {
    throw new Error(`Episode script not found: ${scriptAbs}`);
  }

  const rawFormats = (args.formats || '9:16').toLowerCase();
  const formats: VideoFormat[] =
    rawFormats === 'both' || rawFormats === 'dual'
      ? ['9:16', '16:9']
      : rawFormats
          .split(',')
          .map((s) => s.trim())
          .filter((s): s is VideoFormat => s === '9:16' || s === '16:9');
  if (formats.length === 0) formats.push('9:16');

  const rawJson = JSON.parse(fs.readFileSync(scriptAbs, 'utf-8'));
  const project = CinemaProjectSchema.parse(rawJson);

  console.log(`\n🎬 SakugaForge v19.1 Blockbuster Series Producer`);
  console.log(`   Episode  : ${project.title} (${project.slug})`);
  console.log(`   Series   : ${project.seriesId || 'standalone'} | EP.${project.episodeNumber || 1} | Mode: ${project.presentationMode}`);
  console.log(`   Formats  : ${formats.join(' + ')} | FPS: ${project.fps || 24}\n`);

  // Stage 0: Director Pre-Flight Audit
  console.log(`[Stage 0/5] Running Director Pre-Flight & Hollywood Audio Hygiene Audit...`);
  const audit = runPreflightAudit(project, formats);
  for (const w of audit.warnings) console.warn(`   ⚠️  ${w}`);
  for (const m of audit.missingPlates) console.warn(`   🖼️  Missing plate: ${m}`);
  if (audit.errors.length > 0) {
    for (const e of audit.errors) console.error(`   ❌ ${e}`);
    throw new Error(`Pre-flight Director Audit failed with ${audit.errors.length} blocking issue(s).`);
  }
  console.log(`   ✅ Pre-flight PASS (0 audio-hygiene violations, ${audit.missingPlates.length} missing plate(s))\n`);

  if (args['audit-only'] === 'true') {
    process.exit(0);
  }

  const pyExe = resolvePythonExecutable();

  // Optional forced SakugaAlive rebuild before pipeline
  if (args['force-alive'] === 'true') {
    console.log(`[Stage 0.5/5] Force-rebuilding SakugaAlive v17.0 face rigs...`);
    const aliveScript = path.resolve(process.cwd(), 'scripts', 'alive_face_builder.py');
    await execFileAsync(pyExe, [aliveScript, '--episode', scriptAbs, '--force'], {
      cwd: process.cwd(),
      timeout: 180_000,
      maxBuffer: 10 * 1024 * 1024,
    });
  }

  // Stage 1-4: Run Core 5-Engine Cinema Pipeline (Depth + Alive + Burst + Audio + Parallel Render + Watermark + Poster)
  const startMs = Date.now();
  const result = await runCinemaPipeline({
    scriptPath: scriptAbs,
    slug: project.slug,
    formats,
    fps: project.fps || 24,
    ttsProvider: (args['tts-provider'] as TTSProviderName | undefined) || undefined,
    concurrency: args.concurrency ? Number(args.concurrency) : 2,
    onEvent: (ev) => {
      console.log(`[Stage ${ev.stepNumber}/4 | ${String(ev.progress).padStart(3)}%] ${ev.message}`);
    },
  });

  // Stage 5: TikTok Upload Kit + Motion Entropy QA + Series Bible Continuity Update
  const uploadPackPath = writeTiktokUploadPack(
    result.project,
    result.render.outputDir,
    result.render.primaryVideoPath,
    result.render.primaryThumbnailPath
  );
  console.log(`\n📦 TikTok Upload Pack : ${uploadPackPath}`);

  if (args['skip-qa'] !== 'true') {
    const qaScript = path.resolve(process.cwd(), 'scripts', 'motion_entropy_analyzer.py');
    if (fs.existsSync(qaScript) && fs.existsSync(result.render.primaryVideoPath)) {
      const qaDir = path.join(result.render.outputDir, 'qa');
      fs.mkdirSync(qaDir, { recursive: true });
      const sheetPath = path.join(qaDir, 'contact_sheet.jpg');
      try {
        const { stdout } = await execFileAsync(
          pyExe,
          [qaScript, '--video', result.render.primaryVideoPath, '--out-sheet', sheetPath],
          { cwd: process.cwd(), timeout: 120_000, maxBuffer: 10 * 1024 * 1024 }
        );
        console.log(`🔍 Motion Entropy QA  : ${sheetPath}`);
        const trimmed = stdout.trim();
        if (trimmed) console.log(`   ${trimmed.split('\n').slice(-2).join(' | ')}`);
      } catch (err) {
        console.warn(`   ⚠️ Motion QA warning: ${err instanceof Error ? err.message : String(err)}`);
      }
    }
  }

  if (args['update-bible'] === 'true') {
    const updatedBible = updateSeriesBibleContinuity(result.project);
    if (updatedBible) {
      console.log(`📚 Series Bible Synced: ${updatedBible}`);
    }
  }

  const elapsedSec = ((Date.now() - startMs) / 1000).toFixed(1);
  console.log(`\n✅ Blockbuster Episode Production Complete in ${elapsedSec}s!`);
  console.log(`   Video  : ${result.render.primaryVideoPath}`);
  console.log(`   Cover  : ${result.render.primaryThumbnailPath}`);
  console.log(`   Audio  : ${result.render.masterAudioPath} (${result.audioMaster.totalDurationSec.toFixed(2)}s)\n`);
}

main().catch((err) => {
  console.error('\n❌ Produce Episode Error:', err instanceof Error ? err.message : err);
  process.exit(1);
});
