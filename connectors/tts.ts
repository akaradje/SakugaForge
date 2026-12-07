import 'dotenv/config';
import { execFile } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { promisify } from 'node:util';
import ffmpegStatic from 'ffmpeg-static';
import ffprobeStatic from 'ffprobe-static';
import { alignSceneAudio, analyzeAudioWaveform } from './aligner';
import {
  getLanguageProfile,
  type SupportedDubLanguage,
} from '../shared/polyglot-languages';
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
    id: 'Kore',
    label: 'Gemini 3.8 Flash TTS : Kore (หญิงไทยสมจริง ชัดใส แยกเสียงชาย/หญิงอัตโนมัติ)',
    gender: 'female',
    provider: 'gemini-tts',
    recommendedFor: 'เสียงไทยธรรมชาติระดับสตูดิโอ กำกับอารมณ์และแยกเสียงทุกตัวละครตามเพศอัตโนมัติ',
  },
  {
    id: 'Puck',
    label: 'Gemini 3.8 Flash TTS : Puck (ชายวัยรุ่นไทยสมจริง กระฉับกระเฉง แยกเสียงอัตโนมัติ)',
    gender: 'male',
    provider: 'gemini-tts',
    recommendedFor: 'เสียงพูดธรรมชาติเหมือนคนจริง กำกับจังหวะและอารมณ์ได้ทุกฉาก',
  },
  {
    id: 'Aoede',
    label: 'Gemini 3.8 Flash TTS : Aoede (หญิงไทยอบอุ่น เล่าเรื่องชวนฟัง)',
    gender: 'female',
    provider: 'gemini-tts',
    recommendedFor: 'เหมาะกับโฮสต์หญิงเล่าความรู้และนิทานอนิเมะ',
  },
  {
    id: 'Charon',
    label: 'Gemini 3.8 Flash TTS : Charon (ชายเสียงทุ้มลึกลับ สายสืบสวน/ตัวร้าย)',
    gender: 'male',
    provider: 'gemini-tts',
    recommendedFor: 'เหมาะกับแนวสืบสวน ไซเบอร์ และตัวละครจอมบงการ',
  },
  {
    id: 'Fenrir',
    label: 'Gemini 3.8 Flash TTS : Fenrir (ชายเสียงคมเข้ม ดราม่า/แอคชัน)',
    gender: 'male',
    provider: 'gemini-tts',
    recommendedFor: 'เหมาะกับฉากปะทะและจุดหักมุมอารมณ์เข้มข้น',
  },
  {
    id: 'th-TH-PremwadeeNeural',
    label: 'เปรมวดี : หญิงไทยแท้ (Edge-TTS ฟรี แยกเสียงชาย/หญิงไทยแท้อัตโนมัติ)',
    gender: 'female',
    provider: 'edge-tts',
    recommendedFor: 'ฟรี สำเนียงไทยแท้ 100% สำหรับตัวละครหญิง',
  },
  {
    id: 'th-TH-NiwatNeural',
    label: 'นิวัฒน์ : ชายไทยแท้ (Edge-TTS ฟรี แยกเสียงชาย/หญิงไทยแท้อัตโนมัติ)',
    gender: 'male',
    provider: 'edge-tts',
    recommendedFor: 'ฟรี สำเนียงไทยแท้ 100% พร้อมจับคู่เสียงเปรมวดีให้ตัวละครหญิงอัตโนมัติ',
  },
  {
    id: 'onwK4e9ZLuTAKqWW03F9',
    label: 'ElevenLabs v3 Cinema : Daniel (ชายสืบสวน คมเข้ม ระดับภาพยนตร์ แยกเสียงอัตโนมัติ)',
    gender: 'male',
    provider: 'elevenlabs',
    recommendedFor: 'เสียงพากย์ภาพยนตร์ระดับโรงหนัง รองรับ Audio Tags อารมณ์สมจริงและจับเวลาคำระดับมิลลิวินาที',
  },
  {
    id: 'EXAVITQu4vr4xnSDxMaL',
    label: 'ElevenLabs v3 Cinema : Sarah (หญิงคมชัด ฉลาด มั่นใจ ระดับภาพยนตร์)',
    gender: 'female',
    provider: 'elevenlabs',
    recommendedFor: 'เหมาะกับตัวละครหญิงสายสืบสวน นักวิเคราะห์ และนางเอกดราม่า',
  },
  {
    id: 'elevenlabs-default',
    label: 'ElevenLabs v3 / Multilingual v2 (Auto Cast อารมณ์สมจริง)',
    gender: 'male',
    provider: 'elevenlabs',
    recommendedFor: 'ใช้ ELEVENLABS_API_KEY ใน .env แยกเสียงตัวละครชาย/หญิงอัตโนมัติ',
  },
  {
    id: 'onyx',
    label: 'OpenAI GPT-4o-mini-tts : Onyx / Nova (กำกับน้ำเสียงได้)',
    gender: 'male',
    provider: 'openai-tts',
    recommendedFor: 'ใส่ OPENAI_API_KEY ใน .env',
  },
];

/**
 * Converts English tech acronyms & numeric codes inside Thai dialogue into smooth
 * spoken Thai phonetics for the TTS audio synthesizer ONLY (keeping crisp English in subtitles!).
 */
