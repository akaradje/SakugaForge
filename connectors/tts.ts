import 'dotenv/config';
import { execFile } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { promisify } from 'node:util';
import ffmpegStatic from 'ffmpeg-static';
import ffprobeStatic from 'ffprobe-static';
import type {
  CaptionChunk,
  DeliveryStyle,
  EpisodeScene,
  EpisodeScript,
  SceneCharacter,
  VoiceProfile,
} from '../shared/schema';

const execFileAsync = promisify(execFile);

export type TTSProviderName =
  | 'edge-tts'
  | 'gemini-tts'
  | 'elevenlabs'
  | 'openai-tts';

export interface TTSVoiceOption {
  id: string;
  label: string;
  gender: 'male' | 'female';
  provider: TTSProviderName;
  recommendedFor?: string;
}

export const THAI_VOICE_OPTIONS: TTSVoiceOption[] = [
  {
    id: 'th-TH-NiwatNeural',
    label: 'นิวัฒน์ — หนุ่มสายเทคไทยแท้ 24 ปี (Edge-TTS ฟรี + แยกเสียงตัวละครอัตโนมัติ)',
    gender: 'male',
    provider: 'edge-tts',
    recommendedFor: 'ฟรี สำเนียงไทยแท้ คมชัด พร้อมแยกเสียงบิท/ดร.มายด์อัตโนมัติ',
  },
  {
    id: 'en-US-BrianMultilingualNeural',
    label: 'ไบรอัน Multilingual — ชายวัยรุ่น Casual สบายๆ (Edge-TTS Copilot ฟรี)',
    gender: 'male',
    provider: 'edge-tts',
    recommendedFor: 'ฟรี อ่านไทยผสมศัพท์เทค AI/อังกฤษลื่นเป็นธรรมชาติ',
  },
  {
    id: 'en-US-AvaMultilingualNeural',
    label: 'เอวา Multilingual — หญิงวัยรุ่น/ผู้เชี่ยวชาญ สดใสมีอารมณ์ (Edge-TTS Copilot ฟรี)',
    gender: 'female',
    provider: 'edge-tts',
    recommendedFor: 'ฟรี โทนสนทนาเหมือนคนจริง อารมณ์ดีมาก',
  },
  {
    id: 'en-US-AndrewMultilingualNeural',
    label: 'แอนดรูว์ Multilingual — ชายสุขุม น่าเชื่อถือ สายสารคดี/ลึกลับ (Edge-TTS Copilot ฟรี)',
    gender: 'male',
    provider: 'edge-tts',
    recommendedFor: 'ฟรี โทนเสียงลึก ชวนลุ้น',
  },
  {
    id: 'Puck',
    label: 'Gemini 3.8 Flash TTS — Puck (ชายวัยรุ่น Gen-Z เหมือนคนพูดสุดๆ)',
    gender: 'male',
    provider: 'gemini-tts',
    recommendedFor: 'ระดับโลก! กำกับวัย/อารมณ์/เสียงกระซิบได้ทุกฉาก (ใช้ GEMINI_API_KEY)',
  },
  {
    id: 'Kore',
    label: 'Gemini 3.8 Flash TTS — Kore (หญิงวัยรุ่น/ผู้เชี่ยวชาญ ชัดใส)',
    gender: 'female',
    provider: 'gemini-tts',
    recommendedFor: 'ระดับโลก! กำกับน้ำเสียงตามวัยและอารมณ์ได้ทุกฉาก',
  },
  {
    id: 'Charon',
    label: 'Gemini 3.8 Flash TTS — Charon (ชายสุขุม น่าค้นหา สายลุ้น/สารคดี)',
    gender: 'male',
    provider: 'gemini-tts',
    recommendedFor: 'เหมาะกับแนวลึกลับ อนาคต AI ชวนขนลุก',
  },
  {
    id: 'elevenlabs-default',
    label: 'ElevenLabs Multilingual v2/v3 (อารมณ์สมจริง / Voice Clone)',
    gender: 'male',
    provider: 'elevenlabs',
    recommendedFor: 'ใส่ ELEVENLABS_API_KEY + ELEVENLABS_VOICE_ID ใน .env',
  },
  {
    id: 'onyx',
    label: 'OpenAI GPT-4o-mini-tts — Onyx / Nova (กำกับน้ำเสียงได้)',
    gender: 'male',
    provider: 'openai-tts',
    recommendedFor: 'ใส่ OPENAI_API_KEY ใน .env',
  },
];

