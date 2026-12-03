import { useAudioData, visualizeAudio, type AudioData } from '@remotion/media-utils';
import { Easing, interpolate, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
import type { EyeDartTarget, RigState } from '../../shared/cinema-schema';
import type { CaptionChunk } from '../../shared/schema';

export type MouthViseme =
  | 'closed'
  | 'slight_mm'
  | 'narrow_oo'
  | 'medium_eh'
  | 'smile_ee'
  | 'wide_ah';

export interface ProceduralActingState {
  chestOffsetY: number;
  shoulderOffsetY: number;
  eyeOpenRatio: number;
  eyeDartX: number;
  eyeDartY: number;
  mouthShape: MouthViseme;
  /** Smooth 0..1 continuous openness for subtle chin/head micro-follow-through */
  mouthOpenness: number;
  speechEnergy: number;
  /** 0..1 spike strictly when a new spoken phrase/syllable starts (for natural anime head-nod & gesture accents!) */
  speechOnset: number;
  headTiltDeg: number;
  headOffsetY: number;
  bodyOffsetY: number;
  recoilScale: number;
  browIntensity: number; // -1 (sad/worried) to +1 (intense/angry)
  jawDropPx: number;
}

export interface ProceduralActingOptions {
  eyeDartTarget?: EyeDartTarget;
  rigState?: RigState;
  prePauseSec?: number;
  /** Signed audio start offset relative to shot frame 0: positive = pause, NEGATIVE = J-Cut lead before visual cut! */
  voiceOffsetSec?: number;
  voiceEnvelope?: number[];
  captions?: CaptionChunk[];
  isSecondaryActor?: boolean;
}

const SILENCE_FALLBACK_SRC = staticFile('assets/sfx/silence.wav');

const EYE_TARGET_COORDS: Record<EyeDartTarget, { x: number; y: number }> = {
  camera: { x: 0, y: 0 },
  left: { x: -5.5, y: 0.4 },
  right: { x: 5.5, y: 0.4 },
  up_threat: { x: 0.8, y: -4.2 },
};

type PhoneticHint = 'none' | 'bilabial' | 'narrow_oo' | 'smile_ee' | 'wide_ah' | 'medium_eh';

/**
 * Inspects the currently spoken Thai/English word at `currentSec` to provide authentic
 * vowel-shape guidance (rounded อ/โ/ุ/ู -> oo, open า/ั/แ/ไ/ำ -> ah, front ิ/ี/เ -> ee/eh,
 * bilabial onset ม/พ/ป/บ -> slight_mm).
 */
function classifyThaiPhoneticHint(
  captions: CaptionChunk[] | undefined,
  currentSec: number
): PhoneticHint {
  if (!captions || captions.length === 0) return 'none';

  for (let ci = 0; ci < captions.length; ci++) {
    const chunk = captions[ci];
    if (currentSec < chunk.startSec - 0.04 || currentSec > chunk.endSec + 0.04) continue;
    const words = chunk.words;
    if (!words || words.length === 0) continue;

    for (let wi = 0; wi < words.length; wi++) {
      const w = words[wi];
      if (currentSec < w.startSec - 0.02 || currentSec > w.endSec + 0.02) continue;
      const text = w.text.replace(/[.,!?…\s"'()]/g, '');
      if (!text) return 'none';

      const dur = Math.max(0.06, w.endSec - w.startSec);
      const localP = Math.max(0, Math.min(0.999, (currentSec - w.startSec) / dur));

      // Bilabial initial closure right at word attack
      if (localP < 0.16 && /^[มพปบผฝฟmMbBpP]/.test(text)) {
        return 'bilabial';
      }

      // Slice active syllable window around localP (3-4 chars) so multi-syllable Thai words articulate!
      const centerIdx = Math.floor(localP * text.length);
      const winStart = Math.max(0, centerIdx - 1);
      const winEnd = Math.min(text.length, centerIdx + 3);
      const slice = text.slice(winStart, winEnd);
      const probe = slice.length >= 2 ? slice : text;

      // Priority vowel signatures in Thai & English
      if (/[ุูโoOuUwW]/.test(probe) || (probe.includes('อ') && !/[าัแเิี]/.test(probe))) {
        return 'narrow_oo';
      }
      if (/[าัแไใำaA]/.test(probe)) {
        return 'wide_ah';
      }
      if (/[ิีึืเiIeE]/.test(probe)) {
        return 'smile_ee';
      }
      if (/[ะ็]/.test(probe)) {
        return 'medium_eh';
      }
      return 'medium_eh';
    }
  }
  return 'none';
}

/**
 * Pure deterministic procedural acting & Studio-Grade Spectral + Phonetic Thai Viseme engine.
 * Fixes 16-bin FFT fundamental loss by using 64-bin F0/F1/F2 formant analysis + PCM voiceEnvelope + Thai word phonetics!
 */
export function computeProceduralActing(params: {
  frame: number;
  fps: number;
  audioData: AudioData | null;
  hasAudio: boolean;
  tensionLevel: number;
  eyeDartTarget?: EyeDartTarget;
  rigState?: RigState;
  prePauseSec?: number;
  voiceOffsetSec?: number;
  voiceEnvelope?: number[];
  captions?: CaptionChunk[];
  isSecondaryActor?: boolean;
}): ProceduralActingState {
  const frame = Math.max(0, params.frame);
  const { fps, audioData, hasAudio } = params;
  const tension = Math.max(0, Math.min(10, params.tensionLevel));
  // Supports BOTH positive pre-pause AND negative J-Cut lead (voice started before frame 0!)
  const voiceOffsetSec = params.voiceOffsetSec ?? params.prePauseSec ?? 0.4;
  const voiceOffsetFrames = Math.round(voiceOffsetSec * fps);
  const rigState: RigState = params.rigState ?? 'idle_tense';
  const eyeDartTarget: EyeDartTarget = params.eyeDartTarget ?? 'camera';

  // 1. Tension-scaled breathing kinematics (higher tension -> faster, deeper chest lift)
  const breathSpeed = 0.08 + tension * 0.015;
  const phaseOffset = params.isSecondaryActor ? 1.9 : 0;
  const breathWave = Math.sin(frame * breathSpeed + phaseOffset);
  const chestOffsetY = breathWave * (1.5 + tension * 0.22);
  const shoulderOffsetY =
    Math.sin(frame * breathSpeed + phaseOffset - 0.35) * (0.9 + tension * 0.14);

  // 2. Crisp Studio-Anime Blinking every ~3.4s (~166ms snap shut -> hold -> snap open, zero sleepy lingering!)
  const blinkPeriod = Math.max(64, Math.round(fps * (params.isSecondaryActor ? 4.1 : 3.4)));
  const blinkOffset = params.isSecondaryActor ? 28 : 18;
  const blinkCycle = Math.floor(frame + blinkOffset) % blinkPeriod;
  let eyeOpenRatio = 1.0;
  if (blinkCycle === 0 || blinkCycle === 1) {
    eyeOpenRatio = 0.04;
  } else if (blinkCycle === 2 || blinkCycle === 3) {
    eyeOpenRatio = 0.02;
  } else if (blinkCycle === 4) {
    eyeOpenRatio = 0.58;
  }
  if (rigState === 'shock_recoil' && frame < 14) {
    eyeOpenRatio = 1.15;
  }

  // 3. Eye-dart saccade kinematics
  const targetCoords = EYE_TARGET_COORDS[eyeDartTarget];
  const dartProgress = interpolate(frame, [2, 8], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: Easing.out(Easing.cubic),
  });
  const microSaccadeX = Math.sin(frame * 0.11 + phaseOffset) * (0.35 + tension * 0.05);
  const microSaccadeY = Math.cos(frame * 0.09 + phaseOffset) * 0.25;
  const eyeDartX = targetCoords.x * dartProgress + microSaccadeX;
  const eyeDartY = targetCoords.y * dartProgress + microSaccadeY;

  // 4. Studio-Grade 64-Bin Formant + PCM Envelope + Thai Phonetic Viseme Analysis
  let mouthShape: MouthViseme = 'closed';
  let mouthOpenness = 0;
  let speechEnergy = 0;
  let prevSpeechEnergy = 0;

  const sampleVoiceWindow = (vf: number): { energy: number; f0f1: number; f2: number; env: number | null } => {
    if (!hasAudio || vf < 0) return { energy: 0, f0f1: 0, f2: 0, env: null };

    // Pre-computed noise-gated 16kHz PCM RMS envelope (0..1)
    let envVal: number | null = null;
    if (params.voiceEnvelope && params.voiceEnvelope.length > 0) {
      if (vf < params.voiceEnvelope.length) {
        const e0 = params.voiceEnvelope[vf] ?? 0;
        const e1 = vf + 1 < params.voiceEnvelope.length ? (params.voiceEnvelope[vf + 1] ?? e0) : e0;
        envVal = 0.55 * e0 + 0.45 * e1;
      } else {
        envVal = 0;
      }
    }

    let f0f1 = 0;
    let f2 = 0;
    let fftEnergy = 0;

    if (audioData) {
      const totalVoiceFrames = Math.ceil(audioData.durationInSeconds * fps);
      if (vf < totalVoiceFrames) {
        // 64-bin FFT (344Hz/bin @ 44.1kHz): captures real F0+F1 (0..1033Hz) & F2 (1033..2756Hz)!
        const sA = visualizeAudio({ fps, frame: vf, audioData, numberOfSamples: 64 });
        const sB =
          vf + 1 < totalVoiceFrames
            ? visualizeAudio({ fps, frame: vf + 1, audioData, numberOfSamples: 64 })
            : sA;

        const bin = (idx: number) => 0.55 * (sA[idx] ?? 0) + 0.45 * (sB[idx] ?? 0);
        // F0 + F1 vowel openness (bins 0..2: 0 - 1033 Hz)
        f0f1 = (bin(0) * 0.75 + bin(1) * 1.25 + bin(2) * 1.1) / 3.1;
        // F2 vowel spread / frontness (bins 3..7: 1033 - 2756 Hz)
        f2 = (bin(3) + bin(4) + bin(5) + bin(6) + bin(7)) / 5;
        // Fricative / consonant presence (bins 8..13: 2756 - 4820 Hz)
        const fric = (bin(8) + bin(9) + bin(10) + bin(11) + bin(12) + bin(13)) / 6;

        fftEnergy = Math.min(1, f0f1 * 2.6 + f2 * 2.1 + fric * 0.9);
      }
    }

    // Fuse PCM envelope (rock-solid silence gating!) with spectral formant energy
    const energy =
      envVal !== null
        ? envVal <= 0.04
          ? 0
          : Math.min(1, envVal * 0.78 + fftEnergy * 0.28)
        : fftEnergy;

    return { energy, f0f1, f2, env: envVal };
  };

  if (hasAudio) {
    const localVoiceFrame = Math.floor(frame - voiceOffsetFrames);
    const cur = sampleVoiceWindow(localVoiceFrame);
    const prev = sampleVoiceWindow(localVoiceFrame - 4);
    speechEnergy = cur.energy;
    prevSpeechEnergy = prev.energy;

    // Slight +35ms visual anticipation (standard cinema lip-sync perceptual lead)
    const currentSec = frame / fps + 0.035;
    const phoneticHint = classifyThaiPhoneticHint(params.captions, currentSec);

    if (cur.energy < 0.085) {
      mouthShape = 'closed';
      mouthOpenness = 0;
    } else if (cur.energy < 0.22 || (phoneticHint === 'bilabial' && cur.energy < 0.42)) {
      mouthShape = 'slight_mm';
      mouthOpenness = 0.22;
    } else {
      const f2Ratio = cur.f0f1 > 0.01 ? cur.f2 / cur.f0f1 : 0.6;

      if (cur.energy >= 0.62) {
        if (phoneticHint === 'narrow_oo' && f2Ratio < 0.78) {
          mouthShape = 'narrow_oo';
          mouthOpenness = 0.62;
        } else if (phoneticHint === 'smile_ee' && cur.energy < 0.78) {
          mouthShape = 'smile_ee';
          mouthOpenness = 0.7;
        } else {
          mouthShape = 'wide_ah';
          mouthOpenness = 0.95;
        }
      } else if (cur.energy >= 0.40) {
        if (phoneticHint === 'wide_ah') {
          mouthShape = 'wide_ah';
          mouthOpenness = 0.84;
        } else if (phoneticHint === 'narrow_oo' || (phoneticHint === 'none' && f2Ratio < 0.42)) {
          mouthShape = 'narrow_oo';
          mouthOpenness = 0.55;
        } else if (phoneticHint === 'smile_ee' || (phoneticHint === 'none' && f2Ratio > 0.75)) {
          mouthShape = 'smile_ee';
          mouthOpenness = 0.64;
        } else {
          mouthShape = 'medium_eh';
          mouthOpenness = 0.62;
        }
      } else {
        // Moderate conversational syllable (0.22 .. 0.40)
        if (phoneticHint === 'narrow_oo' || (phoneticHint === 'none' && f2Ratio < 0.40)) {
          mouthShape = 'narrow_oo';
          mouthOpenness = 0.42;
        } else if (phoneticHint === 'smile_ee') {
          mouthShape = 'smile_ee';
          mouthOpenness = 0.46;
        } else {
          mouthShape = 'medium_eh';
          mouthOpenness = 0.48;
        }
      }
    }
  }

  // Speech onset impulse: spikes strictly when a new word/phrase attacks after a dip!
  const speechOnset = Math.max(0, Math.min(1, (speechEnergy - prevSpeechEnergy * 0.72) * 1.8));

  // 5. Skeletal Rig Posture Physics by rigState
  const speechNod = speechEnergy * Math.sin(frame * 0.42) * 2.2;
  let headTiltDeg = Math.sin(frame * 0.045 + phaseOffset) * 1.4 + speechNod;
  let headOffsetY = chestOffsetY * 0.55;
  let bodyOffsetY = 0;
  let recoilScale = 1.0;
  let browIntensity = tension / 10;

  if (rigState === 'speaking_urgent') {
    headTiltDeg += Math.sin(frame * 0.16) * 2.0;
    bodyOffsetY = -4 - speechEnergy * 3.2;
    browIntensity = Math.min(1, 0.55 + tension * 0.05);
  } else if (rigState === 'shock_recoil') {
    const recoilImpulse = interpolate(frame, [0, 5, 18], [0, 1, 0.28], {
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
      easing: Easing.out(Easing.cubic),
    });
    headTiltDeg -= recoilImpulse * 7.2;
    headOffsetY -= recoilImpulse * 6;
    bodyOffsetY += recoilImpulse * 10;
    recoilScale = 1 - recoilImpulse * 0.04;
    browIntensity = -0.85;
  } else if (rigState === 'looking_down') {
    headTiltDeg += 4.5;
    headOffsetY += 10;
    bodyOffsetY += 5;
    browIntensity = -0.45;
  } else {
    headTiltDeg += Math.sin(frame * 0.06 + phaseOffset) * (0.9 + tension * 0.12);
    browIntensity = Math.min(1, 0.25 + tension * 0.07);
  }

  const jawDropPx =
    mouthShape === 'wide_ah'
      ? 5.5
      : mouthShape === 'medium_eh' || mouthShape === 'smile_ee'
        ? 3.2
        : mouthShape === 'narrow_oo'
          ? 2.2
          : mouthShape === 'slight_mm'
            ? 1.0
            : 0;

  return {
    chestOffsetY,
    shoulderOffsetY,
    eyeOpenRatio,
    eyeDartX,
    eyeDartY,
    mouthShape,
    mouthOpenness,
    speechEnergy,
    speechOnset,
    headTiltDeg,
    headOffsetY,
    bodyOffsetY,
    recoilScale,
    browIntensity,
    jawDropPx,
  };
}

/**
 * Engine 2 — Procedural Acting Hook (convenience wrapper over `useAudioData` + `computeProceduralActing`)
 */
export const useProceduralActing = (
  audioSrc: string | undefined,
  tensionLevel: number,
  options: ProceduralActingOptions = {}
): ProceduralActingState => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const hasAudio = Boolean(audioSrc && audioSrc.trim().length > 0 && !options.isSecondaryActor);
  const resolvedSrc = hasAudio ? audioSrc! : SILENCE_FALLBACK_SRC;
  const audioData = useAudioData(resolvedSrc);

  return computeProceduralActing({
    frame,
    fps,
    audioData,
    hasAudio,
    tensionLevel,
    ...options,
  });
};

/**
 * Deterministic hero pose for <Still> Cinema Thumbnails (no audio fetch required).
 */
export function getStaticActingPose(
  rigState: RigState = 'idle_tense',
  eyeDartTarget: EyeDartTarget = 'camera',
  tension = 7
): ProceduralActingState {
  const coords = EYE_TARGET_COORDS[eyeDartTarget];
  return {
    chestOffsetY: 0,
    shoulderOffsetY: 0,
    eyeOpenRatio: rigState === 'shock_recoil' ? 1.12 : 1.0,
    eyeDartX: coords.x,
    eyeDartY: coords.y,
    mouthShape: 'closed',
    mouthOpenness: 0,
    speechEnergy: 0,
    speechOnset: 0,
    headTiltDeg: rigState === 'shock_recoil' ? -4 : rigState === 'looking_down' ? 4 : -1.5,
    headOffsetY: rigState === 'looking_down' ? 8 : 0,
    bodyOffsetY: 0,
    recoilScale: 1,
    browIntensity: rigState === 'shock_recoil' ? -0.75 : Math.min(1, 0.35 + tension * 0.06),
    jawDropPx: 0,
  };
}
