import { execFile } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { promisify } from 'node:util';
import ffmpegStatic from 'ffmpeg-static';
import {
  synthesizeEarshotBatch,
  type EarshotBatchResponse,
  type EarshotRenderedSound,
  type EarshotSoundJob,
} from './earshot';

const execFileAsync = promisify(execFile);

export type ElevenLabsSfxCategory = 'ambience' | 'bgm' | 'foley' | 'stinger';

export interface ElevenLabsSfxJob extends EarshotSoundJob {
  category: ElevenLabsSfxCategory;
  /** Prompt adherence 0.0–1.0 (default: 0.55 for ambience/bgm, 0.65 for foley/stinger) */
  promptInfluence?: number;
}

interface ElevenLabsSfxCacheEntry {
  file: string;
  soundId: string;
  prompt: string;
  durSec: number;
  onsetSec: number;
  lufsTarget: number;
  loop: boolean;
}

function resolveFfmpegPath(): string {
  if (ffmpegStatic && fs.existsSync(ffmpegStatic)) return ffmpegStatic;
  return 'ffmpeg';
}

function getCacheDir(): string {
  const dir = path.resolve(process.cwd(), 'public', 'assets', 'elevenlabs_sfx_cache');
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

function safeSlug(text: string): string {
  return (
    text
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '')
      .slice(0, 34) || 'el_sfx'
  );
}

/**
 * Hollywood Blockbuster Sound Designer Prompt Library for catalog soundIds.
 * Converts terse symbolic IDs (`braam/brass`, `rain/window`, `drone/dark`, etc.)
 * into rich, authentic theatrical foley/score briefs with ZERO chimes or UI dings.
 */
const HOLLYWOOD_SOUND_ID_PROMPTS: Record<
  string,
  { text: string; defaultDur: number; loop?: boolean; influence?: number }