export interface RawWordTiming {
  text: string;
  startSec: number;
  endSec: number;
}

export interface TTSJobItem {
  sceneId: string;
  text: string;
  output: string;
  voice: string;
  voiceProfile: VoiceProfile;
  delivery: DeliveryStyle;
  stylePrompt: string;
  rate: string;
  pitch: string;
  volume?: string;
  isBotVoice?: boolean;
}

export interface TTSResultItem {
  sceneId: string;
  output: string;
  duration: number;
  timings?: RawWordTiming[];
}

export interface ITTSProvider {
  readonly name: TTSProviderName;
  synthesizeBatch(items: TTSJobItem[]): Promise<TTSResultItem[]>;
}

/**
 * Age & character persona vocal presets (maps character voiceProfile -> provider voice + natural acting prompt)
 */
const VOICE_PROFILE_PRESETS: Record<
  VoiceProfile,
  {
    edgeVoice: string;
    edgePitchBase: number; // Safe Hz range for Thai Edge voices (-4..+4)
    edgeRateBase: number; // Safe % range (-6..+12)
    geminiVoice: string;
    openaiVoice: string;
    agePersonaPrompt: string;
  }
> = {
  young_male_tech: {
    edgeVoice: 'th-TH-NiwatNeural',
    edgePitchBase: 2,
    edgeRateBase: 9,
    geminiVoice: 'Puck',
    openaiVoice: 'ash',
    agePersonaPrompt:
      '24-year-old Thai male tech TikTok creator, energetic, authentic conversational Bangkok Thai accent, crisp pronunciation of English tech terms, talking directly to a friend',
  },
  playful_ai: {
    edgeVoice: 'en-US-EmmaMultilingualNeural',
    edgePitchBase: 2,
    edgeRateBase: 10,
    geminiVoice: 'Leda',
    openaiVoice: 'shimmer',
    agePersonaPrompt:
      'bright, witty, youthful AI robot sidekick speaking natural Thai with playful energetic curiosity and crisp digital clarity',
  },
  pro_female_expert: {
    edgeVoice: 'en-US-AvaMultilingualNeural',
    edgePitchBase: 0,
    edgeRateBase: 6,
    geminiVoice: 'Kore',
    openaiVoice: 'nova',
    agePersonaPrompt:
      '29-year-old Thai female AI researcher, confident, warm, articulate modern Bangkok Thai accent, clear and engaging storyteller',
  },
  mature_narrator: {
    edgeVoice: 'en-US-AndrewMultilingualNeural',
    edgePitchBase: -2,
    edgeRateBase: 3,
    geminiVoice: 'Charon',
    openaiVoice: 'onyx',
    agePersonaPrompt:
      '38-year-old Thai male documentary narrator, deep resonant voice, calm authoritative pacing with dramatic gravitas',
  },
  energetic_teen: {
    edgeVoice: 'en-US-BrianMultilingualNeural',
    edgePitchBase: 2,
    edgeRateBase: 10,
    geminiVoice: 'Puck',
    openaiVoice: 'ballad',
    agePersonaPrompt:
      '19-year-old Gen-Z Thai tech enthusiast, fast punchy TikTok rhythm, expressive excitement and natural casual tone',
  },
};

const DELIVERY_MODIFIERS: Record<
  DeliveryStyle,
  { rateDelta: number; pitchDelta: number; styleDirective: string }
> = {
  hook_intense: {
    rateDelta: 5,
    pitchDelta: 3,
    styleDirective:
      'urgent scroll-stopping TikTok hook, intense intrigue, leaning close to the microphone, punchy rhythm with slight suspense',
  },
  curious_whisper: {
    rateDelta: -4,
    pitchDelta: -2,
    styleDirective:
      'hushed conspiratorial tone as if sharing a secret nobody knows, intriguing and suspenseful',
  },
  energetic_fast: {
    rateDelta: 7,
    pitchDelta: 2,
    styleDirective:
      'fast-paced energetic delivery, crisp articulation, high momentum for short-form TikTok',
  },
  serious_dramatic: {
    rateDelta: -5,
    pitchDelta: -4,
    styleDirective:
      'serious, dramatic, slightly slower weight on key words to build tension before a twist',
  },
  warm_conversational: {
    rateDelta: 0,
    pitchDelta: 0,
    styleDirective:
      'natural, warm, friendly conversational Thai like chatting with a close friend',
  },
  excited_reveal: {
    rateDelta: 4,
    pitchDelta: 4,
    styleDirective:
      'excited mind-blown revelation, rising energy and smiling enthusiasm on the punchline',
  },
  playful_quip: {
    rateDelta: 5,
    pitchDelta: 5,
    styleDirective:
      'witty, lighthearted, teasing smile in the voice, quick comedic timing',
  },
};

