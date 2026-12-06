import 'dotenv/config';
import path from 'node:path';
import type { LLMProviderName } from '../connectors/llm';
import type { TTSProviderName } from '../connectors/tts';
import { runCinemaPipeline } from '../pipeline/cinema-index';
import type { TargetPlatform } from '../shared/audience-intelligence-schema';
import type { VideoFormat } from '../shared/schema';
import type { DirectorStyleId } from '../shared/writers-room-schema';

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

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const concept = args.concept || args.topic;
  const scriptPath = args.script ? path.resolve(process.cwd(), args.script) : undefined;
  const seriesId = args.series;
  const episodeNumber = args.episode ? Number(args.episode) : undefined;
  const slug = args.slug;
  const targetSeconds = args.seconds ? Number(args.seconds) : 60;
  const fps = args.fps ? Number(args.fps) : 24;
  const voice = args.voice;
  const ttsProvider = args['tts-provider'] as TTSProviderName | undefined;
  const provider = args.provider as LLMProviderName | undefined;
  const model = args.model;
  const directorStyle = args.style as DirectorStyleId | undefined;
  const secondaryStyle = args['secondary-style'] as DirectorStyleId | undefined;
  const targetPlatform = args.platform as TargetPlatform | undefined;
  const refreshTrendsIfStale = args['refresh-trends'] === 'true';
  const concurrency = args.concurrency ? Number(args.concurrency) : 2;

  // --formats=both | 9:16 | 16:9 | 9:16,16:9
  const rawFormats = (args.formats || args.format || 'both').toLowerCase();
  let formats: VideoFormat[];
  if (rawFormats === 'both' || rawFormats === 'dual') {
    formats = ['9:16', '16:9'];
  } else {
    formats = rawFormats
      .split(',')
      .map((s) => s.trim())
      .filter((s): s is VideoFormat => s === '9:16' || s === '16:9');
    if (formats.length === 0) formats = ['9:16', '16:9'];
  }

  if (!concept && !scriptPath) {
    console.log(`
SakugaForge Full-Scale 2D Cinema Engine (5-Engine Audio-First Studio)
---------------------------------------------------------------------
Usage:
  npm run cinema -- --script episodes/cinema-demo.json --formats both
  npm run cinema -- --concept "วิศวกร AI ค้นพบว่าเซิร์ฟเวอร์ที่ตัดเน็ตแล้วกำลังส่งรหัสลับ" --seconds 60 --formats both

Options:
  --script <path>       Path to CinemaProject JSON file
  --concept <text>      Plot/topic for the 3-Agent Cinema Director Crew
  --series <seriesId>   Link to Series Bible JSON (auto-loads lore, locked cast & cliffhanger!)
  --episode <num>       Override episode number for serialized output
  --slug <name>         Output folder slug under output/<slug>
  --formats <mode>      both (default: 9:16 + 16:9) | 9:16 | 16:9
  --fps <24|30>         Cinema frame rate (default: 24)
  --seconds <num>       Target duration for AI screenwriter (default: 60)
  --voice <voiceId>     TTS voice (e.g. th-TH-NiwatNeural, Puck, Charon)
  --tts-provider <p>    edge-tts | gemini-tts | elevenlabs | openai-tts
  --concurrency <1-4>   Parallel shot render workers (default: 2)
  --provider <llm>      gemini | deepseek | openai | ollama | custom
  --model <name>        Override LLM model
`);
    process.exit(1);
  }

  console.log('\n🎬 SakugaForge Full-Scale 2D Cinema Engine (5-Engine Audio-First)');
  console.log(`   Formats: ${formats.join(' + ')} | FPS: ${fps} | Workers: ${concurrency}\n`);

  const startMs = Date.now();
  const result = await runCinemaPipeline({
    concept,
    scriptPath,
    seriesId,
    episodeNumber,
    directorStyle,
    secondaryStyle,
    targetPlatform,
    refreshTrendsIfStale,
    slug,
    targetSeconds,
    fps,
    formats,
    voice,
    ttsProvider,
    concurrency,
    llm: provider || model ? { provider, model } : undefined,
    onEvent: (ev) => {
      console.log(`[Step ${ev.stepNumber}/4 | ${String(ev.progress).padStart(3)}% ] ${ev.message}`);
    },
  });

  const elapsedSec = ((Date.now() - startMs) / 1000).toFixed(1);
  console.log(`\n✅ Cinema Production Complete in ${elapsedSec}s!`);
  console.log(`   Title        : ${result.project.title}`);
  if (result.project.seriesId) {
    console.log(`   Series Bible : ${result.project.seriesId} (EP.${result.project.episodeNumber || '?'})`);
  }
  console.log(`   Shots        : ${result.project.shots.length} (Cache Hits: ${result.render.totalCacheHits}, Rendered: ${result.render.totalRenderedShots})`);
  console.log(`   Hollywood FX : J-Cut=${result.audioMaster.jCutCount} | L-Cut=${result.audioMaster.lCutCount} | SilenceDrop=${result.audioMaster.silenceDropCount} | BGM=${result.project.bgmMode}`);
  if (result.audioMaster.earshotStats) {
    const es = result.audioMaster.earshotStats;
    console.log(
      `   Earshot SFX  : ${es.available ? 'ACTIVE' : 'FALLBACK'} | New=${es.generated} Cached=${es.cached} | Foley=${es.foleyPlaced} Ambience=${es.ambienceSpans}${es.auditLufs !== undefined ? ` | Measured=${es.auditLufs.toFixed(1)} LUFS` : ''}`
    );
  }
  console.log(`   Audio Master : ${result.render.masterAudioPath} (${result.audioMaster.totalDurationSec.toFixed(2)}s, -14 LUFS)`);
  for (const [fmt, out] of Object.entries(result.render.outputs)) {
    if (!out) continue;
    console.log(`   Video [${fmt}] : ${out.videoPath}`);
    console.log(`   Cover [${fmt}] : ${out.thumbnailPath}`);
  }
  console.log('');
}

main().catch((err) => {
  console.error('\n❌ Cinema Engine Error:', err instanceof Error ? err.message : err);
  process.exit(1);
});