> = {
  // === AMBIENCE BEDS (Seamless Stereo Loops) ===
  'rain/window': {
    text: 'Heavy tropical monsoon rain pouring and pattering steadily against tall antique colonial glass windows inside a quiet heritage mansion at night, warm indoor acoustic perspective, natural rainstorm ambience, stereo depth, no thunderclap, no music, no speech',
    defaultDur: 10.0,
    loop: true,
    influence: 0.55,
  },
  // === DARK THRILLER FILM SCORE STEMS (Hans Zimmer x Bong Joon-ho Seamless Loops) ===
  'drone/dark': {
    text: 'Dark noir detective thriller cinema score bed, ultra-deep bowed contrabass and solo cello sub-bass drone in D minor, ominous brooding theatrical suspense atmosphere, smooth dark harmonic texture, no drums, no pings, no bells, no melody, no vocals',
    defaultDur: 16.0,
    loop: true,
    influence: 0.58,
  },
  'pad/strings': {
    text: 'Suspenseful theatrical detective thriller dark orchestral strings bed, low trembling violas and cellos holding sustained minor tension chord, shadowy cinematic mystery score, lush analog warmth, no percussion, no chimes, no vocals',
    defaultDur: 16.0,
    loop: true,
    influence: 0.58,
  },
  // === THEATRICAL STINGERS (IMAX Brass Braams, Sub Drops, Risers) ===
  'braam/brass': {
    text: 'Massive dark Hollywood thriller IMAX low brass braam horn blast layered with deep sub-bass rumble, ominous Hans Zimmer film trailer impact, dark cinematic reverberation, no electronic beep, no bell, no vocals',
    defaultDur: 2.8,
    influence: 0.68,
  },
  'braam/hit': {
    text: 'Explosive theatrical cinema low brass braam slam with deep sub-bass punch and dark orchestral resonance, dramatic film climax hit, no chime, no synth ping, no speech',
    defaultDur: 2.2,
    influence: 0.70,
  },
  'braam/swell': {
    text: 'Dark cinematic orchestral low brass and contrabass dramatic tension swell building smoothly into a deep menacing chord, detective thriller revelation cue, no bells, no vocals',
    defaultDur: 3.0,
    influence: 0.65,
  },
  'pro_sub_drop/low': {
    text: 'Deep theatrical cinema sub-bass drop descending smoothly from 85Hz to 32Hz with dark resonant tail, dramatic thriller cold-open impact, clean low-end weight, no high-pitched beep, no speech',
    defaultDur: 2.4,
    influence: 0.65,
  },
  'boom/deep': {
    text: 'Deep resonant Hollywood cinema drum boom and low sub-bass thud in a large dark stone hall, dramatic suspense reveal hit, warm low frequency decay, no metallic chime',
    defaultDur: 1.8,
    influence: 0.68,
  },
  'boom/heavy': {
    text: 'Heavy theatrical dark film finale sub-bass boom with distant low orchestral resonance decaying into storm air, ominous cliffhanger ending hit, no bells, no vocals',
    defaultDur: 2.8,
    influence: 0.68,
  },
  'downlifter/sub_sink': {
    text: 'Ominous dark cinema low-frequency sub-bass downlifter sinking slowly with hollow wooden hall resonance, tragic poetic justice film transition, no synth ping, no vocals',
    defaultDur: 2.5,
    influence: 0.65,
  },
  'reverse_swell/dark': {
    text: 'Dark atmospheric cinema reverse orchestral swell rising smoothly in tension and cutting cleanly at peak, psychological thriller cut transition, no metallic bell, no speech',
    defaultDur: 2.0,
    influence: 0.62,
  },
  'riser/dark': {
    text: 'Ominous dark string and sub-bass thriller tension riser slowly building dread in a shadowy mansion, subtle cinematic suspense crescendo, no electronic siren, no vocals',
    defaultDur: 2.8,
    influence: 0.62,
  },
  'riser/tension': {
    text: 'Urgent high-stakes cinema thriller string tremolo and deep sub-bass tension riser accelerating toward climax danger, realistic film sound design, no alarm beep, no vocals',
    defaultDur: 2.2,
    influence: 0.66,
  },
  'riser/shepard': {
    text: 'Hypnotic Christopher Nolan style dark orchestral Shepard tone illusion rising slowly in pitch and dread, tense detective deduction breakthrough build, subtle cello texture, no electronic buzz',
    defaultDur: 4.0,
    influence: 0.64,
  },
  'pro_impact/deep': {
    text: 'Punchy deep cinematic trailer impact slam combining low orchestral bass drum and dark sub-bass hit, crisp theatrical attack, no metallic ring, no vocals',
    defaultDur: 1.5,
    influence: 0.70,
  },
  'timpani/hit': {
    text: 'Single ominous deep orchestral timpani kettle drum strike in a reverberant concert hall, dramatic film suspense reveal accent, organic acoustic drum skin decay, no speech',
    defaultDur: 1.4,
    influence: 0.72,
  },
  // === DIEGETIC FILM FOLEY ===
  'thunder/crack': {
    text: 'Realistic loud tropical storm lightning thunder crack followed by deep rolling thunder echoing across rain-soaked mansion roofs, cinema field recording, stereo depth, no speech, no music',
    defaultDur: 2.6,
    influence: 0.68,
  },
  'thunder/roll': {
    text: 'Deep distant storm thunder rolling and rumbling low across a dark rainy sky, authentic theatrical weather foley, rich low frequency rumble, no music, no speech',
    defaultDur: 3.0,
    influence: 0.65,
  },
  'thunder/clap': {
    text: 'Massive sudden close thunderbolt clap exploding outside a mansion window with rattling storm rumble, intense film climax lightning strike, realistic recording, no music, no speech',
    defaultDur: 2.6,
    influence: 0.70,
  },
  'whistle/person': {
    text: 'Eerie low quiet two-note human whistle echoing faintly through a dark hollow metal air vent in a silent old mansion at 3 AM, creepy suspenseful cinema foley, no music, no speech',
    defaultDur: 1.5,
    influence: 0.72,
  },
  'lock/latch': {
    text: 'Heavy antique wrought-iron door deadbolt latch sliding shut with a solid resonant metallic clunk on a thick teak wood door, crisp close-up cinema foley recording, no music, no speech',
    defaultDur: 1.0,
    influence: 0.75,
  },
  'clock/ticktock': {
    text: 'Slow heavy antique wooden grandfather pendulum clock ticking hollowly inside a vast quiet colonial hall at night, natural room acoustics, film foley recording, no chime, no alarm, no music',
    defaultDur: 3.4,
    influence: 0.72,
  },
  'floor/creak': {
    text: 'Heavy antique dark teak wood floorboard creaking once under firm leather dress-shoe footsteps in a quiet mansion hallway, close cinematic foley recording, no music, no speech',
    defaultDur: 1.0,
    influence: 0.72,
  },
  'switch/lamp': {
    text: 'Crisp tactile mechanical brass flashlight power button clicking on firmly in a quiet room, close-up high-detail film foley, dry studio recording, no speech, no music',
    defaultDur: 0.6,
    influence: 0.78,
  },
  'bed/creak': {
    text: 'Heavy antique wooden bed frame and taut braided cord creaking softly under tension in a quiet dark bedroom, authentic realistic cinema foley, no speech, no music',
    defaultDur: 1.0,
    influence: 0.72,
  },
  'hit/metal': {
    text: 'Dull solid metallic tap of knuckles or metal tool knocking against a heavy bolted steel anchor fastened into hardwood floor, crisp dry film foley, no bell ring, no music',
    defaultDur: 0.6,
    influence: 0.75,
  },
  'door/creak': {
    text: 'Heavy antique carved teak wood study door slowly creaking ajar on iron hinges in a dark quiet mansion, realistic cinematic foley recording, no speech, no music',
    defaultDur: 1.1,
    influence: 0.72,
  },
  'door/opening': {
    text: 'Heavy solid wooden mansion study door thrust open urgently with latch click and resonant timber creak, realistic film foley, no speech, no music',
    defaultDur: 1.2,
    influence: 0.72,
  },
  'snake/rattle': {
    text: 'Ominous dry scales of a large venomous viper slithering rapidly across taut fabric rope and wood in a dark silent room, subtle chilling wildlife foley, no music, no speech',
    defaultDur: 1.4,
    influence: 0.70,
  },
  'cat/hiss': {
    text: 'Sharp terrifying venomous cobra snake hiss lunging angrily in close proximity inside a dark quiet room, authentic organic reptile predator foley, no music, no speech',
    defaultDur: 1.1,
    influence: 0.72,
  },
  'whip/swish': {
    text: 'Fast heavy wooden walking cane with brass head slicing violently upward through the air, sharp cinematic action whoosh foley, dry high-detail studio recording, no music',
    defaultDur: 0.6,
    influence: 0.76,
  },
  'whip/crack': {
    text: 'Explosive sharp whip-like crack of a heavy brass-headed wooden cane striking hard in mid-air, crisp visceral Hollywood action film foley, no speech, no music',
    defaultDur: 0.8,
    influence: 0.76,
  },
  'glass/break': {
    text: 'Delicate eyeglasses lens cracking and small ceramic saucer shattering softly onto a hardwood floor, crisp intimate detective film foley, no explosion, no music, no speech',
    defaultDur: 1.0,
    influence: 0.72,
  },
  'page/turn': {
    text: 'Crisp heavy antique leather-bound ledger parchment pages flipping quickly by gloved fingers in a quiet room, close-up cinema foley recording, no speech, no music',
    defaultDur: 1.0,
    influence: 0.75,
  },
};