function inferVoiceProfile(speaker?: SceneCharacter): VoiceProfile {
  if (speaker?.voiceProfile) return speaker.voiceProfile;
  if (!speaker) return 'young_male_tech';
  const tag = `${speaker.id} ${speaker.name}`.toLowerCase();
  if (
    speaker.archetype === 'ai_bot' ||
    tag.includes('bot') ||
    tag.includes('b1t') ||
    tag.includes('บิท') ||
    tag.includes('เอไอ')
  ) {
    return 'playful_ai';
  }
  if (speaker.archetype === 'dev_npc') {
    return 'pro_female_expert';
  }
  return 'young_male_tech';
}

function formatSigned(val: number, suffix: string): string {
  const rounded = Math.round(val);
  return `${rounded >= 0 ? '+' : ''}${rounded}${suffix}`;
}

export function resolvePythonExecutable(): string {
  if (process.env.PYTHON_PATH && fs.existsSync(process.env.PYTHON_PATH)) {
    return process.env.PYTHON_PATH;
  }

  const localAppData = process.env.LOCALAPPDATA || '';
  const candidates = [
    path.join(localAppData, 'Programs', 'Python', 'Python312', 'python.exe'),
    path.join(localAppData, 'Programs', 'Python', 'Python311', 'python.exe'),
    path.join(localAppData, 'Programs', 'Python', 'Python313', 'python.exe'),
    'C:\\Python312\\python.exe',
    'C:\\Python311\\python.exe',
    'python',
    'python3',
  ];

  for (const candidate of candidates) {
    if (candidate.includes('\\') || candidate.includes('/')) {
      if (fs.existsSync(candidate)) {
        return candidate;
      }
    }
  }
  return 'python';
}

function resolveFfmpegPath(): string {
  if (ffmpegStatic && fs.existsSync(ffmpegStatic)) {
    return ffmpegStatic;
  }
  return 'ffmpeg';
}

export async function probeAudioDuration(filePath: string): Promise<number> {
  const ffprobePath = ffprobeStatic.path;
  try {
    const { stdout } = await execFileAsync(ffprobePath, [
      '-v',
      'error',
      '-show_entries',
      'format=duration',
      '-of',
      'default=noprint_wrappers=1:nokey=1',
      filePath,
    ]);
    const parsed = parseFloat(stdout.trim());
    if (Number.isFinite(parsed) && parsed > 0) {
      return parsed;
    }
  } catch {
    // fallback handled by caller
  }
  return 0;
}

/**
 * Studio Broadcast Vocal Mastering via ffmpeg:
 * - Removes dead-air leading/trailing silence (crisp TikTok jump-cut energy!)
 * - Adds close-mic podcast warmth (220Hz) + crisp vocal presence (3.2kHz) + air (8.5kHz)
 * - Gentle dynamic compression & loudness normalization so voice punches through BGM/SFX
 * - Optional subtle cyber harmonic shimmer for AI Bot companion
 */
