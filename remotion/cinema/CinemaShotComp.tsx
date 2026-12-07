import React from 'react';
import {
  AbsoluteFill,
  Audio,
  Easing,
  Sequence,
  interpolate,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import {
  getCinemaShotDurationInFrames,
  type CinemaActor,
  type CinemaProject,
  type CinemaShot,
} from '../../shared/cinema-schema';
import { FONT_HEADING } from '../fonts';
import { DramaLivingStage } from '../drama/DramaLivingStage';
import { CinemaCameraRig } from './CinemaCameraRig';
import { CinemaCaptions } from './CinemaCaptions';
import { CinemaIllustratedStage } from './CinemaIllustratedStage';
import { COLOR_GRADE_PALETTES, CinemaLighting } from './CinemaLighting';
import { slateFadeFrames } from './slateTiming';

export interface CinemaShotCompProps {
  project: CinemaProject;
  shotIndex: number;
  /** When true (Remotion Studio preview), plays local shot audio; set false during silent cached shot renders */
  enablePreviewAudio?: boolean;
}

export interface CinemaFullPreviewProps {
  project: CinemaProject;
}

const ACT_ROMAN: Record<1 | 2 | 3, string> = {
  1: 'ACT I',
  2: 'ACT II',
  3: 'ACT III',
};

const ShotFrame: React.FC<{
  project: CinemaProject;
  shot: CinemaShot;
  enablePreviewAudio?: boolean;
}> = ({ project, shot, enablePreviewAudio = false }) => {
  const frame = useCurrentFrame();
  const { fps, width, height, durationInFrames } = useVideoConfig();
  const isVertical = height > width;
  const palette = COLOR_GRADE_PALETTES[shot.lighting.colorGradePreset];

  const actorMap = new Map<string, CinemaActor>(project.actors.map((a) => [a.id, a]));
  const primaryActor = actorMap.get(shot.performance.actorId) || project.actors[0];
  const secondaryActor = shot.performance.secondaryActorId
    ? actorMap.get(shot.performance.secondaryActorId)
    : project.actors.find((a) => a.id !== primaryActor.id);

  // Crisp 4-frame cinema exposure fade-in on Act starts
  const hudOpacity = interpolate(frame, slateFadeFrames(durationInFrames, 10), [0, 0.92, 0.92, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: Easing.out(Easing.quad),
  });

  const voiceOffsetSec = shot.voiceOffsetSec ?? shot.performance.prePauseSec ?? 0.4;
  const prePauseFrames = Math.max(0, Math.round(voiceOffsetSec * fps));
  const startFromFrames = voiceOffsetSec < 0 ? Math.round(Math.abs(voiceOffsetSec) * fps) : 0;

  const beats = shot.visualBeats ?? [];
  const hasActionSequence = shot.dramaStage?.useActionPlates && beats.length > 0 &&
    beats.every(b => b.kind === 'illustrated' && (b.still16x9 || b.still9x16));
  const hasDramaStage = Boolean(shot.dramaStage) && !hasActionSequence;
  const locationNote = hasActionSequence ? shot.dramaStage?.locationSlate || shot.hudNote : shot.hudNote;
  const hasIllustratedPlates = Boolean(
    !hasDramaStage &&
      shot.visualBeats &&
      shot.visualBeats.some((b) => b.kind !== 'vector_stage' && (b.still16x9 || b.still9x16))
  );

  // Use character-coded accent for speaker eyebrow clarity (e.g. cyan for Kin, amber for VELA-CORE)
  const speakerAccent = primaryActor.accentColor || palette.subtitleAccent;

  return (
    <AbsoluteFill style={{ backgroundColor: '#03050A' }}>
      {/* Engine v4: Hybrid 2D Short Drama Living Stage -> v3 Illustrated Stage -> v2 2.5D Vector Rig */}
      {hasDramaStage ? (
        <DramaLivingStage project={project} shot={shot} />
      ) : hasIllustratedPlates ? (
        <CinemaIllustratedStage shot={shot} primaryActor={primaryActor} />
      ) : (
        <CinemaCameraRig
          shot={shot}
          primaryActor={primaryActor}
          secondaryActor={secondaryActor}
        />
      )}

      {/* Cinema Color Grading LUT, Rim Bloom, Vignette, Film Grain & Anamorphic Bars */}
      <CinemaLighting
        colorGradePreset={shot.lighting.colorGradePreset}
        rimLightIntensity={shot.lighting.rimLightIntensity}
        vignetteStrength={shot.lighting.vignetteStrength}
        emotionalTension={shot.emotionalTension}
        isVertical={isVertical}
        isIllustrated={hasIllustratedPlates || hasDramaStage}
        presentationMode={project.presentationMode}
      />

      {/* Minimal Diegetic Cinema Slate / Location Note (Suppressed when v4 locationSlate owns top-left!) */}
      {locationNote && !shot.titleCard && !(hasDramaStage && shot.dramaStage?.locationSlate) && (
        <div
          style={{
            position: 'absolute',
            top: isVertical ? 148 : 96,
            left: isVertical ? 44 : 62,
            display: 'flex',
            alignItems: 'center',
            gap: 10,
            opacity: hudOpacity,
            pointerEvents: 'none',
            padding:
              project.presentationMode === 'blockbuster_vertical'
                ? '7px 16px 7px 12px'
                : '6px 14px 6px 10px',
            borderRadius: project.presentationMode === 'blockbuster_vertical' ? 4 : 8,
            backgroundColor: hasIllustratedPlates ? 'rgba(3, 8, 16, 0.56)' : 'transparent',
            backdropFilter: hasIllustratedPlates ? 'blur(6px)' : undefined,
          }}
        >
          <div
            style={{
              width: 3.5,
              height: project.presentationMode === 'blockbuster_vertical' ? 22 : 28,
              borderRadius: 2,
              backgroundColor:
                project.presentationMode === 'blockbuster_vertical'
                  ? palette.accentGlow
                  : palette.rimLight,
              boxShadow: `0 0 10px ${project.presentationMode === 'blockbuster_vertical' ? palette.accentGlow : palette.rimLight}`,
            }}
          />
          <div style={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            {!hasActionSequence && project.presentationMode !== 'blockbuster_vertical' && (
              <span
                style={{
                  fontFamily: FONT_HEADING,
                  fontSize: isVertical ? 15 : 14,
                  fontWeight: 700,
                  letterSpacing: '0.16em',
                  color: palette.rimLight,
                }}
              >
                {ACT_ROMAN[shot.actNumber]} • {shot.shotId.toUpperCase()}
              </span>
            )}
            <span
              style={{
                fontFamily: FONT_HEADING,
                fontSize: isVertical ? 20 : 18,
                fontWeight: 600,
                letterSpacing:
                  project.presentationMode === 'blockbuster_vertical' ? '0.12em' : '0.08em',
                color: '#F8FAFC',
                textShadow: '0 2px 10px rgba(0,0,0,0.95)',
              }}
            >
              {locationNote}
            </span>
          </div>
        </div>
      )}

      {/* Frame-Driven Silky Thai Cinema Captions (always isolated ABOVE all stages & Scoop layers!) */}
      <AbsoluteFill style={{ zIndex: 80, pointerEvents: 'none' }}>
        <CinemaCaptions
          dialogue={shot.audio.dialogueTh}
          captions={shot.captions}
          captions9x16={shot.captions9x16}
          speakerName={primaryActor.name}
          accentColor={speakerAccent}
          prePauseSec={shot.performance.prePauseSec}
          presentationMode={project.presentationMode}
          emotionTag={shot.audio.voiceEmotionTag}
        />
      </AbsoluteFill>

      {/* Optional Studio Preview Audio (disabled during Engine 5 silent shot cache rendering, since FFmpeg muxes mastered -14 LUFS audio) */}
      {enablePreviewAudio && shot.audioPath && (
        <Sequence from={prePauseFrames}>
          <Audio src={staticFile(shot.audioPath)} startFrom={startFromFrames} />
        </Sequence>
      )}
    </AbsoluteFill>
  );
};

/**
 * Single-Shot Composition (rendered individually & cached by SHA-256 hash in Engine 5)
 */
export const CinemaShotComp: React.FC<CinemaShotCompProps> = ({
  project,
  shotIndex,
  enablePreviewAudio = false,
}) => {
  const shot = project.shots[shotIndex] || project.shots[0];
  return (
    <ShotFrame
      project={project}
      shot={shot}
      enablePreviewAudio={enablePreviewAudio}
    />
  );
};

/**
 * Full-Film Interactive Preview Composition (for `npm run remotion:studio`)
 */
export const CinemaFullPreviewComp: React.FC<CinemaFullPreviewProps> = ({
  project,
}) => {
  const fps = project.fps || 24;
  let cursor = 0;

  return (
    <AbsoluteFill style={{ backgroundColor: '#03050A' }}>
      {project.shots.map((shot, idx) => {
        const dur = getCinemaShotDurationInFrames(shot, fps);
        const from = cursor;
        cursor += dur;
        return (
          <Sequence key={`${shot.shotId}-${idx}`} from={from} durationInFrames={dur}>
            <ShotFrame project={project} shot={shot} enablePreviewAudio />
          </Sequence>
        );
      })}
    </AbsoluteFill>
  );
};
