import { execFile } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { promisify } from 'node:util';
import ffmpegStatic from 'ffmpeg-static';
import { alignScriptToSpeechIslands, analyzeAudioWaveform } from '../connectors/aligner';
import { extractShotProsodyTrack } from '../connectors/prosody';
import {
  measureMasterAudioWithEarshot,
  synthesizeEarshotBatch,
  type EarshotSoundJob,
} from '../connectors/earshot';
import {
  synthesizeElevenLabsSfxBatch,
  type ElevenLabsSfxJob,
} from '../connectors/elevenlabs-sfx';
import {
  buildKineticCaptions,
  createTTSProvider,
  EdgeTTSProvider,
  isElevenLabsVoiceId,
  normalizeThaiSpeechForTTS,
  probeAudioDuration,
  type TTSJobItem,
  type TTSProviderName,
  type TTSResultItem,
} from '../connectors/tts';
import {
  getLanguageProfile,
  type SupportedDubLanguage,
} from '../shared/polyglot-languages';
import type {
  AcousticSpace,
  BgmIntensity,
  CinemaActor,
  CinemaProject,
  CinemaShot,
  VoiceEmotionTag,
} from '../shared/cinema-schema';
import type { CaptionChunk, DeliveryStyle, VoiceProfile } from '../shared/schema';

const execFileAsync = promisify(execFile);

export interface CinemaAudioMasterResult {
  project: CinemaProject;
  audioDir: string;
  voiceMasterPath: string;
  bgmScorePath: string;
  ambienceBedPath?: string;
  foleyLayerPath?: string;
  sfxLayerPath: string;
  masterAudioPath: string;
  totalDurationSec: number;
  totalFrames: number;
  shotTimings: Array<{
    shotId: string;
    actNumber: 1 | 2 | 3;
    startSec: number;
    durationSec: number;
    durationInFrames: number;
    voiceStartSec: number;
    voiceOffsetSec: number;
    transitionType: 'hard_cut' | 'j_cut' | 'l_cut';
    silenceDropWindow?: { startSec: number; endSec: number };
  }>;
  jCutCount: number;
  lCutCount: number;
  silenceDropCount: number;
  earshotStats?: {
    available: boolean;
    generated: number;
    cached: number;
    foleyPlaced: number;
    ambienceSpans: number;
    auditLufs?: number;
  };
  cachedMaster: boolean;
}

export interface GenerateCinemaAudioOptions {
  slug: string;
  voice?: string;
  provider?: TTSProviderName;
  onProgress?: (stage: 'tts' | 'stems' | 'mastering', message: string) => void;
}

function resolveFfmpegPath(): string {
  if (ffmpegStatic && fs.existsSync(ffmpegStatic)) return ffmpegStatic;
  return 'ffmpeg';
}

const EMOTION_SPEECH_CONFIG: Record<
  VoiceEmotionTag,
  {
    delivery: DeliveryStyle;
    rateDelta: number;
    pitchDelta: number;
    directive: string;
  }
> = {
  whisper: {
    delivery: 'curious_whisper',
    rateDelta: -6,
    pitchDelta: -1,
    directive:
      'Speak in a hushed, intimate, tense cinema whisper close to the microphone, slow deliberate pacing, eerie stillness',
  },
  calm: {
    delivery: 'serious_dramatic',
    rateDelta: -2,
    pitchDelta: 0,
    directive:
      'Speak naturally like a grounded film protagonist in an A24 drama — calm, controlled, effortless breathing, zero announcer tone',
  },
  tense: {
    delivery: 'hook_intense',
    rateDelta: 5,
    pitchDelta: 1,
    directive:
      'Speak with urgent high-stakes thriller intensity, sharp consonants, tight breath, mounting suspense and danger',
  },
  shouting: {
    delivery: 'excited_reveal',
    rateDelta: 8,
    pitchDelta: 2,
    directive:
      'Speak with explosive emotional climax power, forceful urgent projection, dramatic shock and confrontation',
  },
  sarcastic: {
    delivery: 'playful_quip',
    rateDelta: 1,
    pitchDelta: 0,
    directive:
      'Speak in a witty, dry sarcastic Thai comedy-drama tone with crisp comedic timing and subtle smugness',
  },
  panicked: {
    delivery: 'hook_intense',
    rateDelta: 10,
    pitchDelta: 2,
    directive:
      'Speak in flustered comedic panic, slightly rushed breathless Thai dialogue like an overworked employee in shock',
  },
  deadpan: {
    delivery: 'serious_dramatic',
    rateDelta: -4,
    pitchDelta: -1,
    directive:
      'Speak in utterly exhausted flat deadpan Thai monotone, drained soul energy, comedic understatement',
  },
};

const ACOUSTIC_SPACE_FILTERS: Record<AcousticSpace, string> = {
  studio_clean: '',
  office_room: ',aecho=0.86:0.78:18:0.09',
  cafe_warm: ',equalizer=f=240:t=q:w=1.2:g=1.6,aecho=0.86:0.78:24:0.12',
  street_outdoor: ',highpass=f=115',
  tunnel_echo: ',highpass=f=120,aecho=0.80:0.86:72|136:0.28|0.15',
  phone_speaker: ',highpass=f=320,lowpass=f=3400,acompressor=threshold=-20dB:ratio=4',
  inner_monologue: ',highpass=f=90,lowpass=f=6800,aecho=0.82:0.88:52|104:0.22|0.12',
  mansion_hall:
    ',equalizer=f=185:t=q:w=1.1:g=1.3,aecho=0.86:0.80:26|62|115:0.14|0.09|0.04',
};

/**
 * Per-emotion Hollywood vocal proximity & dynamic sculpture applied before room reflections.
 * Gives whispers close-mic intimacy, shouts theatrical hall projection, and tense dialogue razor clarity.
 */
const EMOTION_VOCAL_FILTERS: Record<VoiceEmotionTag, string> = {
  whisper:
    ',equalizer=f=210:t=q:w=1.2:g=2.2,equalizer=f=4800:t=q:w=1.4:g=1.8,acompressor=threshold=-22dB:ratio=2.4:attack=6:release=90:makeup=2.4',
  calm: ',equalizer=f=180:t=q:w=1.1:g=1.2,equalizer=f=2800:t=q:w=1.3:g=1.1',
  tense: ',equalizer=f=3200:t=q:w=1.4:g=1.5,acompressor=threshold=-17dB:ratio=2.6:attack=5:release=75',
  shouting:
    ',equalizer=f=2600:t=q:w=1.3:g=1.4,acompressor=threshold=-14dB:ratio=4.0:attack=2:release=70,aecho=0.84:0.78:44|96:0.16|0.09',
  sarcastic: ',equalizer=f=200:t=q:w=1.1:g=1.3,equalizer=f=2900:t=q:w=1.3:g=1.2',
  panicked: ',highpass=f=105,equalizer=f=3300:t=q:w=1.4:g=1.5',
  deadpan: ',equalizer=f=170:t=q:w=1.1:g=1.4',
};

const ACTOR_VOICE_MAP: Record<
  VoiceProfile,
  {
    gender: 'male' | 'female';
    edgeVoice: string;
    edgePitchBase: number;
    edgeRateBase: number;
    geminiVoice: string;
    elevenlabsVoice: string;
    openaiVoice: string;
    persona: string;
  }
> = {
  young_male_tech: {
    gender: 'male',
    edgeVoice: 'th-TH-NiwatNeural',
    edgePitchBase: 2,
    edgeRateBase: 6,
    geminiVoice: 'Puck',
    elevenlabsVoice: 'JBFqnCBsd6RMkjVDRZzb', // George — warm expressive male
    openaiVoice: 'ash',
    persona:
      '23-year-old native Bangkok Thai male young developer, lively expressive natural spoken Thai, reacting genuinely like talking to a friend, zero stiff news-anchor tone',
  },
  pro_female_expert: {
    gender: 'female',
    edgeVoice: 'th-TH-PremwadeeNeural',
    edgePitchBase: 0,
    edgeRateBase: 4,
    geminiVoice: 'Kore',
    elevenlabsVoice: 'EXAVITQu4vr4xnSDxMaL', // Sarah — crisp sharp intelligent female
    openaiVoice: 'nova',
    persona:
      '27-year-old native Bangkok Thai female quantum cybersecurity specialist, bright confident warm voice, effortless natural Thai storytelling cadence, crisp and charismatic',
  },
  playful_ai: {
    gender: 'female',
    edgeVoice: 'th-TH-PremwadeeNeural',
    edgePitchBase: 2,
    edgeRateBase: 8,
    geminiVoice: 'Leda',
    elevenlabsVoice: 'cgSgspJ2msm6clMCkdW9', // Jessica — youthful expressive emotional female
    openaiVoice: 'shimmer',
    persona:
      'bright witty youthful native Bangkok Thai female voice, brisk energetic playful curiosity',
  },
  mature_narrator: {
    gender: 'male',
    edgeVoice: 'th-TH-NiwatNeural',
    edgePitchBase: -3,
    edgeRateBase: -2,
    geminiVoice: 'Charon',
    elevenlabsVoice: 'nPczCjzI2devNBz1zQrb', // Brian — deep resonant commanding baritone
    openaiVoice: 'onyx',
    persona:
      '35-year-old native Bangkok Thai male mastermind/antagonist, deep smooth charismatic baritone, cool unhurried confidence with subtle dramatic tension',
  },
  energetic_teen: {
    gender: 'male',
    edgeVoice: 'th-TH-NiwatNeural',
    edgePitchBase: 3,
    edgeRateBase: 9,
    geminiVoice: 'Fenrir',
    elevenlabsVoice: 'N2lVS1w4EtoT3dr4eOWO', // Callum — sharp energetic dramatic male
    openaiVoice: 'ballad',
    persona:
      '20-year-old native Bangkok Thai male tech creator, snappy energetic conversational timing',
  },
  doc_narrator: {
    gender: 'male',
    edgeVoice: 'th-TH-NiwatNeural',
    edgePitchBase: -2,
    edgeRateBase: -1,
    geminiVoice: 'Orus',
    elevenlabsVoice: 'onwK4e9ZLuTAKqWW03F9', // Daniel — sharp authoritative male detective
    openaiVoice: 'onyx',
    persona:
      'grounded native Bangkok Thai male cinema narrator in his early 30s, rich warm chest voice, natural human phrasing',
  },
};