async function masterVoiceAudio(
  inputPath: string,
  options: { isBotVoice?: boolean; tightTrim?: boolean }
): Promise<number> {
  const ffmpegPath = resolveFfmpegPath();
  const ext = path.extname(inputPath) || '.mp3';
  const tempOut = inputPath.replace(ext, `.mastered${ext}`);

  const filters: string[] = [
    'highpass=f=85',
    'equalizer=f=220:width_type=o:width=1.2:g=2.2',
    'equalizer=f=3200:width_type=o:width=1.4:g=3.0',
    'equalizer=f=8500:width_type=o:width=1.5:g=1.4',
  ];

  if (options.isBotVoice) {
    // Subtle playful youthful AI sidekick lift + bright clarity via ffmpeg (never breaks Edge-TTS!)
    filters.push('asetrate=44100*1.07,aresample=44100,atempo=0.96');
    filters.push('equalizer=f=4800:width_type=o:width=1.2:g=2.5');
  }

  filters.push('acompressor=threshold=-18dB:ratio=3:attack=8:release=110:makeup=2.5');

  if (options.tightTrim) {
    // Remove leading silence & trailing dead-air for snappy TikTok pacing
    filters.push(
      'silenceremove=start_periods=1:start_duration=0.02:start_threshold=-42dB:detection=peak'
    );
    filters.push('areverse');
    filters.push(
      'silenceremove=start_periods=1:start_duration=0.04:start_threshold=-44dB:detection=peak'
    );
    filters.push('areverse');
  }

  filters.push('alimiter=limit=0.95');

  try {
    await execFileAsync(
      ffmpegPath,
      [
        '-y',
        '-i',
        inputPath,
        '-af',
        filters.join(','),
        '-ar',
        '44100',
        '-ac',
        '1',
        '-b:a',
        '192k',
        tempOut,
      ],
      { maxBuffer: 20 * 1024 * 1024 }
    );

    if (fs.existsSync(tempOut) && fs.statSync(tempOut).size > 500) {
      fs.renameSync(tempOut, inputPath);
    }
  } catch {
    try {
      if (fs.existsSync(tempOut)) fs.unlinkSync(tempOut);
    } catch {
      // ignore
    }
  }

  return probeAudioDuration(inputPath);
}

/**
 * Segment Thai + English narration into snappy 2-4 word TikTok Kinetic Caption phrases
 * synchronized cleanly to measured audio duration (or Edge-TTS WordBoundary timestamps).
 */
export function buildKineticCaptions(
  narration: string,
  durationSec: number,
  rawTimings?: RawWordTiming[]
): CaptionChunk[] {
  const cleanText = narration
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (!cleanText || durationSec <= 0) return [];

  // Use native Thai Intl.Segmenter for accurate Thai word boundaries
  let tokens: string[] = [];
  try {
    const segmenter = new Intl.Segmenter('th', { granularity: 'word' });
    for (const seg of segmenter.segment(cleanText)) {
      const s = seg.segment.trim();
      if (s) tokens.push(s);
    }
  } catch {
    tokens = cleanText.split(/\s+/).filter(Boolean);
  }

  // Group into punchy TikTok chunks (~12-18 Thai chars or 3-4 words max per flash)
  const phrases: string[] = [];
  let current = '';
  let wordCount = 0;

  for (const tok of tokens) {
    const isPunct = /^[!?,.:;…ๆฯ]+$/.test(tok);
    const needsSpace =
      current.length > 0 &&
      /[A-Za-z0-9]$/.test(current) &&
      /^[A-Za-z0-9]/.test(tok);

    if (isPunct) {
      current += tok;
      if (/[!?…]/.test(tok) && current.length >= 6) {
        phrases.push(current.trim());
        current = '';
        wordCount = 0;
      }
      continue;
    }

    const candidate = current + (needsSpace ? ' ' : '') + tok;
    if (
      current.length > 0 &&
      (candidate.length > 17 || wordCount >= 4)
    ) {
      phrases.push(current.trim());
      current = tok;
      wordCount = 1;
    } else {
      current = candidate;
      wordCount += 1;
    }
  }
  if (current.trim()) phrases.push(current.trim());

  if (phrases.length === 0) {
    return [{ text: cleanText, startSec: 0, endSec: durationSec, emphasis: true }];
  }

  // Distribute timing proportional to weighted syllable/character weight (very accurate for Thai speech!)
  const weights = phrases.map((p) =>
    Math.max(4, p.replace(/[\s!?.,]/g, '').length)
  );
  const totalWeight = weights.reduce((a, b) => a + b, 0);

  // If rawTimings are present and span cleanly, align start/end bounds to real speech envelope
  const speechStart =
    rawTimings && rawTimings.length > 0
      ? Math.max(0, Math.min(0.15, rawTimings[0].startSec))
      : 0;
  const speechSpan = Math.max(0.4, durationSec - speechStart);

  let cursor = speechStart;
  return phrases.map((phrase, idx) => {
    const slice = (weights[idx] / totalWeight) * speechSpan;
    const startSec = Number(cursor.toFixed(3));
    const endSec = Number(
      Math.min(durationSec, idx === phrases.length - 1 ? durationSec : cursor + slice).toFixed(3)
    );
    cursor = endSec;
    const emphasis =
      idx === 0 ||
      idx === phrases.length - 1 ||
      /[!?0-9%฿]|AI|Agent|ฟรี|ลับ|ห้าม|ช็อก|พีค/i.test(phrase);
    return { text: phrase, startSec, endSec, emphasis };
  });
}