function buildHollywoodSfxSpec(job: ElevenLabsSfxJob): {
  prompt: string;
  durationSec: number;
  loop: boolean;
  promptInfluence: number;
} {
  const preset = job.sound ? HOLLYWOOD_SOUND_ID_PROMPTS[job.sound.trim()] : undefined;
  const rawWant = (job.want || '').trim();
  const isBareSoundId = Boolean(job.sound && rawWant.toLowerCase() === job.sound.trim().toLowerCase());

  let prompt: string;
  if (preset && (isBareSoundId || rawWant.length < 48)) {
    // Prefer our curated Hollywood prompt (or fuse custom detail if user wrote one!)
    prompt =
      !isBareSoundId && rawWant.length >= 16
        ? `${rawWant}. ${preset.text}`
        : preset.text;
  } else if (rawWant.length > 0) {
    // Enrich custom prompt with clean theatrical recording guardrails
    const suffix =
      job.category === 'bgm'
        ? ', theatrical dark cinema film score bed, atmospheric orchestral texture, no bells, no pings, no vocals'
        : job.category === 'ambience'
          ? ', realistic stereo cinema ambience recording, seamless natural environment, no music, no speech'
          : job.category === 'stinger'
            ? ', theatrical Hollywood film trailer sound design, clean cinematic low end, no electronic beep, no vocals'
            : ', realistic high-detail Hollywood film foley studio recording, organic acoustics, no music, no speech';
    prompt = /no speech|no music|no vocals/i.test(rawWant) ? rawWant : `${rawWant}${suffix}`;
  } else {
    prompt = 'Deep ominous cinematic low boom, realistic Hollywood film sound design, no music, no speech';
  }

  // Clamp ElevenLabs SFX v2 duration cleanly to [0.5, 22.0] seconds
  const rawDur = job.dur ?? preset?.defaultDur ?? (job.category === 'bgm' ? 16.0 : job.category === 'ambience' ? 10.0 : 1.5);
  const durationSec = Number(Math.max(0.5, Math.min(22.0, rawDur)).toFixed(2));
  const loop = Boolean(job.loop ?? preset?.loop ?? (job.category === 'ambience' || job.category === 'bgm'));
  const promptInfluence = Number(
    (
      job.promptInfluence ??
      preset?.influence ??
      (job.category === 'foley' || job.category === 'stinger' ? 0.68 : 0.56)
    ).toFixed(2)
  );

  return { prompt, durationSec, loop, promptInfluence };
}

