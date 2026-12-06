import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import type { LLMProviderName } from '../connectors/llm';
import {
  auditVisualImmersionAndStaging,
  buildAudienceIntelligencePromptBlock,
  loadAudienceMemory,
  loadAudiencePulse,
  recordAudienceFeedback,
  refreshAudiencePulse,
} from '../pipeline/audience-intelligence';
import type { TargetPlatform } from '../shared/audience-intelligence-schema';
import { CinemaProjectSchema } from '../shared/cinema-schema';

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
  const provider = args.provider as LLMProviderName | undefined;
  const model = args.model;
  const llm = provider || model ? { provider, model } : undefined;

  if (args.refresh === 'true') {
    console.log('\n🌐 SakugaForge v11.0 : Refreshing Live Audience Trend Pulse...\n');
    const res = await refreshAudiencePulse({
      focusNiche: args.niche,
      market: args.market,
      llm,
      onProgress: (msg) => console.log(`  [PULSE] ${msg}`),
    });
    console.log(`\n✅ Audience Pulse Updated!`);
    console.log(`   Method     : ${res.pulse.sourceMethod} (Live Search: ${res.liveSearchUsed})`);
    console.log(`   Updated At : ${res.pulse.updatedAt}`);
    console.log(`   Saved To   : ${res.savedPath}`);
    console.log(`   Formats    : ${res.pulse.trendingFormats.map((f) => f.id).join(', ')}`);
    console.log(`   Sources    : ${res.pulse.sources.length}\n`);
    return;
  }

  if (args['audit-script']) {
    const absPath = path.resolve(process.cwd(), args['audit-script']);
    const raw = JSON.parse(fs.readFileSync(absPath, 'utf-8'));
    const project = CinemaProjectSchema.parse(raw);
    const audit = auditVisualImmersionAndStaging(project);

    console.log('\n╔══════════════════════════════════════════════════════════════════╗');
    console.log(
      `║  🎬 VISUAL SCENE & FULL-BODY IMMERSION AUDIT: ${String(audit.visualImmersionScore).padStart(3)}/100 ${audit.passedCinematicBar ? '✅ PASS' : '⚠️ FLAT'}   ║`
    );
    console.log('╚══════════════════════════════════════════════════════════════════╝');
    console.log(`   Title                : ${project.title}`);
    console.log(`   Total Shots          : ${audit.totalShots}`);
    console.log(`   Unique Settings      : ${audit.uniqueSettings} (${audit.settingsUsed.join(', ')})`);
    console.log(`   Full-Body / Wide     : ${audit.fullBodyOrWideShots}/${audit.totalShots} (${Math.round((audit.fullBodyOrWideShots / Math.max(1, audit.totalShots)) * 100)}%)`);
    console.log(`   Action Plate Shots   : ${audit.actionPlateShots}`);
    console.log(`   B-Roll / Cutaways    : ${audit.brollOrPropCutawayShots}`);
    console.log(`   Talking-Head Only    : ${audit.talkingHeadOnlyShots}/${audit.totalShots} (${audit.talkingHeadRatioPct}% | max streak: ${audit.maxConsecutiveTalkingHeads})`);
    console.log(`   Painted Set Ready    : ${audit.paintedSceneCoveragePct}%`);
    console.log(`   Shot Scale Variety   : ${audit.shotScaleVarietyCount} scales`);
    if (audit.strengthsTh.length > 0) {
      console.log('\n   ✨ Strengths:');
      for (const s of audit.strengthsTh) console.log(`      + ${s}`);
    }
    if (audit.issuesTh.length > 0) {
      console.log('\n   🔧 Issues to Fix:');
      for (const w of audit.issuesTh) console.log(`      - ${w}`);
    }
    console.log('');
    return;
  }

  if (args['log-feedback'] === 'true') {
    if (!args.slug || !args.title) {
      throw new Error('Missing --slug and --title for --log-feedback');
    }
    const { entry, filePath } = recordAudienceFeedback({
      slug: args.slug,
      title: args.title,
      platform: (args.platform as TargetPlatform) || 'tiktok_9x16',
      genre: args.genre,
      directorStyle: args.style,
      hookType: args.hook,
      views: args.views ? Number(args.views) : 0,
      completionRatePct: args.completion ? Number(args.completion) : undefined,
      avgWatchSec: args['avg-watch'] ? Number(args['avg-watch']) : undefined,
      shares: args.shares ? Number(args.shares) : 0,
      saves: args.saves ? Number(args.saves) : 0,
      comments: args.comments ? Number(args.comments) : 0,
      followsGained: args.follows ? Number(args.follows) : 0,
      notesTh: args.notes,
    });
    console.log(`\n✅ Logged Audience Feedback for "${entry.title}" -> ${filePath}\n`);
    return;
  }

  if (args.brief === 'true') {
    console.log(
      '\n' +
        buildAudienceIntelligencePromptBlock({
          targetPlatform: (args.platform as TargetPlatform) || 'dual',
          isKnowledge: args.knowledge === 'true',
        }) +
        '\n'
    );
    return;
  }

  // Default: --status
  const { pulse, isStale, ageDays, fromDisk } = loadAudiencePulse();
  const memory = loadAudienceMemory();
  console.log('\n📊 SakugaForge v11.0 Audience Intelligence & Trend Pulse Status');
  console.log('----------------------------------------------------------------');
  console.log(`   Market          : ${pulse.market}`);
  console.log(`   Source Method   : ${pulse.sourceMethod} (${fromDisk ? 'cached on disk' : 'built-in 2026 research baseline'})`);
  console.log(`   Updated At      : ${pulse.updatedAt} (${ageDays} days old | ${isStale ? '⚠️ STALE — run --refresh' : '✅ FRESH'})`);
  console.log(`   Benchmarks      : First cut <= ${pulse.retentionBenchmarks.firstCutMaxSec}s | Visual shift every ${pulse.retentionBenchmarks.visualShiftEverySec[0]}-${pulse.retentionBenchmarks.visualShiftEverySec[1]}s | Sweet spot ${pulse.retentionBenchmarks.sweetSpotSeconds[0]}-${pulse.retentionBenchmarks.sweetSpotSeconds[1]}s`);
  console.log(`   Trending Formats: ${pulse.trendingFormats.length}`);
  for (const f of pulse.trendingFormats) {
    console.log(`     • [${f.id}] ${f.nameTh} (${f.idealDurationSec[0]}-${f.idealDurationSec[1]}s)`);
  }
  console.log(`   Channel Memory  : ${memory.entries.length} logged episodes (${memory.channelName} ${memory.channelHandle})`);
  console.log('\nCommands:');
  console.log('   npm.cmd run audience-pulse -- --status');
  console.log('   npm.cmd run audience-pulse -- --refresh');
  console.log('   npm.cmd run audience-pulse -- --brief [--knowledge] [--platform tiktok_9x16]');
  console.log('   npm.cmd run audience-pulse -- --audit-script episodes/<file>.json');
  console.log('   npm.cmd run audience-pulse -- --log-feedback --slug <slug> --title "<title>" --views 52000 --completion 64 --shares 420 --saves 890 --comments 115\n');
}

main().catch((err) => {
  console.error('\n❌ Audience Pulse Error:', err instanceof Error ? err.message : err);
  process.exit(1);
});
