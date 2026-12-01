import React from 'react';
import { AbsoluteFill, useVideoConfig } from 'remotion';
import type { CinemaProject } from '../../shared/cinema-schema';
import { FONT_HEADING } from '../fonts';
import { COLOR_GRADE_PALETTES, CinemaLighting } from './CinemaLighting';
import {
  CinemaPlane0Sky,
  CinemaPlane1Midground,
  CinemaPlane3Foreground,
} from './CinemaWorldPlanes';
import { CinemaActorStage as CinemaActor } from './RiveActorRenderer';
import { getStaticActingPose } from './useProceduralActing';

export interface CinemaThumbnailProps {
  project: CinemaProject;
}

/**
 * High-CTR Cinema Poster Thumbnail (supports both 9:16 TikTok Cover & 16:9 YouTube/Cinema Poster)
 */
export const CinemaThumbnail: React.FC<CinemaThumbnailProps> = ({ project }) => {
  const { width, height } = useVideoConfig();
  const isVertical = height > width;

  const thumb = project.thumbnail || {
    headline: project.title,
    badge: '2D CINEMA ENGINE',
    colorGradePreset: project.shots[0]?.lighting.colorGradePreset || 'cyber_teal_orange',
    heroActorId: project.actors[0]?.id,
    setting: project.shots[0]?.setting || 'cyber_alley',
  };

  const palette = COLOR_GRADE_PALETTES[thumb.colorGradePreset];
  const hero =
    project.actors.find((a) => a.id === thumb.heroActorId) || project.actors[0];
  const rival = project.actors.find((a) => a.id !== hero.id);

  const heroPose = getStaticActingPose('speaking_urgent', 'camera', 9);
  const rivalPose = getStaticActingPose('idle_tense', 'left', 8);

  return (
    <AbsoluteFill style={{ backgroundColor: '#03050A', overflow: 'hidden' }}>
      <CinemaPlane0Sky
        setting={thumb.setting}
        palette={palette}
        tension={9}
        width={width}
        height={height}
      />
      <CinemaPlane1Midground
        setting={thumb.setting}
        palette={palette}
        tension={9}
        width={width}
        height={height}
      />

      {/* Dramatic Poster Actor Staging */}
      {isVertical ? (
        <AbsoluteFill>
          {rival && (
            <div style={{ position: 'absolute', right: -110, top: 470, opacity: 0.78 }}>
              <CinemaActor
                actor={rival}
                acting={rivalPose}
                rigState="idle_tense"
                rimLightColor={palette.accentGlow}
                rimLightIntensity={0.95}
                flip
                scale={1.55}
              />
            </div>
          )}
          <div
            style={{
              position: 'absolute',
              left: rival ? -30 : '50%',
              top: 520,
              transform: rival ? 'none' : 'translateX(-50%)',
            }}
          >
            <CinemaActor
              actor={hero}
              acting={heroPose}
              rigState="speaking_urgent"
              rimLightColor={palette.rimLight}
              rimLightIntensity={1.0}
              scale={2.05}
            />
          </div>
        </AbsoluteFill>
      ) : (
        <AbsoluteFill>
          {rival && (
            <div style={{ position: 'absolute', right: 70, top: 120, opacity: 0.85 }}>
              <CinemaActor
                actor={rival}
                acting={rivalPose}
                rigState="idle_tense"
                rimLightColor={palette.accentGlow}
                rimLightIntensity={0.95}
                flip
                scale={1.68}
              />
            </div>
          )}
          <div style={{ position: 'absolute', right: rival ? 390 : 140, top: 80 }}>
            <CinemaActor
              actor={hero}
              acting={heroPose}
              rigState="speaking_urgent"
              rimLightColor={palette.rimLight}
              rimLightIntensity={1.0}
              scale={1.88}
            />
          </div>
        </AbsoluteFill>
      )}

      <CinemaPlane3Foreground
        setting={thumb.setting}
        palette={palette}
        tension={9}
        width={width}
        height={height}
      />

      <CinemaLighting
        colorGradePreset={thumb.colorGradePreset}
        rimLightIntensity={0.95}
        vignetteStrength={0.85}
        emotionalTension={9}
        isVertical={isVertical}
      />

      {/* Poster Headline & Badge Typography */}
      <div
        style={{
          position: 'absolute',
          left: isVertical ? 60 : 88,
          right: isVertical ? 60 : '44%',
          top: isVertical ? 230 : '50%',
          transform: isVertical ? 'none' : 'translateY(-50%)',
          display: 'flex',
          flexDirection: 'column',
          alignItems: isVertical ? 'center' : 'flex-start',
          gap: 18,
        }}
      >
        <div
          style={{
            padding: '10px 24px',
            borderRadius: 999,
            backgroundColor: palette.accentGlow,
            color: '#030712',
            fontFamily: FONT_HEADING,
            fontSize: isVertical ? 28 : 26,
            fontWeight: 900,
            letterSpacing: '0.12em',
            boxShadow: `0 0 28px ${palette.accentGlow}`,
          }}
        >
          {thumb.badge}
        </div>
        <div
          style={{
            fontFamily: FONT_HEADING,
            fontSize: isVertical ? 96 : 94,
            fontWeight: 900,
            lineHeight: 1.08,
            color: '#FFFFFF',
            textAlign: isVertical ? 'center' : 'left',
            textShadow: `0 8px 34px rgba(0,0,0,0.95), 0 0 28px ${palette.rimLight}`,
          }}
        >
          {thumb.headline}
        </div>
        {project.subtitle && (
          <div
            style={{
              fontFamily: FONT_HEADING,
              fontSize: isVertical ? 34 : 30,
              fontWeight: 600,
              color: palette.subtitleAccent,
              textAlign: isVertical ? 'center' : 'left',
              textShadow: '0 4px 16px rgba(0,0,0,0.95)',
            }}
          >
            {project.subtitle}
          </div>
        )}
      </div>
    </AbsoluteFill>
  );
};
