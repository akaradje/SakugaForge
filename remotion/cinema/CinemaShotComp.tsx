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
import { CinemaCameraRig } from './CinemaCameraRig';
import { CinemaCaptions } from './CinemaCaptions';
import { COLOR_GRADE_PALETTES, CinemaLighting } from './CinemaLighting';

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
  const hudOpacity = interpolate(frame, [4, 14, Math.max(18, durationInFrames - 10), durationInFrames], [0, 0.92, 0.92, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: Easing.out(Easing.quad),
  });

  const voiceOffsetSec = shot.voiceOffsetSec ?? shot.performance.prePauseSec ?? 0.4;
  const prePauseFrames = Math.max(0, Math.round(voiceOffsetSec * fps));
  const startFromFrames = voiceOffsetSec < 0 ? Math.round(Math.abs(voiceOffsetSec) * fps) : 0;

  return (
    <AbsoluteFill style={{ backgroundColor: '#03050A' }}>
      {/* 2.5D 4-Plane Camera Rig + Conditional Motion Blur + Procedural Rig */}
      <CinemaCameraRig
        shot={shot}
        primaryActor={primaryActor}
        secondaryActor={secondaryActor}
      />

      {/* Cinema Color Grading LUT, Rim Bloom, Vignette, Film Grain & Anamorphic Bars */}
      <CinemaLighting
        colorGradePreset={shot.lighting.colorGradePreset}
        rimLightIntensity={shot.lighting.rimLightIntensity}
        vignetteStrength={shot.lighting.vignetteStrength}
        emotionalTension={shot.emotionalTension}
        isVertical={isVertical}
      />

      {/* Minimal Diegetic Cinema Slate / Location Note (TikTok Safe-Zone Compliant!) */}
      {shot.hudNote && (
        <div
          style={{
            position: 'absolute',
            top: isVertical ? 250 : 88,
            left: isVertical ? 44 : 64,
            display: 'flex',
            alignItems: 'center',
            gap: 12,
            opacity: hudOpacity,
            pointerEvents: 'none',
          }}
        >
          <div
            style={{
              width: 4,
              height: 30,
              borderRadius: 2,
              backgroundColor: palette.rimLight,
              boxShadow: `0 0 12px ${palette.rimLight}`,
            }}
          />
          <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <span
              style={{
                fontFamily: FONT_HEADING,
                fontSize: isVertical ? 18 : 16,
                fontWeight: 700,
                letterSpacing: '0.16em',
                color: palette.rimLight,
              }}
            >
              {ACT_ROMAN[shot.actNumber]} • {shot.shotId.toUpperCase()}
            </span>
            <span
              style={{
                fontFamily: FONT_HEADING,
                fontSize: isVertical ? 23 : 20,
                fontWeight: 600,
                letterSpacing: '0.08em',
                color: '#F8FAFC',
                textShadow: '0 2px 10px rgba(0,0,0,0.9)',
              }}
            >
              {shot.hudNote}
            </span>
          </div>
        </div>
      )}

      {/* Frame-Driven Silky Thai Cinema Captions */}
      <CinemaCaptions
        dialogue={shot.audio.dialogueTh}
        captions={shot.captions}
        speakerName={primaryActor.name}
        accentColor={palette.subtitleAccent}
        prePauseSec={shot.performance.prePauseSec}
      />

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