/**
 * 1. Free Pro Default: Edge-TTS + Per-Character Age Prosody + Word Timings + Broadcast Mastering
 */
export class EdgeTTSProvider implements ITTSProvider {
  readonly name: TTSProviderName = 'edge-tts';

  async synthesizeBatch(items: TTSJobItem[]): Promise<TTSResultItem[]> {
    if (items.length === 0) return [];

    const pythonExe = resolvePythonExecutable();
    const workerPath = path.resolve(process.cwd(), 'scripts', 'tts_worker.py');
    const manifestDir = path.dirname(items[0].output);
    fs.mkdirSync(manifestDir, { recursive: true });
    const manifestPath = path.join(manifestDir, '_tts_manifest.json');

    fs.writeFileSync(manifestPath, JSON.stringify(items, null, 2), 'utf-8');

    try {
      const { stdout, stderr } = await execFileAsync(
        pythonExe,
        [workerPath, '--batch', manifestPath],
        {
          maxBuffer: 20 * 1024 * 1024,
          env: { ...process.env, PYTHONIOENCODING: 'utf-8' },
        }
      );

      const jsonLine = stdout
        .trim()
        .split(/\r?\n/)
        .reverse()
        .find((line) => line.trim().startsWith('{'));

      if (!jsonLine) {
        throw new Error(`Invalid output from tts_worker.py: ${stderr || stdout}`);
      }

      const parsed = JSON.parse(jsonLine) as {
        ok: boolean;
        results: Array<{
          sceneId: string;
          output: string;
          duration: number;
          timings?: RawWordTiming[];
        }>;
      };

      const itemByScene = new Map(items.map((it) => [it.sceneId, it]));
      const verified: TTSResultItem[] = [];

      for (const r of parsed.results) {
        const job = itemByScene.get(r.sceneId);
        const masteredDur = await masterVoiceAudio(r.output, {
          isBotVoice: job?.isBotVoice,
          tightTrim: true,
        });
        const duration = masteredDur > 0 ? masteredDur : r.duration;
        verified.push({
          sceneId: r.sceneId,
          output: r.output,
          duration: Math.max(1.0, duration),
          timings: r.timings,
        });
      }

      return verified;
    } finally {
      try {
        fs.unlinkSync(manifestPath);
      } catch {
        // ignore cleanup error
      }
    }
  }
}

/**
 * 2. SOTA World-Class Thai Realism: Gemini 3.8 Flash TTS (`gemini-3.8-flash-tts`)
 * Uses Interactions API v1beta with `speech_metadata.style` for age, accent, emotion & inline tags,
 * plus support for custom Voice Design persona IDs (`voice_...`).
 */
export class GeminiTTSProvider implements ITTSProvider {
  readonly name: TTSProviderName = 'gemini-tts';
  private apiKey: string;
  private model: string;

  constructor(apiKey?: string, model?: string) {
    this.apiKey =
      apiKey || process.env.GEMINI_API_KEY || process.env.LLM_API_KEY || '';
    this.model = model || process.env.GEMINI_TTS_MODEL || 'gemini-3.8-flash-tts';
  }

