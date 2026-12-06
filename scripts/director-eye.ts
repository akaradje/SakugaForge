import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import { applyDirectorEyePatches, runDirectorEyeQA } from '../pipeline/director-eye-qa';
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
  const slug = args.slug;
  const videoArg = args.video || (slug ? `output/${slug}/final_9x16.mp4` : undefined);
  const scriptArg = args.script || (slug ? `episodes/${slug}.json` : undefined);
  const applyFixes = args['apply-fixes'] === 'true';

  if (!videoArg) {
    console.log(`
SakugaForge v12.0 : AI Director's Eye (Closed-Loop Vision QA CLI)
-----------------------------------------------------------------
Usage:
  npm run director-eye -- --slug knowledge-quantum-btc-2026
  npm run director-eye -- --video output/<slug>/final_9x16.mp4 --script episodes/<slug>.json --apply-fixes
`);
    process.exit(1);
  }

  const report = await runDirectorEyeQA({
    videoPath: videoArg,
    onProgress: (msg) => console.log(`  [DirectorEye] ${msg}`),
  });

  const badge = report.passedDirectorBar ? 'PASS' : 'NEEDS POLISH';
  console.log('\n==================================================================');
  console.log(`  AI DIRECTOR'S EYE REPORT: ${report.overallScore}/100 [${badge}]`);
  console.log(`  Vision Critic : ${report.visionUsed ? 'Gemini Multimodal Vision' : 'Local OpenCV Telemetry'}`);
  console.log(`  Contact Sheet : ${report.contactSheetPath}`);
  console.log('==================================================================');
  console.log(`  Summary       : ${report.summaryTh}`);
  if (report.strengthsTh.length > 0) {
    console.log('\n  Strengths:');
    for (const s of report.strengthsTh) console.log(`    + ${s}`);
  }
  if (report.collisionAlerts.length > 0) {
    console.log('\n  UI/Frame Collisions:');
    for (const c of report.collisionAlerts) console.log(`    ! ${c}`);
  }
  if (report.retentionRisksTh.length > 0) {
    console.log('\n  Retention Risks:');
    for (const r of report.retentionRisksTh) console.log(`    * ${r}`);
  }
  if (report.autoFixPatches.length > 0) {
    console.log(`\n  Auto-Fix Patches (${report.autoFixPatches.length}):`);
    for (const p of report.autoFixPatches) {
      console.log(`    -> [${p.shotId}] (${p.severity}) ${p.patchType}: ${p.reasonTh}`);
    }
  }

  if (applyFixes && scriptArg && fs.existsSync(path.resolve(scriptArg))) {
    const absScript = path.resolve(scriptArg);
    const parsed = CinemaProjectSchema.parse(JSON.parse(fs.readFileSync(absScript, 'utf-8')));
    const { project, applied } = applyDirectorEyePatches(parsed, report);
    fs.writeFileSync(absScript, JSON.stringify(project, null, 2), 'utf-8');
    console.log(`\n  Applied ${applied.length} auto-fix patches to ${absScript}:`);
    for (const a of applied) console.log(`    ✓ ${a}`);
  }
}

main().catch((err) => {
  console.error('Director Eye QA Error:', err);
  process.exit(1);
});