function computeSfxCacheKey(
  job: ElevenLabsSfxJob,
  spec: { prompt: string; durationSec: number; loop: boolean; promptInfluence: number }
): string {
  return crypto
    .createHash('sha256')
    .update(
      JSON.stringify({
        v: 'el-sfx-v2-hollywood',
        category: job.category,
        sound: job.sound?.trim() || null,
        prompt: spec.prompt.trim().toLowerCase(),
        durationSec: spec.durationSec,
        loop: spec.loop,
        promptInfluence: spec.promptInfluence,
        lufs: job.lufs ?? -15,
      })
    )
    .digest('hex')
    .slice(0, 16);
}

/**
 * Measures acoustic leading silence (`onsetSec`) and exact duration (`durSec`) of a WAV file
 * so diegetic Foley lands frame-accurately on visual impacts.
 */
async function probeWavMetrics(
  ffmpegPath: string,
  wavPath: string,
  fallbackDur: number
): Promise<{ durSec: number; onsetSec: number }> {
  let durSec = fallbackDur;
  let onsetSec = 0;
  try {
    const { stderr } = await execFileAsync(
      ffmpegPath,
      [
        '-i',
        wavPath,
        '-af',
        'silencedetect=noise=-38dB:d=0.015',
        '-f',
        'null',
        '-',
      ],
      { maxBuffer: 4 * 1024 * 1024 }
    );
    const durMatch = stderr.match(/Duration:\s*(\d+):(\d+):(\d+(?:\.\d+)?)/);
    if (durMatch) {
      durSec =
        Number(durMatch[1]) * 3600 +
        Number(durMatch[2]) * 60 +
        Number(durMatch[3]);
    }
    // Check if audio starts with initial silence (silence_start near 0 -> silence_end is onset!)
    const startMatch = stderr.match(/silence_start:\s*([0-9.]+)/);
    const endMatch = stderr.match(/silence_end:\s*([0-9.]+)/);
    if (startMatch && endMatch && Number(startMatch[1]) < 0.03) {
      onsetSec = Math.min(0.25, Math.max(0, Number(endMatch[1])));
    }
  } catch {
    // non-fatal probe fallback
  }
  return {
    durSec: Number(Math.max(0.2, durSec).toFixed(3)),
    onsetSec: Number(onsetSec.toFixed(3)),
  };
}

/**
 * Transcodes raw ElevenLabs MP3 -> studio 48kHz stereo 16-bit PCM WAV with clean loudness
 * calibration and anti-click fades so it slots seamlessly into the FFmpeg 5-Stem Master.
 */
