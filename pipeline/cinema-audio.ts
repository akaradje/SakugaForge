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
import {
  getCinemaShotDurationInFrames,
  type CinemaActor,
  type CinemaProject,
  type CinemaShot,
  type VoiceEmotionTag,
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
    startSec: number;
    durationSec: number;
    durationInFrames: number;
    voiceStartSec: number;
  }>;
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

function offsetCaptions(chunks: CaptionChunk[], offsetSec: number): CaptionChunk[] {
  if (!chunks.length || offsetSec <= 0) return chunks;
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

/**
 * Engine 4 — Audio-First Timeline Builder & FFmpeg Cinema Mastering Pipeline
 * 1. Synthesizes every shot's Thai dialogue with content-hash caching (respecting voiceEmotionTag)
 * 2. Measures exact millisecond duration & computes Audio-First `durationInFrames`
 * 3. Aligns Thai subtitles & extracts lip-sync waveform envelopes
 * 4. Builds 3 frame-accurate 48kHz stereo WAV stems: `voice_master.wav`, `bgm_score.wav`, `sfx_layer.wav`
 * 5. Masters into `episode_audio_master.m4a` using Sidechain Ducking + EBU R128 `-14 LUFS` loudnorm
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
      shot.durationInFrames = getCinemaShotDurationInFrames(shot, fps);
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

    // Content-hash check so camera/lighting tweaks reuse existing voice audio instantly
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
    const pitchVal = tts.name === 'edge-tts' ? 0 : emo.pitchDelta; // Never pitch-shift Edge-TTS (zero metallic artifacts)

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
      isDocumentary: shot.audio.voiceEmotionTag === 'calm' || shot.audio.voiceEmotionTag === 'whisper',
      humanizePauses: shot.audio.voiceEmotionTag === 'whisper' || shot.audio.voiceEmotionTag === 'calm',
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

  // Hydrate Audio-First timings, captions (shifted by prePauseSec), and waveform envelopes
  for (let i = 0; i < cloned.shots.length; i++) {
    const shot = cloned.shots[i];
    const res = resolvedResults.get(shot.shotId);
    const meta = jobMeta.get(shot.shotId);
    if (!res || !meta) continue;

    shot.audioPath = meta.relPath;
    shot.audioDurationSec = Number(res.duration.toFixed(3));

    const prePause = shot.performance.prePauseSec ?? 0.4;
    const postHold = shot.performance.postHoldSec ?? 1.0;

    // Lock exact integer frames from millisecond audio + breathing holds
    shot.durationInFrames = Math.max(
      24,
      Math.ceil((prePause + shot.audioDurationSec + postHold) * fps)
    );

    const dialogue = shot.audio.dialogueTh?.trim() || '';
    const hasWordTimings = Boolean(res.timings && res.timings.length >= 2);
    if (hasWordTimings) {
      const wave = await analyzeAudioWaveform(res.output, fps);
      shot.voiceEnvelope = wave.voiceEnvelope;
      const rawCaptions = buildKineticCaptions(dialogue, res.duration, res.timings, {
        isCinemaMode: true,
        isVertical: false,
      });
      shot.captions = offsetCaptions(rawCaptions, prePause);
    } else {
      const aligned = await alignSceneAudio(res.output, dialogue, {
        fps,
        isCinemaMode: true,
        isVertical: false,
        useGeminiTranscribe: false,
      });
      shot.captions = offsetCaptions(aligned.captions, prePause);
      shot.voiceEnvelope = aligned.voiceEnvelope;
    }
  }

  // Build exact frame-locked timeline map (guarantees 0ms A/V drift across concatenated shots!)
  let cumulativeFrames = 0;
  const shotTimings: CinemaAudioMasterResult['shotTimings'] = [];
  for (const shot of cloned.shots) {
    const frames = getCinemaShotDurationInFrames(shot, fps);
    shot.durationInFrames = frames;
    const startSec = cumulativeFrames / fps;
    const durationSec = frames / fps;
    const voiceStartSec = startSec + (shot.performance.prePauseSec ?? 0.4);
    shotTimings.push({
      shotId: shot.shotId,
      startSec,
      durationSec,
      durationInFrames: frames,
      voiceStartSec,
    });
    cumulativeFrames += frames;
  }

  const totalFrames = Math.max(fps, cumulativeFrames);
  const totalDurationSec = Number((totalFrames / fps).toFixed(4));

  const voiceMasterPath = path.join(outputAudioDir, 'voice_master.wav');
  const bgmScorePath = path.join(outputAudioDir, 'bgm_score.wav');
  const sfxLayerPath = path.join(outputAudioDir, 'sfx_layer.wav');
  const masterAudioPath = path.join(outputAudioDir, 'episode_audio_master.m4a');
  const masterHashPath = path.join(outputAudioDir, 'audio_master_hash.txt');

  // Content hash of all audio inputs + timeline positions to skip redundant mastering
  const masterSignature = crypto
    .createHash('sha256')
    .update(
      JSON.stringify({
        bgmTrack: cloned.bgmTrack,
        totalDurationSec,
        shots: cloned.shots.map((s, idx) => ({
          id: s.shotId,
          startSec: shotTimings[idx].startSec,
          voiceStartSec: shotTimings[idx].voiceStartSec,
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
      `FFmpeg Cinema Master ตรงกับแคช (${totalDurationSec.toFixed(2)}s, -14 LUFS) — ใช้ไฟล์เดิมทันที`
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
      cachedMaster: true,
    };
  }

  // ==================== STEM 1: voice_master.wav ====================
  options.onProgress?.(
    'stems',
    `กำลังประกอบ 3 แทร็กภาพยนตร์ (voice_master + bgm_score + sfx_layer) ยาว ${totalDurationSec.toFixed(2)}s...`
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

  // ==================== STEM 2: bgm_score.wav ====================
  const bgmSourcePath = path.resolve(
    process.cwd(),
    'public',
    'assets',
    'bgm',
    `${cloned.bgmTrack || 'cinema_thriller'}.wav`
  );
  const fallbackBgm = path.resolve(
    process.cwd(),
    'public',
    'assets',
    'bgm',
    'suspense.wav'
  );
  const chosenBgm = fs.existsSync(bgmSourcePath) ? bgmSourcePath : fallbackBgm;
  const fadeOutStart = Math.max(0, Number((totalDurationSec - 1.2).toFixed(3)));

  if (fs.existsSync(chosenBgm)) {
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
        `aresample=48000,aformat=channel_layouts=stereo,afade=t=in:st=0:d=0.6,afade=t=out:st=${fadeOutStart}:d=1.2`,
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
    await execFileAsync(ffmpegPath, [
      '-y',
      '-f',
      'lavfi',
      '-i',
      `anullsrc=r=48000:cl=stereo:d=${totalDurationSec}`,
      '-c:a',
      'pcm_s16le',
      bgmScorePath,
    ]);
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
      sfxInputs.push({
        file: sfxFile,
        delayMs: Math.max(0, Math.round(shotTimings[i].startSec * 1000)),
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
    `FFmpeg Cinema Mastering: กำลังรัน Sidechain Ducking (กดเพลงอัตโนมัติ) + Loudnorm -14 LUFS...`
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
    cachedMaster: false,
  };
}
