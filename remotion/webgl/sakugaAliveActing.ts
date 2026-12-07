import type {
  CinemaOverlayEffect,
  CinemaShot,
  CinemaVisualBeat,
  EyeDartTarget,
  RigState,
  VoiceEmotionTag,
} from '../../shared/cinema-schema';

/**
 * SakugaForge v17.0 : SakugaAlive™ Deterministic Facial & Living Body Acting Brain
 * -------------------------------------------------------------------------------
 * Converts frame-exact vocal waveform (`voiceEnvelope`), vocal prosody (`prosodyTrack`),
 * dialogue emotion (`voiceEmotionTag`), gaze direction (`eyeDartTarget`), and environment
 * weather (`fxOverlay`) into smooth, natural 24fps/12fps GPU acting parameters for up to
 * 2 detected faces simultaneously inside any painted 2D/2.5D anime cinema plate.
 */

export interface AliveEyeRig {
  cx: number;
  cy: number;
  rx: number;
  ry: number;
  tiltRad: number;
  irisCx: number;
  irisCy: number;
  irisR: number;
  upperLidRgb: [number, number, number];
  lashRgb: [number, number, number];
}

export interface AliveMouthRig {
  cx: number;
  cy: number;
  rx: number;
  ry: number;
  tiltRad: number;
  lipRgb: [number, number, number];
  skinRgb: [number, number, number];
  cavityRgb: [number, number, number];
  teethRgb: [number, number, number];
}

export interface AliveHeadRig {
  cx: number;
  cy: number;
  rx: number;
  ry: number;
  chinY: number;
  neckY: number;
}

export interface AliveFaceRig {
  score: number;
  head: AliveHeadRig;
  leftEye: AliveEyeRig;
  rightEye: AliveEyeRig;
  mouth: AliveMouthRig;
  brows: {
    leftCx: number;
    leftCy: number;
    rightCx: number;
    rightCy: number;
  };
}

export interface AliveRigFile {
  version: string;
  plate: string;
  plateSha256: string;
  width: number;
  height: number;
  faceCount: number;
  faces: AliveFaceRig[];
}