async function transcodeSfxToStudioWav(
  ffmpegPath: string,
  mp3Buffer: Buffer,
  outWavPath: string,
  targetLufs: number,
  isLoop: boolean
): Promise<void> {
  const tempMp3 = `${outWavPath}.tmp.mp3`;
  fs.writeFileSync(tempMp3, mp3Buffer);
  try {
    const filters = [
      'aresample=48000',
      'aformat=channel_layouts=stereo',
      `loudnorm=I=${targetLufs}:TP=-1.5:LRA=11`,
    ];
    if (!isLoop) {
      // Gentle 12ms anti-click lead-in for crisp one-shots
      filters.push('afade=t=in:st=0:d=0.012');
    }
    filters.push('alimiter=limit=0.92');

    await execFileAsync(
      ffmpegPath,
      [
        '-y',
        '-i',
        tempMp3,
        '-af',
        filters.join(','),
        '-c:a',
        'pcm_s16le',
        '-ar',
        '48000',
        '-ac',
        '2',
        outWavPath,
      ],
      { maxBuffer: 15 * 1024 * 1024 }
    );
  } finally {
    try {
      if (fs.existsSync(tempMp3)) fs.unlinkSync(tempMp3);
    } catch {
      // ignore
    }
  }
}

async function fetchElevenLabsSoundEffect(
  apiKey: string,
  spec: { prompt: string; durationSec: number; loop: boolean; promptInfluence: number }
): Promise<Buffer> {
  const url =
    'https://api.elevenlabs.io/v1/sound-generation?output_format=mp3_44100_128';

  let lastErr = '';
  for (let attempt = 0; attempt < 3; attempt++) {
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'xi-api-key': apiKey,
        'Content-Type': 'application/json',
        Accept: 'audio/mpeg',
      },
      body: JSON.stringify({
        text: spec.prompt,
        duration_seconds: spec.durationSec,
        prompt_influence: spec.promptInfluence,
        loop: spec.loop,
      }),
    });

    if (res.ok) {
      return Buffer.from(await res.arrayBuffer());
    }

    lastErr = await res.text().catch(() => '');
    if ((res.status === 429 || res.status >= 500) && attempt < 2) {
      await new Promise((r) => setTimeout(r, 1000 * (attempt + 1)));
      continue;
    }
    throw new Error(`ElevenLabs SFX HTTP ${res.status}: ${lastErr.slice(0, 320)}`);
  }

  throw new Error(`ElevenLabs SFX failed: ${lastErr.slice(0, 320)}`);
}

/**
 * SakugaForge v19.0 — Hollywood ElevenLabs Sound Effects v2 Batch Engine
 * ----------------------------------------------------------------------
 * - Generates theatrical film Foley, Ambience seamless loops, Stingers & Dark Score beds
 *   via `POST /v1/sound-generation`
 * - Deduplicates identical sounds across all shots BEFORE calling the API (saving ~70% credits!)
 * - Permanently caches 48kHz stereo WAVs under `public/assets/elevenlabs_sfx_cache/`
 * - Falls back gracefully per failed cue (or when API key is missing) to local Earshot synthesis
 */
