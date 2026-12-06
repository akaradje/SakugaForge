#!/usr/bin/env tsx
import 'dotenv/config';
import path from 'node:path';
import type { TTSProviderName } from '../connectors/tts';
import { dubCinemaEpisode } from '../pipeline/polyglot-dubber';
import {
  isSupportedDubLanguage,
  SUPPORTED_DUB_LANGUAGE_CODES,
  type SupportedDubLanguage,
} from '../shared/polyglot-languages';
import type { VideoFormat } from '../shared/schema';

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
  const langsArg = typeof args.langs === 'string' ? args.langs : 'en,ja';

  if (!scriptArg) {
    console.log(
      [
        'SakugaForge v15.0 — Polyglot Empire™ 1-Click Multi-Language Auto-Dubber',
        '',
        'Usage:',
        '  npm.cmd run dub -- --script episodes/knowledge-quantum-btc-2026.json --langs en,ja [--render] [--audio-only] [--formats 16:9,9:16] [--shots q04] [--tts gemini-tts|edge-tts] [--force]',
        '',
        `Supported languages (${SUPPORTED_DUB_LANGUAGE_CODES.length}): ${SUPPORTED_DUB_LANGUAGE_CODES.join(', ')}`,
      ].join('\n')
    );
    process.exit(1);
  }

  const languages: SupportedDubLanguage[] = [];
  for (const raw of langsArg.split(',').map((s) => s.trim().toLowerCase()).filter(Boolean)) {
    if (!isSupportedDubLanguage(raw)) {
      console.error(
        `Unsupported language "${raw}". Choose from: ${SUPPORTED_DUB_LANGUAGE_CODES.join(', ')}`
      );
      process.exit(1);
    }
    languages.push(raw);
  }

  const formatsRaw = typeof args.formats === 'string' ? args.formats : '9:16,16:9';
  const formats: VideoFormat[] = formatsRaw
    .split(',')
    .map((s) => s.trim().replace('16x9', '16:9').replace('9x16', '9:16'))
    .filter((f): f is VideoFormat => f === '16:9' || f === '9:16');

  const shotFilter =
    typeof args.shots === 'string'
      ? args.shots.split(',').map((s) => s.trim()).filter(Boolean)
      : undefined;

  const ttsProvider =
    typeof args.tts === 'string' ? (args.tts as TTSProviderName) : undefined;

  const absScript = path.resolve(process.cwd(), scriptArg);
  console.log(`\n🌐 SakugaForge Polyglot Empire v15.0`);
  console.log(`   Source : ${absScript}`);
  console.log(`   Targets: ${languages.join(', ').toUpperCase()}`);
  console.log(`   Render : ${args.render ? `YES (${formats.join(', ')})` : args['audio-only'] ? 'AUDIO + PROSODY ONLY' : 'TRANSCREATE + UPLOAD KIT'}\n`);

  const results = await dubCinemaEpisode({
    scriptPath: absScript,
    languages,
    render: Boolean(args.render),
    buildAudioOnly: Boolean(args['audio-only']),
    formats: formats.length > 0 ? formats : ['9:16', '16:9'],
    shotFilter,
    ttsProvider,
    forceTranscreate: Boolean(args.force),
    onProgress: (lang, stage, message) => {
      console.log(`  [${lang.toUpperCase()} | ${stage}] ${message}`);
    },
  });

  console.log(`\n✅ Polyglot Empire completed ${results.length} language pack(s):`);
  for (const r of results) {
    console.log(`   • ${r.language.toUpperCase()} -> ${r.scriptPath}`);
    console.log(`     Upload Kit : ${r.uploadPackPath}`);
    if (r.audioMaster) {
      console.log(`     Master Audio: ${r.audioMaster.masterAudioPath} (${r.audioMaster.totalDurationSec.toFixed(1)}s)`);
    }
    if (r.render) {
      for (const [fmt, out] of Object.entries(r.render.outputs)) {
        if (!out) continue;
        console.log(`     Video (${fmt}): ${out.videoPath}`);
        console.log(`     Cover (${fmt}): ${out.thumbnailPath}`);
      }
    }
  }
}

main().catch((err) => {
  console.error('❌ Polyglot Empire failed:', err);
  process.exit(1);
});
