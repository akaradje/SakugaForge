import React from 'react';
import { AbsoluteFill, Img, staticFile, useVideoConfig } from 'remotion';
import type { CinemaProject } from '../../shared/cinema-schema';
import { FONT_BODY, FONT_HEADING } from '../fonts';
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
                color: '#FACC15',
                textShadow: '0 8px 26px rgba(0, 0, 0, 0.96), 0 4px 0 rgba(0, 0, 0, 0.92)',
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
      // 9:16 High-CTR Viral Documentary Poster Cover (1080 x 1920)
      // Built for the 1-second scroll-stop rule & 120px TikTok grid readability:
      // 1) Sharp full-bleed dramatic hero artwork (NO muddy blur-soup, NO AI background grid)
      // 2) Single crisp crimson masthead tape + MASSIVE 2-line center-safe headline (NO tiny subtitle paragraph)
      // 3) Tilted archival photo clipping with diagonal crimson rubber verdict stamp
      // 4) Dominant foreground character framing creating genuine magazine depth overlap
      const headlineLen = (thumb.headline || '').length;
      const heroFontSize = headlineLen > 34 ? 76 : headlineLen > 24 ? 88 : 102;

      return (
        <AbsoluteFill style={{ backgroundColor: '#070B14', overflow: 'hidden' }}>
          {/* Layer 1: Crisp Full-Bleed Dramatic Hero Backdrop */}
          {backdropSrc && (
            <Img
              src={backdropSrc}
              style={{
                position: 'absolute',
                inset: 0,
                width: '100%',
                height: '100%',
                objectFit: 'cover',
                objectPosition: '50% 42%',
                transform: 'scale(1.04)',
                filter: 'brightness(0.84) contrast(1.08) saturate(1.10)',
              }}
            />
          )}
          {/* Directional Top & Bottom Readability Scrims (leaves dramatic center artwork vibrant!) */}
          <AbsoluteFill
            style={{
              background:
                'linear-gradient(180deg, rgba(5, 8, 16, 0.92) 0%, rgba(5, 8, 16, 0.70) 24%, rgba(5, 8, 16, 0.14) 48%, rgba(5, 8, 16, 0.30) 68%, rgba(4, 7, 14, 0.96) 100%)',
            }}
          />

          {/* Layer 2: Top Safe-Zone Editorial Masthead & Giant 120px-Readable Headline */}
          <div
            style={{
              position: 'absolute',
              top: 108,
              left: 44,
              right: 44,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: 18,
              zIndex: 32,
            }}
          >
            {/* Single High-Contrast News Tape Strip (Zero AI pill-glow clutter) */}
            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                backgroundColor: '#DC2626',
                padding: '9px 26px',
                borderRadius: 4,
                boxShadow: '0 8px 24px rgba(0, 0, 0, 0.65)',
              }}
            >
              <span
                style={{
                  fontFamily: FONT_HEADING,
                  fontSize: 24,
                  fontWeight: 900,
                  letterSpacing: '0.12em',
                  color: '#FFFFFF',
                  textTransform: 'uppercase',
                }}
              >
                {thumb.newsSourceBadge || thumb.badge || 'BREAKING NEWS'}
              </span>
            </div>

            {/* Massive 2-Line Center-Safe Poster Headline */}
            <div
              style={{
                fontFamily: FONT_HEADING,
                fontSize: heroFontSize,
                fontWeight: 900,
                lineHeight: 1.04,
                textAlign: 'center',
                letterSpacing: '-0.015em',
                textShadow:
                  '0 10px 28px rgba(0, 0, 0, 0.98), 0 4px 0 rgba(0, 0, 0, 0.94), 0 0 2px rgba(0, 0, 0, 0.95)',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: 4,
              }}
            >
              {renderHeadlineWithHighlight()}
            </div>
          </div>

          {/* Layer 3: Asymmetric Tilted Editorial News Polaroid + Slamming Crimson Rubber Stamp (Clears Hosts' Hair!) */}
          <div
            style={{
              position: 'absolute',
              top: 468,
              left: 42,
              width: 650,
              zIndex: 24,
              transform: 'rotate(-2.8deg)',
            }}
          >
            <div
              style={{
                backgroundColor: '#F8F5EE',
                padding: '12px 12px 18px 12px',
                borderRadius: 6,
                boxShadow: '0 28px 64px rgba(0, 0, 0, 0.85), 0 6px 18px rgba(0, 0, 0, 0.6)',
                position: 'relative',
              }}
            >
              <div
                style={{
                  width: '100%',
                  height: 365,
                  overflow: 'hidden',
                  borderRadius: 3,
                  backgroundColor: '#0B1120',
                }}
              >
                <Img
                  src={newsImgSrc}
                  style={{
                    width: '100%',
                    height: '100%',
                    objectFit: 'cover',
                    objectPosition: '50% 28%',
                    filter: 'contrast(1.06) saturate(1.04)',
                  }}
                />
              </div>
              {/* Authentic Newsprint Caption Footer directly on Paper Border */}
              <div
                style={{
                  marginTop: 12,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '0 6px',
                  gap: 12,
                }}
              >
                <span
                  style={{
                    fontFamily: FONT_HEADING,
                    fontSize: 23,
                    fontWeight: 900,
                    color: '#0F172A',
                    lineHeight: 1.15,
                  }}
                >
                  {thumb.newsQuoteCaption || 'VERIFIED DOCUMENTARY EVIDENCE'}
                </span>
              </div>

              {/* Bold Diagonal Rubber Verdict Stamp Overlapping Top-Right of Photo */}
              <div
                style={{
                  position: 'absolute',
                  top: -24,
                  right: -28,
                  padding: '8px 22px',
                  border: '5px solid #DC2626',
                  borderRadius: 6,
                  backgroundColor: 'rgba(255, 245, 245, 0.92)',
                  color: '#B91C1C',
                  fontFamily: FONT_HEADING,
                  fontSize: 30,
                  fontWeight: 900,
                  letterSpacing: '0.1em',
                  transform: 'rotate(10deg)',
                  boxShadow: '0 10px 24px rgba(0, 0, 0, 0.5)',
                }}
              >
                {thumb.badge || 'BREAKING'}
              </div>
            </div>

            {newsPostSrc && (
              <div
                style={{
                  position: 'absolute',
                  left: 16,
                  bottom: -140,
                  width: 224,
                  height: 290,
                  borderRadius: 8,
                  overflow: 'hidden',
                  backgroundColor: '#FFFFFF',
                  border: '5px solid #F8F5EE',
                  boxShadow: '0 22px 48px rgba(0, 0, 0, 0.88)',
                  transform: 'rotate(-5deg)',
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

          {/* Layer 4: Magazine-Depth Character Framing (Dominant Hero Right Foreground + Supporting Co-Host Left) */}
          <AbsoluteFill style={{ zIndex: 28, pointerEvents: 'none' }}>
            {rival && (
              <div
                style={{
                  position: 'absolute',
                  left: -76,
                  bottom: -112,
                }}
              >
                <DramaActor2D
                  actor={rival}
                  acting={rivalPose}
                  angle="three_quarter_right"
                  action="idle"
                  expression="shock_wide"
                  heldProp="none"
                  animeFx="none"
                  rimLightColor="#F59E0B"
                  rimLightIntensity={0.95}
                  setting={thumb.setting}
                  actFrame={10}
                  shotProgress={0.5}
                  scale={1.58}
                  dimFactor={0.92}
                />
              </div>
            )}
            <div
              style={{
                position: 'absolute',
                right: rival ? -72 : undefined,
                left: rival ? undefined : '50%',
                bottom: -65,
                transform: rival ? 'none' : 'translateX(-50%)',
              }}
            >
              <DramaActor2D
                actor={hero}
                acting={heroPose}
                angle="three_quarter_left"
                action="idle"
                expression="smug"
                heldProp="none"
                animeFx="none"
                rimLightColor="#38BDF8"
                rimLightIntensity={1.0}
                setting={thumb.setting}
                actFrame={12}
                shotProgress={0.5}
                scale={1.78}
              />
            </div>
          </AbsoluteFill>

          {/* Layer 5: Clean Bottom Anchor Scrim & Understated Channel Signature */}
          <div
            style={{
              position: 'absolute',
              left: 0,
              right: 0,
              bottom: 0,
              height: 220,
              background:
                'linear-gradient(180deg, transparent 0%, rgba(4, 7, 14, 0.86) 56%, rgba(4, 7, 14, 0.98) 100%)',
              zIndex: 34,
              display: 'flex',
              alignItems: 'flex-end',
              justifyContent: 'center',
              paddingBottom: 42,
            }}
          >
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 14,
                padding: '10px 24px 10px 14px',
                borderRadius: 10,
                backgroundColor: 'rgba(10, 15, 28, 0.90)',
                border: '1px solid rgba(248, 250, 252, 0.22)',
                boxShadow: '0 12px 28px rgba(0, 0, 0, 0.72)',
              }}
            >
              <Img
                src={logoSrc}
                style={{
                  width: 42,
                  height: 42,
                  borderRadius: '50%',
                  objectFit: 'cover',
                }}
              />
              <span
                style={{
                  fontFamily: FONT_HEADING,
                  fontSize: 27,
                  fontWeight: 900,
                  color: '#F8FAFC',
                }}
              >
                {channelName}
              </span>
              <span
                style={{
                  fontFamily: FONT_HEADING,
                  fontSize: 22,
                  fontWeight: 700,
                  color: '#FACC15',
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

  // ==================== v16.0 BLOCKBUSTER VERTICAL IMAX MOVIE POSTER ====================
  if (posterPlate && posterPlate.trim().length > 0 && thumb.posterStyle === 'blockbuster_imax') {
    const channelHandle = project.channelWatermark?.handle || '@roobanginbang';
    const channelName = project.channelWatermark?.channelName || 'รู้บ้าง อินบ้าง';
    const tagline = thumb.tagline || project.subtitle || '';
    const billingLine =
      thumb.billingLine || `A SAKUGAFORGE ORIGINAL FILM  •  ${channelName} (${channelHandle})`;

    return (
      <AbsoluteFill style={{ backgroundColor: '#02050B', overflow: 'hidden' }}>
        <Img
          src={staticFile(posterPlate.replace(/^\/+/, ''))}
          style={{
            width: '100%',
            height: '100%',
            objectFit: 'cover',
            objectPosition: isVertical ? '50% 34%' : '62% 36%',
            filter: 'contrast(1.06) saturate(1.06)',
          }}
        />
        {/* Feathered Theatrical Poster Scrims (leaves hero faces & monsoon mood vivid!) */}
        <AbsoluteFill
          style={{
            background: isVertical
              ? 'linear-gradient(180deg, rgba(2,6,14,0.86) 0%, rgba(2,6,14,0.22) 22%, rgba(2,6,14,0.06) 46%, rgba(2,6,14,0.48) 70%, rgba(2,5,11,0.97) 100%)'
              : 'linear-gradient(90deg, rgba(2,6,14,0.94) 0%, rgba(2,6,14,0.62) 44%, rgba(2,6,14,0.08) 78%, rgba(2,6,14,0.26) 100%)',
          }}
        />
        {/* Subtle Horizontal Anamorphic Optical Streak across upper-mid focal plane */}
        <div
          style={{
            position: 'absolute',
            left: -80,
            right: -80,
            top: isVertical ? '31%' : '36%',
            height: 5,
            background: `linear-gradient(90deg, transparent 0%, ${palette.rimLight}55 28%, #FFFFFF88 50%, ${palette.accentGlow}55 72%, transparent 100%)`,
            filter: 'blur(5px)',
            opacity: 0.55,
            mixBlendMode: 'screen',
          }}
        />
        <CinemaLighting
          colorGradePreset={thumb.colorGradePreset}
          rimLightIntensity={0.85}
          vignetteStrength={0.8}
          emotionalTension={9}
          isVertical={isVertical}
          isIllustrated
          presentationMode="blockbuster_vertical"
        />

        {/* Top Series Crest (clean IMAX vertical movie header) */}
        <div
          style={{
            position: 'absolute',
            top: isVertical ? 102 : 56,
            left: isVertical ? 56 : 84,
            right: isVertical ? 56 : '45%',
            display: 'flex',
            flexDirection: 'column',
            alignItems: isVertical ? 'center' : 'flex-start',
            gap: 10,
          }}
        >
          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 14,
              fontFamily: FONT_HEADING,
              fontSize: isVertical ? 22 : 20,
              fontWeight: 700,
              letterSpacing: '0.28em',
              color: '#FDE68A',
              textTransform: 'uppercase',
              textShadow: '0 3px 16px rgba(0,0,0,0.98)',
            }}
          >
            <span style={{ width: 28, height: 1.5, backgroundColor: '#F59E0B', opacity: 0.85 }} />
            {thumb.badge}
            <span style={{ width: 28, height: 1.5, backgroundColor: '#F59E0B', opacity: 0.85 }} />
          </div>
          {thumb.kickerText && (
            <div
              style={{
                fontFamily: FONT_BODY,
                fontSize: isVertical ? 23 : 20,
                fontWeight: 600,
                letterSpacing: '0.1em',
                color: '#CBD5E1',
                textShadow: '0 2px 12px rgba(0,0,0,0.98)',
              }}
            >
              {thumb.kickerText}
            </div>
          )}
        </div>

        {/* Lower-Third Monumental Metallic Title Block (120px TikTok grid readable!) */}
        <div
          style={{
            position: 'absolute',
            left: isVertical ? 56 : 84,
            right: isVertical ? 56 : '44%',
            bottom: isVertical ? 148 : 88,
            display: 'flex',
            flexDirection: 'column',
            alignItems: isVertical ? 'center' : 'flex-start',
            gap: isVertical ? 16 : 14,
            textAlign: isVertical ? 'center' : 'left',
          }}
        >
          {tagline && (
            <div
              style={{
                fontFamily: FONT_BODY,
                fontSize: isVertical ? 28 : 24,
                fontWeight: 600,
                letterSpacing: '0.08em',
                color: '#E2E8F0',
                textShadow: '0 4px 18px rgba(0,0,0,0.98)',
              }}
            >
              “{tagline}”
            </div>
          )}

          <div
            style={{
              fontFamily: FONT_HEADING,
              fontSize: isVertical ? 96 : 92,
              fontWeight: 900,
              lineHeight: 1.04,
              letterSpacing: '0.03em',
              background: 'linear-gradient(180deg, #FFFFFF 0%, #FEF3C7 55%, #F59E0B 100%)',
              WebkitBackgroundClip: 'text',
              WebkitTextFillColor: 'transparent',
              filter: `drop-shadow(0 10px 30px rgba(0,0,0,0.98)) drop-shadow(0 0 28px ${palette.rimLight}55)`,
            }}
          >
            {renderThaiSafeHeadline(thumb.headline)}
          </div>

          <div
            style={{
              width: isVertical ? 320 : 280,
              height: 2,
              background: `linear-gradient(90deg, ${isVertical ? 'transparent' : '#F59E0B'} 0%, #F59E0B 50%, transparent 100%)`,
              opacity: 0.9,
            }}
          />

          <div
            style={{
              fontFamily: FONT_BODY,
              fontSize: isVertical ? 19 : 17,
              fontWeight: 600,
              letterSpacing: '0.16em',
              color: '#94A3B8',
              textTransform: 'uppercase',
              textShadow: '0 2px 12px rgba(0,0,0,0.98)',
            }}
          >
            {billingLine}
          </div>
        </div>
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