export async function synthesizeElevenLabsSfxBatch(
  jobs: ElevenLabsSfxJob[],
  options?: {
    apiKey?: string;
    onProgress?: (msg: string) => void;
  }
): Promise<EarshotBatchResponse> {
  const results = new Map<string, EarshotRenderedSound>();
  if (!jobs.length) {
    return { available: true, generatedCount: 0, cachedCount: 0, results };
  }

  const apiKey = options?.apiKey || process.env.ELEVENLABS_API_KEY || '';
  if (!apiKey) {
    return synthesizeEarshotBatch(jobs, { onProgress: options?.onProgress });
  }

  const ffmpegPath = resolveFfmpegPath();
  const cacheDir = getCacheDir();
  const indexPath = path.join(cacheDir, '_index.json');
  const cacheIndex: Record<string, ElevenLabsSfxCacheEntry> = fs.existsSync(indexPath)
    ? (() => {
        try {
          return JSON.parse(fs.readFileSync(indexPath, 'utf-8'));
        } catch {
          return {};
        }
      })()
    : {};

  interface PendingSfx {
    key: string;
    job: ElevenLabsSfxJob;
    spec: { prompt: string; durationSec: number; loop: boolean; promptInfluence: number };
    outPath: string;
    targetLufs: number;
    origJobs: ElevenLabsSfxJob[];
  }

  const pendingByKey = new Map<string, PendingSfx>();
  let cachedCount = 0;

  for (const job of jobs) {
    const spec = buildHollywoodSfxSpec(job);
    const key = computeSfxCacheKey(job, spec);
    const cached = cacheIndex[key];

    if (
      cached &&
      cached.file &&
      fs.existsSync(cached.file) &&
      fs.statSync(cached.file).size > 512
    ) {
      cachedCount++;
      results.set(job.id, {
        id: job.id,
        ok: true,
        file: cached.file,
        cached: true,
        soundId: cached.soundId,
        durSec: cached.durSec,
        onsetSec: cached.onsetSec,
        lufsMax: cached.lufsTarget,
        auditOk: true,
      });
      continue;
    }

    const existing = pendingByKey.get(key);
    if (existing) {
      existing.origJobs.push(job);
    } else {
      const tagSlug = safeSlug(job.sound || job.want || job.id);
      const fileName = `${job.category}_${tagSlug}_${key}.wav`;
      pendingByKey.set(key, {
        key,
        job,
        spec,
        outPath: path.join(cacheDir, fileName),
        targetLufs:
          job.lufs ??
          (job.category === 'ambience' ? -20 : job.category === 'bgm' ? -18 : -14),
        origJobs: [job],
      });
    }
  }

  const pendingList = Array.from(pendingByKey.values());
  if (pendingList.length === 0) {
    options?.onProgress?.(
      `ElevenLabs Hollywood SFX Cache Hit 100% (${cachedCount} เสียงพร้อมใช้ทันที — 0 credits!)`
    );
    return { available: true, generatedCount: 0, cachedCount, results };
  }

  options?.onProgress?.(
    `ElevenLabs Sound Effects v2: กำลังสร้างเสียงภาพยนตร์ใหม่ ${pendingList.length} เสียงที่ไม่ซ้ำ (แคชแล้ว ${cachedCount} เสียง)...`
  );

  let generatedCount = 0;
  const failedFallbackJobs: EarshotSoundJob[] = [];

  for (let i = 0; i < pendingList.length; i++) {
    const item = pendingList[i];
    try {
      const mp3Buf = await fetchElevenLabsSoundEffect(apiKey, item.spec);
      await transcodeSfxToStudioWav(
        ffmpegPath,
        mp3Buf,
        item.outPath,
        item.targetLufs,
        item.spec.loop
      );
      const metrics = await probeWavMetrics(
        ffmpegPath,
        item.outPath,
        item.spec.durationSec
      );

      cacheIndex[item.key] = {
        file: item.outPath,
        soundId: item.job.sound || `el_${item.job.category}`,
        prompt: item.spec.prompt,
        durSec: metrics.durSec,
        onsetSec: metrics.onsetSec,
        lufsTarget: item.targetLufs,
        loop: item.spec.loop,
      };
      // Flush cache index incrementally so partial runs never lose generated SFX!
      fs.writeFileSync(indexPath, JSON.stringify(cacheIndex, null, 2), 'utf-8');

      generatedCount++;
      for (const orig of item.origJobs) {
        results.set(orig.id, {
          id: orig.id,
          ok: true,
          file: item.outPath,
          cached: false,
          soundId: item.job.sound || `el_${item.job.category}`,
          durSec: metrics.durSec,
          onsetSec: metrics.onsetSec,
          lufsMax: item.targetLufs,
          auditOk: true,
        });
      }

      if ((i + 1) % 4 === 0 || i === pendingList.length - 1) {
        options?.onProgress?.(
          `ElevenLabs SFX v2: สร้างเสร็จ ${i + 1}/${pendingList.length} (${item.job.sound || item.job.category})`
        );
      }

      if (i < pendingList.length - 1) {
        await new Promise((r) => setTimeout(r, 220));
      }
    } catch (err) {
      console.warn(
        `[ElevenLabsSFX] Cue '${item.job.sound || item.job.id}' failed (${
          err instanceof Error ? err.message : String(err)
        }) -> queueing local Earshot fallback`
      );
      for (const orig of item.origJobs) {
        failedFallbackJobs.push(orig);
      }
    }
  }

  // Graceful Earshot fallback ONLY for any failed cue
  if (failedFallbackJobs.length > 0) {
    const fb = await synthesizeEarshotBatch(failedFallbackJobs, {
      onProgress: options?.onProgress,
    });
    for (const [id, r] of fb.results.entries()) {
      results.set(id, r);
    }
  }

  return {
    available: true,
    generatedCount,
    cachedCount,
    results,
  };
}