const GEMINI_FEMALE_POOL = ['Kore', 'Aoede', 'Leda', 'Zephyr'];
const GEMINI_MALE_POOL = ['Puck', 'Charon', 'Fenrir', 'Orus'];
// Verified premade ElevenLabs cinema cast pools (accessible without voices_read scope!)
const ELEVENLABS_MALE_POOL = [
  'onwK4e9ZLuTAKqWW03F9', // Daniel (detective lead)
  'nPczCjzI2devNBz1zQrb', // Brian (commanding antagonist)
  'JBFqnCBsd6RMkjVDRZzb', // George (warm storytelling male)
  'pqHfZKP75CvOlQylNhV4', // Bill (grounded mature male)
  'N2lVS1w4EtoT3dr4eOWO', // Callum (sharp dramatic male)
  'pNInz6obpgDQGcFmaJgB', // Adam (classic deep baritone)
];
const ELEVENLABS_FEMALE_POOL = [
  'EXAVITQu4vr4xnSDxMaL', // Sarah (crisp intelligent female investigator)
  'cgSgspJ2msm6clMCkdW9', // Jessica (youthful emotional female)
  'pFZP5JQG7iQjIQuC4Bku', // Lily (velvet dramatic female)
  'Xb7hH8MSUJpSbSDYk0k2', // Alice (confident clear expert female)
];

function inferActorGender(actor: CinemaActor | undefined, presetGender: 'male' | 'female'): 'male' | 'female' {
  if (actor?.gender) return actor.gender;
  if (!actor) return presetGender;
  const text = `${actor.id} ${actor.name} ${actor.archetype || ''}`.toLowerCase();
  if (
    actor.archetype === 'cafe_girl' ||
    /(female|woman|girl|lady|nira|may|ploy|fah|fern|pim|นิรา|เมย์|พลอย|ฟ้า|หญิง|สาว|พี่สาว|น้องสาว|คุณแม่|แม่)/.test(
      text
    )
  ) {
    return 'female';
  }
  if (
    /(male|man|boy|khao|ton|boss|cipher|phantom|ชาย|หนุ่ม|บอส|ต้น|ข้าว|ไซเฟอร์|พ่อ|พี่ชาย)/.test(text)
  ) {
    return 'male';
  }
  return presetGender;
}

function buildActorVoiceDirectory(
  actors: CinemaActor[],
  providerName: TTSProviderName,
  language: SupportedDubLanguage = 'th'
): Map<
  string,
  {
    voice: string;
    persona: string;
    voiceProfile: VoiceProfile;
    gender: 'male' | 'female';
    edgePitchBase: number;
    edgeRateBase: number;
  }
> {
  const langProfile = getLanguageProfile(language);
  const isThai = langProfile.code === 'th';
  const map = new Map<
    string,
    {
      voice: string;
      persona: string;
      voiceProfile: VoiceProfile;
      gender: 'male' | 'female';
      edgePitchBase: number;
      edgeRateBase: number;
    }
  >();
  const usedGemini = new Set<string>();
  const usedElevenLabs = new Set<string>();
  const maleCount = { n: 0 };
  const femaleCount = { n: 0 };

  for (const actor of actors) {
    const voiceProfile: VoiceProfile = actor.voiceProfile || 'young_male_tech';
    const preset = ACTOR_VOICE_MAP[voiceProfile] || ACTOR_VOICE_MAP.young_male_tech;
    const gender = inferActorGender(actor, preset.gender);

    let voice = '';
    let edgePitchBase = preset.edgePitchBase;
    let edgeRateBase = preset.edgeRateBase;

    if (
      actor.customVoiceId &&
      ((providerName === 'gemini-tts' && !isElevenLabsVoiceId(actor.customVoiceId)) ||
        (providerName === 'elevenlabs' && isElevenLabsVoiceId(actor.customVoiceId)) ||
        (providerName === 'edge-tts' && /Neural$/i.test(actor.customVoiceId)) ||
        (providerName === 'openai-tts' &&
          !/Neural$/i.test(actor.customVoiceId) &&
          !isElevenLabsVoiceId(actor.customVoiceId)))
    ) {
      voice = actor.customVoiceId;
      if (providerName === 'gemini-tts') usedGemini.add(voice);
      if (providerName === 'elevenlabs') usedElevenLabs.add(voice);
    } else if (providerName === 'elevenlabs') {
      const pool = gender === 'female' ? ELEVENLABS_FEMALE_POOL : ELEVENLABS_MALE_POOL;
      const preferred =
        gender === 'female'
          ? ELEVENLABS_FEMALE_POOL.includes(preset.elevenlabsVoice)
            ? preset.elevenlabsVoice
            : ELEVENLABS_FEMALE_POOL[0]
          : actor.role === 'antagonist'
            ? 'nPczCjzI2devNBz1zQrb' // Brian (deep commanding antagonist)
            : ELEVENLABS_MALE_POOL.includes(preset.elevenlabsVoice)
              ? preset.elevenlabsVoice
              : ELEVENLABS_MALE_POOL[0];
      if (!usedElevenLabs.has(preferred)) {
        voice = preferred;
      } else {
        voice = pool.find((v) => !usedElevenLabs.has(v)) || preferred;
      }
      usedElevenLabs.add(voice);
    } else if (providerName === 'gemini-tts') {
      const preferred =
        gender === 'female'
          ? GEMINI_FEMALE_POOL.includes(preset.geminiVoice)
            ? preset.geminiVoice
            : 'Kore'
          : GEMINI_MALE_POOL.includes(preset.geminiVoice)
            ? preset.geminiVoice
            : 'Puck';
      if (!usedGemini.has(preferred)) {
        voice = preferred;
      } else {
        const pool = gender === 'female' ? GEMINI_FEMALE_POOL : GEMINI_MALE_POOL;
        voice = pool.find((v) => !usedGemini.has(v)) || preferred;
      }
      usedGemini.add(voice);
    } else if (providerName === 'openai-tts') {
      voice = gender === 'female' ? 'nova' : preset.openaiVoice;
    } else {
      // Strictly native target-language neural voices matching character gender!
      if (gender === 'female') {
        voice = femaleCount.n === 0 ? langProfile.edgeVoices.female : langProfile.edgeVoices.femaleWarm;
        edgePitchBase = femaleCount.n === 0 ? 0 : 2;
        edgeRateBase = femaleCount.n === 0 ? 4 : 7;
        femaleCount.n += 1;
      } else {
        const isDeep = actor.role === 'antagonist' || voiceProfile === 'mature_narrator';
        voice = isDeep ? langProfile.edgeVoices.maleDeep : langProfile.edgeVoices.male;
        if (isDeep) {
          edgePitchBase = -3;
          edgeRateBase = -2;
        } else {
          edgePitchBase = maleCount.n === 0 ? 2 : -2;
          edgeRateBase = maleCount.n === 0 ? 7 : 0;
        }
        maleCount.n += 1;
      }
    }

    const genderLabel = gender === 'female' ? 'female' : 'male';
    const persona = isThai
      ? `${preset.persona}. Strict speaker identity: native Thai ${genderLabel} speaker speaking fluent Bangkok Thai with natural conversational rhythm`
      : `Strict speaker identity: ${langProfile.geminiLocaleDirective[gender]}. Speak 100% fluent native ${langProfile.nameEn} (${langProfile.nativeName}) with authentic anime dialogue pacing, never Thai accent.`;

    map.set(actor.id, {
      voice,
      persona,
      voiceProfile,
      gender,
      edgePitchBase,
      edgeRateBase,
    });
  }
  return map;
}

function formatSigned(val: number, unit: string): string {
  return `${val >= 0 ? '+' : ''}${val}${unit}`;
}

/**
 * Shifts caption timestamps by `offsetSec` (supports BOTH positive pre-pause AND negative J-Cut lead!).
 */
function offsetCaptions(chunks: CaptionChunk[], offsetSec: number): CaptionChunk[] {
  if (!chunks.length || Math.abs(offsetSec) < 0.001) return chunks;
  // A J-cut can begin in the preceding shot. Caption times are local to this shot.
  const localTime = (seconds: number) => Math.max(0, Number((seconds + offsetSec).toFixed(3)));
  return chunks.map((chunk) => ({
    ...chunk,
    startSec: localTime(chunk.startSec),
    endSec: localTime(chunk.endSec),
    words: chunk.words?.map((w) => ({
      ...w,
      startSec: localTime(w.startSec),
      endSec: localTime(w.endSec),
    })),
  }));
}