  async synthesizeBatch(items: TTSJobItem[]): Promise<TTSResultItem[]> {
    if (!this.apiKey) {
      throw new Error(
        'GEMINI_API_KEY is required when using gemini-tts (Gemini 3.8 Flash TTS).'
      );
    }

    const results: TTSResultItem[] = [];
    for (const item of items) {
      fs.mkdirSync(path.dirname(item.output), { recursive: true });
      const wavPath = item.output.replace(/\.mp3$/i, '.wav');

      const res = await fetch(
        'https://generativelanguage.googleapis.com/v1beta/interactions',
        {
          method: 'POST',
          headers: {
            'x-goog-api-key': this.apiKey,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            model: this.model,
            input: [
              {
                type: 'user_input',
                content: [
                  {
                    type: 'text',
                    text: item.text,
                    annotations: [
                      {
                        type: 'speech_metadata',
                        style: item.stylePrompt,
                      },
                    ],
                  },
                ],
              },
            ],
            response_format: { type: 'audio' },
            generation_config: {
              speech_config: [{ voice: item.voice }],
            },
          }),
        }
      );

      if (!res.ok) {
        const err = await res.text().catch(() => '');
        throw new Error(`Gemini 3.8 TTS error (${res.status}): ${err.slice(0, 400)}`);
      }

      const data = (await res.json()) as {
        output_audio?: { data?: string };
        steps?: Array<{
          type?: string;
          content?: Array<{ type?: string; data?: string }>;
        }>;
      };

      let base64Audio = data.output_audio?.data;
      if (!base64Audio && Array.isArray(data.steps)) {
        for (const step of [...data.steps].reverse()) {
          if (step.type === 'model_output' && Array.isArray(step.content)) {
            const audioPart = [...step.content]
              .reverse()
              .find((c) => c.type === 'audio' && c.data);
            if (audioPart?.data) {
              base64Audio = audioPart.data;
              break;
            }
          }
        }
      }

      if (!base64Audio) {
        throw new Error('Gemini 3.8 TTS returned no audio data.');
      }

      fs.writeFileSync(wavPath, Buffer.from(base64Audio, 'base64'));

      // Convert & master WAV -> crisp normalized MP3
      const ffmpegPath = resolveFfmpegPath();
      await execFileAsync(ffmpegPath, [
        '-y',
        '-i',
        wavPath,
        '-ar',
        '44100',
        '-ac',
        '1',
        '-b:a',
        '192k',
        item.output,
      ]);
      try {
        fs.unlinkSync(wavPath);
      } catch {
        // ignore
      }

      const duration = await masterVoiceAudio(item.output, {
        isBotVoice: item.isBotVoice,
        tightTrim: true,
      });

      results.push({
        sceneId: item.sceneId,
        output: item.output,
        duration: Math.max(1.0, duration),
      });
    }

    return results;
  }
}

/**
 * 3. ElevenLabs Multilingual v2 / v3 (Expressive Emotion & Voice Cloning)
 */
export class ElevenLabsTTSProvider implements ITTSProvider {
  readonly name: TTSProviderName = 'elevenlabs';
  private apiKey: string;
  private defaultVoiceId: string;
  private modelId: string;

  constructor(apiKey?: string, defaultVoiceId?: string) {
    this.apiKey = apiKey || process.env.ELEVENLABS_API_KEY || '';
    this.defaultVoiceId =
      defaultVoiceId ||
      process.env.ELEVENLABS_VOICE_ID ||
      'pNInz6obpgDQGcFmaJgB';
    this.modelId = process.env.ELEVENLABS_MODEL || 'eleven_multilingual_v2';
  }

  async synthesizeBatch(items: TTSJobItem[]): Promise<TTSResultItem[]> {
    if (!this.apiKey) {
      throw new Error(
        'ELEVENLABS_API_KEY is required when using ElevenLabs TTS provider.'
      );
    }

    const results: TTSResultItem[] = [];
    for (const item of items) {
      const voiceId =
        item.voice &&
        !item.voice.includes('Neural') &&
        item.voice !== 'elevenlabs-default'
          ? item.voice
          : this.defaultVoiceId;

      // Dynamic expressive tuning based on delivery mood
      const isHighEnergy =
        item.delivery === 'hook_intense' ||
        item.delivery === 'excited_reveal' ||
        item.delivery === 'energetic_fast';

      fs.mkdirSync(path.dirname(item.output), { recursive: true });
      const res = await fetch(
        `https://api.elevenlabs.io/v1/text-to-speech/${voiceId}`,
        {
          method: 'POST',
          headers: {
            'xi-api-key': this.apiKey,
            'Content-Type': 'application/json',
            Accept: 'audio/mpeg',
          },
          body: JSON.stringify({
            text: item.text.replace(/<[^>]+>/g, ' '),
            model_id: this.modelId,
            voice_settings: {
              stability: isHighEnergy ? 0.38 : 0.52,
              similarity_boost: 0.78,
              style: isHighEnergy ? 0.55 : 0.3,
              use_speaker_boost: true,
            },
          }),
        }
      );

      if (!res.ok) {
        const err = await res.text().catch(() => '');
        throw new Error(`ElevenLabs TTS error (${res.status}): ${err}`);
      }

      fs.writeFileSync(item.output, Buffer.from(await res.arrayBuffer()));
      const duration = await masterVoiceAudio(item.output, {
        isBotVoice: item.isBotVoice,
        tightTrim: true,
      });
      results.push({
        sceneId: item.sceneId,
        output: item.output,
        duration: Math.max(1.0, duration),
      });
    }

    return results;
  }
}

