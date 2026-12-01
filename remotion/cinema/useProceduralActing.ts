import { useAudioData, visualizeAudio, type AudioData } from '@remotion/media-utils';
import { Easing, interpolate, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
import type { EyeDartTarget, RigState } from '../../shared/cinema-schema';

export type MouthViseme = 'closed' | 'narrow_oo' | 'medium_eh' | 'wide_ah';

export interface ProceduralActingState {
  chestOffsetY: number;
  shoulderOffsetY: number;
  eyeOpenRatio: number;
  eyeDartX: number;
  eyeDartY: number;
  mouthShape: MouthViseme;
  speechEnergy: number;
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
  isSecondaryActor?: boolean;
}

const SILENCE_FALLBACK_SRC = staticFile('assets/sfx/silence.wav');

const EYE_TARGET_COORDS: Record<EyeDartTarget, { x: number; y: number }> = {
  camera: { x: 0, y: 0 },
  left: { x: -5.5, y: 0.4 },
  right: { x: 5.5, y: 0.4 },
  up_threat: { x: 0.8, y: -4.2 },
};

/**
 * Pure deterministic procedural acting & spectral Viseme calculator.
 * Safe to invoke inside multi-sample <CameraMotionBlur> without duplicating audio fetches!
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

  // 2. Organic automatic blinking every ~3.5s (4 frames smooth close/open)
  const blinkPeriod = Math.max(48, Math.round(fps * (params.isSecondaryActor ? 4.1 : 3.5)));
  const blinkCycle = Math.floor(frame + (params.isSecondaryActor ? 19 : 7)) % blinkPeriod;
  let eyeOpenRatio = 1.0;
  if (blinkCycle === 0 || blinkCycle === 3) {
    eyeOpenRatio = 0.42;
  } else if (blinkCycle === 1 || blinkCycle === 2) {
    eyeOpenRatio = 0.05;
  }
  if (rigState === 'shock_recoil' && frame < 10) {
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

  // 4. Spectral Viseme Analysis using @remotion/media-utils (respecting prePauseSec)
  let mouthShape: MouthViseme = 'closed';
  let speechEnergy = 0;

  if (hasAudio) {
    const localVoiceFrame = Math.floor(frame - voiceOffsetFrames);
    if (localVoiceFrame >= 0) {
      if (audioData) {
        const totalVoiceFrames = Math.ceil(audioData.durationInSeconds * fps);
        if (localVoiceFrame < totalVoiceFrames) {
          const spectrum = visualizeAudio({
            fps,
            frame: localVoiceFrame,
            audioData,
            numberOfSamples: 16,
          });
          const lowMidEnergy = ((spectrum[1] ?? 0) + (spectrum[2] ?? 0) + (spectrum[3] ?? 0)) / 3;
          const highEnergy = ((spectrum[6] ?? 0) + (spectrum[7] ?? 0)) / 2;
          speechEnergy = Math.min(1, lowMidEnergy * 2.4 + highEnergy * 0.8);

          if (lowMidEnergy > 0.32) {
            mouthShape = 'wide_ah';
          } else if (lowMidEnergy > 0.16 && highEnergy > 0.08) {
            mouthShape = 'medium_eh';
          } else if (lowMidEnergy > 0.06) {
            mouthShape = 'narrow_oo';
          }
        }
      } else if (params.voiceEnvelope && localVoiceFrame < params.voiceEnvelope.length) {
        const amp = params.voiceEnvelope[localVoiceFrame] ?? 0;
        speechEnergy = amp;
        if (amp > 0.65) mouthShape = 'wide_ah';
        else if (amp > 0.36) mouthShape = 'medium_eh';
        else if (amp > 0.14) mouthShape = 'narrow_oo';
      }
    }
  }

  // 5. Skeletal Rig Posture Physics by rigState
  const speechNod = speechEnergy * Math.sin(frame * 0.42) * 2.4;
  let headTiltDeg = Math.sin(frame * 0.045 + phaseOffset) * 1.4 + speechNod;
  let headOffsetY = chestOffsetY * 0.55;
  let bodyOffsetY = 0;
  let recoilScale = 1.0;
  let browIntensity = tension / 10;

  if (rigState === 'speaking_urgent') {
    headTiltDeg += Math.sin(frame * 0.16) * 2.1;
    bodyOffsetY = -4 - speechEnergy * 3.5;
    browIntensity = Math.min(1, 0.55 + tension * 0.05);
  } else if (rigState === 'shock_recoil') {
    const recoilImpulse = interpolate(frame, [0, 5, 18], [0, 1, 0.28], {
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
      easing: Easing.out(Easing.cubic),
    });
    headTiltDeg -= recoilImpulse * 7.5;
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
      : mouthShape === 'medium_eh'
        ? 3.0
        : mouthShape === 'narrow_oo'
          ? 1.5
          : 0;

  return {
    chestOffsetY,
    shoulderOffsetY,
    eyeOpenRatio,
    eyeDartX,
    eyeDartY,
    mouthShape,
    speechEnergy,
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
    mouthShape: rigState === 'speaking_urgent' ? 'medium_eh' : 'closed',
    speechEnergy: rigState === 'speaking_urgent' ? 0.55 : 0,
    headTiltDeg: rigState === 'shock_recoil' ? -4 : rigState === 'looking_down' ? 4 : -1.5,
    headOffsetY: rigState === 'looking_down' ? 8 : 0,
    bodyOffsetY: 0,
    recoilScale: 1,
    browIntensity: rigState === 'shock_recoil' ? -0.75 : Math.min(1, 0.35 + tension * 0.06),
    jawDropPx: rigState === 'speaking_urgent' ? 2.5 : 0,
  };
}