function pickActorVoice(
  actor: CinemaActor | undefined,
  providerName: TTSProviderName,
  defaultVoice: string,
  isPrimaryLead: boolean
): { voice: string; persona: string; voiceProfile: VoiceProfile } {
  const voiceProfile: VoiceProfile = actor?.voiceProfile || 'young_male_tech';
  const preset = ACTOR_VOICE_MAP[voiceProfile] || ACTOR_VOICE_MAP.young_male_tech;

  if (actor?.customVoiceId) {
    return { voice: actor.customVoiceId, persona: preset.persona, voiceProfile };
  }
  if (providerName === 'edge-tts') {
    const voice =
      isPrimaryLead && defaultVoice.includes('Neural')
        ? defaultVoice
        : preset.edgeVoice;
    return { voice, persona: preset.persona, voiceProfile };
  }
  if (providerName === 'gemini-tts') {
    const voice =
      isPrimaryLead && !defaultVoice.includes('Neural')
        ? defaultVoice
        : preset.geminiVoice;
    return { voice, persona: preset.persona, voiceProfile };
  }
  if (providerName === 'openai-tts') {
    const voice =
      isPrimaryLead && !defaultVoice.includes('Neural')
        ? defaultVoice
        : preset.openaiVoice;
    return { voice, persona: preset.persona, voiceProfile };
  }
  return { voice: defaultVoice, persona: preset.persona, voiceProfile };
}

function hashFileSha256(filePath: string): string {
  if (!fs.existsSync(filePath)) return 'missing';
  return crypto.createHash('sha256').update(fs.readFileSync(filePath)).digest('hex');
}

function resolveStemTrackForShot(
  shot: CinemaShot,
  fallbackTrack: string
): string {
  const bgmDir = path.resolve(process.cwd(), 'public', 'assets', 'bgm');
  const intensity: BgmIntensity = shot.audio.bgmIntensity || 'auto';
  const targetTier =
    intensity === 'act1' || intensity === 'act2' || intensity === 'act3'
      ? intensity
      : shot.actNumber === 1
        ? 'act1'
        : shot.actNumber === 2
          ? 'act2'
          : 'act3';

  const stemName =
    targetTier === 'act1'
      ? 'cinema_act1_ambient.wav'
      : targetTier === 'act2'
        ? 'cinema_act2_pulse.wav'
        : 'cinema_act3_climax.wav';

  const stemPath = path.join(bgmDir, stemName);
  if (fs.existsSync(stemPath)) return stemPath;

  const fbPath = path.join(bgmDir, `${fallbackTrack || 'cinema_thriller'}.wav`);
  return fs.existsSync(fbPath) ? fbPath : path.join(bgmDir, 'suspense.wav');
}

/**
 * Engine 4 (v2.2 Hollywood Edition) — Audio-First Timeline & FFmpeg Cinema Mastering
 * - Synthesizes shot dialogue with content-hash caching (respecting voiceEmotionTag)
 * - Supports Hollywood cross-shot J-Cut (next voice leads 0.25–0.4s before visual cut)
 *   and L-Cut (previous voice smoothly carries over next visual cut)
 * - Builds phase-locked Dynamic 3-Act BGM Stems (Act 1 Ambient -> Act 2 Pulse -> Act 3 Climax)
 * - Carves surgical Hard Silence Drops (e.g. 0.8s dead silence right before a climax twist!)
 * - Masters via FFmpeg sidechaincompress + EBU R128 -14 LUFS into episode_audio_master.m4a
 */