/**
 * 4. OpenAI GPT-4o-mini-tts (Natural Language Accent/Age/Emotion Instructions)
 */
export class OpenAITTSProvider implements ITTSProvider {
  readonly name: TTSProviderName = 'openai-tts';
  private apiKey: string;
  private model: string;

  constructor(apiKey?: string) {
    this.apiKey = apiKey || process.env.OPENAI_API_KEY || '';
    this.model = process.env.OPENAI_TTS_MODEL || 'gpt-4o-mini-tts';
  }

  async synthesizeBatch(items: TTSJobItem[]): Promise<TTSResultItem[]> {
    if (!this.apiKey) {
      throw new Error(
        'OPENAI_API_KEY is required when using OpenAI gpt-4o-mini-tts.'
      );
    }

    const results: TTSResultItem[] = [];
    for (const item of items) {
      fs.mkdirSync(path.dirname(item.output), { recursive: true });
      const res = await fetch('https://api.openai.com/v1/audio/speech', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${this.apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: this.model,
          voice: item.voice,
          input: item.text.replace(/<[^>]+>/g, ' '),
          instructions: item.stylePrompt,
          response_format: 'mp3',
        }),
      });

      if (!res.ok) {
        const err = await res.text().catch(() => '');
        throw new Error(`OpenAI TTS error (${res.status}): ${err}`);
      }

      fs.writeFileSync(item.output, Buffer.from(await res.arrayBuffer()));
      const duration = await masterVoiceAudio(item.output, {
        isBotVoice: item.isBotVoice,
        tightTrim: true,
      });
      results.push({
        sceneId: item.sceneId,
        output: item.output,
        duration: Math.max(1.0, duration),
      });
    }

    return results;
  }
}

export function resolveTTSProviderFromVoice(
  voiceId?: string,
  explicitProvider?: TTSProviderName
): TTSProviderName {
  if (explicitProvider) return explicitProvider;
  const opt = THAI_VOICE_OPTIONS.find((v) => v.id === voiceId);
  if (opt) return opt.provider;
  if (voiceId?.startsWith('voice_')) return 'gemini-tts';
  return (process.env.TTS_PROVIDER as TTSProviderName) || 'edge-tts';
}

export function createTTSProvider(
  provider?: TTSProviderName,
  voiceId?: string
): ITTSProvider {
  const selected = resolveTTSProviderFromVoice(voiceId, provider);
  if (selected === 'gemini-tts') return new GeminiTTSProvider();
  if (selected === 'elevenlabs') return new ElevenLabsTTSProvider();
  if (selected === 'openai-tts') return new OpenAITTSProvider();
  return new EdgeTTSProvider();
}

export interface GenerateEpisodeAudioOptions {
  episodeSlug: string;
  voice?: string;
  provider?: TTSProviderName;
  paddingSeconds?: number;
  onProgress?: (done: number, total: number, sceneId: string) => void;
}

