#!/usr/bin/env tsx
/**
 * AutoCartoon Studio CLI Runner
 *
 * Examples:
 *   npm run pipeline -- --topic "เอาชีวิตรอดด้วยเงิน 500 บาทใน 7 วัน" --minutes 1 --format 16:9
 *   npm run pipeline -- --json episodes/sample-30s.json
 *   npm run pipeline -- --json episodes/sample-30s.json --slug demo-30s
 */

import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import { runAutoCartoonPipeline } from '../pipeline/index';
import type { VideoFormat } from '../shared/schema';
import type { LLMProviderName } from '../connectors/llm';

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

  if (args.help || (!args.topic && !args.json)) {
    console.log(`
AutoCartoon Studio CLI
======================
Usage:
  1) AI Mode (requires LLM API key in .env or Ollama):
     npx tsx scripts/run-pipeline.ts --topic "หัวข้อเรื่อง" [--minutes 1] [--format 16:9|9:16] [--voice th-TH-NiwatNeural] [--provider gemini]

  2) JSON Mode (Zero external LLM API cost, ideal for /new-episode workflow):
     npx tsx scripts/run-pipeline.ts --json path/to/episode.json [--slug my-episode] [--format 16:9|9:16] [--voice th-TH-NiwatNeural]
`);
    process.exit(args.help ? 0 : 1);
  }

  const format = args.format as VideoFormat | undefined;
  const voice = args.voice;
  const slug = args.slug;

  let rawScript: unknown;
  let mode: 'ai' | 'json' = 'ai';

  if (args.json) {
    mode = 'json';
    const jsonPath = path.resolve(process.cwd(), args.json);
    if (!fs.existsSync(jsonPath)) {
      console.error(`Error: JSON file not found: ${jsonPath}`);
      process.exit(1);
    }
    rawScript = JSON.parse(fs.readFileSync(jsonPath, 'utf-8'));
  }

  const startTime = Date.now();
  const result = await runAutoCartoonPipeline({
    mode,
    topic: args.topic,
    targetMinutes: args.minutes ? parseFloat(args.minutes) : 1,
    format,
    voice,
    episodeSlug: slug,
    rawScript,
    llmConfig: args.provider
      ? { provider: args.provider as LLMProviderName }
      : undefined,
    onEvent: (ev) => {
      console.log(
        `[Step ${ev.stepNumber}/4 | ${String(ev.progress).padStart(3, ' ')}%] ${ev.message}`
      );
      if (ev.detail) {
        console.log(`  ↳ ${ev.detail}`);
      }
    },
  });

  const elapsed = ((Date.now() - startTime) / 1000).toFixed(1);
  console.log('\n✅ Production Complete!');
  console.log(`   Title     : ${result.script.title}`);
  console.log(`   Video     : ${result.render.videoPath}`);
  console.log(`   Thumbnail : ${result.render.thumbnailPath}`);
  console.log(`   Elapsed   : ${elapsed}s`);
}

main().catch((err) => {
  console.error('\n❌ Pipeline failed:', err instanceof Error ? err.message : err);
  process.exit(1);
});
