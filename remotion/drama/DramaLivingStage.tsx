import React from 'react';
import { CameraMotionBlur } from '@remotion/motion-blur';
import { useAudioData, type AudioData } from '@remotion/media-utils';
import {
  AbsoluteFill,
  Easing,
  Img,
  interpolate,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import {
  getEffectiveMotionBlurSamples,
  type CinemaActor,
  type CinemaProject,
  type CinemaShot,
  type DramaSakugaFx,
  type DramaStagedActor,
  type DramaSubBeat,
} from '../../shared/cinema-schema';
import { COLOR_GRADE_PALETTES } from '../cinema/CinemaLighting';
import { slateFadeFrames } from '../cinema/slateTiming';
import { computeProceduralActing } from '../cinema/useProceduralActing';
import { FONT_BODY, FONT_HEADING } from '../fonts';
import { DramaActor2D } from './DramaActor2D';
import {
  DramaPlane0Backdrop,
  DramaPlane1Set,
  DramaPlane3Foreground,
} from './DramaLivingSets';
import {
  AnimeFilmPostFX,
  LivingSetForegroundOccluders,
  LivingSetMidgroundFX,
} from './DramaLivingEnvironmentFX';
import { DramaPropInsertView } from './DramaPropInserts';
import { ScoopBroadcastLayer } from './ScoopBroadcastLayer';

export interface DramaLivingStageProps {
  project: CinemaProject;
  shot: CinemaShot;
}

const SILENCE_FALLBACK_SRC = staticFile('assets/sfx/silence.wav');

const SakugaFxLayer: React.FC<{
  fx: DramaSakugaFx;
  frame: number;
  width: number;
  height: number;
  accent: string;
}> = ({ fx, frame, width, height, accent }) => {
  if (fx === 'none') return null;

  if (fx === 'speed_lines') {
    const cx = width / 2;
    const cy = height * 0.46;
    const maxR = Math.hypot(width, height) * 0.72;
    const count = 44;
    return (
      <svg
        width={width}
        height={height}
        style={{ position: 'absolute', inset: 0, pointerEvents: 'none', opacity: 0.42 }}
      >
        {Array.from({ length: count }).map((_, i) => {
          const angle = (i / count) * Math.PI * 2 + (frame % 3) * 0.035;
          const innerR = maxR * (0.34 + ((i * 19 + frame * 7) % 16) / 100);
          const strokeW = i % 3 === 0 ? 5.5 : 2.5;
          return (
            <line
              key={i}
              x1={cx + Math.cos(angle) * innerR}
              y1={cy + Math.sin(angle) * innerR}
              x2={cx + Math.cos(angle) * maxR}
              y2={cy + Math.sin(angle) * maxR}
              stroke={i % 5 === 0 ? accent : '#FFFFFF'}
              strokeWidth={strokeW}
              strokeLinecap="round"
            />
          );
        })}
      </svg>
    );
  }

  if (fx === 'impact_flash_bw') {
    // Classic 2-frame Japanese anime sakuga high-contrast impact cut (frames 0..3)!
    if (frame > 4) return null;
    const bg = frame % 2 === 0 ? '#FFFFFF' : '#020617';
    return (
      <AbsoluteFill
        style={{
          backgroundColor: bg,
          opacity: frame <= 1 ? 0.85 : 0.42,
          mixBlendMode: frame % 2 === 0 ? 'screen' : 'difference',
          pointerEvents: 'none',
        }}
      />
    );
  }

  if (fx === 'comic_freeze_tint') {
    return (
      <AbsoluteFill
        style={{
          background: 'radial-gradient(circle at 50% 45%, rgba(99, 102, 241, 0.14) 0%, rgba(15, 23, 42, 0.56) 100%)',
          pointerEvents: 'none',
        }}
      />
    );
  }

  if (fx === 'heartbeat_vignette') {
    const pulse = 0.2 + 0.25 * Math.pow(Math.max(0, Math.sin(frame * 0.45)), 3);
    return (
      <AbsoluteFill
        style={{
          background: 'radial-gradient(circle at 50% 50%, transparent 40%, rgba(239, 68, 68, 0.72) 100%)',
          opacity: pulse,
          pointerEvents: 'none',
        }}
      />
    );
  }

  if (fx === 'dramatic_letterbox_squeeze') {
    const squeeze = interpolate(frame, [0, 12], [0, height * 0.13], {
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
      easing: Easing.out(Easing.cubic),
    });
    return (
      <AbsoluteFill style={{ pointerEvents: 'none' }}>
        <div style={{ position: 'absolute', top: 0, left: 0, right: 0, height: squeeze, backgroundColor: '#020408' }} />
        <div style={{ position: 'absolute', bottom: 0, left: 0, right: 0, height: squeeze, backgroundColor: '#020408' }} />
      </AbsoluteFill>
    );
  }

  return null;
};

const DramaViewportContent: React.FC<{
  project: CinemaProject;
  shot: CinemaShot;
  audioData: AudioData | null;
  hasAudio: boolean;
}> = ({ project, shot, audioData, hasAudio }) => {
  const frame = useCurrentFrame();
  const { fps, width, height, durationInFrames } = useVideoConfig();
  const isVertical = height > width;
  const dur = Math.max(12, durationInFrames);
  const progress = Math.min(1, Math.max(0, frame) / dur);

  const stage = shot.dramaStage!;
  const palette = COLOR_GRADE_PALETTES[shot.lighting.colorGradePreset];
  const tension = shot.emotionalTension;

  // Authentic 2D Anime "On-Twos" (12fps) cadence for character acting, while camera stays silky 24fps!
  const actFrame = stage.animateOnTwos ? Math.floor(frame / 2) * 2 : frame;

  const actorMap = new Map<string, CinemaActor>(project.actors.map((a) => [a.id, a]));
  const primaryActor = actorMap.get(shot.performance.actorId) || project.actors[0];

  // ==================== 0. v6 DYNAMIC MID-SHOT CUT-INS & REACTION SUB-BEATS ====================
  const subBeats = stage.subBeats && stage.subBeats.length > 0
    ? [...stage.subBeats].sort((a, b) => a.atRatio - b.atRatio)
    : [];

  let activeSubBeat: DramaSubBeat | null = null;
  let subBeatStartFrame = 0;
  let subBeatEndFrame = dur;

  for (let i = 0; i < subBeats.length; i++) {
    const sb = subBeats[i];
    const nextStart = i < subBeats.length - 1 ? subBeats[i + 1].atRatio : 1.01;
    const sbEnd = sb.endRatio ?? nextStart;
    if (progress >= sb.atRatio && progress < sbEnd) {
      activeSubBeat = sb;
      subBeatStartFrame = Math.round(sb.atRatio * dur);
      subBeatEndFrame = Math.min(dur, Math.round(sbEnd * dur));
      break;
    }
  }

  const subLocalFrame = activeSubBeat ? Math.max(0, frame - subBeatStartFrame) : frame;
  const subSpanFrames = Math.max(8, subBeatEndFrame - subBeatStartFrame);
  const subProgress = activeSubBeat ? Math.min(1, subLocalFrame / subSpanFrames) : progress;

  const effectiveCameraMove = activeSubBeat?.overrideCameraMove || shot.framing.cameraMove;
  const effectiveSceneMode =
    activeSubBeat?.cutType === 'reaction_cutaway'
      ? 'reaction_closeup'
      : activeSubBeat?.cutType === 'split_clash'
        ? 'split_comedy'
        : activeSubBeat?.cutType === 'prop_flash'
          ? 'prop_insert'
          : stage.sceneMode;
  const effectivePropInsert =
    activeSubBeat?.cutType === 'prop_flash' && activeSubBeat.propInsert
      ? activeSubBeat.propInsert
      : stage.propInsert;
  const effectiveSakugaFx = activeSubBeat?.sakugaFx || stage.sakugaFx;
  const actingCel = !activeSubBeat && !effectivePropInsert
    ? stage.actingCels?.filter(cel => progress >= cel.atRatio).at(-1)
    : undefined;
  const handInsert = actingCel?.framing === 'hands';
  const celSize = handInsert ? Math.max(width * 1.62, height * 1.85) : Math.min(width * 0.94, height * 0.64);
  const wideBlocking =
    (effectiveSceneMode === 'action_walk' ||
      effectiveSceneMode === 'establishing' ||
      effectiveSceneMode === 'wide_full_body' ||
      effectiveSceneMode === 'full_body_duel' ||
      stage.shotScale === 'wide_full_body' ||
      stage.shotScale === 'extreme_wide') &&
    !activeSubBeat &&
    !effectivePropInsert;
  const mediumFullBlocking =
    stage.shotScale === 'medium_full' && !activeSubBeat && !effectivePropInsert;
  const isFullBodyDuel =
    effectiveSceneMode === 'full_body_duel' && !activeSubBeat && !effectivePropInsert;
  const subZoomBoost = activeSubBeat?.zoomMultiplier ?? (activeSubBeat?.cutType === 'camera_punch' ? 1.24 : 1.0);

  // ==================== 1. SMOOTH 24FPS 2.5D CAMERA CHOREOGRAPHY ====================
  let camX = 0;
  let camY = 0;
  let camScale = 1.0;

  switch (effectiveCameraMove) {
    case 'slow_push_in': {
      const e = Easing.inOut(Easing.cubic)(subProgress);
      camScale = interpolate(e, [0, 1], [1.0, 1.13 + tension * 0.005]);
      camY = interpolate(e, [0, 1], [6, -16]);
      break;
    }
    case 'pull_back_reveal': {
      const e = Easing.out(Easing.cubic)(subProgress);
      camScale = interpolate(e, [0, 1], [1.18, 1.0]);
      camY = interpolate(e, [0, 1], [-18, 4]);
      break;
    }
    case 'crash_zoom': {
      // Sakuga anticipation micro-pullback (frames 0..1) -> explosive snap punch (2..8) -> slow creep!
      const snap = interpolate(subLocalFrame, [0, 2, 8], [-0.08, 0.1, 1], {
        extrapolateLeft: 'clamp',
        extrapolateRight: 'clamp',
        easing: Easing.out(Easing.exp),
      });
      camScale = interpolate(snap, [-0.08, 1], [0.97, 1.24]) + subProgress * 0.03;
      break;
    }
    case 'whip_pan': {
      const whip = interpolate(subLocalFrame, [0, 9], [0, 1], {
        extrapolateLeft: 'clamp',
        extrapolateRight: 'clamp',
        easing: Easing.out(Easing.exp),
      });
      camX = interpolate(whip, [0, 1], [isVertical ? 340 : 520, 0]);
      camScale = interpolate(whip, [0, 1], [1.15, 1.03]);
      break;
    }
    case 'pan_left': {
      const e = Easing.inOut(Easing.sin)(subProgress);
      camScale = 1.1;
      camX = interpolate(e, [0, 1], [isVertical ? 45 : 85, isVertical ? -45 : -85]);
      break;
    }
    case 'pan_right': {
      const e = Easing.inOut(Easing.sin)(subProgress);
      camScale = 1.1;
      camX = interpolate(e, [0, 1], [isVertical ? -45 : -85, isVertical ? 45 : 85]);
      break;
    }
    case 'tilt_down': {
      const e = Easing.inOut(Easing.sin)(subProgress);
      camScale = 1.1;
      camY = interpolate(e, [0, 1], [42, -42]);
      break;
    }
    case 'tilt_up': {
      const e = Easing.inOut(Easing.sin)(subProgress);
      camScale = 1.1;
      camY = interpolate(e, [0, 1], [-42, 42]);
      break;
    }
    case 'handheld_stalk': {
      camScale = interpolate(subProgress, [0, 1], [1.03, 1.09]);
      camX = Math.sin(frame * 0.06) * 5;
      camY = Math.cos(frame * 0.05) * 4;
      break;
    }
    case 'static_hold':
    default: {
      camScale = interpolate(subProgress, [0, 1], [1.0, 1.028]);
      break;
    }
  }
  camScale *= subZoomBoost;

  // Crisp damped impact recoil ONLY on explicit camera_punch / impact_flash_bw (ZERO continuous 8Hz jitter!)
  const hasHardImpact =
    activeSubBeat?.cutType === 'camera_punch' ||
    activeSubBeat?.transition === 'flash_impact' ||
    stage.sakugaFx === 'impact_flash_bw';
  const subBeatImpact =
    hasHardImpact && activeSubBeat && subLocalFrame < 8
      ? Math.exp(-subLocalFrame * 0.42) * Math.sin(subLocalFrame * 1.45)
      : 0;
  const impactStrength =
    activeSubBeat && subLocalFrame < 6
      ? Math.max(0, 1 - subLocalFrame / 6)
      : stage.sakugaFx === 'impact_flash_bw' && frame < 6
        ? Math.max(0, 1 - frame / 6)
        : 0;

  // Silky-smooth documentary/cinema camera: shake ONLY during acute 6-frame impact_flash_bw, NEVER constant buzzing!
  const shakeAmp =
    stage.sakugaFx === 'impact_flash_bw' && frame < 6
      ? 9 * (1 - frame / 6)
      : 0;
  const shakeX =
    shakeAmp > 0
      ? Math.sin(frame * 1.4) * shakeAmp + subBeatImpact * 10
      : subBeatImpact * 10;
  const shakeY =
    shakeAmp > 0
      ? Math.cos(frame * 1.2) * shakeAmp + subBeatImpact * 6
      : subBeatImpact * 6;
  const rotDeg =
    shot.framing.dutchAngleDeg *
      interpolate(frame, [0, 10], [0.5, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }) +
    subBeatImpact * 0.65;

  const planeTransform = (depthFactor: number) => {
    const tx = (camX + shakeX) * depthFactor;
    const ty = (camY + shakeY) * depthFactor;
    const sc = 1 + (camScale - 1) * depthFactor + 0.06;
    return `translate3d(${tx.toFixed(2)}px, ${ty.toFixed(2)}px, 0) scale(${sc.toFixed(4)}) rotate(${(rotDeg * Math.min(1, 0.35 + depthFactor * 0.65)).toFixed(2)}deg)`;
  };

  // Optional hybrid painted matte plate (if user supplies or generates illustrated background plates!)
  const hybridPlate = isVertical
    ? stage.backgroundPlate9x16 || stage.backgroundPlate16x9
    : stage.backgroundPlate16x9 || stage.backgroundPlate9x16;

  // ==================== 2. MULTI-ACTOR Z-DEPTH STAGING ====================
  const depthRank: Record<'background' | 'midground' | 'foreground', number> = {
    background: 0,
    midground: 1,
    foreground: 2,
  };

  const baseActors = [...(stage.actorsOnStage || [])];

  // If a mid-shot reaction_cutaway is active, cut cleanly to the targeted listener/speaker close-up!
  const activeActorList: DramaStagedActor[] = (() => {
    if (activeSubBeat?.cutType === 'reaction_cutaway') {
      const targetId =
        activeSubBeat.targetActorId ||
        baseActors.find((a) => a.roleInShot === 'listener')?.actorId ||
        shot.performance.secondaryActorId ||
        shot.performance.actorId;
      const existing = baseActors.find((a) => a.actorId === targetId);
      return [
        {
          actorId: targetId,
          roleInShot: existing?.roleInShot ?? 'listener',
          angle: activeSubBeat.targetAngle || 'front',
          xStart: 0.5,
          yOffset: 10,
          depthZ: 'midground',
          action: activeSubBeat.overrideAction || existing?.action || 'idle',
          expression: activeSubBeat.overrideExpression || existing?.expression || 'shock_wide',
          expressionShiftRatio: 0.55,
          heldProp: existing?.heldProp || 'none',
          animeFx: activeSubBeat.overrideAnimeFx ?? existing?.animeFx ?? 'sweat_drop',
          scaleMultiplier: 1.06,
        },
      ];
    }

    if (activeSubBeat?.cutType === 'camera_punch') {
      return baseActors.map((a) => {
        const matches = !activeSubBeat.targetActorId || a.actorId === activeSubBeat.targetActorId;
        if (!matches) return a;
        return {
          ...a,
          expression: activeSubBeat.overrideExpression || a.expression,
          animeFx: activeSubBeat.overrideAnimeFx ?? a.animeFx,
          action: activeSubBeat.overrideAction || a.action,
        };
      });
    }

    return baseActors;
  })();

  const sortedActors = activeActorList.sort(
    (a, b) => depthRank[a.depthZ] - depthRank[b.depthZ]
  );

  const renderStagedActor = (staged: DramaStagedActor, idx: number) => {
    const actorDef = actorMap.get(staged.actorId) || primaryActor;
    const isSpeaker = staged.roleInShot === 'speaker';

    const acting = computeProceduralActing({
      frame: actFrame,
      fps,
      audioData: isSpeaker && hasAudio ? audioData : null,
      hasAudio: isSpeaker && hasAudio,
      tensionLevel: tension,
      eyeDartTarget: isSpeaker ? shot.performance.eyeDartTarget : 'camera',
      rigState: isSpeaker ? shot.performance.rigState : 'idle_tense',
      prePauseSec: shot.performance.prePauseSec,
      voiceOffsetSec: shot.voiceOffsetSec ?? shot.performance.prePauseSec,
      voiceEnvelope: isSpeaker ? shot.voiceEnvelope : undefined,
      captions: isSpeaker ? (shot.captions && shot.captions.length > 0 ? shot.captions : shot.captions9x16) : undefined,
      isSecondaryActor: !isSpeaker,
    });

    // Smooth locomotion X traversal across the stage (e.g. boss walking into frame!)
    const xEnd = staged.xEnd ?? staged.xStart;
    const journey = Math.min(1, progress / 0.72);
    const walkEase = wideBlocking ? Easing.inOut(Easing.sin)(journey) : Easing.out(Easing.cubic)(journey);
    const arrived = wideBlocking && staged.xEnd !== undefined && journey >= 1
      && (staged.action === 'walk_in' || staged.action === 'walk_across');
    let normX = interpolate(walkEase, [0, 1], [staged.xStart, xEnd]);

    const isOtsSilhouette = staged.depthZ === 'foreground' && staged.angle === 'back_silhouette';

    // Smart Dual-Aspect Reframing:
    // - In `two_shot` on 9:16, preserve clean side-by-side separation so painted actors never stack on top of each other!
    // - In `over_the_shoulder` on 9:16, tuck the foreground OTS shoulder cleanly to the corner so it frames without eating half the screen!
    if (isVertical) {
      if (effectiveSceneMode === 'over_the_shoulder') {
        if (isOtsSilhouette) {
          normX = normX < 0.5 ? 0.08 : 0.92;
        } else {
          // Give main speaker crisp rule-of-thirds breathing room away from OTS corner!
          normX = Math.max(0.38, Math.min(0.64, normX));
        }
      } else if (effectiveSceneMode === 'two_shot' || isFullBodyDuel) {
        normX = Math.max(0.24, Math.min(0.76, 0.5 + (normX - 0.5) * 1.18));
      } else if (!wideBlocking) {
        normX = 0.5 + (normX - 0.5) * 0.68;
      }
    }

    const hasPaintedSprite = Boolean(actorDef.spriteRig?.defaultSprite);
    const hasPaintedFullBody = Boolean(
      actorDef.spriteRig?.fullBodySprite ||
      actorDef.spriteRig?.spriteCrop === 'full_body'
    );
    const usePaintedFullBody =
      hasPaintedSprite && hasPaintedFullBody && (wideBlocking || mediumFullBlocking);
    const groundFullFigure =
      (wideBlocking || mediumFullBlocking) && !hasPaintedSprite && !actorDef.riveSrc;

    // Scene-mode & depth-based cinematic scale (protects 9:16 multi-actor framing from giant overlap!)
    const isMultiActorVertical = isVertical && hasPaintedSprite && sortedActors.length >= 2 && !isOtsSilhouette;
    const modeScaleBoost =
      isMultiActorVertical
        ? isFullBodyDuel
          ? 0.66
          : 0.88
        : effectiveSceneMode === 'reaction_closeup'
          ? hasPaintedSprite
            ? isVertical
              ? 1.14
              : 1.24
            : 1.38
          : effectiveSceneMode === 'establishing' || effectiveSceneMode === 'wide_full_body'
            ? hasPaintedSprite
              ? isVertical
                ? 0.68
                : 0.72
              : 0.72
            : effectiveSceneMode === 'climax_sakuga'
              ? 1.22
              : 1.0;

    const depthScale =
      staged.depthZ === 'background'
        ? 0.72
        : isOtsSilhouette
          ? isVertical
            ? 0.92
            : 1.12
          : staged.depthZ === 'foreground'
            ? hasPaintedSprite
              ? 1.18
              : 1.26
            : 1.0;

    const baseAspectScale = hasPaintedSprite
      ? isVertical
        ? 1.88
        : 1.22
      : isVertical
        ? 1.66
        : 1.15;
    const finalScale = groundFullFigure
      ? (height / 720) *
        Math.min(
          isVertical ? (mediumFullBlocking ? 0.58 : 0.50) : (mediumFullBlocking ? 0.68 : 0.60),
          (mediumFullBlocking ? 0.56 : 0.50) * depthScale * (staged.scaleMultiplier ?? 1)
        )
      : usePaintedFullBody
        ? (height / 690) *
          Math.min(
            isVertical ? 0.62 : 0.76,
            (isVertical ? 0.54 : 0.68) * depthScale * (staged.scaleMultiplier ?? 1)
          )
        : baseAspectScale * modeScaleBoost * depthScale * (staged.scaleMultiplier || 1);

    // Mid-shot expression twist (e.g. forced_smile -> shock_wide at 55% of shot!)
    const activeExpression =
      !activeSubBeat?.overrideExpression &&
      staged.expressionAfter &&
      progress >= (staged.expressionShiftRatio ?? 0.55)
        ? staged.expressionAfter
        : staged.expression;

    // v8 Dynamic Cinema Rack-Focus: subtly soften silent listener in two-shots while speaker stays razor sharp!
    const isSilentListener =
      staged.roleInShot === 'listener' &&
      !isSpeaker &&
      (effectiveSceneMode === 'dialogue_staging' || effectiveSceneMode === 'two_shot');

    const blurPx =
      isOtsSilhouette
        ? 4.8
        : staged.depthZ === 'background'
          ? 1.6
          : isSilentListener
            ? 0.9
            : 0;

    const dimFactor =
      isOtsSilhouette
        ? 0.62
        : isSilentListener
          ? 0.90
          : 1.02;

    const leftPx = normX * width;

    // Painted waist-up sprites anchor to bottom frame; full-body sprites & vector actors ground feet cleanly on the room floor!
    const positionStyle: React.CSSProperties = groundFullFigure
      ? {
          position: 'absolute',
          left: leftPx,
          top: height * (staged.depthZ === 'background' ? 0.68 : 0.79) - 694 * finalScale
            + Math.max(-height * 0.05, Math.min(height * 0.04, staged.yOffset ?? 0)),
          transform: 'translateX(-50%)',
          zIndex: depthRank[staged.depthZ] * 10 + (isSpeaker ? 5 : 2),
        }
      : usePaintedFullBody
        ? {
            position: 'absolute',
            left: leftPx,
            top: height * (staged.depthZ === 'background' ? 0.72 : isVertical ? 0.80 : 0.86) - 690 * finalScale
              + Math.max(-height * 0.05, Math.min(height * 0.04, staged.yOffset ?? 0)),
            transform: 'translateX(-50%)',
            zIndex: depthRank[staged.depthZ] * 10 + (isSpeaker ? 5 : 2),
          }
        : hasPaintedSprite
      ? {
          position: 'absolute',
          left: leftPx,
          bottom:
            (isOtsSilhouette
              ? isVertical
                ? -110
                : -30
              : isVertical
                ? isMultiActorVertical
                  ? 230
                  : effectiveSceneMode === 'reaction_closeup'
                    ? 80
                    : 150
                : effectiveSceneMode === 'reaction_closeup'
                  ? -64
                  : 52) - (staged.yOffset || 0),
          transform: 'translateX(-50%)',
          zIndex: depthRank[staged.depthZ] * 10 + (isSpeaker ? 5 : 2),
        }
      : {
          position: 'absolute',
          left: leftPx,
          top:
            (isVertical
              ? effectiveSceneMode === 'reaction_closeup'
                ? height * 0.34
                : height * 0.37
              : effectiveSceneMode === 'reaction_closeup'
                ? height * 0.14
                : height * 0.21) + (staged.yOffset || 0),
          transform: 'translateX(-50%)',
          zIndex: depthRank[staged.depthZ] * 10 + (isSpeaker ? 5 : 2),
        };

    return (
      <div key={`${staged.actorId}-${idx}`} style={positionStyle}>
        <DramaActor2D
          actor={actorDef}
          acting={acting}
          angle={staged.angle}
          action={arrived ? 'idle' : staged.action}
          expression={activeExpression}
          heldProp={staged.heldProp}
          animeFx={staged.animeFx}
          rimLightColor={isSpeaker ? palette.rimLight : palette.accentGlow}
          rimLightIntensity={shot.lighting.rimLightIntensity}
          ambientTint={palette.midgroundFill}
          setting={shot.setting}
          actFrame={actFrame}
          shotProgress={progress}
          scale={finalScale}
          blurPx={blurPx}
          dimFactor={dimFactor}
          preferFullBody={usePaintedFullBody}
          sceneLights={shot.lighting.sceneLights}
          sakugaLightEnabled={shot.lighting.sakugaLightEnabled}
          celShadowTint={shot.lighting.celShadowTint}
          actorStageX={normX}
          isSpeaker={isSpeaker}
          prosodyTrack={shot.prosodyTrack}
          voiceEnvelope={shot.voiceEnvelope}
          prosodyActing={shot.performance.prosodyActing}
        />
      </div>
    );
  };

  // ==================== 3. SHOT-ENTRY CINEMA TRANSITIONS ====================
  const transitionOpacity =
    stage.transitionIn === 'dissolve'
      ? interpolate(frame, [0, 8], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' })
      : 1;

  const flashBurst =
    stage.transitionIn === 'flash_impact'
      ? interpolate(frame, [0, 1, 5], [0.85, 0.55, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' })
      : activeSubBeat?.transition === 'flash_impact'
        ? interpolate(subLocalFrame, [0, 1, 5], [0.82, 0.5, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' })
        : 0;

  const shutterWipeProgress =
    stage.transitionIn === 'shutter_wipe'
      ? interpolate(frame, [0, 7], [0, 1], {
          extrapolateLeft: 'clamp',
          extrapolateRight: 'clamp',
          easing: Easing.out(Easing.cubic),
        })
      : 1;

  const irisRadius =
    stage.transitionIn === 'iris_in'
      ? interpolate(frame, [0, 14], [12, 130], {
          extrapolateLeft: 'clamp',
          extrapolateRight: 'clamp',
          easing: Easing.out(Easing.cubic),
        })
      : 130;

  const activeScoopCue = stage.scoopCues?.find(
    (c) => progress >= (c.atRatio ?? 0.1) && progress <= (c.endRatio ?? 0.96)
  );
  const hasActiveScoopCue = Boolean(activeScoopCue);
  const hasFullScreenScoopCue = Boolean(
    activeScoopCue && activeScoopCue.layout !== 'anchor_monitor'
  );
  const activeImpactText = activeSubBeat?.impactText || stage.impactText;
  const impactFrame = activeSubBeat?.impactText
    ? subBeatStartFrame
    : Math.round((stage.impactAtRatio ?? 0.15) * dur);
  const showImpactStamp = Boolean(
    !hasActiveScoopCue &&
      activeImpactText &&
      frame >= impactFrame &&
      frame <= impactFrame + 32
  );
  const impactPop = showImpactStamp
    ? spring({ frame: frame - impactFrame, fps, config: { damping: 9, stiffness: 280 } })
    : 0;

  // Split Comedy Diagonal Frame (when effectiveSceneMode === 'split_comedy' and 2 actors exist!)
  const isSplitComedy = effectiveSceneMode === 'split_comedy' && sortedActors.length >= 2;

  return (
    <AbsoluteFill
      style={{
        backgroundColor: '#03060C',
        overflow: 'hidden',
        opacity: transitionOpacity,
        clipPath:
          stage.transitionIn === 'iris_in'
            ? `circle(${irisRadius.toFixed(1)}% at 50% 48%)`
            : stage.transitionIn === 'shutter_wipe'
              ? `inset(0 ${((1 - shutterWipeProgress) * 100).toFixed(1)}% 0 0)`
              : undefined,
      }}
    >
      {/* PLANE 0 + PLANE 1: Hybrid Painted Anime Set (with Cinema Lens DOF!) OR Rich Multi-Plane 2.5D Living Set! */}
      {hybridPlate ? (
        <AbsoluteFill style={{ transform: planeTransform(0.38) }}>
          <Img
            src={staticFile(hybridPlate.replace(/^\/+/, ''))}
            style={{
              width: '100%',
              height: '100%',
              objectFit: 'cover',
              filter:
                wideBlocking ? 'brightness(0.98) contrast(1.02)'
                : effectivePropInsert || effectiveSceneMode === 'reaction_closeup'
                  ? 'blur(4.2px) brightness(0.76) contrast(1.06)'
                  : effectiveSceneMode === 'split_comedy'
                    ? 'blur(2.8px) brightness(0.84) contrast(1.05)'
                    : sortedActors.length > 0
                      ? 'blur(1.6px) brightness(0.90) contrast(1.05)'
                      : 'brightness(0.92) contrast(1.05)',
            }}
          />
          {/* Subtle animated fluorescent / city atmospheric breathing wash over painted set */}
          <AbsoluteFill
            style={{
              background:
                shot.setting === 'bangkok_street'
                  ? 'radial-gradient(ellipse at 50% 35%, rgba(251, 146, 60, 0.14) 0%, transparent 65%)'
                  : 'radial-gradient(ellipse at 50% 20%, rgba(56, 189, 248, 0.1) 0%, transparent 62%)',
              opacity: 0.72 + 0.28 * Math.sin(frame * 0.08),
              mixBlendMode: 'screen',
              pointerEvents: 'none',
            }}
          />
          {/* v7 Living 2.5D Environment Animations (window rain trails, traffic bokeh, beacons, live chart, BTS!) */}
          <LivingSetMidgroundFX setting={shot.setting} width={width} height={height} />
        </AbsoluteFill>
      ) : (
        <>
          <AbsoluteFill style={{ transform: planeTransform(0.18) }}>
            <DramaPlane0Backdrop
              setting={shot.setting}
              timeOfDay={stage.timeOfDay}
              weather={stage.weather}
              palette={palette}
              tension={tension}
              width={width}
              height={height}
            />
          </AbsoluteFill>
          <AbsoluteFill style={{ transform: planeTransform(0.48) }}>
            <DramaPlane1Set
              setting={shot.setting}
              timeOfDay={stage.timeOfDay}
              weather={stage.weather}
              palette={palette}
              tension={tension}
              width={width}
              height={height}
            />
          </AbsoluteFill>
        </>
      )}

      {/* PLANE 2: LIVE MULTI-POSE 2D ACTORS STAGE */}
      {actingCel && (
        <AbsoluteFill style={{ transform: planeTransform(1.0), pointerEvents: 'none' }}>
          <Img src={staticFile(actingCel.imagePath.replace(/^\/+/, ''))} style={{
            position: 'absolute', left: (width - celSize) / 2,
            top: handInsert ? height * 0.48 - celSize * 0.38 : height * 0.78 - celSize * 0.96,
            width: celSize, height: celSize, objectFit: 'contain',
            filter: 'drop-shadow(2px 5px 3px rgba(15, 20, 27, 0.32))',
          }} />
        </AbsoluteFill>
      )}
      {!actingCel && !effectivePropInsert && !isSplitComedy && (
        <AbsoluteFill style={{ transform: planeTransform(1.0) }}>
          {sortedActors.map((staged, idx) => renderStagedActor(staged, idx))}
          {/* Smooth 9:16 lower-third cinema fade so waist-up painted actors blend seamlessly above TikTok subtitles */}
          {isVertical && !wideBlocking && sortedActors.some((a) => actorMap.get(a.actorId)?.spriteRig?.defaultSprite) && (
            <div
              style={{
                position: 'absolute',
                left: 0,
                right: 0,
                bottom: 0,
                height: 460,
                background:
                  'linear-gradient(180deg, transparent 0%, rgba(4, 7, 14, 0.72) 42%, rgba(4, 7, 14, 0.96) 72%, rgba(4, 7, 14, 1) 100%)',
                pointerEvents: 'none',
                zIndex: 35,
              }}
            />
          )}
          {/* Live Foreground Office Desk Occluder when a character is sitting & typing — grounds them INSIDE the room! */}
          {sortedActors.some((a) => a.action === 'sit_typing') && !activeSubBeat && (
            <svg
              width={width}
              height={height}
              style={{ position: 'absolute', inset: 0, pointerEvents: 'none', zIndex: 40 }}
            >
              <defs>
                <linearGradient id="fg-desk-grad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#1E293B" />
                  <stop offset="100%" stopColor="#090F1C" />
                </linearGradient>
                <radialGradient id="fg-laptop-glow" cx="50%" cy="60%" r="55%">
                  <stop offset="0%" stopColor="#38BDF8" stopOpacity={0.34} />
                  <stop offset="100%" stopColor="#38BDF8" stopOpacity={0} />
                </radialGradient>
              </defs>
              {/* Desk surface sitting cleanly in front of seated actor's waist */}
              <rect
                x={0}
                y={isVertical ? height * 0.72 : height * 0.78}
                width={width}
                height={height * 0.35}
                fill="url(#fg-desk-grad)"
                stroke="#070B14"
                strokeWidth={5}
              />
              {/* Soft cyan light cone rising from open laptop onto character! */}
              <ellipse
                cx={width * 0.5}
                cy={isVertical ? height * 0.67 : height * 0.72}
                rx={isVertical ? 260 : 320}
                ry={140}
                fill="url(#fg-laptop-glow)"
              />
              {/* Sleek open laptop lid silhouette in foreground */}
              <path
                d={
                  isVertical
                    ? `M ${width * 0.28} ${height * 0.74} L ${width * 0.32} ${height * 0.64} L ${width * 0.68} ${height * 0.64} L ${width * 0.72} ${height * 0.74} Z`
                    : `M ${width * 0.37} ${height * 0.8} L ${width * 0.4} ${height * 0.67} L ${width * 0.6} ${height * 0.67} L ${width * 0.63} ${height * 0.8} Z`
                }
                fill="#0F172A"
                stroke="#38BDF8"
                strokeOpacity={0.45}
                strokeWidth={3}
              />
              <circle
                cx={width * 0.5}
                cy={isVertical ? height * 0.69 : height * 0.735}
                r={7}
                fill="#38BDF8"
                opacity={0.75}
              />
            </svg>
          )}
        </AbsoluteFill>
      )}

      {/* SPECIAL MODE: SPLIT COMEDY / DUEL PANEL (Expressive Diagonal Clash!) */}
      {!actingCel && !effectivePropInsert && isSplitComedy && (
        <AbsoluteFill style={{ transform: planeTransform(1.0) }}>
          <div
            style={{
              position: 'absolute',
              inset: 0,
              clipPath: isVertical
                ? 'polygon(0 0, 100% 0, 100% 48%, 0 54%)'
                : 'polygon(0 0, 53% 0, 47% 100%, 0 100%)',
              backgroundColor: 'rgba(15, 23, 42, 0.24)',
            }}
          >
            {renderStagedActor(
              {
                ...sortedActors[0],
                xStart: isVertical ? 0.5 : 0.26,
                scaleMultiplier:
                  isVertical && actorMap.get(sortedActors[0].actorId)?.spriteRig
                    ? (sortedActors[0].scaleMultiplier || 1) * 0.78
                    : sortedActors[0].scaleMultiplier,
                yOffset: isVertical
                  ? actorMap.get(sortedActors[0].actorId)?.spriteRig
                    ? -830
                    : -190
                  : 10,
              },
              0
            )}
          </div>
          <div
            style={{
              position: 'absolute',
              inset: 0,
              clipPath: isVertical
                ? 'polygon(0 54%, 100% 48%, 100% 100%, 0 100%)'
                : 'polygon(53% 0, 100% 0, 100% 100%, 47% 100%)',
              backgroundColor: 'rgba(30, 10, 20, 0.28)',
            }}
          >
            {renderStagedActor(
              {
                ...sortedActors[1],
                xStart: isVertical ? 0.5 : 0.74,
                scaleMultiplier:
                  isVertical && actorMap.get(sortedActors[1].actorId)?.spriteRig
                    ? (sortedActors[1].scaleMultiplier || 1) * 0.78
                    : sortedActors[1].scaleMultiplier,
                yOffset: isVertical
                  ? actorMap.get(sortedActors[1].actorId)?.spriteRig
                    ? 12
                    : 300
                  : 10,
              },
              1
            )}
          </div>
          {/* Bold Anime Split Divider */}
          <svg width={width} height={height} style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}>
            {isVertical ? (
              <>
                <line x1={0} y1={height * 0.54} x2={width} y2={height * 0.48} stroke="#020617" strokeWidth={20} />
                <line x1={0} y1={height * 0.54} x2={width} y2={height * 0.48} stroke={palette.rimLight} strokeWidth={6} />
              </>
            ) : (
              <>
                <line x1={width * 0.53} y1={0} x2={width * 0.47} y2={height} stroke="#020617" strokeWidth={20} />
                <line x1={width * 0.53} y1={0} x2={width * 0.47} y2={height} stroke={palette.rimLight} strokeWidth={6} />
              </>
            )}
          </svg>
        </AbsoluteFill>
      )}

      {/* PLANE 3: FOREGROUND DEPTH OCCLUDERS & WEATHER (1.65x Parallax!) */}
      <AbsoluteFill style={{ transform: planeTransform(1.65) }}>
        <DramaPlane3Foreground
          setting={shot.setting}
          timeOfDay={stage.timeOfDay}
          weather={stage.weather}
          palette={palette}
          tension={tension}
          width={width}
          height={height}
        />
        {/* v7 Foreground Depth Occluders (cafe wooden table lip + coffee steam, glass boardroom table lip!) */}
        <LivingSetForegroundOccluders
          setting={shot.setting}
          width={width}
          height={height}
          disabled={
            Boolean(effectivePropInsert) ||
            Boolean(shot.titleCard) ||
            wideBlocking || isSplitComedy ||
            effectiveSceneMode === 'over_the_shoulder' ||
            sortedActors.some((a) => a.action === 'sit_typing')
          }
        />
      </AbsoluteFill>

      {/* ANIMATED 2D PROP CUTAWAY INSERT (Hidden cleanly while a full-screen Scoop cut owns the viewport!) */}
      {effectivePropInsert && !hasFullScreenScoopCue && (
        <DramaPropInsertView
          insert={effectivePropInsert}
          primaryActor={primaryActor}
          accentFallback={palette.rimLight}
          localFrame={activeSubBeat?.cutType === 'prop_flash' ? subLocalFrame : undefined}
          localDuration={activeSubBeat?.cutType === 'prop_flash' ? subSpanFrames : undefined}
        />
      )}

      {/* v16.0 SAKUGASCOOP™ LIVE ENTITY-SYNCED REAL-PHOTO BROADCAST LAYER */}
      {stage.scoopCues && stage.scoopCues.length > 0 && (
        <ScoopBroadcastLayer
          scoopCues={stage.scoopCues}
          primaryActor={primaryActor}
          accentFallback={palette.rimLight}
        />
      )}

      {/* 2D SAKUGA / ANIME DRAMATIC FX LAYER */}
      <SakugaFxLayer
        fx={effectiveSakugaFx}
        frame={subLocalFrame}
        width={width}
        height={height}
        accent={palette.rimLight}
      />

      {/* ANIME / COMIC ONOMATOPOEIA IMPACT STAMP (e.g. "ติ๊ง!!", "ห๊ะ?!", "ช็อค!") */}
      {showImpactStamp && activeImpactText && (
        <div
          style={{
            position: 'absolute',
            top: isVertical ? (effectivePropInsert?.type === 'phone_chat' ? 196 : 265) : 145,
            right: isVertical ? 54 : 112,
            transform: `scale(${impactPop.toFixed(3)}) rotate(-8deg)`,
            fontFamily: FONT_HEADING,
            fontSize: isVertical ? 80 : 78,
            fontWeight: 900,
            color: '#FDE047',
            WebkitTextStroke: '4px #090D16',
            textShadow: `0 8px 0 #090D16, 0 0 32px ${palette.accentGlow}`,
            letterSpacing: '0.04em',
            pointerEvents: 'none',
          }}
        >
          {activeImpactText}
        </div>
      )}

      {/* CLEAN FILMIC LOCATION & TIME SLATE (Suppressed during propInserts or live Scoop overlays so headers never collide!) */}
      {stage.locationSlate && !shot.titleCard && !effectivePropInsert && !hasActiveScoopCue && (
        <div
          style={{
            position: 'absolute',
            top: isVertical ? 148 : 96,
            left: isVertical ? 48 : 68,
            padding: '10px 22px',
            borderRadius: 10,
            backgroundColor: 'rgba(5, 10, 20, 0.68)',
            borderLeft: `4px solid ${palette.rimLight}`,
            backdropFilter: 'blur(6px)',
            opacity: interpolate(
              frame,
              slateFadeFrames(dur, 12),
              [0, 0.96, 0.96, 0],
              { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }
            ),
            pointerEvents: 'none',
          }}
        >
          <span
            style={{
              fontFamily: FONT_BODY,
              fontSize: isVertical ? 26 : 24,
              fontWeight: 700,
              color: '#F8FAFC',
              letterSpacing: '0.04em',
              textShadow: '0 2px 10px rgba(0,0,0,0.9)',
            }}
          >
            {stage.locationSlate}
          </span>
        </div>
      )}

      {/* Optional Sleek Title / Ending Punchline Card */}
      {shot.titleCard && (
        <AbsoluteFill
          style={{
            justifyContent: 'center',
            alignItems: 'center',
            background:
              'radial-gradient(ellipse at 50% 50%, rgba(2,6,14,0.48) 0%, rgba(2,6,14,0.88) 100%)',
            padding: isVertical ? '0 64px' : '0 160px',
            opacity: interpolate(frame, [0, 10], [0, 1], {
              extrapolateLeft: 'clamp',
              extrapolateRight: 'clamp',
            }),
          }}
        >
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 18, textAlign: 'center' }}>
            {shot.titleCard.eyebrow && (
              <div
                style={{
                  padding: '6px 18px',
                  borderRadius: 999,
                  backgroundColor: `${palette.rimLight}22`,
                  border: `1.5px solid ${palette.rimLight}`,
                  fontFamily: FONT_HEADING,
                  fontSize: isVertical ? 24 : 22,
                  fontWeight: 800,
                  color: palette.rimLight,
                  letterSpacing: '0.14em',
                }}
              >
                {shot.titleCard.eyebrow}
              </div>
            )}
            <div
              style={{
                fontFamily: FONT_HEADING,
                fontSize: isVertical ? 68 : 80,
                fontWeight: 900,
                color: '#FFFFFF',
                lineHeight: 1.18,
                whiteSpace: 'pre-line',
                textShadow: `0 6px 30px rgba(0,0,0,0.95), 0 0 28px ${palette.rimLight}66`,
              }}
            >
              {shot.titleCard.headline}
            </div>
            {shot.titleCard.subline && (
              <div
                style={{
                  fontFamily: FONT_BODY,
                  fontSize: isVertical ? 32 : 30,
                  fontWeight: 600,
                  color: '#E2E8F0',
                }}
              >
                {shot.titleCard.subline}
              </div>
            )}
          </div>
        </AbsoluteFill>
      )}

      {/* v7 Anime Film Post-Processing (Pro-Mist Halation + Micro 35mm Grain + Impact RGB Split!) */}
      <AnimeFilmPostFX
        rimLightColor={palette.rimLight}
        impactStrength={impactStrength}
        width={width}
        height={height}
      />

      {/* Flash Impact Transition Burst */}
      {flashBurst > 0.01 && (
        <AbsoluteFill
          style={{
            backgroundColor: '#FEF9C3',
            opacity: flashBurst,
            mixBlendMode: 'screen',
            pointerEvents: 'none',
          }}
        />
      )}
    </AbsoluteFill>
  );
};

/**
 * Engine v4 — Hybrid 2D Short Drama Living Stage
 * Hoists `useAudioData` ONCE outside `<CameraMotionBlur>` so multi-sample whip-pan blur
 * stays blazingly fast while powering spectral 12fps lip-sync on live staged actors!
 */
export const DramaLivingStage: React.FC<DramaLivingStageProps> = ({ project, shot }) => {
  const frame = useCurrentFrame();
  const hasAudio = Boolean(shot.audioPath && shot.audioPath.trim().length > 0);
  const resolvedSrc = hasAudio ? staticFile(shot.audioPath!) : SILENCE_FALLBACK_SRC;
  const audioData = useAudioData(resolvedSrc);

  const blurSamples = getEffectiveMotionBlurSamples(shot);
  const inBurst = blurSamples > 0 && frame <= 11;

  const viewport = (
    <DramaViewportContent
      project={project}
      shot={shot}
      audioData={audioData}
      hasAudio={hasAudio}
    />
  );

  if (inBurst) {
    return (
      <CameraMotionBlur shutterAngle={180} samples={blurSamples}>
        {viewport}
      </CameraMotionBlur>
    );
  }

  return viewport;
};