export interface FaceActingFrame {
  /** Jaw & lip parting [0..1] (0 = sealed, 1 = wide expressive vowel) */
  mouthOpen: number;
  /** Horizontal mouth corner shape [-0.35..0.45] (- = pursed O/U, + = wide E/A) */
  mouthWide: number;
  /** Upper eyelid closure [0..1] (0 = open, 1 = fully blinked shut) */
  blink: number;
  /** Eyebrow emotional vertical offset [-1..1] (- = furrowed tense, + = raised shock) */
  browLift: number;
  /** Iris gaze shift [-1..1, -1..1] inside eye socket */
  gazeX: number;
  gazeY: number;
  /** Soft head pivot vertical nod (normalized UV units, positive = nod down) */
  headNodY: number;
  /** Soft head pivot tilt (radians) */
  headTiltRad: number;
  /** Organic chest/shoulder breathing wave [-1..1] */
  breath: number;
  /** Environmental storm hair/coat edge wind sway [0..1] */
  windAmp: number;
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp((x - edge0) / Math.max(1e-5, edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

/**
 * Deterministic human-like irregular blink cycle (2f rapid close -> 1f apex -> 3f soft open).
 * Each face uses an independent prime phase offset so two characters NEVER blink in robotic unison!
 */
function evaluateBlink(frame: number, localFrame: number, fps: number, faceIndex: number, tension: number): number {
  const sec = frame / Math.max(12, fps);
  // Higher tension slightly lengthens focused stare intervals; lower tension blinks ~every 3.4s
  const basePeriod = faceIndex === 0 ? (tension >= 8.5 ? 3.9 : 3.2) : 3.7;
  const phaseOffset = faceIndex === 0 ? 0.85 : 2.15;
  const t = sec + phaseOffset;
  const cycleIdx = Math.floor(t / basePeriod);
  // Deterministic subtle jitter per cycle so blinks feel alive, not metronomic
  const jitter = ((Math.sin(cycleIdx * 12.9898 + faceIndex * 78.233) * 0.5 + 0.5) - 0.5) * 0.65;
  const inCycleSec = t - cycleIdx * basePeriod;
  const triggerSec = basePeriod * 0.52 + jitter;
  const dtFrames = (inCycleSec - triggerSec) * fps;

  // 2 frames fast close, 1 frame held shut, 3.5 frames organic lift
  let blink = 0;
  if (dtFrames >= -2.2 && dtFrames < 0) {
    blink = smoothstep(-2.2, 0, dtFrames);
  } else if (dtFrames >= 0 && dtFrames <= 1.1) {
    blink = 1.0;
  } else if (dtFrames > 1.1 && dtFrames <= 4.6) {
    blink = 1.0 - smoothstep(1.1, 4.6, dtFrames);
  }

  // Subtle natural beat-entry blink on listener/reaction cuts around frame 11 for immediate life!
  if (faceIndex === 0 && localFrame >= 9 && localFrame <= 15 && tension < 9.2) {
    const dtBeat = localFrame - 11.2;
    let b2 = 0;
    if (dtBeat >= -2.0 && dtBeat < 0) b2 = smoothstep(-2.0, 0, dtBeat);
    else if (dtBeat >= 0 && dtBeat <= 0.9) b2 = 1.0;
    else if (dtBeat > 0.9 && dtBeat <= 3.8) b2 = 1.0 - smoothstep(0.9, 3.8, dtBeat);
    blink = Math.max(blink, b2);
  }

  return clamp(blink, 0, 1);
}

/**
 * Sample vocal amplitude strictly aligned to shot-local frame (respecting prePauseSec, J-Cut, L-Cut & Hard Silence Drop!).
 */
function sampleAlignedVoice(
  shot: CinemaShot,
  frame: number,
  fps: number
): { amp: number; prevAmp: number; nextAmp: number; excitement: number; onset: number } {
  const env = shot.voiceEnvelope;
  if (!env || env.length === 0) {
    return { amp: 0, prevAmp: 0, nextAmp: 0, excitement: 0, onset: 0 };
  }

  const voiceOffsetSec = shot.voiceOffsetSec ?? shot.performance.prePauseSec ?? 0.35;
  const audioFrame = Math.round(frame - voiceOffsetSec * fps);

  const readEnv = (idx: number) => (idx >= 0 && idx < env.length ? env[idx] : 0);
  const amp = readEnv(audioFrame);
  const prevAmp = readEnv(audioFrame - 1);
  const nextAmp = readEnv(audioFrame + 1);

  let excitement = 0.35;
  let onset = 0;
  const pt = shot.prosodyTrack;
  if (pt && pt.energy.length > 0) {
    const prePause = shot.performance.prePauseSec ?? 0.35;
    const prosodyFrame = Math.round(frame - (voiceOffsetSec - prePause) * fps);
    if (prosodyFrame >= 0 && prosodyFrame < pt.excitement.length) {
      excitement = pt.excitement[prosodyFrame] ?? 0.35;
      onset = pt.onset[prosodyFrame] ?? 0;
    }
  }

  return { amp, prevAmp, nextAmp, excitement, onset };
}

function resolveGazeTarget(target: EyeDartTarget | undefined, frame: number, faceIndex: number): [number, number] {
  // Subtle organic micro-saccade drift (keeps anime eyes sparkling & alive, never glass-eyed!)
  const saccadeStep = Math.floor((frame + faceIndex * 19) / 28);
  const microX = Math.sin(saccadeStep * 2.37 + faceIndex * 1.9) * 0.18;
  const microY = Math.cos(saccadeStep * 1.81 + faceIndex * 2.4) * 0.12;

  let baseX = 0;
  let baseY = 0;
  switch (target) {
    case 'left':
      baseX = -0.46;
      baseY = 0.04;
      break;
    case 'right':
      baseX = 0.46;
      baseY = 0.04;
      break;
    case 'up_threat':
      baseX = faceIndex === 0 ? 0.14 : -0.18;
      baseY = -0.44;
      break;
    case 'camera':
    default:
      baseX = 0;
      baseY = 0;
      break;
  }

  // Smoothly ease into target over first 14 frames of a cut
  return [clamp(baseX + microX, -0.75, 0.75), clamp(baseY + microY, -0.65, 0.65)];
}

function resolveEmotionBrow(
  emotion: VoiceEmotionTag | undefined,
  rigState: RigState | undefined,
  speechAmp: number,
  onset: number
): number {
  let base = 0;
  if (rigState === 'shock_recoil') base = 0.65;
  else if (rigState === 'speaking_urgent') base = -0.25;
  else if (rigState === 'looking_down') base = -0.35;

  switch (emotion) {
    case 'whisper':
      base += 0.25;
      break;
    case 'panicked':
      base += 0.55;
      break;
    case 'shouting':
      base -= 0.55;
      break;
    case 'tense':
    case 'sarcastic':
      base -= 0.35;
      break;
    case 'deadpan':
      base -= 0.15;
      break;
    case 'calm':
    default:
      break;
  }

  // Expressive brow lift on vocal emphasis peaks!
  const prosodyLift = speechAmp > 0.22 ? onset * 0.42 + (speechAmp - 0.22) * 0.25 : 0;
  return clamp(base + prosodyLift, -0.85, 0.85);
}

function resolveStormWind(fx: CinemaOverlayEffect | undefined, tension: number): number {
  if (fx === 'lightning_storm' || fx === 'rain_heavy') return 0.85 + Math.min(0.25, tension * 0.02);
  if (fx === 'rain_mist' || fx === 'viper_strike_fx') return 0.55;
  if (fx === 'dust_motes' || fx === 'flashlight_beam') return 0.18;
  return 0.12;
}

/**
 * Evaluate complete acting pose for face `faceIndex` (0 = foreground primary, 1 = secondary actor)
 * on the exact current frame of `shot` and `beat`.
 */
export function evaluateFaceActing(params: {
  shot: CinemaShot;
  beat: CinemaVisualBeat;
  frame: number;
  localFrame: number;
  fps: number;
  faceIndex: 0 | 1;
  faceCount: number;
}): FaceActingFrame {
  const { shot, beat, frame, localFrame, fps, faceIndex, faceCount } = params;
  const gain = beat.aliveActingIntensity ?? 1.0;

  if (gain <= 0.01) {
    return {
      mouthOpen: 0,
      mouthWide: 0,
      blink: 0,
      browLift: 0,
      gazeX: 0,
      gazeY: 0,
      headNodY: 0,
      headTiltRad: 0,
      breath: 0,
      windAmp: 0,
    };
  }

  const hasDialogue = Boolean(shot.audio.dialogueTh && shot.audio.dialogueTh.trim().length > 0);
  // Default speaker is F0 unless beat explicitly assigns F1 (2-person shot) or -1 (silent listener!)
  const designatedSpeaker = beat.aliveSpeakerFaceIndex ?? 0;
  const isSpeaker =
    hasDialogue &&
    designatedSpeaker === faceIndex &&
    (faceIndex === 0 || faceCount >= 2);

  const voice = sampleAlignedVoice(shot, frame, fps);
  // 3-tap temporal envelope smoothing prevents single-frame mouth jitter while keeping syllable snaps crisp
  const smoothAmp = 0.22 * voice.prevAmp + 0.56 * voice.amp + 0.22 * voice.nextAmp;

  // Noise floor gate: strictly 0 during silence/pauses so lips seal cleanly!
  const emotion = shot.audio.voiceEmotionTag;
  const emotionGain =
    emotion === 'shouting' || emotion === 'panicked'
      ? 1.10
      : emotion === 'whisper'
        ? 0.56
        : emotion === 'deadpan'
          ? 0.72
          : 0.92;

  let mouthOpen = 0;
  let mouthWide = 0;
  if (isSpeaker && smoothAmp > 0.065) {
    // Non-linear perceptual speech opening curve (clear syllable articulation even on medium shots!)
    const norm = clamp((smoothAmp - 0.065) / 0.62, 0, 1);
    const shaped = Math.pow(norm, 0.78) * emotionGain * gain;
    // Authentic anime syllable micro-articulation modulated by vocal onset & harmonic syllable phase
    const syllableRipple = 0.86 + 0.14 * Math.sin(frame * 1.18 + voice.excitement * 4.2);
    mouthOpen = clamp(shaped * syllableRipple, 0, 1.0);

    // Vowel corner width: high spectral brightness -> wide "E/A" (+), warm low pitch -> rounded "O/U" (-)
    const vowelWave = Math.sin(frame * 0.64 + voice.excitement * 5.0) * 0.16;
    mouthWide = clamp((voice.excitement - 0.42) * 0.95 + vowelWave, -0.35, 0.45) * mouthOpen;
  }

  const blink = evaluateBlink(frame, localFrame, fps, faceIndex, shot.emotionalTension) * Math.min(1, gain);

  const [targetGx, targetGy] = resolveGazeTarget(shot.performance.eyeDartTarget, frame, faceIndex);
  // Smooth ease into beat gaze target so eyes dart crisply over ~8 frames instead of teleporting
  const gazeEase = smoothstep(0, 10, localFrame);
  const gazeX = targetGx * (0.45 + 0.55 * gazeEase) * gain;
  const gazeY = targetGy * (0.45 + 0.55 * gazeEase) * gain;

  const browLift =
    resolveEmotionBrow(
      emotion,
      shot.performance.rigState,
      isSpeaker ? smoothAmp : 0,
      isSpeaker ? voice.onset : 0
    ) * gain;

  // Natural breathing rhythm (~3.6s inhale/exhale cycle, slower during silent suspense)
  const breathFreq = shot.emotionalTension >= 8.5 ? 0.095 : 0.068;
  const breath = Math.sin(frame * breathFreq + faceIndex * 1.8) * Math.min(1, gain);

  // Subtle prosody head nod & expressive tilt synced to speech emphasis peaks (never robotic bobbing!)
  const speechNod = isSpeaker
    ? clamp(smoothAmp * 0.0028 + voice.onset * 0.0036, 0, 0.0065)
    : 0;
  const headNodY = (breath * 0.0014 + speechNod) * gain;

  const tiltWave = Math.sin(frame * 0.052 + faceIndex * 2.1) * 0.014;
  const emphasisTilt = isSpeaker ? Math.sin(frame * 0.21) * smoothAmp * 0.018 : 0;
  const headTiltRad = clamp((tiltWave + emphasisTilt) * gain, -0.042, 0.042);

  const windAmp = resolveStormWind(beat.fxOverlay, shot.emotionalTension) * Math.min(1.1, gain);

  return {
    mouthOpen,
    mouthWide,
    blink,
    browLift,
    gazeX,
    gazeY,
    headNodY,
    headTiltRad,
    breath,
    windAmp,
  };
}
