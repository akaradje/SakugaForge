import React from 'react';
import { AbsoluteFill, Img, staticFile, useVideoConfig } from 'remotion';
import type { CinemaProject } from '../../shared/cinema-schema';
import { FONT_HEADING } from '../fonts';
import { DramaActor2D } from '../drama/DramaActor2D';
import {
  DramaPlane0Backdrop,
  DramaPlane1Set,
  DramaPlane3Foreground,
  isV4LivingSetting,
} from '../drama/DramaLivingSets';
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
 * Segments Thai text into clean word chunks so headlines NEVER split mid-word.
 */
function renderThaiSafeHeadline(text: string): React.ReactNode {
  try {
    const Segmenter = (
      Intl as unknown as {
        Segmenter?: new (
          loc: string,
          opts: { granularity: string }
        ) => { segment: (s: string) => Iterable<{ segment: string }> };
      }
    ).Segmenter;
    if (!Segmenter) return text;
    const seg = new Segmenter('th', { granularity: 'word' });
    const pieces: React.ReactNode[] = [];
    let idx = 0;
    for (const part of seg.segment(text)) {
      pieces.push(
        <span key={idx} style={{ display: 'inline-block', whiteSpace: 'pre' }}>
          {part.segment}
        </span>
      );
      idx += 1;
    }
    return pieces;
  } catch {
    return text;
  }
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

  const posterPlate = isVertical
    ? thumb.still9x16 || thumb.still16x9
    : thumb.still16x9 || thumb.still9x16;

  if (posterPlate && posterPlate.trim().length > 0) {
    return (
      <AbsoluteFill style={{ backgroundColor: '#03050A', overflow: 'hidden' }}>
        <Img
          src={staticFile(posterPlate.replace(/^\/+/, ''))}
          style={{
            width: '100%',
            height: '100%',
            objectFit: 'cover',
            objectPosition: isVertical ? '54% 40%' : '62% 38%',
          }}
        />
        {/* Theatrical poster readability scrim */}
        <AbsoluteFill
          style={{
            background: isVertical
              ? 'linear-gradient(180deg, rgba(2,6,14,0.84) 0%, rgba(2,6,14,0.18) 38%, rgba(2,6,14,0.22) 64%, rgba(2,6,14,0.92) 100%)'
              : 'linear-gradient(90deg, rgba(2,6,14,0.9) 0%, rgba(2,6,14,0.58) 44%, rgba(2,6,14,0.08) 78%, rgba(2,6,14,0.3) 100%)',
          }}
        />
        <CinemaLighting
          colorGradePreset={thumb.colorGradePreset}
          rimLightIntensity={0.8}
          vignetteStrength={0.78}
          emotionalTension={9}
          isVertical={isVertical}
          isIllustrated
        />
        <div
          style={{
            position: 'absolute',
            left: isVertical ? 64 : 96,
            right: isVertical ? 64 : '45%',
            top: isVertical ? undefined : '50%',
            bottom: isVertical ? 190 : undefined,
            transform: isVertical ? 'none' : 'translateY(-50%)',
            display: 'flex',
            flexDirection: 'column',
            alignItems: isVertical ? 'center' : 'flex-start',
            gap: 18,
          }}
        >
          <div
            style={{
              padding: '8px 22px',
              borderRadius: 8,
              backgroundColor: 'rgba(245, 158, 11, 0.92)',
              color: '#030712',
              fontFamily: FONT_HEADING,
              fontSize: isVertical ? 26 : 24,
              fontWeight: 900,
              letterSpacing: '0.14em',
              boxShadow: '0 0 28px rgba(245, 158, 11, 0.55)',
            }}
          >
            {thumb.badge}
          </div>
          <div
            style={{
              fontFamily: FONT_HEADING,
              fontSize: isVertical ? 90 : 92,
              fontWeight: 900,
              lineHeight: 1.08,
              color: '#FFFFFF',
              textAlign: isVertical ? 'center' : 'left',
              textShadow: `0 8px 34px rgba(0,0,0,0.98), 0 0 24px ${palette.rimLight}`,
            }}
          >
            {renderThaiSafeHeadline(thumb.headline)}
          </div>
          {project.subtitle && (
            <div
              style={{
                fontFamily: FONT_HEADING,
                fontSize: isVertical ? 32 : 28,
                fontWeight: 600,
                color: palette.subtitleAccent,
                textAlign: isVertical ? 'center' : 'left',
                textShadow: '0 4px 18px rgba(0,0,0,0.98)',
              }}
            >
              {project.subtitle}
            </div>
          )}
        </div>
      </AbsoluteFill>
    );
  }

  const isV4 = project.engine === '2d-drama-v4' || isV4LivingSetting(thumb.setting);
  const firstStage = project.shots.find((s) => s.dramaStage)?.dramaStage;
  const hybridBg = isVertical
    ? firstStage?.backgroundPlate9x16 || firstStage?.backgroundPlate16x9
    : firstStage?.backgroundPlate16x9 || firstStage?.backgroundPlate9x16;

  return (
    <AbsoluteFill style={{ backgroundColor: '#03050A', overflow: 'hidden' }}>
      {isV4 && hybridBg ? (
        <Img
          src={staticFile(hybridBg.replace(/^\/+/, ''))}
          style={{
            width: '100%',
            height: '100%',
            objectFit: 'cover',
            filter: 'brightness(0.84) contrast(1.06)',
          }}
        />
      ) : isV4 ? (
        <>
          <DramaPlane0Backdrop
            setting={thumb.setting}
            timeOfDay={firstStage?.timeOfDay || 'night'}
            weather={firstStage?.weather || 'rain_light'}
            palette={palette}
            tension={9}
            width={width}
            height={height}
          />
          <DramaPlane1Set
            setting={thumb.setting}
            timeOfDay={firstStage?.timeOfDay || 'night'}
            weather={firstStage?.weather || 'rain_light'}
            palette={palette}
            tension={9}
            width={width}
            height={height}
          />
        </>
      ) : (
        <>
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
        </>
      )}

      {/* Dramatic Poster Actor Staging */}
      {isV4 ? (
        <AbsoluteFill>
          {rival && (
            <div
              style={{
                position: 'absolute',
                right: isVertical ? -40 : 40,
                bottom: rival.spriteRig ? (isVertical ? -20 : 56) : undefined,
                top: rival.spriteRig ? undefined : isVertical ? 540 : 120,
              }}
            >
              <DramaActor2D
                actor={rival}
                acting={rivalPose}
                angle="three_quarter_left"
                action="lean_in"
                expression="scheming_glasses"
                heldProp="none"
                animeFx="glasses_glint"
                rimLightColor={palette.accentGlow}
                rimLightIntensity={0.95}
                setting={thumb.setting}
                actFrame={12}
                shotProgress={0.5}
                scale={rival.spriteRig ? (isVertical ? 1.72 : 1.24) : isVertical ? 1.55 : 1.35}
                dimFactor={0.94}
              />
            </div>
          )}
          <div
            style={{
              position: 'absolute',
              left: isVertical ? (rival ? -18 : '50%') : undefined,
              right: isVertical ? undefined : rival ? 345 : 110,
              bottom: hero.spriteRig ? (isVertical ? -20 : 56) : undefined,
              top: hero.spriteRig ? undefined : isVertical ? 600 : 100,
              transform: isVertical && !rival ? 'translateX(-50%)' : 'none',
            }}
          >
            <DramaActor2D
              actor={hero}
              acting={heroPose}
              angle="three_quarter_right"
              action="check_phone"
              expression="shock_wide"
              heldProp="smartphone"
              animeFx={hero.spriteRig ? 'none' : 'sweat_drop'}
              rimLightColor={palette.rimLight}
              rimLightIntensity={1.0}
              setting={thumb.setting}
              actFrame={10}
              shotProgress={0.5}
              scale={hero.spriteRig ? (isVertical ? 1.84 : 1.24) : isVertical ? 1.85 : 1.48}
            />
          </div>
        </AbsoluteFill>
      ) : isVertical ? (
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

      {isV4 ? (
        <DramaPlane3Foreground
          setting={thumb.setting}
          timeOfDay={firstStage?.timeOfDay || 'night'}
          weather={firstStage?.weather || 'rain_light'}
          palette={palette}
          tension={9}
          width={width}
          height={height}
        />
      ) : (
        <CinemaPlane3Foreground
          setting={thumb.setting}
          palette={palette}
          tension={9}
          width={width}
          height={height}
        />
      )}

      <CinemaLighting
        colorGradePreset={thumb.colorGradePreset}
        rimLightIntensity={0.85}
        vignetteStrength={0.78}
        emotionalTension={9}
        isVertical={isVertical}
        isIllustrated={Boolean(isV4 && hybridBg)}
      />

      {/* Poster Text Readability Scrim so headline pops cleanly without clashing with background */}
      <AbsoluteFill
        style={{
          background: isVertical
            ? 'linear-gradient(180deg, rgba(2,6,14,0.82) 0%, rgba(2,6,14,0.44) 28%, transparent 52%)'
            : 'linear-gradient(90deg, rgba(2,6,14,0.82) 0%, rgba(2,6,14,0.48) 38%, transparent 62%)',
          pointerEvents: 'none',
        }}
      />

      {/* Poster Headline & Badge Typography */}
      <div
        style={{
          position: 'absolute',
          left: isVertical ? 60 : 84,
          right: isVertical ? 60 : '52%',
          top: isVertical ? 195 : '50%',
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
