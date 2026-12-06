import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import type { LLMProviderName } from '../connectors/llm';
import { auditVisualImmersionAndStaging } from '../pipeline/audience-intelligence';
import { generateCinemaProjectWithAgents } from '../pipeline/cinema-agents';
import { listDirectorStyles } from '../pipeline/director-styles';
import {
  auditExistingCinemaProject,
  forgeSeriesUniverseWithWritersRoom,
} from '../pipeline/writers-room';
import type { TargetPlatform } from '../shared/audience-intelligence-schema';
import { CinemaProjectSchema } from '../shared/cinema-schema';
import { DirectorStyleIdSchema, type DirectorStyleId, type ScriptScorecard } from '../shared/writers-room-schema';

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

function printScorecard(sc: ScriptScorecard) {
  console.log('\n╔══════════════════════════════════════════════════════════════════╗');
  console.log(
    `║  🏆 AUTEUR SCRIPT DOCTOR SCORECARD: ${String(sc.overallScore).padStart(3)}/100 (Grade ${sc.grade.padEnd(2)}) ${sc.passedGreenlight ? '✅ GREENLIGHT' : '⚠️ NEEDS WORK'}  ║`
  );
  console.log('╚══════════════════════════════════════════════════════════════════╝');
  const p = sc.pillars;
  const rows: Array<[string, number, string]> = [
    ['1. Opening Hook (0–2.5s)      ', p.hookPower.score, p.hookPower.note],
    ['2. But / Therefore Causality  ', p.causalityTightness.score, p.causalityTightness.note],
    ['3. Character Depth (Want/Lie) ', p.characterDepth.score, p.characterDepth.note],
    ['4. Subtext & Show-Don’t-Tell  ', p.subtextShowDontTell.score, p.subtextShowDontTell.note],
    ['5. Pacing & Tonal Whiplash    ', p.emotionalPacingAndWhiplash.score, p.emotionalPacingAndWhiplash.note],
    ['6. Thai Spoken Dialogue Craft ', p.dialogueCraftThai.score, p.dialogueCraftThai.note],
    ['7. Zeigarnik Cliffhanger      ', p.cliffhangerZeigarnik.score, p.cliffhangerZeigarnik.note],
    ['8. Viral Share & Fandom Kit   ', p.viralShareAndFandom.score, p.viralShareAndFandom.note],
  ];
  if (p.visualSceneImmersion) {
    rows.push(['9. Full-Scene & Full-Body     ', p.visualSceneImmersion.score, p.visualSceneImmersion.note]);
  }
  if (p.audienceTrendRetentionFit) {
    rows.push(['10. Audience Trend & Loop Fit ', p.audienceTrendRetentionFit.score, p.audienceTrendRetentionFit.note]);
  }
  for (const [label, score, note] of rows) {
    console.log(`   ${label} : ${String(score).padStart(3)}/100 — ${note}`);
  }
  if (sc.deterministicChecks.length > 0) {
    console.log('\n   📐 Structural Audit:');
    for (const c of sc.deterministicChecks) console.log(`      ${c}`);
  }
  if (sc.strengths.length > 0) {
    console.log('\n   ✨ Strengths:');
    for (const s of sc.strengths) console.log(`      + ${s}`);
  }
  if (sc.weaknesses.length > 0) {
    console.log('\n   🔧 Weaknesses / Punch-Up Targets:');
    for (const w of sc.weaknesses) console.log(`      - ${w}`);
  }
  console.log(`\n   🎬 Verdict: ${sc.verdictTh}\n`);
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const mode = (args.mode || 'help').toLowerCase();
  const provider = args.provider as LLMProviderName | undefined;
  const model = args.model;
  const llm = provider || model ? { provider, model } : undefined;

  const parseStyle = (raw?: string): DirectorStyleId | undefined => {
    if (!raw) return undefined;
    const res = DirectorStyleIdSchema.safeParse(raw);
    if (!res.success) {
      throw new Error(
        `Unknown --style "${raw}". Available: ${listDirectorStyles()
          .map((s) => s.id)
          .join(', ')}`
      );
    }
    return res.data;
  };

  if (mode === 'styles') {
    console.log('\n🎬 SakugaForge v9 — Available Auteur Director DNA Styles:\n');
    for (const st of listDirectorStyles()) {
      console.log(`  • ${st.id}`);
      console.log(`    ${st.nameTh} (${st.nameEn})`);
      console.log(`    DNA: ${st.inspirations.join(' × ')}`);
      console.log(`    เหมาะกับ: ${st.bestForTh}\n`);
    }
    return;
  }

  if (mode === 'series') {
    const premise = args.concept || args.premise || args.topic;
    if (!premise) throw new Error('Missing --concept "<1-sentence series premise>"');
    const style = parseStyle(args.style);
    const secondaryStyle = parseStyle(args['secondary-style']);

    const { bible, savedPath } = await forgeSeriesUniverseWithWritersRoom({
      premise,
      directorStyle: style,
      secondaryStyle,
      saveToDisk: args['no-save'] !== 'true',
      llm,
      onProgress: (msg) => console.log(`[Writers' Room] ${msg}`),
    });

    console.log(`\n✅ Forged Award-Grade Series Bible: "${bible.seriesTitle}" (${bible.seriesId})`);
    if (savedPath) console.log(`   Saved to : ${savedPath}`);
    console.log(`   Tagline  : ${bible.tagline}`);
    console.log(`   Cast (${bible.recurringActors.length}):`);
    for (const a of bible.recurringActors) {
      console.log(
        `     - ${a.name} (${a.id}, ${a.role}): Want="${a.psychology?.externalWant || '-'}" | Lie="${a.psychology?.theLie || '-'}" | Catchphrase="${a.psychology?.catchphrase || '-'}"`
      );
    }
    if (bible.seasonArc && bible.seasonArc.length > 0) {
      console.log(`   Season 1 Arc (${bible.seasonArc.length} EPs):`);
      for (const ep of bible.seasonArc) {
        console.log(`     EP.${ep.episodeNumber} "${ep.workingTitle}" [${ep.arcFunction}] -> ${ep.keyTwistOrPayoff}`);
      }
    }
    console.log('');
    return;
  }

  if (mode === 'episode') {
    const concept = args.concept || args.topic;
    if (!concept) throw new Error('Missing --concept "<episode plot>"');
    const style = parseStyle(args.style);
    const secondaryStyle = parseStyle(args['secondary-style']);
    const seriesId = args.series;
    const episodeNumber = args.episode ? Number(args.episode) : undefined;
    const targetSeconds = args.seconds ? Number(args.seconds) : 65;
    const targetPlatform = (args.platform as TargetPlatform) || 'dual';
    const refreshTrendsIfStale = args['refresh-trends'] === 'true';
    const minScriptScore = args['min-score'] ? Number(args['min-score']) : 85;
    const enableRewritePass = args['no-rewrite'] !== 'true';

    console.log('\n🎬 SakugaForge Auteur Writers’ Room v11.0 — Developing Full-Scene Episode Screenplay...\n');
    const project = await generateCinemaProjectWithAgents({
      concept,
      seriesId,
      episodeNumber,
      directorStyle: style,
      secondaryStyle,
      targetSeconds,
      targetPlatform,
      refreshTrendsIfStale,
      minScriptScore,
      enableRewritePass,
      llm,
      onAgentProgress: (agent, msg) => {
        console.log(`[${agent.toUpperCase().padEnd(15)}] ${msg}`);
      },
    });

    if (project.scriptScorecard) {
      printScorecard(project.scriptScorecard);
    }

    const visualAudit = project.visualImmersionAudit || auditVisualImmersionAndStaging(project);
    console.log('🎥 VISUAL FULL-SCENE & FULL-BODY AUDIT:');
    console.log(`   Immersion Score: ${visualAudit.visualImmersionScore}/100 (${visualAudit.passedCinematicBar ? 'PASS' : 'NEEDS MORE SCENES'})`);
    console.log(`   Settings Used  : ${visualAudit.uniqueSettings} (${visualAudit.settingsUsed.join(', ')})`);
    console.log(`   Full-Body/Wide : ${visualAudit.fullBodyOrWideShots}/${visualAudit.totalShots} shots | Talking-Head Streak Max: ${visualAudit.maxConsecutiveTalkingHeads}`);
    console.log('');

    if (project.storyArchitecture) {
      console.log('📖 STORY ARCHITECTURE:');
      console.log(`   Logline        : ${project.storyArchitecture.logline}`);
      console.log(`   Theme Question : ${project.storyArchitecture.themeQuestion}`);
      console.log(`   Dramatic Irony : ${project.storyArchitecture.dramaticIrony}`);
      console.log(`   Moral Dilemma  : ${project.storyArchitecture.moralDilemma}`);
      console.log(`   Visual Metaphor: ${project.storyArchitecture.spatialOrVisualMetaphor}`);
      if (project.storyArchitecture.rejectedClicheNote) {
        console.log(`   Rejected Cliché: ${project.storyArchitecture.rejectedClicheNote}`);
      }
    }

    if (project.viralFandomKit) {
      console.log('\n🔥 VIRAL FANDOM & RETENTION KIT:');
      console.log(`   Cliffhanger    : [${project.viralFandomKit.zeigarnikCliffhangerType}] ${project.cliffhanger || ''}`);
      console.log(`   Audio Hook     : "${project.viralFandomKit.quotableAudioHookTh}"`);
      console.log(`   Pinned Comment : ${project.viralFandomKit.pinnedCommentBaitTh}`);
      console.log(`   Lore Easter Egg: ${project.viralFandomKit.hiddenLoreEasterEgg}`);
      console.log(`   Social Caption : ${project.viralFandomKit.socialCaptionTh} ${project.viralFandomKit.hashtags.join(' ')}`);
    }

    const outPath = args.save
      ? path.resolve(process.cwd(), args.save)
      : path.resolve(
          process.cwd(),
          'episodes',
          `${(project.seriesId || 'short')}-ep${project.episodeNumber || Date.now().toString().slice(-4)}.json`
        );
    fs.mkdirSync(path.dirname(outPath), { recursive: true });
    fs.writeFileSync(outPath, JSON.stringify(project, null, 2), 'utf-8');
    console.log(`\n💾 Saved production-ready CinemaProject JSON: ${outPath}`);
    console.log(`   Render anytime via: npm run cinema -- --script "${path.relative(process.cwd(), outPath)}" --formats both\n`);
    return;
  }

  if (mode === 'audit') {
    const scriptPath = args.script;
    if (!scriptPath) throw new Error('Missing --script <path/to/episode.json>');
    const absPath = path.resolve(process.cwd(), scriptPath);
    const raw = JSON.parse(fs.readFileSync(absPath, 'utf-8'));
    const project = CinemaProjectSchema.parse(raw);
    const style = parseStyle(args.style);

    console.log(`\n🔍 Auditing "${project.title}" (${project.shots.length} shots)...`);
    const scorecard = await auditExistingCinemaProject(project, { directorStyle: style, llm });
    printScorecard(scorecard);
    const visualAudit = auditVisualImmersionAndStaging(project);
    console.log(`🎥 Visual Immersion Score: ${visualAudit.visualImmersionScore}/100 | Settings: ${visualAudit.uniqueSettings} | Full-Body/Wide: ${visualAudit.fullBodyOrWideShots}/${visualAudit.totalShots} | Talking-Head Ratio: ${visualAudit.talkingHeadRatioPct}%\n`);
    return;
  }

  console.log(`
🎬 SakugaForge Auteur Writers' Room CLI (v11.0 : Audience Intelligence + Full-Scene Storytelling)
-----------------------------------------------------------------------------------------------
Synthesizes Live Audience Retention Psychology, Full-Body Scene Staging, Hollywood/Indie Auteur
Craft, and 10-Pillar Script Doctor Auditing.

Usage:
  npm.cmd run writers-room -- --mode styles
  npm.cmd run writers-room -- --mode series --concept "คาเฟ่กลางคืนที่รับแลกความทรงจำกับกาแฟ 1 แก้ว" --style a24_indie_subtext
  npm.cmd run writers-room -- --mode episode --series office-family-chronicles --concept "บอสชัยใส่ร้ายต้นต่อหน้า CEO..." --style hybrid_viral_auteur --platform tiktok_9x16 --save episodes/ep3.json
  npm.cmd run writers-room -- --mode audit --script episodes/thai-office-ot-drama-ep2.json --style bong_parasite_satire

Options:
  --mode <styles|series|episode|audit>
  --concept <text>          Story premise / episode plot
  --series <seriesId>       Link to Series Bible (loads psychology, relationships & Season Arc!)
  --episode <num>           Override episode number
  --style <directorStyle>   Primary Auteur Director DNA
  --secondary-style <id>    Optional second Director DNA to blend
  --platform <p>            dual | tiktok_9x16 | youtube_shorts | youtube_16x9
  --refresh-trends          Auto-refresh Audience Trend Pulse from web if stale
  --seconds <num>           Target episode runtime (default 65)
  --min-score <num>         Greenlight score threshold before auto-rewrite (default 85)
  --no-rewrite              Skip Stage 4 Script Doctor Rewrite
  --save <path>             Save generated CinemaProject JSON path
  --provider <llm>          gemini | deepseek | openai | ollama | custom
  --model <name>            Override LLM model
`);
}

main().catch((err) => {
  console.error('\n❌ Writers’ Room Error:', err instanceof Error ? err.message : err);
  process.exit(1);
});