export async function buildCinemaAudioMaster(
  project: CinemaProject,
  options: GenerateCinemaAudioOptions
): Promise<CinemaAudioMasterResult> {
  const ffmpegPath = resolveFfmpegPath();
  const fps = project.fps || 24;
  const voiceDefault =
    options.voice || project.voice || process.env.TTS_VOICE || 'th-TH-NiwatNeural';
  const tts = createTTSProvider(options.provider, voiceDefault);

  const publicAudioDir = path.resolve(
    process.cwd(),
    'public',
    'cinema',
    options.slug,
    'audio'
  );
  const outputAudioDir = path.resolve(process.cwd(), 'output', options.slug, 'audio');
  fs.mkdirSync(publicAudioDir, { recursive: true });
  fs.mkdirSync(outputAudioDir, { recursive: true });

  const customVoiceDir = path.resolve(
    process.cwd(),
    'episodes',
    `${options.slug}-voice`
  );
  const cacheIndexPath = path.join(publicAudioDir, '_cinema_tts_cache.json');
  const ttsCache: Record<string, { duration: number; timings?: TTSResultItem['timings'] }> =
    fs.existsSync(cacheIndexPath)
      ? (() => {
          try {
            return JSON.parse(fs.readFileSync(cacheIndexPath, 'utf-8'));
          } catch {
            return {};
          }
        })()
      : {};

  const langProfile = getLanguageProfile(project.language);
  const actorMap = new Map(project.actors.map((a) => [a.id, a]));
  const voiceDirectory = buildActorVoiceDirectory(project.actors, tts.name, langProfile.code);
  const cloned: CinemaProject = structuredClone(project);
  cloned.voice = voiceDefault;

  const pendingJobs: TTSJobItem[] = [];
  const jobMeta = new Map<
    string,
    { shotIdx: number; absPath: string; relPath: string; cacheKey: string }
  >();
  const resolvedResults = new Map<string, TTSResultItem>();

  options.onProgress?.(
    'tts',
    `Audio-First Timeline: กำลังเตรียมเสียงพากย์แยกตามเพศและบุคลิก (${tts.name}) สำหรับ ${cloned.shots.length} ช็อต...`
  );

  for (let i = 0; i < cloned.shots.length; i++) {
    const shot = cloned.shots[i];
    const dialogue = shot.audio.dialogueTh?.trim() || '';
    if (!dialogue) {
      shot.audioPath = '';
      shot.audioDurationSec = 0;
      shot.captions = [];
      shot.voiceEnvelope = [];
      continue;
    }

    const actor = actorMap.get(shot.performance.actorId);
    const castVoice = voiceDirectory.get(shot.performance.actorId) || {
      voice: tts.name === 'gemini-tts' ? 'Puck' : 'th-TH-NiwatNeural',
      persona: ACTOR_VOICE_MAP.young_male_tech.persona,
      voiceProfile: 'young_male_tech' as VoiceProfile,
      gender: 'male' as const,
      edgePitchBase: 0,
      edgeRateBase: 4,
    };
    const { voice, persona, voiceProfile } = castVoice;
    const emo = EMOTION_SPEECH_CONFIG[shot.audio.voiceEmotionTag] || EMOTION_SPEECH_CONFIG.calm;
    const spokenText =
      langProfile.code === 'th' ? normalizeThaiSpeechForTTS(dialogue) : dialogue.trim();

    const safeId = `shot_${String(i + 1).padStart(2, '0')}_${shot.shotId.replace(/[^a-zA-Z0-9_-]/g, '')}`;
    const fileName = `${safeId}.mp3`;
    const absPath = path.join(publicAudioDir, fileName);
    const relPath = `cinema/${options.slug}/audio/${fileName}`;

    // Check optional real human studio voice recording drop-in
    const customMatch = ['.wav', '.mp3', '.m4a']
      .map((ext) => path.join(customVoiceDir, `${shot.shotId}${ext}`))
      .find((p) => fs.existsSync(p));

    if (customMatch) {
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
      const dur = await probeAudioDuration(absPath);
      resolvedResults.set(shot.shotId, {
        sceneId: shot.shotId,
        output: absPath,
        duration: Math.max(0.6, dur),
      });
      jobMeta.set(shot.shotId, { shotIdx: i, absPath, relPath, cacheKey: 'custom' });
      continue;
    }

    const cacheKey = crypto
      .createHash('sha256')
      .update(
        JSON.stringify({
          v: tts.name === 'elevenlabs' ? 'tts-v4-elevenlabs-v3-cinema' : 'tts-v3-polyglot',
          language: langProfile.code,
          provider: tts.name,
          model: tts.name === 'elevenlabs' ? process.env.ELEVENLABS_MODEL || 'eleven_v3' : undefined,
          voice,
          voiceEmotionTag: shot.audio.voiceEmotionTag,
          tension: tts.name === 'elevenlabs' ? Math.round(shot.emotionalTension) : undefined,
          role: tts.name === 'elevenlabs' ? actor?.role : undefined,
          spokenText,
        })
      )
      .digest('hex')
      .slice(0, 16);

    jobMeta.set(shot.shotId, { shotIdx: i, absPath, relPath, cacheKey });

    if (ttsCache[cacheKey] && fs.existsSync(absPath)) {
      resolvedResults.set(shot.shotId, {
        sceneId: shot.shotId,
        output: absPath,
        duration: ttsCache[cacheKey].duration,
        timings: ttsCache[cacheKey].timings,
      });
      continue;
    }

    const rateVal = Math.max(-8, Math.min(14, castVoice.edgeRateBase + Math.round(emo.rateDelta * 0.6)));
    const pitchVal = Math.max(-4, Math.min(4, castVoice.edgePitchBase + Math.round(emo.pitchDelta * 0.5)));

    // Neighboring dialogue lines for smooth cross-shot conversational prosody
    let previousText: string | undefined;
    for (let p = i - 1; p >= 0; p--) {
      const t = cloned.shots[p].audio.dialogueTh?.trim();
      if (t) {
        previousText = t;
        break;
      }
    }
    let nextText: string | undefined;
    for (let nx = i + 1; nx < cloned.shots.length; nx++) {
      const t = cloned.shots[nx].audio.dialogueTh?.trim();
      if (t) {
        nextText = t;
        break;
      }
    }

    pendingJobs.push({
      sceneId: shot.shotId,
      text: spokenText,
      output: absPath,
      voice,
      voiceProfile,
      delivery: emo.delivery,
      stylePrompt: `${persona}. Emotional direction: ${emo.directive}. Keep phrasing crisp, natural, and lively for short-form anime (tension ${shot.emotionalTension}/10).`,
      rate: formatSigned(rateVal, '%'),
      pitch: formatSigned(pitchVal, 'Hz'),
      volume: '+0%',
      // Only apply robot/AI vocal filter to genuine AI entities, NEVER human characters!
      isBotVoice: actor?.role === 'ai_entity',
      isDocumentary: shot.audio.voiceEmotionTag === 'whisper',
      humanizePauses: shot.audio.voiceEmotionTag === 'whisper',
      emotionTag: shot.audio.voiceEmotionTag,
      tension: shot.emotionalTension,
      characterRole: actor?.role,
      languageCode: langProfile.code,
      previousText,
      nextText,
      ffmpegPath,
    });
  }

  if (pendingJobs.length > 0) {
    options.onProgress?.(
      'tts',
      `กำลังสังเคราะห์เสียงพากย์ใหม่ ${pendingJobs.length} ช็อต (${resolvedResults.size} ช็อตใช้จากแคช)...`
    );
    let synthesized: TTSResultItem[];
    try {
      synthesized = await tts.synthesizeBatch(pendingJobs);
    } catch (ttsErr) {
      if (tts.name !== 'edge-tts') {
        console.warn(
          `[CinemaAudio] ${tts.name} unavailable (${ttsErr instanceof Error ? ttsErr.message : String(ttsErr)}) -> falling back to gender-locked native ${langProfile.nameEn} Edge-TTS`
        );
        const fbDir = buildActorVoiceDirectory(project.actors, 'edge-tts', langProfile.code);
        const fallbackJobs = pendingJobs.map((job) => {
          const meta = jobMeta.get(job.sceneId);
          const shot = meta ? cloned.shots[meta.shotIdx] : undefined;
          const fbVoice = shot ? fbDir.get(shot.performance.actorId) : undefined;
          return {
            ...job,
            voice: fbVoice?.voice || langProfile.edgeVoices.male,
            pitch: formatSigned(fbVoice?.edgePitchBase ?? 0, 'Hz'),
            rate: formatSigned(fbVoice?.edgeRateBase ?? 4, '%'),
          };
        });
        synthesized = await new EdgeTTSProvider().synthesizeBatch(fallbackJobs);
      } else {
        throw ttsErr;
      }
    }
    for (const res of synthesized) {
      resolvedResults.set(res.sceneId, res);
      const meta = jobMeta.get(res.sceneId);
      if (meta && meta.cacheKey !== 'custom') {
        ttsCache[meta.cacheKey] = {
          duration: res.duration,
          timings: res.timings,
        };
      }
    }
    fs.writeFileSync(cacheIndexPath, JSON.stringify(ttsCache, null, 2), 'utf-8');
  } else {
    options.onProgress?.(
      'tts',
      `เสียงพากย์ทุกช็อตตรงกับแคช 100% (${resolvedResults.size} ช็อต)`
    );
  }

  // ==================== HOLLYWOOD J-CUT / L-CUT & HARD SILENCE DROP TIMELINE SOLVER ====================
  let cumulativeFrames = 0;
  let prevVoiceEndSec = 0;
  let jCutCount = 0;
  let lCutCount = 0;
  let silenceDropCount = 0;

  const shotTimings: CinemaAudioMasterResult['shotTimings'] = [];
  const rawCaptionsByShot = new Map<string, CaptionChunk[]>();
  const rawCaptions9x16ByShot = new Map<string, CaptionChunk[]>();

  // First extract base captions (both 16:9 cinema & 9:16 mobile shaped!) & waveform envelopes for every voiced shot
  for (let i = 0; i < cloned.shots.length; i++) {
    const shot = cloned.shots[i];
    const res = resolvedResults.get(shot.shotId);
    const meta = jobMeta.get(shot.shotId);
    if (!res || !meta) {
      shot.audioPath = '';
      shot.audioDurationSec = 0;
      shot.captions = [];
      shot.captions9x16 = [];
      shot.voiceEnvelope = [];
      continue;
    }

    shot.audioPath = meta.relPath;
    shot.audioDurationSec = Number(res.duration.toFixed(3));
    const dialogue = shot.audio.dialogueTh?.trim() || '';
    const hasWordTimings = Boolean(res.timings && res.timings.length >= 2);
    if (hasWordTimings) {
      const wave = await analyzeAudioWaveform(res.output, fps);
      shot.voiceEnvelope = wave.voiceEnvelope;
      rawCaptionsByShot.set(
        shot.shotId,
        buildKineticCaptions(dialogue, res.duration, res.timings, {
          isCinemaMode: true,
          isVertical: false,
          language: langProfile.code,
        })
      );
      rawCaptions9x16ByShot.set(
        shot.shotId,
        buildKineticCaptions(dialogue, res.duration, res.timings, {
          isCinemaMode: true,
          isVertical: true,
          language: langProfile.code,
        })
      );
    } else {
      // Analyze PCM waveform ONCE per shot and reuse for BOTH 16:9 & 9:16 caption shaping (2x faster!)
      const wave = await analyzeAudioWaveform(res.output, fps);
      rawCaptionsByShot.set(
        shot.shotId,
        alignScriptToSpeechIslands(dialogue, wave, {
          isCinemaMode: true,
          isVertical: false,
          language: langProfile.code,
        })
      );
      rawCaptions9x16ByShot.set(
        shot.shotId,
        alignScriptToSpeechIslands(dialogue, wave, {
          isCinemaMode: true,
          isVertical: true,
          language: langProfile.code,
        })
      );
      shot.voiceEnvelope = wave.voiceEnvelope;
    }

    // v14.0 SakugaMotion™: Extract 24fps vocal prosody (energy, excitement, onsets & emphasis peaks)
    const prosody = await extractShotProsodyTrack(
      res.output,
      fps,
      shot.performance.prePauseSec ?? 0.35
    );
    if (prosody) {
      shot.prosodyTrack = prosody;
    }
  }

  // Solve exact cross-shot frame boundaries, J-Cut leads, L-Cut carries, and Silence Drop windows
  for (let i = 0; i < cloned.shots.length; i++) {
    const shot = cloned.shots[i];
    const nextShot = i < cloned.shots.length - 1 ? cloned.shots[i + 1] : null;
    const startSec = cumulativeFrames / fps;
    const voiceDur = shot.audioDurationSec || 0;
    const prePause = shot.performance.prePauseSec ?? 0.35;
    const postHold = shot.performance.postHoldSec ?? 0.6;
    const silenceDropSec = shot.audio.hardSilenceDropSec ?? 0;
    const transition = shot.audio.transition || { type: 'hard_cut' as const, overlapSec: 0 };

    let voiceOffsetSec = prePause;
    let appliedTransition: 'hard_cut' | 'j_cut' | 'l_cut' = 'hard_cut';

    // 1) J-Cut: start this shot's voice BEFORE its visual cut (bleeding into previous shot's postHold!)
    if (
      i > 0 &&
      voiceDur > 0 &&
      transition.type === 'j_cut' &&
      transition.overlapSec > 0 &&
      silenceDropSec <= 0
    ) {
      const desiredLead = Math.min(0.55, transition.overlapSec);
      const maxSafeLead = Math.max(0, startSec - (prevVoiceEndSec + 0.06));
      const actualLead = Math.min(desiredLead, maxSafeLead);
      if (actualLead >= 0.06) {
        voiceOffsetSec = -Number(actualLead.toFixed(3));
        appliedTransition = 'j_cut';
        jCutCount++;
      } else {
        voiceOffsetSec = 0.06;
      }
    } else if (i > 0 && transition.type === 'l_cut' && transition.overlapSec > 0) {
      // L-Cut: previous shot's voice carried past startSec -> wait cleanly until prevVoiceEndSec + 0.08
      const carryWait = Math.max(prePause, prevVoiceEndSec + 0.08 - startSec);
      voiceOffsetSec = Number(carryWait.toFixed(3));
      appliedTransition = 'l_cut';
      lCutCount++;
    } else if (silenceDropSec > 0 && voiceDur > 0) {
      // Hard Silence Drop: ensure enough breathing beat for exact silenceDropSec before revelation!
      voiceOffsetSec = Number(Math.max(prePause, silenceDropSec + 0.05).toFixed(3));
    }

    const voiceStartSec = Math.max(0, Number((startSec + voiceOffsetSec).toFixed(3)));
    const voiceEndSec = voiceDur > 0 ? voiceStartSec + voiceDur : startSec;

    // 2) If NEXT shot wants an L-Cut, cut this shot's visual slightly early so THIS voice carries into next shot!
    let lCutTrimSec = 0;
    if (
      nextShot &&
      nextShot.audio.transition?.type === 'l_cut' &&
      (nextShot.audio.transition?.overlapSec ?? 0) > 0 &&
      voiceDur > 0.8
    ) {
      lCutTrimSec = Math.min(
        nextShot.audio.transition.overlapSec,
        Math.max(0, postHold + Math.min(0.35, voiceDur * 0.22))
      );
    }

    // 3) Compute exact frame-locked visual duration for this shot (respecting silentDurationSec for wordless action/insert beats!)
    const rawVisualSec =
      voiceDur > 0
        ? Math.max(1.0, voiceOffsetSec + voiceDur + postHold - lCutTrimSec)
        : Math.max(1.0, shot.silentDurationSec ?? prePause + postHold);

    const durationInFrames = Math.max(24, Math.ceil(rawVisualSec * fps));
    const durationSec = durationInFrames / fps;

    // 4) Record Hard Silence Drop window if configured on this shot
    let silenceDropWindow: { startSec: number; endSec: number } | undefined;
    if (shot.audio.bgmIntensity === 'silence_drop') {
      silenceDropWindow = {
        startSec: Number(startSec.toFixed(3)),
        endSec: Number((startSec + durationSec).toFixed(3)),
      };
      silenceDropCount++;
    } else if (silenceDropSec > 0) {
      const dropEnd = voiceDur > 0 ? Math.max(startSec + 0.1, voiceStartSec - 0.03) : startSec + silenceDropSec;
      const dropStart = Math.max(0, dropEnd - silenceDropSec);
      if (dropEnd - dropStart >= 0.15) {
        silenceDropWindow = {
          startSec: Number(dropStart.toFixed(3)),
          endSec: Number(dropEnd.toFixed(3)),
        };
        silenceDropCount++;
      }
    }

    // Hydrate shot with exact voiceOffsetSec & dual-shaped synchronized captions (16:9 & 9:16)
    shot.voiceOffsetSec = voiceOffsetSec;
    shot.durationInFrames = durationInFrames;
    const baseCaps = rawCaptionsByShot.get(shot.shotId) || [];
    const baseCaps9x16 = rawCaptions9x16ByShot.get(shot.shotId) || baseCaps;
    shot.captions = offsetCaptions(baseCaps, voiceOffsetSec);
    shot.captions9x16 = offsetCaptions(baseCaps9x16, voiceOffsetSec);

    shotTimings.push({
      shotId: shot.shotId,
      actNumber: shot.actNumber,
      startSec,
      durationSec,
      durationInFrames,
      voiceStartSec,
      voiceOffsetSec,
      transitionType: appliedTransition,
      silenceDropWindow,
    });

    if (voiceDur > 0) {
      prevVoiceEndSec = Math.max(prevVoiceEndSec, voiceEndSec);
    }
    cumulativeFrames += durationInFrames;
  }

  const totalFrames = Math.max(fps, cumulativeFrames);
  const totalDurationSec = Number((totalFrames / fps).toFixed(4));

  const voiceMasterPath = path.join(outputAudioDir, 'voice_master.wav');
  const bgmScorePath = path.join(outputAudioDir, 'bgm_score.wav');
  const ambienceBedPath = path.join(outputAudioDir, 'ambience_bed.wav');
  const foleyLayerPath = path.join(outputAudioDir, 'foley_layer.wav');
  const sfxLayerPath = path.join(outputAudioDir, 'sfx_layer.wav');
  const masterAudioPath = path.join(outputAudioDir, 'episode_audio_master.m4a');
  const masterHashPath = path.join(outputAudioDir, 'audio_master_hash.txt');

  // ==================== HOLLYWOOD SOUND DESIGN ENGINE (ELEVENLABS SFX v2 + EARSHOT FALLBACK) ====================
  const useElevenLabsSfx =
    Boolean(process.env.ELEVENLABS_API_KEY) &&
    process.env.SFX_PROVIDER !== 'earshot' &&
    (tts.name === 'elevenlabs' || process.env.SFX_PROVIDER === 'elevenlabs');

  // Share the richest ambience & BGM prompt per catalog soundId so contiguous shots merge into ONE seamless stereo loop!
  const sharedAmbiencePromptById = new Map<string, string>();
  const sharedBgmPromptById = new Map<string, string>();
  for (const shot of cloned.shots) {
    const sd = shot.soundDesign;
    if (!sd) continue;
    if (sd.ambienceSoundId?.trim() && sd.ambiencePrompt?.trim()) {
      const id = sd.ambienceSoundId.trim();
      const prev = sharedAmbiencePromptById.get(id) || '';
      if (sd.ambiencePrompt.trim().length > prev.length) {
        sharedAmbiencePromptById.set(id, sd.ambiencePrompt.trim());
      }
    }
    if (sd.bgmSoundId?.trim() && sd.bgmPrompt?.trim()) {
      const id = sd.bgmSoundId.trim();
      const prev = sharedBgmPromptById.get(id) || '';
      if (sd.bgmPrompt.trim().length > prev.length) {
        sharedBgmPromptById.set(id, sd.bgmPrompt.trim());
      }
    }
  }

  const sfxJobs: ElevenLabsSfxJob[] = [];
  for (let i = 0; i < cloned.shots.length; i++) {
    const shot = cloned.shots[i];
    const sd = shot.soundDesign;
    if (!sd) continue;

    if (sd.ambiencePrompt?.trim() || sd.ambienceSoundId?.trim()) {
      const sid = sd.ambienceSoundId?.trim();
      const resolvedWant =
        sd.ambiencePrompt?.trim() ||
        (sid ? sharedAmbiencePromptById.get(sid) : undefined) ||
        sid!;
      sfxJobs.push({
        id: `amb_${shot.shotId}`,
        category: 'ambience',
        want: resolvedWant,
        sound: sid || undefined,
        dur: 10.0,
        loop: true,
        lufs: -20,
        seed: 0, // Shared deterministic seed so contiguous shots merge into one seamless ambience bed!
      });
    }
    if (sd.bgmPrompt?.trim() || sd.bgmSoundId?.trim()) {
      const sid = sd.bgmSoundId?.trim();
      const resolvedWant =
        sd.bgmPrompt?.trim() ||
        (sid ? sharedBgmPromptById.get(sid) : undefined) ||
        sid!;
      sfxJobs.push({
        id: `bgm_${shot.shotId}`,
        category: 'bgm',
        want: resolvedWant,
        sound: sid || undefined,
        dur: 16.0,
        loop: true,
        lufs: -18,
        seed: 0,
      });
    }
    if (sd.stingerPrompt?.trim() || sd.stingerSoundId?.trim()) {
      sfxJobs.push({
        id: `stinger_${shot.shotId}`,
        category: 'stinger',
        want: sd.stingerPrompt?.trim() || sd.stingerSoundId!.trim(),
        sound: sd.stingerSoundId?.trim() || undefined,
        lufs: -14,
        seed: i + 11,
      });
    }
    for (let fIdx = 0; fIdx < (sd.foleyEvents || []).length; fIdx++) {
      const ev = sd.foleyEvents[fIdx];
      sfxJobs.push({
        id: `foley_${shot.shotId}_${ev.id}_${fIdx}`,
        category: 'foley',
        want: ev.prompt.trim(),
        sound: ev.soundId?.trim() || undefined,
        dur: ev.maxDurationSec,
        lufs: -15,
        seed: i * 7 + fIdx,
      });
    }
  }

  const earshotJobs: EarshotSoundJob[] = sfxJobs;
  const earshotBatch =
    sfxJobs.length > 0
      ? useElevenLabsSfx
        ? await synthesizeElevenLabsSfxBatch(sfxJobs, {
            onProgress: (msg) => options.onProgress?.('stems', msg),
          })
        : await synthesizeEarshotBatch(earshotJobs, {
            onProgress: (msg) => options.onProgress?.('stems', msg),
          })
      : { available: true, generatedCount: 0, cachedCount: 0, results: new Map() };

  // Content hash of all audio inputs + J-Cut/L-Cut offsets + 5-Stem Hollywood SFX/Ambience/Score + Silence Drops
  const masterSignature = crypto
    .createHash('sha256')
    .update(
      JSON.stringify({
        v: '6.0-elevenlabs-hollywood-imax-mix',
        sfxEngine: useElevenLabsSfx ? 'elevenlabs-sfx-v2' : 'earshot',
        bgmMode: cloned.bgmMode || 'dynamic_3act',
        bgmTrack: cloned.bgmTrack,
        totalDurationSec,
        earshotAvailable: earshotBatch.available,
        shots: cloned.shots.map((s, idx) => ({
          id: s.shotId,
          act: s.actNumber,
          startSec: shotTimings[idx].startSec,
          voiceStartSec: shotTimings[idx].voiceStartSec,
          voiceEmotionTag: s.audio.voiceEmotionTag,
          bgmIntensity: s.audio.bgmIntensity,
          silenceDrop: shotTimings[idx].silenceDropWindow,
          sfxStinger: s.audio.sfxStinger,
          soundDesign: s.soundDesign,
          audioHash: s.audioPath
            ? hashFileSha256(path.resolve(process.cwd(), 'public', s.audioPath))
            : 'silent',
        })),
      })
    )
    .digest('hex');

  if (
    fs.existsSync(masterAudioPath) &&
    fs.existsSync(masterHashPath) &&
    fs.readFileSync(masterHashPath, 'utf-8').trim() === masterSignature
  ) {
    options.onProgress?.(
      'mastering',
      `FFmpeg 5-Stem Cinema Master ตรงกับแคช (${totalDurationSec.toFixed(2)}s | J-Cut:${jCutCount} | SilenceDrop:${silenceDropCount} | -14 LUFS)`
    );
    return {
      project: cloned,
      audioDir: outputAudioDir,
      voiceMasterPath,
      bgmScorePath,
      ambienceBedPath,
      foleyLayerPath,
      sfxLayerPath,
      masterAudioPath,
      totalDurationSec,
      totalFrames,
      shotTimings,
      jCutCount,
      lCutCount,
      silenceDropCount,
      earshotStats: {
        available: earshotBatch.available,
        generated: earshotBatch.generatedCount,
        cached: earshotBatch.cachedCount,
        foleyPlaced: earshotJobs.filter((j) => j.id.startsWith('foley_')).length,
        ambienceSpans: earshotJobs.filter((j) => j.id.startsWith('amb_')).length,
      },
      cachedMaster: true,
    };
  }

  // ==================== STEM 1: voice_master.wav (J-Cut/L-Cut + Emotion Sculpture + Spatial Room Acoustics!) ====================
  const sfxEngineLabel = useElevenLabsSfx ? 'ElevenLabs SFX v2' : 'Earshot';
  options.onProgress?.(
    'stems',
    `กำลังประกอบ 5 แทร็กภาพยนตร์ (Dialogue + ${sfxEngineLabel} Ambience + Foley + Stingers + Score)...`
  );

  const voiceInputs: Array<{
    file: string;
    delayMs: number;
    acousticSpace: AcousticSpace;
    emotionTag: VoiceEmotionTag;
  }> = [];
  for (let i = 0; i < cloned.shots.length; i++) {
    const shot = cloned.shots[i];
    if (!shot.audioPath) continue;
    const absVoice = path.resolve(process.cwd(), 'public', shot.audioPath);
    if (fs.existsSync(absVoice)) {
      voiceInputs.push({
        file: absVoice,
        delayMs: Math.max(0, Math.round(shotTimings[i].voiceStartSec * 1000)),
        acousticSpace: shot.soundDesign?.acousticSpace || 'studio_clean',
        emotionTag: shot.audio.voiceEmotionTag || 'calm',
      });
    }
  }

  if (voiceInputs.length === 0) {
    await execFileAsync(ffmpegPath, [
      '-y',
      '-f',
      'lavfi',
      '-i',
      `anullsrc=r=48000:cl=stereo:d=${totalDurationSec}`,
      '-c:a',
      'pcm_s16le',
      voiceMasterPath,
    ]);
  } else {
    const args: string[] = [
      '-y',
      '-f',
      'lavfi',
      '-i',
      `anullsrc=r=48000:cl=stereo:d=${totalDurationSec}`,
    ];
    const filters: string[] = [];
    const mixInputs: string[] = ['[0:a]'];

    voiceInputs.forEach((v, idx) => {
      const inIdx = idx + 1;
      args.push('-i', v.file);
      const emoFx = EMOTION_VOCAL_FILTERS[v.emotionTag] || '';
      const roomFx = ACOUSTIC_SPACE_FILTERS[v.acousticSpace] || '';
      filters.push(
        `[${inIdx}:a]aresample=48000,aformat=channel_layouts=stereo${emoFx}${roomFx},adelay=${v.delayMs}|${v.delayMs}[v${inIdx}]`
      );
      mixInputs.push(`[v${inIdx}]`);
    });

    filters.push(
      `${mixInputs.join('')}amix=inputs=${mixInputs.length}:duration=first:normalize=0:dropout_transition=0,atrim=0:${totalDurationSec}[vo_out]`
    );

    args.push(
      '-filter_complex',
      filters.join(';'),
      '-map',
      '[vo_out]',
      '-c:a',
      'pcm_s16le',
      '-ar',
      '48000',
      '-ac',
      '2',
      voiceMasterPath
    );
    await execFileAsync(ffmpegPath, args, { maxBuffer: 20 * 1024 * 1024 });
  }

  // ==================== STEM 2: bgm_score.wav (Dynamic 3-Act Stems + Surgical Hard Silence Drops!) ====================
  const bgmMode = cloned.bgmMode || 'dynamic_3act';
  const fadeOutStart = Math.max(0, Number((totalDurationSec - 1.2).toFixed(3)));
  const silenceFilters = shotTimings
    .filter((t) => Boolean(t.silenceDropWindow))
    .map((t) => {
      const w = t.silenceDropWindow!;
      // Surgical dead-silence cut with tiny 20ms smooth anti-click ramp
      return `volume=enable='between(t,${w.startSec.toFixed(3)},${w.endSec.toFixed(3)})':volume=0`;
    });

  const hasEarshotBgm = cloned.shots.some(
    (s) => Boolean(earshotBatch.results.get(`bgm_${s.shotId}`)?.ok)
  );

  if (bgmMode === 'dynamic_3act' || bgmMode === 'earshot_adaptive' || hasEarshotBgm) {
    // Group contiguous shots sharing the same Act or Earshot physical-instrument BGM stem!
    interface ActSpan {
      stemPath: string;
      startSec: number;
      endSec: number;
    }
    const spans: ActSpan[] = [];
    for (let i = 0; i < cloned.shots.length; i++) {
      const shot = cloned.shots[i];
      const timing = shotTimings[i];
      const earshotBgm = earshotBatch.results.get(`bgm_${shot.shotId}`);
      const stemPath =
        earshotBgm?.ok && earshotBgm.file
          ? earshotBgm.file
          : resolveStemTrackForShot(shot, cloned.bgmTrack);
      const spanEnd = timing.startSec + timing.durationSec;
      const last = spans[spans.length - 1];
      if (last && last.stemPath === stemPath) {
        last.endSec = spanEnd;
      } else {
        spans.push({ stemPath, startSec: timing.startSec, endSec: spanEnd });
      }
    }

    if (spans.length === 1) {
      const afChain = [
        'aresample=48000',
        'aformat=channel_layouts=stereo',
        `afade=t=in:st=0:d=0.6`,
        `afade=t=out:st=${fadeOutStart}:d=1.2`,
        ...silenceFilters,
      ].join(',');

      await execFileAsync(
        ffmpegPath,
        [
          '-y',
          '-stream_loop',
          '-1',
          '-i',
          spans[0].stemPath,
          '-t',
          String(totalDurationSec),
          '-af',
          afChain,
          '-c:a',
          'pcm_s16le',
          '-ar',
          '48000',
          '-ac',
          '2',
          bgmScorePath,
        ],
        { maxBuffer: 20 * 1024 * 1024 }
      );
    } else {
      // Phase-locked crossfade across Act 1 Ambient -> Act 2 Pulse -> Act 3 Climax!
      const crossfadeSec = 0.45;
      const args: string[] = ['-y'];
      const filters: string[] = [];

      spans.forEach((span, idx) => {
        const isFirst = idx === 0;
        const isLast = idx === spans.length - 1;
        const padEnd = isLast ? 0 : crossfadeSec;
        const sliceStart = Number(span.startSec.toFixed(3));
        const sliceDur = Number((span.endSec - span.startSec + padEnd).toFixed(3));

        // Loop stem & seek cleanly to exact musical timeline phase
        args.push('-stream_loop', '-1', '-ss', String(sliceStart % 16), '-t', String(sliceDur), '-i', span.stemPath);
        filters.push(`[${idx}:a]aresample=48000,aformat=channel_layouts=stereo[st${idx}]`);
        if (isFirst) {
          // initial node ready
        }
      });

      let prevLabel = '[st0]';
      for (let idx = 1; idx < spans.length; idx++) {
        const outLabel = idx === spans.length - 1 ? '[bgm_merged]' : `[cf${idx}]`;
        filters.push(
          `${prevLabel}[st${idx}]acrossfade=d=${crossfadeSec}:c1=tri:c2=tri${outLabel}`
        );
        prevLabel = outLabel;
      }

      const postFilters = [
        `atrim=0:${totalDurationSec}`,
        `afade=t=in:st=0:d=0.6`,
        `afade=t=out:st=${fadeOutStart}:d=1.2`,
        ...silenceFilters,
      ].join(',');
      filters.push(`${prevLabel}${postFilters}[bgm_out]`);

      args.push(
        '-filter_complex',
        filters.join(';'),
        '-map',
        '[bgm_out]',
        '-c:a',
        'pcm_s16le',
        '-ar',
        '48000',
        '-ac',
        '2',
        bgmScorePath
      );

      await execFileAsync(ffmpegPath, args, { maxBuffer: 20 * 1024 * 1024 });
    }
  } else {
    // Classic single-track BGM mode (still honors Hard Silence Drops!)
    const bgmSourcePath = path.resolve(
      process.cwd(),
      'public',
      'assets',
      'bgm',
      `${cloned.bgmTrack || 'cinema_thriller'}.wav`
    );
    const fallbackBgm = path.resolve(process.cwd(), 'public', 'assets', 'bgm', 'suspense.wav');
    const chosenBgm = fs.existsSync(bgmSourcePath) ? bgmSourcePath : fallbackBgm;
    const afChain = [
      'aresample=48000',
      'aformat=channel_layouts=stereo',
      `afade=t=in:st=0:d=0.6`,
      `afade=t=out:st=${fadeOutStart}:d=1.2`,
      ...silenceFilters,
    ].join(',');

    await execFileAsync(
      ffmpegPath,
      [
        '-y',
        '-stream_loop',
        '-1',
        '-i',
        chosenBgm,
        '-t',
        String(totalDurationSec),
        '-af',
        afChain,
        '-c:a',
        'pcm_s16le',
        '-ar',
        '48000',
        '-ac',
        '2',
        bgmScorePath,
      ],
      { maxBuffer: 20 * 1024 * 1024 }
    );
  }

  // ==================== STEM 3: ambience_bed.wav (Earshot Continuous Scene Atmosphere!) ====================
  interface AmbienceSpan {
    file: string;
    startSec: number;
    endSec: number;
    volume: number;
  }
  const ambSpans: AmbienceSpan[] = [];
  for (let i = 0; i < cloned.shots.length; i++) {
    const shot = cloned.shots[i];
    const timing = shotTimings[i];
    const renderedAmb = earshotBatch.results.get(`amb_${shot.shotId}`);
    if (!renderedAmb?.ok || !renderedAmb.file) continue;

    const spanEnd = timing.startSec + timing.durationSec;
    const vol = shot.soundDesign?.ambienceVolume ?? 0.24;
    const last = ambSpans[ambSpans.length - 1];
    if (last && last.file === renderedAmb.file && Math.abs(last.endSec - timing.startSec) < 0.08) {
      last.endSec = spanEnd;
      last.volume = Math.max(last.volume, vol);
    } else {
      ambSpans.push({
        file: renderedAmb.file,
        startSec: timing.startSec,
        endSec: spanEnd,
        volume: vol,
      });
    }
  }

  if (ambSpans.length === 0) {
    await execFileAsync(ffmpegPath, [
      '-y',
      '-f',
      'lavfi',
      '-i',
      `anullsrc=r=48000:cl=stereo:d=${totalDurationSec}`,
      '-c:a',
      'pcm_s16le',
      ambienceBedPath,
    ]);
  } else {
    const args: string[] = [
      '-y',
      '-f',
      'lavfi',
      '-i',
      `anullsrc=r=48000:cl=stereo:d=${totalDurationSec}`,
    ];
    const filters: string[] = [];
    const mixInputs: string[] = ['[0:a]'];

    ambSpans.forEach((span, idx) => {
      const inIdx = idx + 1;
      const spanDur = Math.max(0.4, span.endSec - span.startSec);
      const fadeD = Math.min(0.35, spanDur * 0.25);
      const fadeOutSt = Math.max(0, spanDur - fadeD);
      const delayMs = Math.max(0, Math.round(span.startSec * 1000));
      args.push('-stream_loop', '-1', '-t', spanDur.toFixed(3), '-i', span.file);
      filters.push(
        `[${inIdx}:a]aresample=48000,aformat=channel_layouts=stereo,volume=${span.volume.toFixed(3)},afade=t=in:st=0:d=${fadeD.toFixed(3)},afade=t=out:st=${fadeOutSt.toFixed(3)}:d=${fadeD.toFixed(3)},adelay=${delayMs}|${delayMs}[amb${inIdx}]`
      );
      mixInputs.push(`[amb${inIdx}]`);
    });

    filters.push(
      `${mixInputs.join('')}amix=inputs=${mixInputs.length}:duration=first:normalize=0:dropout_transition=0,atrim=0:${totalDurationSec}[amb_out]`
    );

    args.push(
      '-filter_complex',
      filters.join(';'),
      '-map',
      '[amb_out]',
      '-c:a',
      'pcm_s16le',
      '-ar',
      '48000',
      '-ac',
      '2',
      ambienceBedPath
    );
    await execFileAsync(ffmpegPath, args, { maxBuffer: 20 * 1024 * 1024 });
  }

  // ==================== STEM 4: foley_layer.wav (Frame-Synced Earshot Diegetic Foley!) ====================
  const foleyInputs: Array<{ file: string; delayMs: number; gain: number; maxDur?: number }> = [];
  for (let i = 0; i < cloned.shots.length; i++) {
    const shot = cloned.shots[i];
    const timing = shotTimings[i];
    const events = shot.soundDesign?.foleyEvents || [];
    for (let fIdx = 0; fIdx < events.length; fIdx++) {
      const ev = events[fIdx];
      const rendered = earshotBatch.results.get(`foley_${shot.shotId}_${ev.id}_${fIdx}`);
      let chosenFile = rendered?.ok && rendered.file ? rendered.file : undefined;
      if (!chosenFile && ev.fallbackSfx && ev.fallbackSfx !== 'none') {
        const fb = path.resolve(process.cwd(), 'public', 'assets', 'sfx', `${ev.fallbackSfx}.wav`);
        if (fs.existsSync(fb)) chosenFile = fb;
      }
      if (!chosenFile) continue;

      const relOffsetSec =
        ev.atSec !== undefined
          ? ev.atSec
          : (ev.atRatio ?? 0.1) * timing.durationSec;
      const onsetTrim = rendered?.onsetSec && rendered.onsetSec > 0.02 ? Math.min(0.12, rendered.onsetSec) : 0;
      const absTimeSec = Math.max(0, timing.startSec + relOffsetSec - onsetTrim);

      foleyInputs.push({
        file: chosenFile,
        delayMs: Math.round(absTimeSec * 1000),
        gain: ev.volume ?? 0.85,
        maxDur: ev.maxDurationSec,
      });
    }
  }

  if (foleyInputs.length === 0) {
    await execFileAsync(ffmpegPath, [
      '-y',
      '-f',
      'lavfi',
      '-i',
      `anullsrc=r=48000:cl=stereo:d=${totalDurationSec}`,
      '-c:a',
      'pcm_s16le',
      foleyLayerPath,
    ]);
  } else {
    const args: string[] = [
      '-y',
      '-f',
      'lavfi',
      '-i',
      `anullsrc=r=48000:cl=stereo:d=${totalDurationSec}`,
    ];
    const filters: string[] = [];
    const mixInputs: string[] = ['[0:a]'];

    foleyInputs.forEach((f, idx) => {
      const inIdx = idx + 1;
      args.push('-i', f.file);
      const trimPart = f.maxDur
        ? `,atrim=0:${f.maxDur.toFixed(3)},afade=t=out:st=${Math.max(0, f.maxDur - 0.08).toFixed(3)}:d=0.08`
        : '';
      filters.push(
        `[${inIdx}:a]aresample=48000,aformat=channel_layouts=stereo${trimPart},volume=${f.gain.toFixed(3)},adelay=${f.delayMs}|${f.delayMs}[fol${inIdx}]`
      );
      mixInputs.push(`[fol${inIdx}]`);
    });

    filters.push(
      `${mixInputs.join('')}amix=inputs=${mixInputs.length}:duration=first:normalize=0:dropout_transition=0,atrim=0:${totalDurationSec}[fol_out]`
    );

    args.push(
      '-filter_complex',
      filters.join(';'),
      '-map',
      '[fol_out]',
      '-c:a',
      'pcm_s16le',
      '-ar',
      '48000',
      '-ac',
      '2',
      foleyLayerPath
    );
    await execFileAsync(ffmpegPath, args, { maxBuffer: 20 * 1024 * 1024 });
  }

  // ==================== STEM 5: sfx_layer.wav (Earshot Custom Stingers + Legacy Stingers) ====================
  const sfxInputs: Array<{ file: string; delayMs: number; gain: number }> = [];
  for (let i = 0; i < cloned.shots.length; i++) {
    const shot = cloned.shots[i];
    const timing = shotTimings[i];

    // Prefer custom Earshot stinger prompt when specified!
    const customEarshotStinger = earshotBatch.results.get(`stinger_${shot.shotId}`);
    if (customEarshotStinger?.ok && customEarshotStinger.file) {
      const stingerTimeSec = timing.silenceDropWindow
        ? Math.max(timing.startSec, timing.voiceStartSec - 0.05)
        : timing.startSec;
      sfxInputs.push({
        file: customEarshotStinger.file,
        delayMs: Math.max(0, Math.round(stingerTimeSec * 1000)),
        gain: shot.soundDesign?.stingerVolume ?? 0.85,
      });
      continue;
    }

    if (!shot.audio.sfxStinger || shot.audio.sfxStinger === 'none') continue;
    const sfxFile = path.resolve(
      process.cwd(),
      'public',
      'assets',
      'sfx',
      `${shot.audio.sfxStinger}.wav`
    );
    if (fs.existsSync(sfxFile)) {
      // If shot has a Hard Silence Drop, fire impact stinger right as the revelation hits!
      const stingerTimeSec =
        timing.silenceDropWindow &&
        (shot.audio.sfxStinger === 'sub_drop' || shot.audio.sfxStinger === 'glitch_hit')
          ? Math.max(timing.startSec, timing.voiceStartSec - 0.04)
          : timing.startSec;

      sfxInputs.push({
        file: sfxFile,
        delayMs: Math.max(0, Math.round(stingerTimeSec * 1000)),
        gain: shot.audio.sfxStinger === 'heartbeat' ? 0.85 : 0.95,
      });
    }
  }

  if (sfxInputs.length === 0) {
    await execFileAsync(ffmpegPath, [
      '-y',
      '-f',
      'lavfi',
      '-i',
      `anullsrc=r=48000:cl=stereo:d=${totalDurationSec}`,
      '-c:a',
      'pcm_s16le',
      sfxLayerPath,
    ]);
  } else {
    const args: string[] = [
      '-y',
      '-f',
      'lavfi',
      '-i',
      `anullsrc=r=48000:cl=stereo:d=${totalDurationSec}`,
    ];
    const filters: string[] = [];
    const mixInputs: string[] = ['[0:a]'];

    sfxInputs.forEach((s, idx) => {
      const inIdx = idx + 1;
      args.push('-i', s.file);
      filters.push(
        `[${inIdx}:a]aresample=48000,aformat=channel_layouts=stereo,volume=${s.gain},adelay=${s.delayMs}|${s.delayMs}[s${inIdx}]`
      );
      mixInputs.push(`[s${inIdx}]`);
    });

    filters.push(
      `${mixInputs.join('')}amix=inputs=${mixInputs.length}:duration=first:normalize=0:dropout_transition=0,atrim=0:${totalDurationSec}[sfx_out]`
    );

    args.push(
      '-filter_complex',
      filters.join(';'),
      '-map',
      '[sfx_out]',
      '-c:a',
      'pcm_s16le',
      '-ar',
      '48000',
      '-ac',
      '2',
      sfxLayerPath
    );
    await execFileAsync(ffmpegPath, args, { maxBuffer: 20 * 1024 * 1024 });
  }

  // ==================== ENGINE 4 v6 HOLLYWOOD IMAX MASTERING: 5-STEM SPATIAL STEREO + SIDECHAIN + -14 LUFS ====================
  options.onProgress?.(
    'mastering',
    `FFmpeg Hollywood 5-Stem Mastering (${sfxEngineLabel}): Center Dialogue + Wide Stereo Storm/Score + Sidechain + -14 LUFS...`
  );

  // Subtle -9dB atmospheric dip on rain bed during Hitchcock Hard Silence Drop so the eerie whistle cuts cleanly
  const ambSilenceDip = shotTimings
    .filter((t) => Boolean(t.silenceDropWindow))
    .map((t) => {
      const w = t.silenceDropWindow!;
      return `,volume=enable='between(t,${w.startSec.toFixed(3)},${w.endSec.toFixed(3)})':volume=0.35`;
    })
    .join('');

  const masteringFilterComplex = [
    // Stem 1: Razor-clean center-anchored cinema dialogue (de-mud + presence + smooth dynamics)
    `[0:a]highpass=f=80,equalizer=f=320:t=q:w=1.2:g=-1.2,equalizer=f=3100:t=q:w=1.4:g=1.4,acompressor=threshold=-18dB:ratio=2.8:attack=5:release=85,asplit=3[vo_clean][vo_key_bgm][vo_key_amb]`,
    // Stem 2: Wide theatrical dark score bed with mid-pocket carve so dialogue NEVER competes with strings
    `[1:a]stereotools=mlev=0.92:slev=1.24,lowpass=f=9000,equalizer=f=2600:t=q:w=1.0:g=-2.2[bgm_warm]`,
    `[bgm_warm][vo_key_bgm]sidechaincompress=threshold=0.025:ratio=5.5:attack=22:release=550[bgm_ducked]`,
    // Stem 3: Wide stereo monsoon storm ambience bed + stillness dip during Hard Silence Drops
    `[2:a]highpass=f=90,lowpass=f=11000,stereotools=mlev=0.88:slev=1.32${ambSilenceDip}[amb_wide]`,
    `[amb_wide][vo_key_amb]sidechaincompress=threshold=0.035:ratio=2.4:attack=30:release=480[amb_ducked]`,
    // Stem 4: Full-detail crisp Hollywood diegetic Foley (no dull 9.5kHz cutoff!)
    `[3:a]highpass=f=32,lowpass=f=14000[foley_crisp]`,
    // Stem 5: Theatrical IMAX sub-bass & brass braam Stingers
    `[4:a]highpass=f=28,equalizer=f=58:t=q:w=1.1:g=2.0,lowpass=f=13000[sfx_imax]`,
    // Balanced Hollywood 5-stem bus -> EBU R128 -14 LUFS broadcast loudness + transparent brickwall ceiling
    `[vo_clean][bgm_ducked][amb_ducked][foley_crisp][sfx_imax]amix=inputs=5:weights='1.05 0.34 0.48 0.80 0.78':normalize=0[raw_mix]`,
    `[raw_mix]loudnorm=I=-14:TP=-2.0:LRA=10,alimiter=limit=0.83:attack=3:release=50[final_cinema_audio]`,
  ].join(';');

  await execFileAsync(
    ffmpegPath,
    [
      '-y',
      '-i',
      voiceMasterPath,
      '-i',
      bgmScorePath,
      '-i',
      ambienceBedPath,
      '-i',
      foleyLayerPath,
      '-i',
      sfxLayerPath,
      '-filter_complex',
      masteringFilterComplex,
      '-map',
      '[final_cinema_audio]',
      '-c:a',
      'aac',
      '-b:a',
      '256k',
      '-ar',
      '48000',
      '-ac',
      '2',
      '-t',
      String(totalDurationSec),
      masterAudioPath,
    ],
    { maxBuffer: 20 * 1024 * 1024 }
  );

  fs.writeFileSync(masterHashPath, masterSignature, 'utf-8');

  // Objective acoustic audit via Earshot worker (decodes AAC -> temp WAV via ffmpeg-static so audit succeeds 100% on Windows!)
  let auditLufs: number | undefined;
  if (earshotBatch.available) {
    const tempAuditWav = path.join(outputAudioDir, '_audit_master.wav');
    try {
      await execFileAsync(ffmpegPath, [
        '-y',
        '-i',
        masterAudioPath,
        '-ar',
        '48000',
        '-ac',
        '2',
        '-c:a',
        'pcm_s16le',
        tempAuditWav,
      ]);
      const audit = await measureMasterAudioWithEarshot(tempAuditWav);
      if (audit.ok && audit.measurement) {
        fs.writeFileSync(
          path.join(outputAudioDir, 'earshot_audit.json'),
          JSON.stringify(audit.measurement, null, 2),
          'utf-8'
        );
        const m = audit.measurement as Record<string, unknown>;
        const lufsVal = Number(m.lufs_integrated ?? m.lufs ?? m.lufs_estimated ?? NaN);
        if (Number.isFinite(lufsVal)) auditLufs = lufsVal;
      }
    } catch {
      // non-fatal audit failure
    } finally {
      try {
        if (fs.existsSync(tempAuditWav)) fs.unlinkSync(tempAuditWav);
      } catch {
        // ignore
      }
    }
  }

  return {
    project: cloned,
    audioDir: outputAudioDir,
    voiceMasterPath,
    bgmScorePath,
    ambienceBedPath,
    foleyLayerPath,
    sfxLayerPath,
    masterAudioPath,
    totalDurationSec,
    totalFrames,
    shotTimings,
    jCutCount,
    lCutCount,
    silenceDropCount,
    earshotStats: {
      available: earshotBatch.available,
      generated: earshotBatch.generatedCount,
      cached: earshotBatch.cachedCount,
      foleyPlaced: foleyInputs.length,
      ambienceSpans: ambSpans.length,
      auditLufs,
    },
    cachedMaster: false,
  };
}

