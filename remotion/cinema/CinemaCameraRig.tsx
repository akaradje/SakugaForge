import React from 'react';
import { CameraMotionBlur } from '@remotion/motion-blur';
import { useAudioData, type AudioData } from '@remotion/media-utils';
import {
  AbsoluteFill,
  Easing,
  interpolate,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import {
  getEffectiveMotionBlurSamples,
  type CinemaActor as CinemaActorDef,
  type CinemaShot,
} from '../../shared/cinema-schema';
import { COLOR_GRADE_PALETTES } from './CinemaLighting';
import {
  CinemaPlane0Sky,
  CinemaPlane1Midground,
  CinemaPlane3Foreground,
} from './CinemaWorldPlanes';
import { CinemaActorStage as CinemaActor } from './RiveActorRenderer';
import { computeProceduralActing } from './useProceduralActing';

interface CinemaCameraRigProps {
  shot: CinemaShot;
  primaryActor: CinemaActorDef;
  secondaryActor?: CinemaActorDef;
}

const SILENCE_FALLBACK_SRC = staticFile('assets/sfx/silence.wav');

const DEFAULT_ACTOR: CinemaActorDef = {
  id: 'default',
  name: 'Agent',
  role: 'protagonist',
  archetype: 'cyber_agent',
  voiceProfile: 'young_male_tech',
  primaryColor: '#0F172A',
  accentColor: '#06B6D4',
  hairColor: '#0B1120',
  skinTone: '#F4C9A8',
};

/**
 * Pure deterministic 4-plane 2.5D viewport rendered inside or outside <CameraMotionBlur>.
 * Because `audioData` is hoisted outside <CameraMotionBlur>, multi-sample motion blur
 * NEVER duplicates audio fetches and stays blazingly fast!
 */
const CinemaViewportPlanes: React.FC<{
  shot: CinemaShot;
  primaryActor: CinemaActorDef;
  secondaryActor?: CinemaActorDef;
  audioData: AudioData | null;
  hasAudio: boolean;
}> = ({ shot, primaryActor, secondaryActor, audioData, hasAudio }) => {
  const frame = useCurrentFrame();
  const { fps, width, height, durationInFrames } = useVideoConfig();
  const isVertical = height > width;

  const palette = COLOR_GRADE_PALETTES[shot.lighting.colorGradePreset];
  const tension = shot.emotionalTension;
  const dur = Math.max(12, durationInFrames);
  const progress = Math.min(1, Math.max(0, frame) / dur);

  // Pure frame-deterministic spectral acting (safe for sub-frame MotionBlur evaluation!)
  const primaryActing = computeProceduralActing({
    frame,
    fps,
    audioData: hasAudio ? audioData : null,
    hasAudio,
    tensionLevel: tension,
    eyeDartTarget: shot.performance.eyeDartTarget,
    rigState: shot.performance.rigState,
    prePauseSec: shot.performance.prePauseSec,
    voiceOffsetSec: shot.voiceOffsetSec ?? shot.performance.prePauseSec,
    voiceEnvelope: shot.voiceEnvelope,
    isSecondaryActor: false,
  });

  const secondaryActing = computeProceduralActing({
    frame,
    fps,
    audioData: null,
    hasAudio: false,
    tensionLevel: Math.max(2, tension - 1),
    eyeDartTarget: shot.performance.eyeDartTarget === 'left' ? 'right' : 'left',
    rigState: 'idle_tense',
    prePauseSec: 0,
    isSecondaryActor: true,
  });

  // ==================== 1. CAMERA MOVE KINEMATICS ====================
  let camX = 0;
  let camY = 0;
  let camScale = 1.0;

  if (shot.framing.cameraMove === 'slow_push_in') {
    const ease = Easing.inOut(Easing.cubic)(progress);
    camScale = interpolate(ease, [0, 1], [1.0, 1.14 + tension * 0.008]);
    camY = interpolate(ease, [0, 1], [0, -18]);
  } else if (shot.framing.cameraMove === 'pull_back_reveal') {
    const ease = Easing.out(Easing.cubic)(progress);
    camScale = interpolate(ease, [0, 1], [1.18 + tension * 0.006, 1.0]);
    camY = interpolate(ease, [0, 1], [-16, 4]);
  } else if (shot.framing.cameraMove === 'whip_pan') {
    // Explosive high-velocity horizontal cinema whip pan snap (frames 0..11)
    const whipEase = interpolate(frame, [0, 11], [0, 1], {
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
      easing: Easing.out(Easing.exp),
    });
    camX = interpolate(whipEase, [0, 1], [isVertical ? 380 : 560, 0]);
    camScale = interpolate(whipEase, [0, 1], [1.16, 1.04]);
  } else {
    // static_hold — subtle cinema lens breathing
    camScale = interpolate(progress, [0, 1], [1.0, 1.022]);
  }

  // Dutch angle smooth ease-in + Tension-scaled organic handheld micro-shake
  const dutchEase = interpolate(frame, [0, 14], [0.45, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: Easing.out(Easing.quad),
  });
  const shakeAmp = tension >= 4 ? ((tension - 3.5) / 6.5) * 6.5 : 0.4;
  const shakeX =
    (Math.sin(frame * 0.73) * 0.6 + Math.sin(frame * 1.91) * 0.4) * shakeAmp;
  const shakeY =
    (Math.cos(frame * 0.61) * 0.6 + Math.sin(frame * 1.47) * 0.4) * shakeAmp;
  const shakeRot = Math.sin(frame * 0.88) * (shakeAmp * 0.08);
  const totalRotDeg = shot.framing.dutchAngleDeg * dutchEase + shakeRot;

  const planeTransform = (depthFactor: number) => {
    const tx = (camX + shakeX) * depthFactor;
    const ty = (camY + shakeY) * depthFactor;
    const sc = 1 + (camScale - 1) * depthFactor + 0.08;
    return `translate3d(${tx.toFixed(2)}px, ${ty.toFixed(2)}px, 0) scale(${sc.toFixed(4)}) rotate(${(totalRotDeg * Math.min(1, 0.4 + depthFactor * 0.6)).toFixed(2)}deg)`;
  };

  // ==================== 2. DUAL-ASPECT ACTOR STAGE (PLANE 2) ====================
  const renderStage = () => {
    const second = secondaryActor || DEFAULT_ACTOR;

    if (isVertical) {
      const layout = shot.framing.layout9x16;

      if (layout === 'split_duel') {
        return (
          <AbsoluteFill>
            <div
              style={{
                position: 'absolute',
                top: 0,
                left: 0,
                right: 0,
                height: '52%',
                overflow: 'hidden',
                clipPath: 'polygon(0 0, 100% 0, 100% 89%, 0 100%)',
              }}
            >
              <div
                style={{
                  position: 'absolute',
                  left: '50%',
                  top: 230,
                  transform: 'translateX(-50%)',
                }}
              >
                <CinemaActor
                  actor={primaryActor}
                  acting={primaryActing}
                  rigState={shot.performance.rigState}
                  rimLightColor={palette.rimLight}
                  rimLightIntensity={shot.lighting.rimLightIntensity}
                  scale={1.85}
                />
              </div>
            </div>

            <div
              style={{
                position: 'absolute',
                bottom: 0,
                left: 0,
                right: 0,
                height: '53%',
                overflow: 'hidden',
                clipPath: 'polygon(0 11%, 100% 0, 100% 100%, 0 100%)',
                backgroundColor: 'rgba(3, 8, 18, 0.48)',
              }}
            >
              <div
                style={{
                  position: 'absolute',
                  left: '50%',
                  top: 155,
                  transform: 'translateX(-50%)',
                }}
              >
                <CinemaActor
                  actor={second}
                  acting={secondaryActing}
                  rigState="idle_tense"
                  rimLightColor={palette.accentGlow}
                  rimLightIntensity={Math.min(1, shot.lighting.rimLightIntensity + 0.15)}
                  flip
                  scale={1.82}
                />
              </div>
            </div>

            <svg
              width={width}
              height={height}
              style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}
            >
              <line
                x1={-20}
                y1={height * 0.52}
                x2={width + 20}
                y2={height * 0.465}
                stroke="#030712"
                strokeWidth={18}
              />
              <line
                x1={-20}
                y1={height * 0.52}
                x2={width + 20}
                y2={height * 0.465}
                stroke={palette.rimLight}
                strokeWidth={5}
                style={{ filter: `drop-shadow(0 0 14px ${palette.rimLight})` }}
              />
            </svg>
          </AbsoluteFill>
        );
      }

      if (layout === 'extreme_closeup') {
        return (
          <AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center' }}>
            <div style={{ transform: 'translateY(170px)' }}>
              <CinemaActor
                actor={primaryActor}
                acting={primaryActing}
                rigState={shot.performance.rigState}
                rimLightColor={palette.rimLight}
                rimLightIntensity={shot.lighting.rimLightIntensity}
                scale={2.65}
              />
            </div>
          </AbsoluteFill>
        );
      }

      return (
        <AbsoluteFill style={{ alignItems: 'center', justifyContent: 'flex-end' }}>
          <div style={{ transform: 'translateY(115px)' }}>
            <CinemaActor
              actor={primaryActor}
              acting={primaryActing}
              rigState={shot.performance.rigState}
              rimLightColor={palette.rimLight}
              rimLightIntensity={shot.lighting.rimLightIntensity}
              scale={2.48}
            />
          </div>
        </AbsoluteFill>
      );
    }

    // 16:9 Cinema Widescreen Framing
    const layout16 = shot.framing.layout16x9;

    if (layout16 === 'over_the_shoulder') {
      return (
        <AbsoluteFill>
          <div style={{ position: 'absolute', right: '14%', top: 130 }}>
            <CinemaActor
              actor={primaryActor}
              acting={primaryActing}
              rigState={shot.performance.rigState}
              rimLightColor={palette.rimLight}
              rimLightIntensity={shot.lighting.rimLightIntensity}
              scale={1.72}
            />
          </div>
          <div style={{ position: 'absolute', left: '-4%', top: 190 }}>
            <CinemaActor
              actor={second}
              acting={secondaryActing}
              rigState="idle_tense"
              rimLightColor={palette.accentGlow}
              rimLightIntensity={0.4}
              flip
              scale={2.25}
              silhouetteOnly
            />
          </div>
        </AbsoluteFill>
      );
    }

    if (layout16 === 'extreme_closeup') {
      return (
        <AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center' }}>
          <div style={{ transform: 'translateY(190px)' }}>
            <CinemaActor
              actor={primaryActor}
              acting={primaryActing}
              rigState={shot.performance.rigState}
              rimLightColor={palette.rimLight}
              rimLightIntensity={shot.lighting.rimLightIntensity}
              scale={2.45}
            />
          </div>
        </AbsoluteFill>
      );
    }

    return (
      <AbsoluteFill>
        <div
          style={{
            position: 'absolute',
            left: '50%',
            top: 165,
            transform: 'translateX(-50%)',
          }}
        >
          <CinemaActor
            actor={primaryActor}
            acting={primaryActing}
            rigState={shot.performance.rigState}
            rimLightColor={palette.rimLight}
            rimLightIntensity={shot.lighting.rimLightIntensity}
            scale={1.58}
          />
        </div>
      </AbsoluteFill>
    );
  };

  return (
    <AbsoluteFill style={{ backgroundColor: '#03060C', overflow: 'hidden' }}>
      {/* Plane 0: Deep Sky & Horizon (0.15x Parallax) */}
      <AbsoluteFill style={{ transform: planeTransform(0.15) }}>
        <CinemaPlane0Sky
          setting={shot.setting}
          palette={palette}
          tension={tension}
          width={width}
          height={height}
        />
      </AbsoluteFill>

      {/* Plane 1: Midground Set Architecture (0.45x Parallax) */}
      <AbsoluteFill style={{ transform: planeTransform(0.45) }}>
        <CinemaPlane1Midground
          setting={shot.setting}
          palette={palette}
          tension={tension}
          width={width}
          height={height}
        />
      </AbsoluteFill>

      {/* Plane 2: Articulated Cinema Actors Stage (1.0x Parallax) */}
      <AbsoluteFill style={{ transform: planeTransform(1.0) }}>
        {renderStage()}
      </AbsoluteFill>

      {/* Plane 3: Foreground Depth-of-Field Atmosphere & Rain (1.65x Parallax) */}
      <AbsoluteFill style={{ transform: planeTransform(1.65) }}>
        <CinemaPlane3Foreground
          setting={shot.setting}
          palette={palette}
          tension={tension}
          width={width}
          height={height}
        />
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

/**
 * Engine 3 — 2.5D 4-Plane Camera Rig + Temporal-Windowed Conditional Motion Blur
 * Loads audio metadata ONCE outside <CameraMotionBlur>, and activates multi-sample
 * optical blur strictly during active high-velocity motion frames (e.g. frames 0..14
 * of a whip_pan) — delivering true cinema blur with up to 10x faster render speed!
 */
export const CinemaCameraRig: React.FC<CinemaCameraRigProps> = ({
  shot,
  primaryActor,
  secondaryActor,
}) => {
  const frame = useCurrentFrame();
  const hasAudio = Boolean(shot.audioPath && shot.audioPath.trim().length > 0);
  const resolvedSrc = hasAudio ? staticFile(shot.audioPath!) : SILENCE_FALLBACK_SRC;
  const audioData = useAudioData(resolvedSrc);

  const blurSamples = getEffectiveMotionBlurSamples(shot);
  // Active high-velocity window: whip_pan bursts across frames 0..13
  const inHighVelocityBurst = blurSamples > 0 && frame <= 14;

  const viewport = (
    <CinemaViewportPlanes
      shot={shot}
      primaryActor={primaryActor}
      secondaryActor={secondaryActor}
      audioData={audioData}
      hasAudio={hasAudio}
    />
  );

  if (inHighVelocityBurst) {
    return (
      <CameraMotionBlur shutterAngle={180} samples={blurSamples}>
        {viewport}
      </CameraMotionBlur>
    );
  }

  return viewport;
};
