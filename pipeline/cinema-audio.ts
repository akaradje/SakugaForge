import { execFile } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { promisify } from 'node:util';
import ffmpegStatic from 'ffmpeg-static';
import { alignSceneAudio, analyzeAudioWaveform } from '../connectors/aligner';
import {
  buildKineticCaptions,
  createTTSProvider,
  probeAudioDuration,
  type TTSJobItem,
  type TTSProviderName,
  type TTSResultItem,
} from '../connectors/tts';
import type {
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
};

const ACTOR_VOICE_MAP: Record<
  VoiceProfile,
  { edgeVoice: string; geminiVoice: string; openaiVoice: string; persona: string }
> = {
  young_male_tech: {
    edgeVoice: 'th-TH-NiwatNeural',
    geminiVoice: 'Puck',
    openaiVoice: 'onyx',
    persona: 'Thai male film lead in his mid-20s, sharp, modern, authentic spoken Bangkok Thai',
  },
  pro_female_expert: {
    edgeVoice: 'en-US-AvaMultilingualNeural',
    geminiVoice: 'Kore',
    openaiVoice: 'nova',
    persona: 'Thai female lead in her 20s, expressive, clear cinematic dialogue delivery',
  },
  playful_ai: {
    edgeVoice: 'en-US-EmmaMultilingualNeural',
    geminiVoice: 'Leda',
    openaiVoice: 'shimmer',
    persona: 'Sophisticated self-aware AI voice speaking fluent Thai — sleek, calm, slightly uncanny',
  },
  mature_narrator: {
    edgeVoice: 'en-US-AndrewMultilingualNeural',
    geminiVoice: 'Charon',
    openaiVoice: 'echo',
    persona: 'Seasoned detective or mentor in his late 30s, grounded warm gravelly cinema voice',
  },
  energetic_teen: {
    edgeVoice: 'en-US-BrianMultilingualNeural',
    geminiVoice: 'Puck',
    openaiVoice: 'alloy',
    persona: 'Fast-talking young tech hacker in early 20s, expressive urgent Thai speech',
  },
  doc_narrator: {
    edgeVoice: 'en-US-AndrewMultilingualNeural',
    geminiVoice: 'Charon',
    openaiVoice: 'ash',
    persona: 'A24 cinema narrator, rich low chest resonance, unhurried human phrasing',
  },
};

function formatSigned(val: number, unit: string): string {
  return `${val >= 0 ? '+' : ''}${val}${unit}`;
}

/**
 * Shifts caption timestamps by `offsetSec` (supports BOTH positive pre-pause AND negative J-Cut lead!).
 */