/**
 * Single-Line Live Voice Audition for the Studio Web Storyboard Editor.
 * Synthesizes (and SHA-256 caches) one Thai dialogue line with the character's exact voiceProfile,
 * voiceEmotionTag rate/pitch, and optional acousticSpace room filter so directors can audition
 * every shot's acting delivery in <2 seconds BEFORE rendering the full video!
 */
export async function auditionCinemaLine(options: {
  text: string;
  voiceProfile?: VoiceProfile;
  voiceEmotionTag?: VoiceEmotionTag;
  acousticSpace?: AcousticSpace;
  defaultVoice?: string;
  customVoiceId?: string;
  provider?: TTSProviderName;
}): Promise<{ filePath: string; fileName: string; durationSec: number; cached: boolean }> {
  const cleanedText = options.text.trim();
  if (!cleanedText) {
    throw new Error('กรุณากรอกบทพูดภาษาไทยก่อนกดทดลองฟังเสียงครับ');
  }

  const provider = createTTSProvider(options.provider, options.customVoiceId || options.defaultVoice);
  const voiceProfile: VoiceProfile = options.voiceProfile || 'young_male_tech';
  const emotionTag: VoiceEmotionTag = options.voiceEmotionTag || 'calm';
  const space: AcousticSpace = options.acousticSpace || 'office_room';
  const emotion = EMOTION_SPEECH_CONFIG[emotionTag] || EMOTION_SPEECH_CONFIG.calm;
  const preset = ACTOR_VOICE_MAP[voiceProfile] || ACTOR_VOICE_MAP.young_male_tech;
  const spokenText = normalizeThaiSpeechForTTS(cleanedText);

  const chosenVoice =
    (provider.name === 'elevenlabs' && isElevenLabsVoiceId(options.customVoiceId)
      ? options.customVoiceId
      : provider.name !== 'elevenlabs' && options.customVoiceId
        ? options.customVoiceId
        : undefined) ||
    (provider.name === 'elevenlabs'
      ? preset.elevenlabsVoice
      : provider.name === 'edge-tts'
        ? preset.edgeVoice
        : provider.name === 'gemini-tts'
          ? preset.geminiVoice
          : preset.openaiVoice);

  const auditionDir = path.resolve(process.cwd(), 'output', '_auditions');
  fs.mkdirSync(auditionDir, { recursive: true });

  const hash = crypto
    .createHash('sha256')
    .update(
      JSON.stringify({
        v: 'audition-v2-natural',
        text: spokenText,
        provider: provider.name,
        voice: chosenVoice,
        voiceProfile,
        emotionTag,
        space,
      })
    )
    .digest('hex')
    .slice(0, 16);

  const fileName = `aud_${hash}.mp3`;
  const finalPath = path.join(auditionDir, fileName);

  if (fs.existsSync(finalPath) && fs.statSync(finalPath).size > 512) {
    const durationSec = await probeAudioDuration(finalPath).catch(() => 2);
    return { filePath: finalPath, fileName, durationSec, cached: true };
  }

  const rawPath = path.join(auditionDir, `raw_${hash}.mp3`);
  const ffmpegPath = resolveFfmpegPath();

  const item: TTSJobItem = {
    sceneId: `aud_${hash}`,
    text: spokenText,
    output: rawPath,
    voice: chosenVoice,
    voiceProfile,
    delivery: emotion.delivery,
    stylePrompt: `${preset.persona}. ${emotion.directive}`,
    rate: formatSigned(preset.edgeRateBase + Math.round(emotion.rateDelta * 0.5), '%'),
    pitch: formatSigned(preset.edgePitchBase + Math.round(emotion.pitchDelta * 0.5), 'Hz'),
    humanizePauses: emotionTag === 'whisper',
    emotionTag,
    languageCode: 'th',
    ffmpegPath,
  };

  await provider.synthesizeBatch([item]);

  const emoFilter = EMOTION_VOCAL_FILTERS[emotionTag] || '';
  const spaceFilter = ACOUSTIC_SPACE_FILTERS[space] || '';
  if (emoFilter || spaceFilter) {
    try {
      await execFileAsync(ffmpegPath, [
        '-y',
        '-i',
        rawPath,
        '-af',
        `loudnorm=I=-16:TP=-1.5:LRA=11${emoFilter}${spaceFilter}`,
        '-c:a',
        'libmp3lame',
        '-b:a',
        '192k',
        finalPath,
      ]);
      try {
        fs.unlinkSync(rawPath);
      } catch {
        // ignore
      }
    } catch {
      fs.renameSync(rawPath, finalPath);
    }
  } else {
    fs.renameSync(rawPath, finalPath);
  }

  const durationSec = await probeAudioDuration(finalPath).catch(() => 2);
  return { filePath: finalPath, fileName, durationSec, cached: false };
}
