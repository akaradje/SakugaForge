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

  // ==================== v10.0.1 REAL-NEWS × ANIME MAGAZINE COMPOSITE COVER ====================
  if (thumb.newsImagePath && thumb.newsImagePath.trim().length > 0 && !posterPlate) {
    const newsImgSrc = staticFile(thumb.newsImagePath.replace(/^\/+/, ''));
    const newsPostSrc = thumb.newsPostImagePath
      ? staticFile(thumb.newsPostImagePath.replace(/^\/+/, ''))
      : '';
    const backdropRel =
      thumb.brollBackdropPath ||
      project.shots.find((s) => s.dramaStage?.backgroundPlate16x9)?.dramaStage?.backgroundPlate16x9;
    const backdropSrc = backdropRel ? staticFile(backdropRel.replace(/^\/+/, '')) : '';
    const channelName = project.channelWatermark?.channelName || 'รู้บ้าง อินบ้าง';
    const channelHandle = project.channelWatermark?.handle || '@roobanginbang';
    const logoSrc = staticFile('branding/roobanginbang/roobang_v1_dark_spark.png');

    // Highlight key phrase inside headline (e.g. radiant gold spotlight on the main hook!)
    const renderHeadlineWithHighlight = () => {
      const hl = thumb.highlightPhrase?.trim();
      if (hl && thumb.headline.includes(hl)) {
        const idx = thumb.headline.indexOf(hl);
        const before = thumb.headline.slice(0, idx).trim();
        const after = thumb.headline.slice(idx + hl.length).trim();
        return (
          <>
            {before && (
              <div style={{ color: '#FFFFFF' }}>{renderThaiSafeHeadline(before)}</div>
            )}
            <div
              style={{
                background: 'linear-gradient(180deg, #FFFBEB 0%, #FDE047 48%, #F59E0B 100%)',
                WebkitBackgroundClip: 'text',
                WebkitTextFillColor: 'transparent',
                filter: 'drop-shadow(0 6px 24px rgba(251, 191, 36, 0.62))',
              }}
            >
              {renderThaiSafeHeadline(hl)}
            </div>
            {after && (
              <div style={{ color: '#F8FAFC', fontSize: isVertical ? 66 : 62 }}>
                {renderThaiSafeHeadline(after)}
              </div>
            )}
          </>
        );
      }
      return <div style={{ color: '#FFFFFF' }}>{renderThaiSafeHeadline(thumb.headline)}</div>;
    };

    if (isVertical) {
      // 9:16 TikTok / Reels Real-News Magazine Cover (1080 × 1920)
      return (
        <AbsoluteFill style={{ backgroundColor: '#050914', overflow: 'hidden' }}>
          {/* Layer 1: Atmospheric B-Roll / Painted Backdrop */}
          {backdropSrc && (
            <Img
              src={backdropSrc}
              style={{
                position: 'absolute',
                inset: 0,
                width: '100%',
                height: '100%',
                objectFit: 'cover',
                transform: 'scale(1.1)',
                filter: 'blur(4px) brightness(0.56) saturate(1.24)',
              }}
            />
          )}
          <AbsoluteFill
            style={{
              background:
                'radial-gradient(circle at 50% 42%, rgba(245,158,11,0.14) 0%, rgba(6,11,24,0.62) 54%, rgba(3,6,14,0.92) 100%)',
            }}
          />
          {/* Subtle Editorial Grid Accent */}
          <AbsoluteFill
            style={{
              backgroundImage:
                'linear-gradient(rgba(255,255,255,0.035) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.035) 1px, transparent 1px)',
              backgroundSize: '64px 64px',
              opacity: 0.5,
            }}
          />

          {/* Layer 2: Top Masthead & High-CTR Typography (y = 74..485) */}
          <div
            style={{
              position: 'absolute',
              top: 74,
              left: 48,
              right: 48,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: 12,
              zIndex: 30,
            }}
          >
            {/* Top Status Row */}
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap', justifyContent: 'center' }}>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                  padding: '8px 20px',
                  borderRadius: 999,
                  backgroundColor: '#DC2626',
                  color: '#FFFFFF',
                  fontFamily: FONT_HEADING,
                  fontSize: 23,
                  fontWeight: 900,
                  letterSpacing: '0.1em',
                  boxShadow: '0 0 26px rgba(220, 38, 38, 0.72)',
                }}
              >
                <span style={{ width: 10, height: 10, borderRadius: '50%', backgroundColor: '#FEF08A', display: 'inline-block' }} />
                {thumb.badge || 'REAL NEWS'}
              </div>
              {thumb.newsSourceBadge && (
                <div
                  style={{
                    padding: '8px 18px',
                    borderRadius: 999,
                    backgroundColor: 'rgba(15, 23, 42, 0.88)',
                    border: '1.5px solid rgba(251, 191, 36, 0.55)',
                    color: '#FDE68A',
                    fontFamily: FONT_HEADING,
                    fontSize: 22,
                    fontWeight: 800,
                  }}
                >
                  {thumb.newsSourceBadge}
                </div>
              )}
            </div>

            {thumb.kickerText && (
              <div
                style={{
                  fontFamily: FONT_HEADING,
                  fontSize: 31,
                  fontWeight: 800,
                  color: '#7DD3FC',
                  letterSpacing: '0.05em',
                  textShadow: '0 4px 16px rgba(0,0,0,0.95)',
                }}
              >
                {thumb.kickerText}
              </div>
            )}

            <div
              style={{
                fontFamily: FONT_HEADING,
                fontSize: (() => {
                  const h = thumb.headline || '';
                  // Count CJK full-width characters as 1.85x width so Japanese/Chinese/Korean never wrap awkwardly!
                  const visualW = Array.from(h).reduce(
                    (sum, ch) => sum + (/[\u3000-\u9FFF\uAC00-\uD7AF\uFF01-\uFF60]/.test(ch) ? 1.85 : 1),
                    0
                  );
                  return visualW > 32 ? 64 : visualW > 24 ? 72 : 84;
                })(),
                fontWeight: 900,
                lineHeight: 1.06,
                textAlign: 'center',
                textShadow: '0 10px 34px rgba(0,0,0,0.98)',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: 2,
              }}
            >
              {renderHeadlineWithHighlight()}
            </div>

            {project.subtitle && (
              <div
                style={{
                  maxWidth: 920,
                  maxHeight: 68,
                  fontFamily: FONT_HEADING,
                  fontSize: 24,
                  fontWeight: 600,
                  color: '#E2E8F0',
                  textAlign: 'center',
                  lineHeight: 1.25,
                  display: '-webkit-box',
                  WebkitLineClamp: 2,
                  WebkitBoxOrient: 'vertical',
                  overflow: 'hidden',
                  textShadow: '0 4px 16px rgba(0,0,0,0.98)',
                }}
              >
                {project.subtitle}
              </div>
            )}
          </div>

          {/* Layer 3: Centerpiece REAL NEWS Broadcast Photo + Tilted X-Post Card (y = 515..1030) */}
          <div
            style={{
              position: 'absolute',
              top: 512,
              left: 52,
              right: 52,
              height: 515,
              zIndex: 25,
            }}
          >
            <div
              style={{
                width: '100%',
                height: 492,
                borderRadius: 30,
                overflow: 'hidden',
                position: 'relative',
                border: '3px solid rgba(251, 191, 36, 0.92)',
                backgroundColor: '#050814',
                boxShadow:
                  '0 28px 70px rgba(0,0,0,0.88), 0 0 46px rgba(245, 158, 11, 0.36)',
              }}
            >
              <Img
                src={newsImgSrc}
                style={{
                  width: '100%',
                  height: '100%',
                  objectFit: 'cover',
                  objectPosition: '50% 22%',
                  filter: 'contrast(1.06) saturate(1.06)',
                }}
              />
              {/* Bottom Readability Strip Inside News Frame */}
              <div
                style={{
                  position: 'absolute',
                  left: 0,
                  right: 0,
                  bottom: 0,
                  padding: '36px 26px 18px',
                  background:
                    'linear-gradient(180deg, transparent 0%, rgba(4,8,18,0.88) 55%, rgba(4,8,18,0.96) 100%)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 4,
                  paddingRight: newsPostSrc ? 265 : 26,
                }}
              >
                <span
                  style={{
                    fontFamily: FONT_HEADING,
                    fontSize: 18,
                    fontWeight: 900,
                    color: '#FBBF24',
                    letterSpacing: '0.12em',
                  }}
                >
                  VERIFIED LIVE FOOTAGE
                </span>
                <span
                  style={{
                    fontFamily: FONT_HEADING,
                    fontSize: 24,
                    fontWeight: 800,
                    color: '#FFFFFF',
                    lineHeight: 1.24,
                  }}
                >
                  {thumb.newsQuoteCaption || '“Conventional money may no longer be relevant in 10 years.”'}
                </span>
              </div>
            </div>

            {/* Tilted Real Social Post Card Floating on Bottom-Right Corner of News Frame */}
            {newsPostSrc && (
              <div
                style={{
                  position: 'absolute',
                  right: -8,
                  bottom: -14,
                  width: 248,
                  height: 326,
                  borderRadius: 18,
                  overflow: 'hidden',
                  backgroundColor: '#FFFFFF',
                  border: '3px solid #FFFFFF',
                  boxShadow:
                    '0 24px 52px rgba(0,0,0,0.9), 0 0 28px rgba(56, 189, 248, 0.45)',
                  transform: 'rotate(4deg)',
                }}
              >
                <Img
                  src={newsPostSrc}
                  style={{
                    width: '100%',
                    height: '100%',
                    objectFit: 'cover',
                    objectPosition: '50% 0%',
                  }}
                />
              </div>
            )}
          </div>

          {/* Layer 4: Fresh Anime Hosts Rising Cleanly Below Real News Frame */}
          <AbsoluteFill style={{ zIndex: 20 }}>
            {rival && (
              <div
                style={{
                  position: 'absolute',
                  right: -24,
                  bottom: -95,
                }}
              >
                <DramaActor2D
                  actor={rival}
                  acting={rivalPose}
                  angle="three_quarter_left"
                  action="lean_in"
                  expression="smug"
                  heldProp="none"
                  animeFx="none"
                  rimLightColor="#38BDF8"
                  rimLightIntensity={0.95}
                  setting={thumb.setting}
                  actFrame={12}
                  shotProgress={0.5}
                  scale={1.4}
                  dimFactor={0.96}
                />
              </div>
            )}
            <div
              style={{
                position: 'absolute',
                left: rival ? -16 : '50%',
                bottom: -95,
                transform: rival ? 'none' : 'translateX(-50%)',
              }}
            >
              <DramaActor2D
                actor={hero}
                acting={heroPose}
                angle="three_quarter_right"
                action="idle"
                expression="neutral"
                heldProp="none"
                animeFx="none"
                rimLightColor="#F59E0B"
                rimLightIntensity={1.0}
                setting={thumb.setting}
                actFrame={10}
                shotProgress={0.5}
                scale={1.46}
              />
            </div>
          </AbsoluteFill>

          {/* Bottom Anchor Scrim & Channel Brand Signature */}
          <div
            style={{
              position: 'absolute',
              left: 0,
              right: 0,
              bottom: 0,
              height: 195,
              background:
                'linear-gradient(180deg, transparent 0%, rgba(3,6,14,0.88) 70%, rgba(3,6,14,0.98) 100%)',
              zIndex: 28,
              display: 'flex',
              alignItems: 'flex-end',
              justifyContent: 'center',
              paddingBottom: 38,
            }}
          >
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 14,
                padding: '9px 26px 9px 14px',
                borderRadius: 999,
                backgroundColor: 'rgba(10, 16, 30, 0.92)',
                border: '1.5px solid rgba(251, 191, 36, 0.6)',
                boxShadow: '0 10px 28px rgba(0,0,0,0.75)',
              }}
            >
              <Img
                src={logoSrc}
                style={{
                  width: 44,
                  height: 44,
                  borderRadius: '50%',
                  objectFit: 'cover',
                  border: '1.5px solid rgba(251, 191, 36, 0.7)',
                }}
              />
              <span
                style={{
                  fontFamily: FONT_HEADING,
                  fontSize: 28,
                  fontWeight: 900,
                  color: '#FDE68A',
                }}
              >
                {channelName}
              </span>
              <span
                style={{
                  fontFamily: FONT_HEADING,
                  fontSize: 22,
                  fontWeight: 700,
                  color: '#94A3B8',
                }}
              >
                {channelHandle}
              </span>
            </div>
          </div>
        </AbsoluteFill>
      );
    }

    // 16:9 YouTube / Cinema Real-News × Anime Poster (1920 × 1080)
    return (
      <AbsoluteFill style={{ backgroundColor: '#050914', overflow: 'hidden' }}>
        {backdropSrc && (
          <Img
            src={backdropSrc}
            style={{
              position: 'absolute',
              inset: 0,
              width: '100%',
              height: '100%',
              objectFit: 'cover',
              transform: 'scale(1.06)',
              filter: 'blur(3px) brightness(0.56) saturate(1.24)',
            }}
          />
        )}
        <AbsoluteFill
          style={{
            background:
              'linear-gradient(95deg, rgba(3,7,16,0.92) 0%, rgba(3,7,16,0.78) 46%, rgba(3,7,16,0.28) 76%, rgba(3,7,16,0.62) 100%)',
          }}
        />
        <AbsoluteFill
          style={{
            backgroundImage:
              'linear-gradient(rgba(255,255,255,0.03) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.03) 1px, transparent 1px)',
            backgroundSize: '60px 60px',
            opacity: 0.45,
          }}
        />

        {/* Left Column: Masthead, Giant 2-Tone Headline, Subtitle & Channel Stamp */}
        <div
          style={{
            position: 'absolute',
            left: 68,
            top: 64,
            bottom: 58,
            width: 900,
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            zIndex: 30,
          }}
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                  padding: '8px 20px',
                  borderRadius: 999,
                  backgroundColor: '#DC2626',
                  color: '#FFFFFF',
                  fontFamily: FONT_HEADING,
                  fontSize: 22,
                  fontWeight: 900,
                  letterSpacing: '0.1em',
                  boxShadow: '0 0 24px rgba(220, 38, 38, 0.72)',
                }}
              >
                <span style={{ width: 9, height: 9, borderRadius: '50%', backgroundColor: '#FEF08A', display: 'inline-block' }} />
                {thumb.badge || 'REAL NEWS'}
              </div>
              {thumb.newsSourceBadge && (
                <div
                  style={{
                    padding: '8px 18px',
                    borderRadius: 999,
                    backgroundColor: 'rgba(15, 23, 42, 0.88)',
                    border: '1.5px solid rgba(251, 191, 36, 0.55)',
                    color: '#FDE68A',
                    fontFamily: FONT_HEADING,
                    fontSize: 21,
                    fontWeight: 800,
                  }}
                >
                  {thumb.newsSourceBadge}
                </div>
              )}
            </div>

            {thumb.kickerText && (
              <div
                style={{
                  fontFamily: FONT_HEADING,
                  fontSize: 31,
                  fontWeight: 800,
                  color: '#7DD3FC',
                  letterSpacing: '0.04em',
                  marginTop: 6,
                }}
              >
                {thumb.kickerText}
              </div>
            )}

            <div
              style={{
                fontFamily: FONT_HEADING,
                fontSize: 72,
                fontWeight: 900,
                lineHeight: 1.1,
                textShadow: '0 10px 32px rgba(0,0,0,0.98)',
                display: 'flex',
                flexDirection: 'column',
                gap: 6,
              }}
            >
              {renderHeadlineWithHighlight()}
            </div>

            {project.subtitle && (
              <div
                style={{
                  fontFamily: FONT_HEADING,
                  fontSize: 28,
                  fontWeight: 600,
                  color: '#E2E8F0',
                  lineHeight: 1.36,
                  maxWidth: 800,
                }}
              >
                {project.subtitle}
              </div>
            )}
          </div>

          {/* Bottom-Left Quote & Channel Signature Bar */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            {thumb.newsQuoteCaption && (
              <div
                style={{
                  padding: '14px 22px',
                  borderRadius: 18,
                  backgroundColor: 'rgba(15, 23, 42, 0.88)',
                  borderLeft: '6px solid #F59E0B',
                  fontFamily: FONT_HEADING,
                  fontSize: 24,
                  fontWeight: 700,
                  color: '#F8FAFC',
                  maxWidth: 790,
                }}
              >
                {thumb.newsQuoteCaption}
              </div>
            )}
            <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
              <Img
                src={logoSrc}
                style={{
                  width: 46,
                  height: 46,
                  borderRadius: '50%',
                  objectFit: 'cover',
                  border: '1.5px solid rgba(251, 191, 36, 0.7)',
                }}
              />
              <span style={{ fontFamily: FONT_HEADING, fontSize: 28, fontWeight: 900, color: '#FDE68A' }}>
                {channelName}
              </span>
              <span style={{ fontFamily: FONT_HEADING, fontSize: 22, fontWeight: 700, color: '#94A3B8' }}>
                {channelHandle}
              </span>
            </div>
          </div>
        </div>

        {/* Right Top: Crisp Real News Photo Card + Tilted X Post Inset */}
        <div
          style={{
            position: 'absolute',
            top: 58,
            right: 64,
            width: 860,
            height: 470,
            zIndex: 22,
          }}
        >
          <div
            style={{
              width: '100%',
              height: '100%',
              borderRadius: 28,
              overflow: 'hidden',
              border: '3px solid rgba(251, 191, 36, 0.92)',
              backgroundColor: '#050814',
              boxShadow: '0 28px 72px rgba(0,0,0,0.88), 0 0 42px rgba(245,158,11,0.34)',
              position: 'relative',
            }}
          >
            <Img
              src={newsImgSrc}
              style={{
                width: '100%',
                height: '100%',
                objectFit: 'cover',
                objectPosition: '50% 22%',
              }}
            />
            <div
              style={{
                position: 'absolute',
                top: 18,
                left: 20,
                padding: '6px 14px',
                borderRadius: 999,
                backgroundColor: 'rgba(220,38,38,0.92)',
                color: '#FFFFFF',
                fontFamily: FONT_HEADING,
                fontSize: 18,
                fontWeight: 900,
                letterSpacing: '0.1em',
              }}
            >
              VERIFIED NEWS PHOTO
            </div>
          </div>

          {newsPostSrc && (
            <div
              style={{
                position: 'absolute',
                left: -14,
                bottom: -36,
                width: 238,
                height: 316,
                borderRadius: 18,
                overflow: 'hidden',
                backgroundColor: '#FFFFFF',
                border: '3px solid #FFFFFF',
                boxShadow: '0 24px 50px rgba(0,0,0,0.9), 0 0 24px rgba(56,189,248,0.45)',
                transform: 'rotate(-4deg)',
              }}
            >
              <Img
                src={newsPostSrc}
                style={{ width: '100%', height: '100%', objectFit: 'cover', objectPosition: '50% 0%' }}
              />
            </div>
          )}
        </div>

        {/* Right Bottom: Fresh Anime Hosts Cleanly Framed Below/Beside News Card */}
        <AbsoluteFill style={{ zIndex: 26 }}>
          {rival && (
            <div style={{ position: 'absolute', right: 32, bottom: -68 }}>
              <DramaActor2D
                actor={rival}
                acting={rivalPose}
                angle="three_quarter_left"
                action="lean_in"
                expression="smug"
                heldProp="none"
                animeFx="none"
                rimLightColor="#38BDF8"
                rimLightIntensity={0.95}
                setting={thumb.setting}
                actFrame={12}
                shotProgress={0.5}
                scale={1.06}
                dimFactor={0.96}
              />
            </div>
          )}
          <div style={{ position: 'absolute', right: rival ? 320 : 120, bottom: -68 }}>
            <DramaActor2D
              actor={hero}
              acting={heroPose}
              angle="three_quarter_right"
              action="idle"
              expression="neutral"
              heldProp="none"
              animeFx="none"
              rimLightColor="#F59E0B"
              rimLightIntensity={1.0}
              setting={thumb.setting}
              actFrame={10}
              shotProgress={0.5}
              scale={1.1}
            />
          </div>
        </AbsoluteFill>
      </AbsoluteFill>
    );
  }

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
