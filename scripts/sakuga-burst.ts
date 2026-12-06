#!/usr/bin/env tsx
import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import {
  generateSakugaBurstClip,
  inferBurstStyleFromPrompt,
} from '../connectors/sakuga-burst';
import {
  CinemaProjectSchema,
  type SakugaBurstProvider,
  type SakugaBurstSpec,
  type SakugaBurstStyle,
} from '../shared/cinema-schema';

function parseArgs(argv: string[]) {
  const out: Record<string, string | boolean> = {};
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (!arg.startsWith('--')) continue;
    const key = arg.slice(2);
    const next = argv[i + 1];
    if (!next || next.startsWith('--')) {
      out[key] = true;
    } else {
      out[key] = next;
      i++;
    }
  }
  return out;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const scriptArg = typeof args.script === 'string' ? args.script : '';
  const shotId = typeof args.shot === 'string' ? args.shot : '';

  if (!scriptArg || !shotId) {
    console.log(
      [
        'SakugaForge v15.0 — SakugaHybrid™ 2-Second Locked-Frame Climax Burst Generator',
        '',
        'Usage:',
        '  npm.cmd run sakuga-burst -- --script episodes/knowledge-quantum-btc-2026.json --shot q08 [--style hologram_shatter] [--provider auto|veo|kling|local_wan|local_sakuga] [--duration 2.0] [--prompt "..."] [--save] [--force]',
      ].join('\n')
    );
    process.exit(1);
  }

  const absScript = path.resolve(process.cwd(), scriptArg);
  const project = CinemaProjectSchema.parse(JSON.parse(fs.readFileSync(absScript, 'utf-8')));
  const slug = project.slug || path.basename(absScript, '.json');
  const shot = project.shots.find((s) => s.shotId === shotId);
  if (!shot) throw new Error(`Shot "${shotId}" not found in ${scriptArg}`);

  const beat = shot.visualBeats?.[0];
  if (!beat) throw new Error(`Shot "${shotId}" has no visualBeats with an Action Plate to anchor SakugaBurst.`);

  const prompt =
    (typeof args.prompt === 'string' && args.prompt.trim()) ||
    beat.sakugaBurst?.motionPrompt ||
    shot.sakugaBurst?.motionPrompt ||
    beat.imagePrompt ||
    'Dramatic anime sakuga climax burst with dynamic energy shards, impact frame flash, and 3D depth parallax';

  const style: SakugaBurstStyle =
    (typeof args.style === 'string' ? (args.style as SakugaBurstStyle) : undefined) ||
    beat.sakugaBurst?.burstStyle ||
    inferBurstStyleFromPrompt(prompt);

  const provider: SakugaBurstProvider =
    (typeof args.provider === 'string' ? (args.provider as SakugaBurstProvider) : undefined) ||
    beat.sakugaBurst?.provider ||
    'auto';

  const durationSec =
    typeof args.duration === 'string'
      ? Math.max(1.0, Math.min(4.0, parseFloat(args.duration)))
      : beat.sakugaBurst?.durationSec ?? 2.0;

  const spec: SakugaBurstSpec = {
    enabled: true,
    provider,
    burstStyle: style,
    durationSec,
    startRatio: beat.sakugaBurst?.startRatio ?? 0.14,
    crossfadeFrames: beat.sakugaBurst?.crossfadeFrames ?? 5,
    motionPrompt: prompt,
    colorMatch: true,
  };

  console.log(`\n⚡ SakugaHybrid™ v15.0 Burst Generator`);
  console.log(`   Shot    : ${shotId} (${beat.beatId})`);
  console.log(`   Style   : ${style} | Provider: ${provider} | Duration: ${durationSec}s`);

  for (const aspect of ['16:9', '9:16'] as const) {
    const plateRel = aspect === '9:16' ? beat.still9x16 : beat.still16x9;
    if (!plateRel) continue;
    const plateAbs = path.resolve(process.cwd(), 'public', plateRel.replace(/^\/+/, ''));
    if (!fs.existsSync(plateAbs)) continue;

    const depthRel =
      aspect === '9:16'
        ? beat.depthCamera?.depthPackDir9x16 || beat.depthCamera?.depthPackDir
        : beat.depthCamera?.depthPackDir16x9 || beat.depthCamera?.depthPackDir;
    const depthAbs = depthRel
      ? path.resolve(process.cwd(), 'public', depthRel.replace(/^\/+/, ''))
      : undefined;

    const res = await generateSakugaBurstClip({
      slug,
      beatId: beat.beatId,
      aspect,
      startPlateAbsPath: plateAbs,
      depthPackAbsDir: depthAbs && fs.existsSync(depthAbs) ? depthAbs : undefined,
      focalPoint: beat.focalPoint,
      spec,
      fps: project.fps || 24,
      force: Boolean(args.force),
    });

    if (res.ok && res.relClipPath) {
      if (aspect === '9:16') spec.cachedClip9x16 = res.relClipPath;
      else spec.cachedClip16x9 = res.relClipPath;
      spec.resolvedProvider = res.provider;
      console.log(
        `   ✅ [${aspect}] ${res.cached ? 'CACHED' : 'BAKED'} (${res.provider}) -> public/${res.relClipPath}`
      );
    } else {
      console.warn(`   ⚠️ [${aspect}] Fallback: ${res.warning}`);
    }
  }

  beat.sakugaBurst = spec;
  if (args.save) {
    fs.writeFileSync(absScript, JSON.stringify(project, null, 2), 'utf-8');
    console.log(`   💾 Saved beat.sakugaBurst into ${absScript}`);
  }
}

main().catch((err) => {
  console.error('❌ SakugaBurst failed:', err);
  process.exit(1);
});