function buildSceneTTSJob(
  scene: EpisodeScene,
  absPath: string,
  providerName: TTSProviderName,
  defaultVoice: string,
  isTikTokVertical: boolean
): TTSJobItem {
  const speaker = scene.characters.find((c) => c.speaking !== false) || scene.characters[0];
  const voiceProfile = inferVoiceProfile(speaker);
  const profilePreset = VOICE_PROFILE_PRESETS[voiceProfile];
  const delivery: DeliveryStyle = scene.delivery || 'warm_conversational';
  const mod = DELIVERY_MODIFIERS[delivery];
  const isBotVoice = voiceProfile === 'playful_ai';

  // Pick provider-appropriate voice (allows multi-character distinct voices automatically!)
  let voice = defaultVoice;
  if (speaker?.customVoiceId) {
    voice = speaker.customVoiceId;
  } else if (providerName === 'edge-tts') {
    // Use user's selected voice for main host, and automatically cast distinct age-matched voices for AI Bot & NPCs!
    voice =
      speaker?.role === 'main' && defaultVoice.includes('Neural')
        ? defaultVoice
        : profilePreset.edgeVoice;
  } else if (providerName === 'gemini-tts') {
    voice =
      speaker?.role === 'main' && !defaultVoice.includes('Neural')
        ? defaultVoice
        : profilePreset.geminiVoice;
  } else if (providerName === 'openai-tts') {
    voice =
      speaker?.role === 'main' && !defaultVoice.includes('Neural')
        ? defaultVoice
        : profilePreset.openaiVoice;
  }

  // Clamp Edge-TTS rate/pitch strictly inside Microsoft's reliable Thai neural voice range
  const tiktokBoost = isTikTokVertical ? 2 : 0;
  const rateVal = Math.max(-8, Math.min(14, profilePreset.edgeRateBase + Math.round(mod.rateDelta * 0.5) + tiktokBoost));
  const pitchVal = Math.max(-4, Math.min(4, profilePreset.edgePitchBase + Math.round(mod.pitchDelta * 0.5)));

  const stylePrompt = scene.voiceStylePrompt
    ? `${profilePreset.agePersonaPrompt}. ${scene.voiceStylePrompt}`
    : `${profilePreset.agePersonaPrompt}. Delivery: ${mod.styleDirective}`;

  return {
    sceneId: scene.id,
    text: scene.narration,
    output: absPath,
    voice,
    voiceProfile,
    delivery,
    stylePrompt,
    rate: formatSigned(rateVal, '%'),
    pitch: formatSigned(pitchVal, 'Hz'),
    volume: '+0%',
    isBotVoice,
  };
}

/**
 * Generates expressive Thai TTS audio for every scene, applies studio vocal mastering,
 * measures exact duration, and builds timed TikTok Kinetic Captions.
 */
export async function generateEpisodeAudio(
  script: EpisodeScript,
  options: GenerateEpisodeAudioOptions
): Promise<EpisodeScript> {
  const voice =
    options.voice || script.voice || process.env.TTS_VOICE || 'th-TH-NiwatNeural';
  const tts = createTTSProvider(options.provider, voice);
  const fps = script.fps || 30;
  const isVertical = script.format === '9:16';
  // Tighter TikTok jump-cut pacing (0.28s breathing gap) vs relaxed YouTube pacing (0.5s)
  const paddingSeconds = options.paddingSeconds ?? (isVertical ? 0.28 : 0.5);

  const publicAudioDir = path.resolve(
    process.cwd(),
    'public',
    'episodes',
    options.episodeSlug,
    'audio'
  );
  fs.mkdirSync(publicAudioDir, { recursive: true });

  const jobs: TTSJobItem[] = [];
  const sceneLookup = new Map<
    string,
    { chapterIdx: number; sceneIdx: number; relPath: string }
  >();

  let index = 0;
  script.chapters.forEach((chapter, chapterIdx) => {
    chapter.scenes.forEach((scene, sceneIdx) => {
      index += 1;
      const safeId = `s${String(index).padStart(3, '0')}_${scene.id.replace(/[^a-zA-Z0-9_-]/g, '')}`;
      const fileName = `${safeId}.mp3`;
      const absPath = path.join(publicAudioDir, fileName);
      const relPath = `episodes/${options.episodeSlug}/audio/${fileName}`;

      jobs.push(buildSceneTTSJob(scene, absPath, tts.name, voice, isVertical));
      sceneLookup.set(scene.id, { chapterIdx, sceneIdx, relPath });
    });
  });

  const results = await tts.synthesizeBatch(jobs);

  const cloned: EpisodeScript = structuredClone(script);
  cloned.voice = voice;

  results.forEach((res, idx) => {
    const loc = sceneLookup.get(res.sceneId);
    if (!loc) return;
    const scene = cloned.chapters[loc.chapterIdx].scenes[loc.sceneIdx];
    scene.audioPath = loc.relPath;
    scene.captions = buildKineticCaptions(
      scene.narration,
      res.duration,
      res.timings
    );
    // Extra brief suspense beat if silence_drop is active before reveal
    const silencePad = scene.bgmMode === 'silence_drop' ? 0.16 : 0;
    const totalSeconds = res.duration + paddingSeconds + silencePad;
    scene.durationInFrames = Math.max(40, Math.ceil(totalSeconds * fps));
    options.onProgress?.(idx + 1, results.length, res.sceneId);
  });

  return cloned;
}