export function normalizeThaiSpeechForTTS(rawText: string): string {
  let out = rawText.trim();
  const replacements: Array<[RegExp, string]> = [
    [/\bPost-Quantum Cryptography\b/gi, 'โพสต์ควอนตัม คริปโตกราฟี'],
    [/\bHarvest Now,\s*Decrypt Later\b/gi, 'ฮาร์เวสต์ นาว ดีคริปต์ เลเทอร์'],
    [/\bShor['’]s Algorithm\b/gi, 'อัลกอริทึมของชอร์'],
    [/\bLattice Vault\b/gi, 'แลตทิซ วอลต์'],
    [/\bCrypto-Agility\b/gi, 'คริปโต อะจิลิตี'],
    [/\bQ-Day\b/gi, 'คิวเดย์'],
    [/\bML-KEM\b/gi, 'เอ็มแอลเคม'],
    [/\bML-DSA\b/gi, 'เอ็มแอลดีเอสเอ'],
    [/\bSLH-DSA\b/gi, 'เอสแอลเอชดีเอสเอ'],
    [/\bFIPS\s*203\b/gi, 'ฟิปส์ สองศูนย์สาม'],
    [/\bFIPS\s*204\b/gi, 'ฟิปส์ สองศูนย์สี่'],
    [/\bFIPS\s*205\b/gi, 'ฟิปส์ สองศูนย์ห้า'],
    [/\bNIST\b/g, 'นิสต์'],
    [/\bPQC\b/g, 'พีคิวซี'],
    [/\bHNDL\b/g, 'เอชเอ็นดีแอล'],
    [/\bRSA-2048\b/gi, 'อาร์เอสเอ สองศูนย์สี่แปด'],
    [/\bRSA\b/g, 'อาร์เอสเอ'],
    [/\bECC\b/g, 'อีซีซี'],
    [/\bECDH\b/g, 'อีซีดีเอช'],
    [/\bHTTPS\b/g, 'เอชทีทีพีเอส'],
    [/\bTLS\b/g, 'ทีแอลเอส'],
    [/\bE2EE\b/g, 'การเข้ารหัสปลายทาง'],
    [/\bNSA\b/g, 'เอ็นเอสเอ'],
    [/\bCISA\b/g, 'ซีซา'],
    [/\bOpenAI\b/g, 'โอเพ่นเอไอ'],
    [/\bAnthropic\b/g, 'แอนโทรปิก'],
    [/\bCloudflare\b/g, 'คลาวด์แฟลร์'],
    [/\bMicrosoft\b/g, 'ไมโครซอฟท์'],
    [/\bGoogle\b/g, 'กูเกิล'],
    [/\bAmazon\b/g, 'แอมะซอน'],
    [/\bApple\b/g, 'แอปเปิล'],
    [/\bOracle\b/g, 'ออราเคิล'],
    [/\b2024\b/g, 'สองศูนย์สองสี่'],
    [/\b2030\b/g, 'สองศูนย์สามศูนย์'],
    [/\b2035\b/g, 'สองศูนย์สามห้า'],
  ];

  for (const [re, th] of replacements) {
    out = out.replace(re, th);
  }
  // Smooth out stiff slashes & double spaces for natural human breath pacing
  out = out.replace(/\s*\/\s*/g, ' และ ').replace(/\s{2,}/g, ' ').trim();
  return out;
}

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
  isDocumentary?: boolean;
  humanizePauses?: boolean;
  ffmpegPath?: string;
  /** Optional cinema emotion tag (e.g. 'whisper' | 'calm' | 'tense' | 'shouting' | 'sarcastic' | 'panicked' | 'deadpan') */
  emotionTag?: string;
  /** Optional dramatic intensity 0–10 for dynamic acting calibration */
  tension?: number;
  /** Optional character narrative role (e.g. 'protagonist' | 'antagonist' | 'ally' | 'ai_entity') */
  characterRole?: string;
  /** Optional ISO 639-1 language code (e.g. 'th', 'en', 'ja') */
  languageCode?: string;
  /** Optional neighboring dialogue for cross-shot prosody continuity */
  previousText?: string;
  nextText?: string;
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
    gender: 'male' | 'female';
    edgeVoice: string;
    edgePitchBase: number;
    edgeRateBase: number;
    geminiVoice: string;
    openaiVoice: string;
    agePersonaPrompt: string;
  }
> = {
  young_male_tech: {
    gender: 'male',
    edgeVoice: 'th-TH-NiwatNeural',
    edgePitchBase: 2,
    edgeRateBase: 7,
    geminiVoice: 'Puck',
    openaiVoice: 'ash',
    agePersonaPrompt:
      '23-year-old native Bangkok Thai male developer, lively, natural casual spoken Thai cadence, warm expressive reactions like chatting with an older sister, zero robotic announcer stiffness',
  },
  playful_ai: {
    gender: 'female',
    edgeVoice: 'th-TH-PremwadeeNeural',
    edgePitchBase: 2,
    edgeRateBase: 8,
    geminiVoice: 'Leda',
    openaiVoice: 'shimmer',
    agePersonaPrompt:
      'bright witty youthful native Thai female voice with crisp playful curiosity and lively short-form pacing',
  },
  pro_female_expert: {
    gender: 'female',
    edgeVoice: 'th-TH-PremwadeeNeural',
    edgePitchBase: 0,
    edgeRateBase: 4,
    geminiVoice: 'Kore',
    openaiVoice: 'nova',
    agePersonaPrompt:
      '27-year-old native Bangkok Thai female cybersecurity and quantum researcher, confident, warm, crystal-clear expressive storytelling cadence, natural gentle breath rhythm, engaging and human',
  },
  mature_narrator: {
    gender: 'male',
    edgeVoice: 'th-TH-NiwatNeural',
    edgePitchBase: -3,
    edgeRateBase: -1,
    geminiVoice: 'Charon',
    openaiVoice: 'onyx',
    agePersonaPrompt:
      '35-year-old native Thai male mastermind voice, deep smooth resonant baritone, calm theatrical coolness with subtle dramatic weight and unhurried sinister clarity',
  },
  energetic_teen: {
    gender: 'male',
    edgeVoice: 'th-TH-NiwatNeural',
    edgePitchBase: 3,
    edgeRateBase: 10,
    geminiVoice: 'Fenrir',
    openaiVoice: 'ballad',
    agePersonaPrompt:
      '20-year-old native Thai male voice, fast punchy animated rhythm, authentic excitement and crisp natural phrasing',
  },
  doc_narrator: {
    gender: 'male',
    edgeVoice: 'th-TH-NiwatNeural',
    edgePitchBase: -2,
    edgeRateBase: -1,
    geminiVoice: 'Orus',
    openaiVoice: 'onyx',
    agePersonaPrompt:
      'warm, deep, grounded native Bangkok Thai male narrator in his early 30s, intimate modern documentary pacing, natural breath pauses without stiffness',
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
  options: {
    isBotVoice?: boolean;
    isDocumentary?: boolean;
    isStudioNeural?: boolean;
    tightTrim?: boolean;
  }
): Promise<number> {
  const ffmpegPath = resolveFfmpegPath();
  const ext = path.extname(inputPath) || '.mp3';
  const tempOut = inputPath.replace(ext, `.mastered${ext}`);

  const filters: string[] = [];

  if (options.isStudioNeural) {
    // Transparent Cinema Mastering for Gemini 3.8 Flash TTS / ElevenLabs / OpenAI:
    // Preserves 100% of natural human breath, vocal timbre & high-frequency realism!
    filters.push(
      'highpass=f=65',
      'equalizer=f=170:width_type=o:width=1.4:g=1.4',
      'acompressor=threshold=-20dB:ratio=1.8:attack=18:release=180:makeup=1.5'
    );
    if (options.isBotVoice) {
      filters.push('equalizer=f=4800:width_type=o:width=1.2:g=1.8');
    }
  } else if (options.isDocumentary) {
    // Warm Netflix/A24 Documentary De-AI Vocal Chain for legacy Edge-TTS:
    filters.push(
      'highpass=f=75',
      'equalizer=f=180:width_type=o:width=1.4:g=2.6',
      'equalizer=f=950:width_type=o:width=1.3:g=-1.0',
      'equalizer=f=3200:width_type=o:width=1.5:g=-2.4',
      'lowpass=f=6800',
      'aecho=0.88:0.9:18:0.06',
      'acompressor=threshold=-20dB:ratio=2.1:attack=16:release=160:makeup=1.8'
    );
  } else {
    filters.push(
      'highpass=f=85',
      'equalizer=f=210:width_type=o:width=1.2:g=2.0',
      'equalizer=f=3400:width_type=o:width=1.4:g=-0.8',
      'lowpass=f=8200'
    );
    if (options.isBotVoice) {
      filters.push('asetrate=44100*1.07,aresample=44100,atempo=0.96');
      filters.push('equalizer=f=4800:width_type=o:width=1.2:g=2.2');
    }
    filters.push('acompressor=threshold=-18dB:ratio=2.6:attack=10:release=120:makeup=2.0');
  }

  if (options.tightTrim) {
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
 * Reconstructs natural Thai/English spacing between consecutive words from the source narration
 * and groups REAL WordBoundary timestamps into comfortable 1-2 line spoken phrases!
 */
function needsSpaceBetween(a: string, b: string, sourceText: string): boolean {
  if (!a || !b) return false;
  // Never put space before Thai tone marks/punctuation or right after opening quotes
  if (/^[!?,.:;…ๆฯ)”’"']/.test(b)) return false;
  if (/[("‘“']$/.test(a)) return false;
  // Always separate English/digits from English/digits or English<->Thai boundaries cleanly
  const aLatin = /[A-Za-z0-9]$/.test(a);
  const bLatin = /^[A-Za-z0-9]/.test(b);
  if (aLatin && bLatin) return true;
  if (aLatin !== bLatin) return true;
  // Preserve intentional spaces (including after punctuation like "... ", "! ", "? ") in original Thai narration!
  const cleanA = a.replace(/[!?,.:;…]+$/, '');
  const escapedA = cleanA.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const escapedB = b.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  if (!escapedA) return false;
  return new RegExp(`${escapedA}(?:\\.{2,3}|[!?,:;…])*\\s+${escapedB}`).test(sourceText);
}

interface RehydratedTiming extends RawWordTiming {
  spaceAfterSource: boolean;
  endsPunctuation: boolean;
}

/**
 * Walks verbatim `cleanText` alongside Edge-TTS `rawTimings` so EVERY ellipsis (`...`),
 * exclamation (`!`), question mark (`?`), and intentional Thai clause space is restored 100%!
 */
function rehydrateTimingsFromSource(
  rawTimings: RawWordTiming[],
  cleanText: string
): RehydratedTiming[] {
  const out: RehydratedTiming[] = [];
  let cursor = 0;

  for (let i = 0; i < rawTimings.length; i++) {
    const raw = rawTimings[i];
    const nextRaw = rawTimings[i + 1];
    let text = raw.text;
    let spaceAfterSource = false;
    let endsPunctuation = /(?:\.{2,3}|[!?…])$/.test(text);

    // Search for this word near current cursor in cleanText
    const searchSlice = cleanText.slice(cursor, cursor + 40);
    let relIdx = searchSlice.indexOf(raw.text);
    if (relIdx === -1) {
      relIdx = searchSlice.toLowerCase().indexOf(raw.text.toLowerCase());
    }

    if (relIdx !== -1) {
      let endPos = cursor + relIdx + raw.text.length;
      // Attach immediate trailing punctuation (`...`, `!`, `?`, `…`, `,`, `:`, closing quotes)
      // unless the next WordBoundary token literally starts with that character.
      const afterSlice = cleanText.slice(endPos);
      const punctMatch = afterSlice.match(/^(?:\.{2,3}|[!?…,:;”’"')]+)/);
      if (punctMatch) {
        const punct = punctMatch[0];
        if (!nextRaw || !nextRaw.text.startsWith(punct[0])) {
          // Avoid duplicating punctuation if token already ended with it
          if (!text.endsWith(punct)) {
            text += punct;
          }
          endPos += punct.length;
          if (/(?:\.{2,3}|[!?…])/.test(punct)) {
            endsPunctuation = true;
          }
        }
      }

      // Check whether original narration has intentional whitespace after this word/punctuation
      const wsMatch = cleanText.slice(endPos).match(/^\s+/);
      if (wsMatch) {
        spaceAfterSource = true;
        endPos += wsMatch[0].length;
      }
      cursor = endPos;
    } else if (nextRaw) {
      spaceAfterSource = needsSpaceBetween(text, nextRaw.text, cleanText);
    }

    out.push({
      text,
      startSec: raw.startSec,
      endSec: raw.endSec,
      spaceAfterSource,
      endsPunctuation,
    });
  }

  // Restore any final trailing exclamation/question/ellipsis at the end of the source sentence
  if (out.length > 0 && cursor < cleanText.length) {
    const tail = cleanText.slice(cursor).trim();
    if (/^(?:\.{2,3}|[!?…]+)$/.test(tail) && !out[out.length - 1].text.endsWith(tail)) {
      out[out.length - 1].text += tail;
      out[out.length - 1].endsPunctuation = true;
    }
  }

  return out;
}

/**
 * Segment Thai + English narration into natural spoken phrases synchronized to REAL WordBoundary
 * speech timestamps (with phonetic fallback when a provider doesn't return word timings).
 */
export function buildKineticCaptions(
  narration: string,
  durationSec: number,
  rawTimings?: RawWordTiming[],
  options?: { isCinemaMode?: boolean; isVertical?: boolean; language?: SupportedDubLanguage }
): CaptionChunk[] {
  const cleanText = narration
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (!cleanText || durationSec <= 0) return [];

  const isCinema = Boolean(options?.isCinemaMode);
  const isVertical = Boolean(options?.isVertical);
  const langProfile = getLanguageProfile(options?.language);
  const visualGlyphLen = (s: string) => s.replace(/[\u0E31\u0E34-\u0E3A\u0E47-\u0E4E\s.!?,…！？。、]/g, '').length;

  // Target readable chunk size adapted to script density (Thai / Latin / CJK)
  const maxPhraseChars = isVertical
    ? langProfile.mobileMaxChars
    : isCinema
      ? langProfile.desktopMaxChars
      : langProfile.desktopMaxChars + 2;
  const softClauseChars = Math.max(7, Math.round(maxPhraseChars * 0.44));
  const maxPhraseWords = isVertical ? 9 : isCinema ? 14 : 13;
  const STICKY_PREFIX_RE =
    /^(เพื่อ|ความ|การ|ครั้ง|ยี่|ทั้ง|ของ|ใน|ที่|จะ|ไม่|คือ|ตัว|กับ|และ|หรือ|แต่|ได้|ระบบ|คะแนน|เพิ่ง|ตั้ง|กำลัง|ต้อง|ขอ|ช่วย|รับ|เซ็น|ให้|เป็น|เข้า|ออก|บริษัท|อัตรา|ล็อก|ที่ปรึกษา)$/;
  const TRAILING_PARTICLE_RE =
    /^(ครับ|ค่ะ|คะ|นะครับ|นะคะ|บอส|ครับบอส|เอง|หมด|ที|เลย|นะ|ด้วย|กัน|มาก|ด่วน|เข้ามา)[!?.…]*$/;

  // === PATH A: TRUE REAL SPEECH WORD TIMESTAMPS (ZERO DRIFT + FULL PUNCTUATION!) ===
  if (rawTimings && rawTimings.length >= 2) {
    const hydrated = rehydrateTimingsFromSource(rawTimings, cleanText);
    const phrases: CaptionChunk[] = [];
    let curWords: Array<{
      text: string;
      startSec: number;
      endSec: number;
      spaceAfter: boolean;
      endsPunctuation?: boolean;
    }> = [];
    let curGlyphs = 0;

    const flush = () => {
      if (curWords.length === 0) return;
      curWords[curWords.length - 1].spaceAfter = false;
      const joined = curWords
        .map((w) => w.text + (w.spaceAfter ? ' ' : ''))
        .join('')
        .trim();
      const emphasis =
        /[!?0-9%฿]|AI|Agent|Sony|RMUTR|ฟรี|ลับ|ห้าม|ช็อก|พีค|อุปนายก/i.test(
          joined
        );
      phrases.push({
        text: joined,
        startSec: curWords[0].startSec,
        endSec: curWords[curWords.length - 1].endSec,
        emphasis,
        words: curWords.map(({ text, startSec, endSec, spaceAfter }) => ({
          text,
          startSec,
          endSec,
          spaceAfter,
        })),
      });
      curWords = [];
      curGlyphs = 0;
    };

    for (let i = 0; i < hydrated.length; i++) {
      const w = hydrated[i];
      const next = hydrated[i + 1];
      const prev = curWords[curWords.length - 1];
      const wGlyphs = visualGlyphLen(w.text);

      const hasIntentionalSpace = prev
        ? prev.spaceAfter || needsSpaceBetween(prev.text, w.text, cleanText)
        : false;
      const acousticGap = prev ? w.startSec - prev.endSec : 0;

      // 1. Prefer breaking cleanly after sentence/clause punctuation:
      //    - Strong exclamation/question (`!`, `?`) breaks at >= 5 base glyphs (e.g. "ซวยแล้ว!")
      //    - Ellipsis (`...`, `…`) breaks at >= 7 base glyphs (keeps short vocative "ต้น..." attached to clause!)
      const prevEndedStrongBang = prev ? /[!?]$/.test(prev.text) : false;
      if (
        prev &&
        prev.endsPunctuation &&
        curGlyphs >= (prevEndedStrongBang ? 5 : 7)
      ) {
        flush();
      }
      // 2. Break cleanly on natural speaker breath/pause (>= 0.22s)
      else if (prev && acousticGap >= 0.22 && curGlyphs >= 10) {
        flush();
      }
      // 3. Or break cleanly on an intentional Thai clause space once we have a solid readable phrase
      else if (
        prev &&
        hasIntentionalSpace &&
        !/[A-Za-z0-9]$/.test(prev.text) &&
        !/^[A-Za-z0-9]/.test(w.text) &&
        curGlyphs >= softClauseChars
      ) {
        flush();
      }

      // 4. Hard ceiling so a single phrase never exceeds 2 lines on mobile — never split trailing particles or mid-compound words!
      const allowSlightOverflowForParticle =
        TRAILING_PARTICLE_RE.test(w.text) && curGlyphs + wGlyphs <= maxPhraseChars + 6;
      if (
        curWords.length > 0 &&
        !allowSlightOverflowForParticle &&
        (curGlyphs + wGlyphs > maxPhraseChars || curWords.length >= maxPhraseWords)
      ) {
        let splitAt = -1;
        if (curWords.length >= 3) {
          // Priority 1: Split right after a punctuation or intentional source space inside buffer
          for (let k = curWords.length - 1; k >= Math.max(2, curWords.length - 5); k--) {
            if (curWords[k - 1].endsPunctuation || curWords[k - 1].spaceAfter) {
              splitAt = k;
              break;
            }
          }
          // Priority 2: Split before a Thai conjunction/clause starter (avoiding sticky prefixes)
          if (splitAt === -1) {
            for (let k = curWords.length - 1; k >= Math.max(2, curWords.length - 5); k--) {
              if (
                !STICKY_PREFIX_RE.test(curWords[k - 1].text) &&
                /^(ที่|และ|แต่|จาก|เพื่อ|จน|หรือ|เพราะ|ด้วย|ใน|ของ|กลับ|คือ|ซึ่ง|ไม่งั้น|เดี๋ยว|ไม่เจอกัน|คิดถึง)$/.test(
                  curWords[k].text
                )
              ) {
                splitAt = k;
                break;
              }
            }
          }
          // Priority 3: Pull a dangling sticky prefix (e.g. "เพิ่ง", "ตั้ง", "อัตรา", "ล็อก") into the next phrase!
          if (splitAt === -1 && STICKY_PREFIX_RE.test(curWords[curWords.length - 1].text)) {
            splitAt = curWords.length - 1;
          }
        }
        if (splitAt > 0) {
          const carry = curWords.slice(splitAt);
          curWords = curWords.slice(0, splitAt);
          flush();
          curWords = carry;
          curGlyphs = carry.reduce((s, cw) => s + visualGlyphLen(cw.text), 0);
        } else {
          flush();
        }
      }

      const prevInCur = curWords[curWords.length - 1];
      if (prevInCur && !prevInCur.spaceAfter) {
        prevInCur.spaceAfter = needsSpaceBetween(prevInCur.text, w.text, cleanText);
      }

      curWords.push({
        text: w.text,
        startSec: w.startSec,
        endSec: w.endSec,
        spaceAfter: w.spaceAfterSource,
        endsPunctuation: w.endsPunctuation,
      });
      curGlyphs += wGlyphs;

      // Flush cleanly right after sentence punctuation if clause is already meaty
      const wEndedStrongBang = /[!?]$/.test(w.text);
      if (w.endsPunctuation && curGlyphs >= (wEndedStrongBang ? 5 : 8)) {
        flush();
      } else if (next && next.startSec - w.endSec >= 0.30 && curGlyphs >= 10) {
        flush();
      }
    }
    flush();

    // Rebalance tiny Thai orphan tails (<= 7 base glyphs) into the preceding phrase if compact
    for (let i = phrases.length - 1; i >= 1; i--) {
      const cur = phrases[i];
      const prev = phrases[i - 1];
      const curGlyphs = visualGlyphLen(cur.text);
      const mergedGlyphs = visualGlyphLen(prev.text) + curGlyphs;
      const prevEndedStrong = /[!?.…]$/.test(prev.text);
      if (
        curGlyphs <= 7 &&
        mergedGlyphs <= maxPhraseChars + 6 &&
        (!prevEndedStrong || curGlyphs <= 4)
      ) {
        const prevWords = prev.words ? [...prev.words] : [];
        const curWordsList = cur.words ? [...cur.words] : [];
        if (prevWords.length > 0 && curWordsList.length > 0) {
          prevWords[prevWords.length - 1] = {
            ...prevWords[prevWords.length - 1],
            spaceAfter:
              prevEndedStrong ||
              needsSpaceBetween(
                prevWords[prevWords.length - 1].text,
                curWordsList[0].text,
                cleanText
              ),
          };
        }
        const mergedWords = [...prevWords, ...curWordsList];
        const joinSpace =
          prevWords.length > 0 && prevWords[prevWords.length - 1].spaceAfter ? ' ' : '';
        prev.text = `${prev.text}${joinSpace}${cur.text}`.trim();
        prev.endSec = cur.endSec;
        prev.emphasis = Boolean(prev.emphasis || cur.emphasis);
        prev.words = mergedWords.length > 0 ? mergedWords : undefined;
        phrases.splice(i, 1);
      }
    }

    // Extend each phrase's visual endSec seamlessly to just before the next phrase starts (no blank flicker!)
    for (let i = 0; i < phrases.length; i++) {
      if (i < phrases.length - 1) {
        phrases[i].endSec = Math.max(
          phrases[i].endSec,
          Number((phrases[i + 1].startSec - 0.02).toFixed(3))
        );
      } else {
        phrases[i].endSec = Math.max(phrases[i].endSec, durationSec);
      }
    }

    if (phrases.length > 0) return phrases;
  }

  // === PATH B: FALLBACK FOR PROVIDERS WITHOUT WORD TIMESTAMPS (Gemini / ElevenLabs / OpenAI) ===
  let tokens: string[] = [];
  try {
    const segmenter = new Intl.Segmenter(langProfile.bcp47, { granularity: 'word' });
    for (const seg of segmenter.segment(cleanText)) {
      const s = seg.segment.trim();
      if (s) tokens.push(s);
    }
  } catch {
    tokens = cleanText.split(/\s+/).filter(Boolean);
  }

  // Estimate spoken weight more accurately for English acronyms, numbers, and Thai syllables
  const tokenWeight = (tok: string): number => {
    if (/^[0-9]+$/.test(tok)) return Math.max(4, tok.length * 2.4);
    if (/^[A-Za-z0-9-]+$/.test(tok)) return Math.max(3, tok.length * 1.45);
    return Math.max(2, tok.replace(/[\s!?.,]/g, '').length);
  };

  const totalWeight = Math.max(
    1,
    tokens.reduce((acc, t) => acc + tokenWeight(t), 0)
  );
  let cursor = 0;
  const syntheticTimings: RawWordTiming[] = tokens.map((tok) => {
    const dur = (tokenWeight(tok) / totalWeight) * durationSec;
    const item = {
      text: tok,
      startSec: Number(cursor.toFixed(3)),
      endSec: Number(Math.min(durationSec, cursor + dur).toFixed(3)),
    };
    cursor += dur;
    return item;
  });

  // Reuse the exact same phrase grouping logic!
  if (syntheticTimings.length >= 2) {
    return buildKineticCaptions(narration, durationSec, syntheticTimings, options);
  }
  return [{ text: cleanText, startSec: 0, endSec: durationSec, emphasis: false }];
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
        // Preserve leading alignment whenever real WordBoundary timings exist (0ms drift!)
        const hasRealWordTimings = Boolean(r.timings && r.timings.length >= 2);
        const masteredDur = await masterVoiceAudio(r.output, {
          isBotVoice: job?.isBotVoice,
          isDocumentary: job?.isDocumentary,
          tightTrim: !hasRealWordTimings,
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

  private async requestAudioWithModel(
    modelName: string,
    item: TTSJobItem
  ): Promise<{ ok: boolean; status: number; base64Audio?: string; error?: string }> {
    const res = await fetch(
      'https://generativelanguage.googleapis.com/v1beta/interactions',
      {
        method: 'POST',
        headers: {
          'x-goog-api-key': this.apiKey,
          'Content-Type': 'application/json',
        },
        signal: AbortSignal.timeout(45000),
        body: JSON.stringify({
          model: modelName,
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
      return {
        ok: false,
        status: res.status,
        error: `Gemini TTS (${modelName}) error (${res.status}): ${err.slice(0, 360)}`,
      };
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
      return { ok: false, status: 500, error: `${modelName} returned no audio data.` };
    }
    return { ok: true, status: 200, base64Audio };
  }

  async synthesizeBatch(items: TTSJobItem[]): Promise<TTSResultItem[]> {
    if (!this.apiKey) {
      throw new Error(
        'GEMINI_API_KEY is required when using gemini-tts (Gemini 3.8 Flash TTS).'
      );
    }

    const results: TTSResultItem[] = [];
    // Active model automatically steps down to gemini-3.8-flash-lite-tts on 429 quota!
    let activeModel = this.model;
    const cacheDir = items.length > 0 ? path.dirname(items[0].output) : '';
    const cachePath = cacheDir ? path.join(cacheDir, '_tts_cache.json') : '';
    let cache: Record<string, { hash: string; model: string }> = {};
    if (cachePath && fs.existsSync(cachePath)) {
      try {
        cache = JSON.parse(fs.readFileSync(cachePath, 'utf-8'));
      } catch {
        cache = {};
      }
    }

    for (let idx = 0; idx < items.length; idx++) {
      const item = items[idx];
      fs.mkdirSync(path.dirname(item.output), { recursive: true });
      const cacheHash = crypto
        .createHash('sha256')
        .update(`gemini-tts|${item.voice}|${item.text}`)
        .digest('hex')
        .slice(0, 16);

      // Instant zero-quota cache hit if this exact scene/voice MP3 was already generated!
      if (
        cache[item.sceneId]?.hash === cacheHash &&
        fs.existsSync(item.output) &&
        fs.statSync(item.output).size > 2000
      ) {
        const cachedDur = await probeAudioDuration(item.output);
        if (cachedDur > 0.5) {
          results.push({
            sceneId: item.sceneId,
            output: item.output,
            duration: cachedDur,
          });
          continue;
        }
      }

      const wavPath = item.output.replace(/\.mp3$/i, '.wav');
      let base64Audio: string | undefined;
      let lastErr = '';

      for (let attempt = 1; attempt <= 5; attempt++) {
        try {
          const resp = await this.requestAudioWithModel(activeModel, item);
          if (resp.ok && resp.base64Audio) {
            base64Audio = resp.base64Audio;
            break;
          }
          lastErr = resp.error || 'Gemini TTS failed';

          // Handle HTTP 429 intelligently:
          // 1) If per-day quota hit on primary flash-tts -> switch smoothly to flash-lite-tts
          // 2) If per-minute (RPM) limit hit ("retry in XXs") -> wait exact requested cooldown & retry!
          if (resp.status === 429) {
            const isDaily = /per day/i.test(lastErr);
            if (isDaily && activeModel !== 'gemini-3.8-flash-lite-tts') {
              console.log(
                `  ↳ [${item.sceneId}] ${activeModel} reached daily limit -> switching to gemini-3.8-flash-lite-tts`
              );
              activeModel = 'gemini-3.8-flash-lite-tts';
              continue;
            }
            const retrySecMatch = lastErr.match(/retry in\s+(\d+)\s*s/i);
            if (retrySecMatch && !isDaily) {
              const waitSec = Math.min(68, parseInt(retrySecMatch[1], 10) + 3);
              console.log(
                `  ↳ [${item.sceneId}] ${activeModel} RPM limit -> waiting ${waitSec}s before resuming...`
              );
              await new Promise((r) => setTimeout(r, waitSec * 1000));
              continue;
            }
            if (activeModel !== 'gemini-3.8-flash-lite-tts') {
              activeModel = 'gemini-3.8-flash-lite-tts';
              continue;
            }
          }
        } catch (err) {
          lastErr = err instanceof Error ? err.message : String(err);
        }
        if (attempt < 5) {
          await new Promise((r) => setTimeout(r, 2000 * attempt));
        }
      }

      if (!base64Audio) {
        throw new Error(lastErr || 'Gemini 3.8 TTS returned no audio data.');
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
        isDocumentary: item.isDocumentary,
        isStudioNeural: true,
        tightTrim: !item.isDocumentary,
      });

      // Persist cache immediately per scene so resuming NEVER wastes API quota!
      if (cachePath) {
        cache[item.sceneId] = { hash: cacheHash, model: activeModel };
        fs.writeFileSync(cachePath, JSON.stringify(cache, null, 2), 'utf-8');
      }

      results.push({
        sceneId: item.sceneId,
        output: item.output,
        duration: Math.max(1.0, duration),
      });

      if (idx < items.length - 1) {
        await new Promise((r) => setTimeout(r, 350));
      }
    }

    return results;
  }
}

interface ElevenLabsAlignmentPayload {
  characters?: string[];
  character_start_times_seconds?: number[];
  character_end_times_seconds?: number[];
}

interface ElevenLabsTimestampsResponse {
  audio_base64: string;
  alignment?: ElevenLabsAlignmentPayload | null;
  normalized_alignment?: ElevenLabsAlignmentPayload | null;
}

const ELEVENLABS_VOICE_ID_RE = /^[a-zA-Z0-9]{18,24}$/;

export function isElevenLabsVoiceId(voiceId?: string): boolean {
  return Boolean(voiceId && ELEVENLABS_VOICE_ID_RE.test(voiceId.trim()));
}

/**
 * Builds an expressive ElevenLabs v3 cinema acting script using native Audio Tags
 * (`[whispers]`, `[shouting]`, `[sarcastic]`, `[tense]`, etc.) without altering clean
 * fallback text for `eleven_multilingual_v2`.
 */
function buildElevenLabsExpressiveScript(
  item: TTSJobItem,
  useV3Tags: boolean
): {
  text: string;
  v3Stability: 0.0 | 0.5 | 1.0;
  v2Settings: {
    stability: number;
    similarity_boost: number;
    style: number;
    use_speaker_boost: boolean;
  };
} {
  const cleanText = item.text.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
  const emo = (item.emotionTag || '').toLowerCase();
  const tension = item.tension ?? 5;
  const role = (item.characterRole || '').toLowerCase();

  let tag = '';
  let v3Stability: 0.0 | 0.5 | 1.0 = 0.5;
  let v2Stability = 0.48;
  let v2Style = 0.35;

  if (emo === 'whisper' || item.delivery === 'curious_whisper') {
    if (tension >= 7 && (role === 'ally' || item.voiceProfile === 'playful_ai')) {
      tag = tension >= 9 ? '[whispers, tense]' : '[whispers, trembling]';
    } else {
      tag = '[whispers]';
    }
    v3Stability = 0.0;
    v2Stability = 0.34;
    v2Style = 0.45;
  } else if (emo === 'shouting' || item.delivery === 'excited_reveal') {
    tag = '[shouting, intense]';
    v3Stability = 0.0;
    v2Stability = 0.30;
    v2Style = 0.65;
  } else if (emo === 'panicked') {
    tag = '[panicked, breathless]';
    v3Stability = 0.0;
    v2Stability = 0.32;
    v2Style = 0.58;
  } else if (emo === 'tense' || item.delivery === 'hook_intense') {
    tag = tension >= 9 ? '[urgently, tense]' : '[tense]';
    v3Stability = tension >= 9 ? 0.0 : 0.5;
    v2Stability = 0.38;
    v2Style = 0.52;
  } else if (emo === 'sarcastic' || item.delivery === 'playful_quip') {
    tag = role === 'antagonist' ? '[sarcastic, smug]' : '[sarcastic]';
    v3Stability = 0.0;
    v2Stability = 0.42;
    v2Style = 0.48;
  } else if (emo === 'deadpan') {
    tag = '[flatly, tired]';
    v3Stability = 1.0;
    v2Stability = 0.72;
    v2Style = 0.15;
  } else if (emo === 'calm' || item.delivery === 'serious_dramatic') {
    tag = tension >= 7 ? '[calmly, serious]' : '[calmly]';
    v3Stability = 0.5;
    v2Stability = 0.54;
    v2Style = 0.30;
  }

  const alreadyTagged = /^\[[^\]]+\]/.test(cleanText);
  const text = useV3Tags && tag && !alreadyTagged ? `${tag} ${cleanText}` : cleanText;

  return {
    text,
    v3Stability,
    v2Settings: {
      stability: v2Stability,
      similarity_boost: 0.80,
      style: v2Style,
      use_speaker_boost: true,
    },
  };
}

/**
 * Converts ElevenLabs `/with-timestamps` character-level alignment into clean word-level
 * `RawWordTiming[]` while stripping `[audio tag]` metadata so Thai/English subtitles stay
 * 100% pure and locked to the exact spoken millisecond.
 */
function alignElevenLabsCharsToWords(
  alignment: ElevenLabsAlignmentPayload | null | undefined,
  languageCode: string = 'th'
): RawWordTiming[] {
  if (!alignment?.characters?.length) return [];
  const chars = alignment.characters;
  const starts = alignment.character_start_times_seconds || [];
  const ends = alignment.character_end_times_seconds || [];
  const n = Math.min(chars.length, starts.length, ends.length);
  if (n < 2) return [];

  // 1) Strip bracketed v3 audio tags `[whispers, trembling]` and immediate leading space
  const spokenChars: Array<{ ch: string; start: number; end: number }> = [];
  let inBracket = false;
  let justClosedBracket = false;
  for (let i = 0; i < n; i++) {
    const ch = chars[i];
    if (ch === '[') {
      inBracket = true;
      continue;
    }
    if (inBracket) {
      if (ch === ']') {
        inBracket = false;
        justClosedBracket = true;
      }
      continue;
    }
    if (justClosedBracket && /\s/.test(ch)) {
      justClosedBracket = false;
      continue;
    }
    justClosedBracket = false;
    spokenChars.push({
      ch,
      start: Number(starts[i] ?? 0),
      end: Number(ends[i] ?? starts[i] ?? 0),
    });
  }

  if (spokenChars.length < 2) return [];
  const fullText = spokenChars.map((c) => c.ch).join('');
  const bcp47 =
    languageCode === 'th'
      ? 'th-TH'
      : languageCode === 'ja'
        ? 'ja-JP'
        : languageCode === 'zh'
          ? 'zh-CN'
          : languageCode === 'ko'
            ? 'ko-KR'
            : 'en-US';

  const timings: RawWordTiming[] = [];
  try {
    const segmenter = new Intl.Segmenter(bcp47, { granularity: 'word' });
    for (const seg of segmenter.segment(fullText)) {
      const token = seg.segment.trim();
      if (!token) continue;
      // Ignore pure standalone punctuation/ellipsis — rehydrateTimingsFromSource attaches punctuation cleanly
      if (/^[\s.,!?…:;'"()\[\]\-–—]+$/.test(token)) continue;

      const idxStart = seg.index;
      const idxEnd = Math.min(spokenChars.length - 1, seg.index + seg.segment.length - 1);
      // Trim leading/trailing whitespace indices inside segment
      let lo = idxStart;
      let hi = idxEnd;
      while (lo < hi && /\s/.test(spokenChars[lo].ch)) lo++;
      while (hi > lo && /\s/.test(spokenChars[hi].ch)) hi--;

      const startSec = Number(Math.max(0, spokenChars[lo].start).toFixed(3));
      const endSec = Number(Math.max(startSec + 0.03, spokenChars[hi].end).toFixed(3));
      timings.push({ text: token, startSec, endSec });
    }
  } catch {
    // Fallback whitespace tokenizer if Intl.Segmenter unavailable
    let pos = 0;
    for (const part of fullText.split(/(\s+)/)) {
      const trimmed = part.trim();
      if (trimmed && !/^[\s.,!?…:;'"()\[\]\-–—]+$/.test(trimmed)) {
        const lo = pos;
        const hi = Math.min(spokenChars.length - 1, pos + part.length - 1);
        const startSec = Number(Math.max(0, spokenChars[lo].start).toFixed(3));
        const endSec = Number(Math.max(startSec + 0.03, spokenChars[hi].end).toFixed(3));
        timings.push({ text: trimmed, startSec, endSec });
      }
      pos += part.length;
    }
  }

  return timings;
}

/**
 * 3. ElevenLabs v3 / Multilingual v2 Cinema Voice Engine
 *    - Expressive inline v3 Audio Tags (`[whispers]`, `[shouting]`, `[sarcastic]`, `[tense]`)
 *    - Millisecond-accurate `/with-timestamps` Thai/Multilingual word alignment (0ms drift!)
 *    - Automatic output_format & model_id graceful fallback (v3 -> multilingual_v2, 192k -> 128k)
 *    - Studio vocal mastering preserving exact timing alignment (`tightTrim: false` when aligned)
 */
export class ElevenLabsTTSProvider implements ITTSProvider {
  readonly name: TTSProviderName = 'elevenlabs';
  private apiKey: string;
  private defaultVoiceId: string;
  private modelId: string;
  private outputFormat: string;

  constructor(apiKey?: string, defaultVoiceId?: string) {
    this.apiKey = apiKey || process.env.ELEVENLABS_API_KEY || '';
    const envVoice = process.env.ELEVENLABS_VOICE_ID;
    this.defaultVoiceId =
      (isElevenLabsVoiceId(defaultVoiceId) ? defaultVoiceId : undefined) ||
      (isElevenLabsVoiceId(envVoice) ? envVoice : undefined) ||
      'onwK4e9ZLuTAKqWW03F9'; // Daniel (verified premade dramatic male)
    this.modelId = process.env.ELEVENLABS_MODEL || 'eleven_v3';
    this.outputFormat = process.env.ELEVENLABS_OUTPUT_FORMAT || 'mp3_44100_128';
  }

  private async requestWithTimestamps(
    voiceId: string,
    item: TTSJobItem,
    modelId: string,
    outputFormat: string
  ): Promise<{ audio: Buffer; timings: RawWordTiming[] }> {
    const isV3 = modelId === 'eleven_v3';
    const script = buildElevenLabsExpressiveScript(item, isV3);

    const payload: Record<string, unknown> = {
      text: script.text,
      model_id: modelId,
      voice_settings: isV3
        ? { stability: script.v3Stability }
        : script.v2Settings,
    };

    if (!isV3) {
      if (item.previousText?.trim()) {
        payload.previous_text = item.previousText.trim().slice(-240);
      }
      if (item.nextText?.trim()) {
        payload.next_text = item.nextText.trim().slice(0, 240);
      }
    }

    const url = `https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(
      voiceId
    )}/with-timestamps?output_format=${encodeURIComponent(outputFormat)}`;

    let lastErr = '';
    for (let attempt = 0; attempt < 3; attempt++) {
      const res = await fetch(url, {
        method: 'POST',
        headers: {
          'xi-api-key': this.apiKey,
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify(payload),
      });

      if (res.ok) {
        const parsed = (await res.json()) as ElevenLabsTimestampsResponse;
        if (!parsed.audio_base64) {
          throw new Error('ElevenLabs /with-timestamps returned empty audio_base64');
        }
        const audio = Buffer.from(parsed.audio_base64, 'base64');
        const timings = alignElevenLabsCharsToWords(
          parsed.alignment || parsed.normalized_alignment,
          item.languageCode || 'th'
        );
        return { audio, timings };
      }

      lastErr = await res.text().catch(() => '');
      // Handle plan-restricted bitrate downgrade immediately without burning retries
      if (
        res.status === 403 &&
        lastErr.includes('output_format_not_allowed') &&
        outputFormat !== 'mp3_44100_128'
      ) {
        this.outputFormat = 'mp3_44100_128';
        return this.requestWithTimestamps(voiceId, item, modelId, 'mp3_44100_128');
      }

      // Retry transient 429 / 5xx with polite exponential backoff
      if ((res.status === 429 || res.status >= 500) && attempt < 2) {
        await new Promise((r) => setTimeout(r, 900 * (attempt + 1)));
        continue;
      }

      throw new Error(`ElevenLabs TTS (${modelId}) HTTP ${res.status}: ${lastErr.slice(0, 320)}`);
    }

    throw new Error(`ElevenLabs TTS failed after retries: ${lastErr.slice(0, 320)}`);
  }

  async synthesizeBatch(items: TTSJobItem[]): Promise<TTSResultItem[]> {
    if (!this.apiKey) {
      throw new Error(
        'ELEVENLABS_API_KEY is required when using ElevenLabs TTS provider.'
      );
    }

    const results: TTSResultItem[] = [];
    for (let idx = 0; idx < items.length; idx++) {
      const item = items[idx];
      const voiceId = isElevenLabsVoiceId(item.voice)
        ? item.voice.trim()
        : this.defaultVoiceId;

      fs.mkdirSync(path.dirname(item.output), { recursive: true });

      let synth: { audio: Buffer; timings: RawWordTiming[] };
      try {
        synth = await this.requestWithTimestamps(
          voiceId,
          item,
          this.modelId,
          this.outputFormat
        );
      } catch (err) {
        // Automatic graceful fallback: eleven_v3 -> eleven_multilingual_v2 if model rejected
        if (this.modelId !== 'eleven_multilingual_v2') {
          console.warn(
            `[ElevenLabs] ${this.modelId} fallback -> eleven_multilingual_v2 on ${item.sceneId}: ${
              err instanceof Error ? err.message : String(err)
            }`
          );
          synth = await this.requestWithTimestamps(
            voiceId,
            item,
            'eleven_multilingual_v2',
            this.outputFormat
          );
        } else {
          throw err;
        }
      }

      fs.writeFileSync(item.output, synth.audio);
      const hasAlignment = synth.timings.length >= 2;
      // Preserve exact sample-locked alignment timestamps (`tightTrim: false` whenever aligned!)
      const duration = await masterVoiceAudio(item.output, {
        isBotVoice: item.isBotVoice,
        isDocumentary: item.isDocumentary,
        isStudioNeural: true,
        tightTrim: !hasAlignment && !item.isDocumentary,
      });

      results.push({
        sceneId: item.sceneId,
        output: item.output,
        duration: Math.max(0.6, duration),
        timings: hasAlignment ? synth.timings : undefined,
      });

      if (idx < items.length - 1) {
        await new Promise((r) => setTimeout(r, 220));
      }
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
      // Gemini 3.8 TTS prefers pure clean text with natural pauses; speech_metadata carries style
      const duration = await masterVoiceAudio(item.output, {
        isBotVoice: item.isBotVoice,
        isDocumentary: item.isDocumentary,
        isStudioNeural: true,
        tightTrim: !item.isDocumentary,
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

const GEMINI_PREBUILT_VOICES = new Set([
  'Puck',
  'Kore',
  'Aoede',
  'Charon',
  'Fenrir',
  'Leda',
  'Orus',
  'Zephyr',
  'Achird',
  'Callirrhoe',
  'Enceladus',
  'Sulafat',
]);

export function resolveTTSProviderFromVoice(
  voiceId?: string,
  explicitProvider?: TTSProviderName
): TTSProviderName {
  if (explicitProvider) return explicitProvider;
  const opt = THAI_VOICE_OPTIONS.find((v) => v.id === voiceId);
  if (opt) return opt.provider;
  if (isElevenLabsVoiceId(voiceId)) {
    return 'elevenlabs';
  }
  if (voiceId && (voiceId.startsWith('voice_') || GEMINI_PREBUILT_VOICES.has(voiceId))) {
    return 'gemini-tts';
  }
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
  const voiceProfile: VoiceProfile =
    speaker?.voiceProfile ||
    (scene.cinemaBars ? 'doc_narrator' : inferVoiceProfile(speaker));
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

  // For documentary mode: NEVER pitch-shift Edge-TTS (prevents metallic robot artifact!)
  const isDocumentary = Boolean(scene.cinemaBars) || voiceProfile === 'doc_narrator';
  const tiktokBoost = isTikTokVertical ? 2 : 0;
  const rateVal = isDocumentary
    ? Math.max(-3, Math.min(2, profilePreset.edgeRateBase))
    : Math.max(-8, Math.min(14, profilePreset.edgeRateBase + Math.round(mod.rateDelta * 0.5) + tiktokBoost));
  const pitchVal = isDocumentary
    ? 0
    : Math.max(-4, Math.min(4, profilePreset.edgePitchBase + Math.round(mod.pitchDelta * 0.5)));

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
    isDocumentary,
    humanizePauses: isDocumentary,
    ffmpegPath: resolveFfmpegPath(),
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
  // Check if documentary cinema mode (calm measured breathing pauses!)
  const isDocMode = script.theme?.bgmTrack === 'doc_piano';
  const paddingSeconds =
    options.paddingSeconds ?? (isDocMode ? 0.95 : isVertical ? 0.28 : 0.5);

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

  // Check for optional real human voice recordings in `episodes/<slug>-voice/<scene.id>.(mp3|wav|m4a)`
  const customVoiceDir = path.resolve(
    process.cwd(),
    'episodes',
    `${options.episodeSlug}-voice`
  );
  const customResults: TTSResultItem[] = [];

  let index = 0;
  for (let chapterIdx = 0; chapterIdx < script.chapters.length; chapterIdx++) {
    const chapter = script.chapters[chapterIdx];
    for (let sceneIdx = 0; sceneIdx < chapter.scenes.length; sceneIdx++) {
      const scene = chapter.scenes[sceneIdx];
      index += 1;
      const safeId = `s${String(index).padStart(3, '0')}_${scene.id.replace(/[^a-zA-Z0-9_-]/g, '')}`;
      const fileName = `${safeId}.mp3`;
      const absPath = path.join(publicAudioDir, fileName);
      const relPath = `episodes/${options.episodeSlug}/audio/${fileName}`;
      sceneLookup.set(scene.id, { chapterIdx, sceneIdx, relPath });

      // If user recorded a real human voice file for this scene, master & use it directly!
      const customMatch = ['.mp3', '.wav', '.m4a']
        .map((ext) => path.join(customVoiceDir, `${scene.id}${ext}`))
        .find((p) => fs.existsSync(p));

      if (customMatch) {
        const ffmpegPath = resolveFfmpegPath();
        await execFileAsync(ffmpegPath, [
          '-y',
          '-i',
          customMatch,
          '-ar',
          '44100',
          '-ac',
          '1',
          '-b:a',
          '192k',
          absPath,
        ]);
        const dur = await masterVoiceAudio(absPath, {
          isDocumentary: Boolean(scene.cinemaBars),
          tightTrim: false,
        });
        customResults.push({
          sceneId: scene.id,
          output: absPath,
          duration: Math.max(1.0, dur),
        });
      } else {
        jobs.push(buildSceneTTSJob(scene, absPath, tts.name, voice, isVertical));
      }
    }
  }

  const ttsResults = jobs.length > 0 ? await tts.synthesizeBatch(jobs) : [];
  const results = [...customResults, ...ttsResults];

  const cloned: EpisodeScript = structuredClone(script);
  cloned.voice = voice;

  for (let idx = 0; idx < results.length; idx++) {
    const res = results[idx];
    const loc = sceneLookup.get(res.sceneId);
    if (!loc) continue;
    const scene = cloned.chapters[loc.chapterIdx].scenes[loc.sceneIdx];
    scene.audioPath = loc.relPath;

    const hasRealWordTimings = Boolean(res.timings && res.timings.length >= 2);
    if (hasRealWordTimings) {
      // Edge-TTS already supplied true millisecond WordBoundary timestamps -> extract 30fps Lip-Sync envelope too!
      const waveform = await analyzeAudioWaveform(res.output, fps);
      scene.voiceEnvelope = waveform.voiceEnvelope;
      scene.captions = buildKineticCaptions(
        scene.narration,
        res.duration,
        res.timings,
        { isCinemaMode: Boolean(scene.cinemaBars), isVertical }
      );
    } else {
      // Gemini 3.8 Flash TTS / ElevenLabs / OpenAI / Human Recording:
      // Run Acoustic Speech-Island Forced Aligner (10ms PCM VAD) so every phrase snaps to REAL voice onset & skips silent breath pauses!
      const aligned = await alignSceneAudio(res.output, scene.narration, {
        fps,
        isCinemaMode: Boolean(scene.cinemaBars),
        isVertical,
        useGeminiTranscribe: false,
      });
      scene.captions = aligned.captions;
      scene.voiceEnvelope = aligned.voiceEnvelope;
    }

    // Extra brief suspense beat if silence_drop is active before reveal
    const silencePad = scene.bgmMode === 'silence_drop' ? 0.16 : 0;
    const totalSeconds = res.duration + paddingSeconds + silencePad;
    scene.durationInFrames = Math.max(40, Math.ceil(totalSeconds * fps));
    options.onProgress?.(idx + 1, results.length, res.sceneId);
  }

  return cloned;
}