function offsetCaptions(chunks: CaptionChunk[], offsetSec: number): CaptionChunk[] {
  if (!chunks.length || Math.abs(offsetSec) < 0.001) return chunks;
  return chunks.map((chunk) => ({
    ...chunk,
    startSec: Number((chunk.startSec + offsetSec).toFixed(3)),
    endSec: Number((chunk.endSec + offsetSec).toFixed(3)),
    words: chunk.words?.map((w) => ({
      ...w,
      startSec: Number((w.startSec + offsetSec).toFixed(3)),
      endSec: Number((w.endSec + offsetSec).toFixed(3)),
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

  const actorMap = new Map(project.actors.map((a) => [a.id, a]));
  const leadActorId = project.actors[0]?.id;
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
    `Audio-First Timeline: กำลังเตรียมเสียงพากย์ (${tts.name}) สำหรับ ${cloned.shots.length} ช็อต...`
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
    const { voice, persona, voiceProfile } = pickActorVoice(
      actor,
      tts.name,
      voiceDefault,
      shot.performance.actorId === leadActorId
    );
    const emo = EMOTION_SPEECH_CONFIG[shot.audio.voiceEmotionTag] || EMOTION_SPEECH_CONFIG.calm;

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
          provider: tts.name,
          voice,
          voiceEmotionTag: shot.audio.voiceEmotionTag,
          dialogue,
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

    const rateVal = Math.max(-8, Math.min(12, emo.rateDelta));
    const pitchVal = tts.name === 'edge-tts' ? 0 : emo.pitchDelta;

    pendingJobs.push({
      sceneId: shot.shotId,
      text: dialogue,
      output: absPath,
      voice,
      voiceProfile,
      delivery: emo.delivery,
      stylePrompt: `${persona}. Emotional direction: ${emo.directive}. Tension ${shot.emotionalTension}/10.`,
      rate: formatSigned(rateVal, '%'),
      pitch: formatSigned(pitchVal, 'Hz'),
      volume: '+0%',
      isBotVoice: actor?.role === 'ai_entity' || voiceProfile === 'playful_ai',
      isDocumentary:
        shot.audio.voiceEmotionTag === 'calm' || shot.audio.voiceEmotionTag === 'whisper',
      humanizePauses:
        shot.audio.voiceEmotionTag === 'whisper' || shot.audio.voiceEmotionTag === 'calm',
      ffmpegPath,
    });
  }

  if (pendingJobs.length > 0) {
    options.onProgress?.(
      'tts',
      `กำลังสังเคราะห์เสียงพากย์ใหม่ ${pendingJobs.length} ช็อต (${resolvedResults.size} ช็อตใช้จากแคช)...`
    );
    const synthesized = await tts.synthesizeBatch(pendingJobs);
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
      `เสียงพากย์ทุกช็อตตรงกับแคช 100% (${resolvedResults.size} ช็อต) — ข้ามการสังเคราะห์ซ้ำ!`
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

  // First extract base captions & waveform envelopes for every voiced shot
  for (let i = 0; i < cloned.shots.length; i++) {
    const shot = cloned.shots[i];
    const res = resolvedResults.get(shot.shotId);
    const meta = jobMeta.get(shot.shotId);
    if (!res || !meta) {
      shot.audioPath = '';
      shot.audioDurationSec = 0;
      shot.captions = [];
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
        })
      );
    } else {
      const aligned = await alignSceneAudio(res.output, dialogue, {
        fps,
        isCinemaMode: true,
        isVertical: false,
        useGeminiTranscribe: false,
      });
      rawCaptionsByShot.set(shot.shotId, aligned.captions);
      shot.voiceEnvelope = aligned.voiceEnvelope;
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

    // 3) Compute exact frame-locked visual duration for this shot
    const rawVisualSec =
      voiceDur > 0
        ? Math.max(1.0, voiceOffsetSec + voiceDur + postHold - lCutTrimSec)
        : Math.max(1.0, prePause + postHold);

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

    // Hydrate shot with exact voiceOffsetSec & synchronized captions
    shot.voiceOffsetSec = voiceOffsetSec;
    shot.durationInFrames = durationInFrames;
    const baseCaps = rawCaptionsByShot.get(shot.shotId) || [];
    shot.captions = offsetCaptions(baseCaps, voiceOffsetSec);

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
  const sfxLayerPath = path.join(outputAudioDir, 'sfx_layer.wav');
  const masterAudioPath = path.join(outputAudioDir, 'episode_audio_master.m4a');
  const masterHashPath = path.join(outputAudioDir, 'audio_master_hash.txt');

  // Content hash of all audio inputs + J-Cut/L-Cut offsets + 3-Act stems + Silence Drops
  const masterSignature = crypto
    .createHash('sha256')
    .update(
      JSON.stringify({
        v: '2.2-hollywood-jcut-3act',
        bgmMode: cloned.bgmMode || 'dynamic_3act',
        bgmTrack: cloned.bgmTrack,
        totalDurationSec,
        shots: cloned.shots.map((s, idx) => ({
          id: s.shotId,
          act: s.actNumber,
          startSec: shotTimings[idx].startSec,
          voiceStartSec: shotTimings[idx].voiceStartSec,
          bgmIntensity: s.audio.bgmIntensity,
          silenceDrop: shotTimings[idx].silenceDropWindow,
          sfxStinger: s.audio.sfxStinger,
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
      `FFmpeg Cinema Master ตรงกับแคช (${totalDurationSec.toFixed(2)}s | J-Cut:${jCutCount} | SilenceDrop:${silenceDropCount} | -14 LUFS)`
    );
    return {
      project: cloned,
      audioDir: outputAudioDir,
      voiceMasterPath,
      bgmScorePath,
      sfxLayerPath,
      masterAudioPath,
      totalDurationSec,
      totalFrames,
      shotTimings,
      jCutCount,
      lCutCount,
      silenceDropCount,
      cachedMaster: true,
    };
  }

  // ==================== STEM 1: voice_master.wav (with J-Cut & L-Cut Cross-Shot Overlaps!) ====================
  options.onProgress?.(
    'stems',
    `กำลังประกอบ 3 แทร็กภาพยนตร์ (J-Cut:${jCutCount}, L-Cut:${lCutCount}, Dynamic 3-Act BGM, SilenceDrop:${silenceDropCount})...`
  );

  const voiceInputs: Array<{ file: string; delayMs: number }> = [];
  for (let i = 0; i < cloned.shots.length; i++) {
    const shot = cloned.shots[i];
    if (!shot.audioPath) continue;
    const absVoice = path.resolve(process.cwd(), 'public', shot.audioPath);
    if (fs.existsSync(absVoice)) {
      voiceInputs.push({
        file: absVoice,
        delayMs: Math.max(0, Math.round(shotTimings[i].voiceStartSec * 1000)),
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
      filters.push(
        `[${inIdx}:a]aresample=48000,aformat=channel_layouts=stereo,adelay=${v.delayMs}|${v.delayMs}[v${inIdx}]`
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

  if (bgmMode === 'dynamic_3act') {
    // Group contiguous shots sharing the same Act music stem, preserving exact 120 BPM phase via `-ss`
    interface ActSpan {
      stemPath: string;
      startSec: number;
      endSec: number;
    }
    const spans: ActSpan[] = [];
    for (let i = 0; i < cloned.shots.length; i++) {
      const shot = cloned.shots[i];
      const timing = shotTimings[i];
      const stemPath = resolveStemTrackForShot(shot, cloned.bgmTrack);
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

  // ==================== STEM 3: sfx_layer.wav ====================
  const sfxInputs: Array<{ file: string; delayMs: number; gain: number }> = [];
  for (let i = 0; i < cloned.shots.length; i++) {
    const shot = cloned.shots[i];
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
      const timing = shotTimings[i];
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

  // ==================== ENGINE 4 MASTERING: SIDECHAIN DUCKING + -14 LUFS ====================
  options.onProgress?.(
    'mastering',
    `FFmpeg Cinema Mastering: Sidechain Ducking + Dynamic 3-Act Stems + Loudnorm -14 LUFS...`
  );

  const masteringFilterComplex = [
    `[0:a]highpass=f=85,acompressor=threshold=-18dB:ratio=3:attack=5:release=80,asplit=2[vo_clean][vo_key]`,
    `[1:a][vo_key]sidechaincompress=threshold=0.03:ratio=6:attack=25:release=600[bgm_ducked]`,
    `[vo_clean][bgm_ducked][2:a]amix=inputs=3:weights='1.0 0.45 0.75':normalize=0[raw_mix]`,
    `[raw_mix]loudnorm=I=-14:TP=-1.5:LRA=11[final_cinema_audio]`,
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
      sfxLayerPath,
      '-filter_complex',
      masteringFilterComplex,
      '-map',
      '[final_cinema_audio]',
      '-c:a',
      'aac',
      '-b:a',
      '192k',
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

  return {
    project: cloned,
    audioDir: outputAudioDir,
    voiceMasterPath,
    bgmScorePath,
    sfxLayerPath,
    masterAudioPath,
    totalDurationSec,
    totalFrames,
    shotTimings,
    jCutCount,
    lCutCount,
    silenceDropCount,
    cachedMaster: false,
  };
}
