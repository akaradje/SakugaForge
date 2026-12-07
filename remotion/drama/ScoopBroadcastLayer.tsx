import React from 'react';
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
import type { CinemaActor, ScoopCue, ScoopTone } from '../../shared/cinema-schema';
import { FONT_BODY, FONT_HEADING } from '../fonts';

export interface ScoopBroadcastLayerProps {
  scoopCues?: ScoopCue[];
  primaryActor?: CinemaActor;
  accentFallback?: string;
}

const TONE_PALETTE: Record<
  ScoopTone,
  { solid: string; border: string; stampBg: string; stampText: string; softText: string }
> = {
  crimson: {
    solid: '#DC2626',
    border: '#DC2626',
    stampBg: 'rgba(255, 244, 244, 0.95)',
    stampText: '#B91C1C',
    softText: '#FCA5A5',
  },
  gold: {
    solid: '#D97706',
    border: '#F59E0B',
    stampBg: 'rgba(255, 251, 235, 0.95)',
    stampText: '#B45309',
    softText: '#FDE68A',
  },
  emerald: {
    solid: '#059669',
    border: '#10B981',
    stampBg: 'rgba(236, 253, 245, 0.95)',
    stampText: '#047857',
    softText: '#6EE7B7',
  },
  cyan: {
    solid: '#0284C7',
    border: '#38BDF8',
    stampBg: 'rgba(240, 249, 255, 0.95)',
    stampText: '#0369A1',
    softText: '#7DD3FC',
  },
};

function computePhotoTransform(
  kenBurns: ScoopCue['kenBurns'],
  p: number
): string {
  const e = p * p * (3 - 2 * p);
  switch (kenBurns) {
    case 'zoom_out':
      return `scale(${(1.12 - 0.10 * e).toFixed(4)})`;
    case 'pan_left':
      return `scale(1.10) translateX(${(2.4 - 4.8 * e).toFixed(2)}%)`;
    case 'pan_right':
      return `scale(1.10) translateX(${(-2.4 + 4.8 * e).toFixed(2)}%)`;
    case 'zoom_in':
    default:
      return `scale(${(1.01 + 0.09 * e).toFixed(4)})`;
  }
}

/**
 * SakugaScoop™ v16.0 — Live Entity-Synced Broadcast News Scoop Renderer
 * Displays verified real-world photographs, split entity comparison boards, anchor broadcast
 * monitors, and animated yellow-highlighter document excerpts locked to the exact spoken word!
 */
export const ScoopBroadcastLayer: React.FC<ScoopBroadcastLayerProps> = ({
  scoopCues,
  primaryActor,
}) => {
  const frame = useCurrentFrame();
  const { fps, width, height, durationInFrames } = useVideoConfig();
  if (!scoopCues || scoopCues.length === 0) return null;

  const isVertical = height > width;
  const dur = Math.max(12, durationInFrames);
  const progress = Math.min(1, Math.max(0, frame) / dur);

  // Find active cue at current playback ratio
  let activeCue: ScoopCue | null = null;
  let cueStartF = 0;
  let cueEndF = dur;

  for (const cue of scoopCues) {
    const startR = cue.atRatio ?? 0.1;
    const endR = cue.endRatio ?? 0.96;
    if (progress >= startR && progress <= endR) {
      activeCue = cue;
      cueStartF = Math.round(startR * dur);
      cueEndF = Math.max(cueStartF + 10, Math.round(endR * dur));
      break;
    }
  }

  if (!activeCue) return null;

  const localFrame = Math.max(0, frame - cueStartF);
  const spanFrames = Math.max(12, cueEndF - cueStartF);
  const localProgress = Math.min(1, localFrame / spanFrames);

  const enterSpring = spring({
    frame: localFrame,
    fps,
    config: { damping: 16, stiffness: 185 },
  });
  const fadeOut = interpolate(localFrame, [spanFrames - 7, spanFrames], [1, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const stampSpring =
    localFrame >= 5
      ? spring({ frame: localFrame - 5, fps, config: { damping: 12, stiffness: 225 } })
      : 0;
  const markerSweep = interpolate(localProgress, [0.12, 0.52], [0, 100], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: Easing.out(Easing.cubic),
  });

  const tone = TONE_PALETTE[activeCue.verdictTone || 'crimson'];
  const mainSrc = activeCue.imagePath ? staticFile(activeCue.imagePath.replace(/^\/+/, '')) : '';
  const secSrc = activeCue.secondaryImagePath
    ? staticFile(activeCue.secondaryImagePath.replace(/^\/+/, ''))
    : '';
  const [fx, fy] = activeCue.faceFocalPoint || [0.5, 0.34];
  const [sfx, sfy] = activeCue.secondaryFaceFocalPoint || [0.5, 0.34];
  const photoTx = computePhotoTransform(activeCue.kenBurns || 'zoom_in', localProgress);
  const pipSprite = primaryActor?.spriteRig?.defaultSprite
    ? staticFile(primaryActor.spriteRig.defaultSprite.replace(/^\/+/, ''))
    : '';

  // ==================== MODE 1: ANCHOR MONITOR (TV Broadcast Picture-in-Picture ABOVE Talking Hosts!) ====================
  if (activeCue.layout === 'anchor_monitor') {
    const enterY = interpolate(enterSpring, [0, 1], [-36, 0]);
    return (
      <AbsoluteFill style={{ pointerEvents: 'none', opacity: fadeOut }}>
        <div
          style={{
            position: 'absolute',
            top: isVertical ? 204 : 96,
            left: isVertical ? 40 : undefined,
            right: isVertical ? 40 : 64,
            width: isVertical ? undefined : 780,
            height: isVertical ? 364 : 330,
            borderRadius: 12,
            backgroundColor: '#FAF6EE',
            borderTop: `8px solid ${tone.solid}`,
            boxShadow: '0 26px 64px rgba(0, 0, 0, 0.78), 0 4px 16px rgba(0, 0, 0, 0.48)',
            overflow: 'hidden',
            display: 'flex',
            flexDirection: 'row',
            opacity: enterSpring,
            transform: `translateY(${enterY.toFixed(1)}px) scale(${(0.96 + enterSpring * 0.04).toFixed(3)})`,
          }}
        >
          {/* Left Real Verified Photo Frame */}
          {mainSrc && (
            <div
              style={{
                width: isVertical ? 310 : 280,
                height: '100%',
                position: 'relative',
                overflow: 'hidden',
                backgroundColor: '#0B1120',
                flexShrink: 0,
              }}
            >
              <Img
                src={mainSrc}
                style={{
                  width: '100%',
                  height: '100%',
                  objectFit: 'cover',
                  objectPosition: `${(fx * 100).toFixed(1)}% ${(fy * 100).toFixed(1)}%`,
                  transform: photoTx,
                  filter: 'contrast(1.06) saturate(1.04)',
                }}
              />
              {/* Bottom Photo Attribution Bar */}
              {activeCue.sourceCredit && (
                <div
                  style={{
                    position: 'absolute',
                    left: 0,
                    right: 0,
                    bottom: 0,
                    padding: '6px 10px',
                    background: 'linear-gradient(180deg, transparent 0%, rgba(5, 8, 16, 0.90) 100%)',
                    fontFamily: FONT_HEADING,
                    fontSize: 12,
                    fontWeight: 700,
                    color: '#E2E8F0',
                    letterSpacing: '0.06em',
                    whiteSpace: 'nowrap',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                  }}
                >
                  {activeCue.sourceCredit}
                </div>
              )}
            </div>
          )}

          {/* Right Editorial Broadcast Identity Plate */}
          <div
            style={{
              flex: 1,
              padding: isVertical ? '22px 26px 22px 28px' : '20px 24px',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
              position: 'relative',
            }}
          >
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {activeCue.eyebrow && (
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <span
                    style={{
                      display: 'inline-block',
                      padding: '4px 12px',
                      borderRadius: 4,
                      backgroundColor: tone.solid,
                      color: '#FFFFFF',
                      fontFamily: FONT_HEADING,
                      fontSize: isVertical ? 18 : 16,
                      fontWeight: 900,
                      letterSpacing: '0.08em',
                      textTransform: 'uppercase',
                    }}
                  >
                    {activeCue.eyebrow}
                  </span>
                </div>
              )}

              <div
                style={{
                  fontFamily: FONT_HEADING,
                  fontSize: isVertical ? 34 : 30,
                  fontWeight: 900,
                  color: '#0F172A',
                  lineHeight: 1.18,
                }}
              >
                {activeCue.headline}
              </div>

              {activeCue.highlightQuote && (
                <div style={{ position: 'relative', padding: '5px 10px', borderRadius: 4, overflow: 'hidden', marginTop: 2 }}>
                  <div
                    style={{
                      position: 'absolute',
                      left: 0,
                      top: 0,
                      bottom: 0,
                      width: `${markerSweep.toFixed(1)}%`,
                      backgroundColor: '#FDE047',
                    }}
                  />
                  <div
                    style={{
                      position: 'relative',
                      zIndex: 2,
                      fontFamily: FONT_HEADING,
                      fontSize: isVertical ? 25 : 22,
                      fontWeight: 900,
                      color: '#0F172A',
                      lineHeight: 1.22,
                    }}
                  >
                    {activeCue.highlightQuote}
                  </div>
                </div>
              )}

              {activeCue.subtext && (
                <div
                  style={{
                    fontFamily: FONT_BODY,
                    fontSize: isVertical ? 23 : 20,
                    fontWeight: 700,
                    color: '#334155',
                    lineHeight: 1.32,
                  }}
                >
                  {activeCue.subtext}
                </div>
              )}
            </div>

            {/* Slamming Rubber Verdict Stamp */}
            {activeCue.verdictStamp && stampSpring > 0.01 && (
              <div
                style={{
                  alignSelf: 'flex-start',
                  marginTop: 8,
                  padding: '6px 16px',
                  border: `4px solid ${tone.border}`,
                  borderRadius: 5,
                  backgroundColor: tone.stampBg,
                  color: tone.stampText,
                  fontFamily: FONT_HEADING,
                  fontSize: isVertical ? 22 : 20,
                  fontWeight: 900,
                  letterSpacing: '0.09em',
                  transform: `rotate(-2.5deg) scale(${interpolate(stampSpring, [0, 1], [1.45, 1.0]).toFixed(3)})`,
                  opacity: Math.min(1, stampSpring * 1.4),
                }}
              >
                {activeCue.verdictStamp}
              </div>
            )}
          </div>
        </div>
      </AbsoluteFill>
    );
  }

  // ==================== MODE 2: SPLIT EVIDENCE BOARD (2 Real People / Entities Side-by-Side!) ====================
  if (activeCue.layout === 'split_board') {
    const secStart = 6;
    const secSpring =
      localFrame >= secStart
        ? spring({ frame: localFrame - secStart, fps, config: { damping: 15, stiffness: 175 } })
        : 0;

    return (
      <AbsoluteFill
        style={{
          backgroundColor: 'rgba(6, 10, 18, 0.94)',
          opacity: fadeOut,
          pointerEvents: 'none',
        }}
      >
        <div
          style={{
            position: 'absolute',
            top: isVertical ? 204 : 92,
            left: isVertical ? 40 : 84,
            right: isVertical ? 40 : 84,
            bottom: isVertical ? 385 : 156,
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'center',
            gap: isVertical ? 24 : 20,
          }}
        >
          {/* Editorial Board Masthead */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 14,
              opacity: enterSpring,
              transform: `translateY(${interpolate(enterSpring, [0, 1], [22, 0]).toFixed(1)}px)`,
            }}
          >
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              {activeCue.verdictStamp && (
                <span
                  style={{
                    alignSelf: 'flex-start',
                    padding: '6px 18px',
                    borderRadius: 4,
                    backgroundColor: tone.solid,
                    color: '#FFFFFF',
                    fontFamily: FONT_HEADING,
                    fontSize: isVertical ? 23 : 20,
                    fontWeight: 900,
                    letterSpacing: '0.1em',
                    textTransform: 'uppercase',
                  }}
                >
                  {activeCue.verdictStamp}
                </span>
              )}
              {activeCue.subtext && (
                <div
                  style={{
                    fontFamily: FONT_HEADING,
                    fontSize: isVertical ? 38 : 34,
                    fontWeight: 900,
                    color: '#FFFFFF',
                    lineHeight: 1.18,
                  }}
                >
                  {activeCue.subtext}
                </div>
              )}
            </div>
          </div>

          {/* Side-by-Side Real Portrait Cards */}
          <div style={{ display: 'flex', flexDirection: 'row', gap: isVertical ? 22 : 28, alignItems: 'stretch' }}>
            {/* Card 1 */}
            <div
              style={{
                flex: 1,
                borderRadius: 12,
                backgroundColor: '#FAF6EE',
                overflow: 'hidden',
                borderTop: `7px solid ${tone.solid}`,
                boxShadow: '0 24px 56px rgba(0, 0, 0, 0.72)',
                display: 'flex',
                flexDirection: 'column',
                opacity: enterSpring,
                transform: `translateY(${interpolate(enterSpring, [0, 1], [34, 0]).toFixed(1)}px)`,
              }}
            >
              {mainSrc && (
                <div style={{ height: isVertical ? 540 : 410, overflow: 'hidden', position: 'relative', backgroundColor: '#0B1120' }}>
                  <Img
                    src={mainSrc}
                    style={{
                      width: '100%',
                      height: '100%',
                      objectFit: 'cover',
                      objectPosition: `${(fx * 100).toFixed(1)}% ${(fy * 100).toFixed(1)}%`,
                      transform: photoTx,
                      filter: 'contrast(1.06)',
                    }}
                  />
                </div>
              )}
              <div style={{ padding: '20px 22px 22px', display: 'flex', flexDirection: 'column', gap: 6 }}>
                {activeCue.eyebrow && (
                  <span style={{ fontFamily: FONT_HEADING, fontSize: 18, fontWeight: 900, color: tone.stampText, letterSpacing: '0.08em' }}>
                    {activeCue.eyebrow}
                  </span>
                )}
                <span style={{ fontFamily: FONT_HEADING, fontSize: isVertical ? 30 : 28, fontWeight: 900, color: '#0F172A', lineHeight: 1.2 }}>
                  {activeCue.headline}
                </span>
              </div>
            </div>

            {/* Card 2 */}
            {secSrc && (
              <div
                style={{
                  flex: 1,
                  borderRadius: 12,
                  backgroundColor: '#FAF6EE',
                  overflow: 'hidden',
                  borderTop: `7px solid ${tone.solid}`,
                  boxShadow: '0 24px 56px rgba(0, 0, 0, 0.72)',
                  display: 'flex',
                  flexDirection: 'column',
                  opacity: secSpring,
                  transform: `translateY(${interpolate(secSpring, [0, 1], [40, 0]).toFixed(1)}px)`,
                }}
              >
                <div style={{ height: isVertical ? 540 : 410, overflow: 'hidden', position: 'relative', backgroundColor: '#0B1120' }}>
                  <Img
                    src={secSrc}
                    style={{
                      width: '100%',
                      height: '100%',
                      objectFit: 'cover',
                      objectPosition: `${(sfx * 100).toFixed(1)}% ${(sfy * 100).toFixed(1)}%`,
                      transform: photoTx,
                      filter: 'contrast(1.06)',
                    }}
                  />
                </div>
                <div style={{ padding: '20px 22px 22px', display: 'flex', flexDirection: 'column', gap: 6 }}>
                  {activeCue.secondaryEyebrow && (
                    <span style={{ fontFamily: FONT_HEADING, fontSize: 18, fontWeight: 900, color: tone.stampText, letterSpacing: '0.08em' }}>
                      {activeCue.secondaryEyebrow}
                    </span>
                  )}
                  <span style={{ fontFamily: FONT_HEADING, fontSize: isVertical ? 30 : 28, fontWeight: 900, color: '#0F172A', lineHeight: 1.2 }}>
                    {activeCue.secondaryHeadline || ''}
                  </span>
                </div>
              </div>
            )}
          </div>

          {/* Animated Yellow Highlighter Conclusion Bar */}
          {activeCue.highlightQuote && (
            <div
              style={{
                borderRadius: 10,
                backgroundColor: '#FAF6EE',
                padding: '18px 24px',
                borderLeft: `8px solid ${tone.solid}`,
                position: 'relative',
                overflow: 'hidden',
                opacity: secSpring,
              }}
            >
              <div
                style={{
                  position: 'absolute',
                  left: 0,
                  top: 0,
                  bottom: 0,
                  width: `${markerSweep.toFixed(1)}%`,
                  backgroundColor: '#FDE047',
                }}
              />
              <div
                style={{
                  position: 'relative',
                  zIndex: 2,
                  fontFamily: FONT_HEADING,
                  fontSize: isVertical ? 28 : 26,
                  fontWeight: 900,
                  color: '#0F172A',
                  lineHeight: 1.28,
                }}
              >
                {activeCue.highlightQuote}
              </div>
            </div>
          )}

          {activeCue.sourceCredit && (
            <div
              style={{
                fontFamily: FONT_HEADING,
                fontSize: 17,
                fontWeight: 700,
                color: '#94A3B8',
                letterSpacing: '0.08em',
                textAlign: 'right',
              }}
            >
              {activeCue.sourceCredit}
            </div>
          )}
        </div>
      </AbsoluteFill>
    );
  }

  // ==================== MODE 3: DOCUMENT EXCERPT ZOOM (Vox / Johnny Harris Legal Page!) ====================
  if (activeCue.layout === 'document_zoom') {
    const docScale = interpolate(localProgress, [0, 1], [0.98, 1.04]);
    return (
      <AbsoluteFill
        style={{
          backgroundColor: 'rgba(8, 12, 22, 0.94)',
          opacity: fadeOut,
          pointerEvents: 'none',
          justifyContent: 'center',
          alignItems: 'center',
          paddingTop: isVertical ? 140 : 24,
          paddingBottom: isVertical ? 360 : 40,
        }}
      >
        <div
          style={{
            width: isVertical ? 960 : 1420,
            backgroundColor: '#FAF6EE',
            borderRadius: 10,
            padding: isVertical ? '42px 42px' : '44px 52px',
            borderTop: `10px solid ${tone.solid}`,
            boxShadow: '0 32px 84px rgba(0, 0, 0, 0.84)',
            transform: `scale(${docScale.toFixed(4)}) translateY(${interpolate(enterSpring, [0, 1], [36, 0]).toFixed(1)}px)`,
            opacity: enterSpring,
            display: 'flex',
            flexDirection: 'column',
            gap: 20,
            position: 'relative',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 16 }}>
            <span
              style={{
                fontFamily: FONT_HEADING,
                fontSize: 21,
                fontWeight: 900,
                color: '#64748B',
                letterSpacing: '0.12em',
                textTransform: 'uppercase',
              }}
            >
              {activeCue.eyebrow || 'OFFICIAL DOCUMENT EXCERPT'}
            </span>
            {activeCue.verdictStamp && stampSpring > 0.01 && (
              <span
                style={{
                  padding: '6px 16px',
                  border: `4px solid ${tone.border}`,
                  borderRadius: 5,
                  backgroundColor: tone.stampBg,
                  color: tone.stampText,
                  fontFamily: FONT_HEADING,
                  fontSize: 22,
                  fontWeight: 900,
                  letterSpacing: '0.08em',
                  transform: `rotate(-3deg) scale(${interpolate(stampSpring, [0, 1], [1.45, 1.0]).toFixed(3)})`,
                }}
              >
                {activeCue.verdictStamp}
              </span>
            )}
          </div>

          <div style={{ height: 2, backgroundColor: 'rgba(15, 23, 42, 0.14)' }} />

          <div style={{ display: 'flex', flexDirection: isVertical ? 'column' : 'row', gap: 24, alignItems: 'center' }}>
            {mainSrc && (
              <div
                style={{
                  width: isVertical ? '100%' : 420,
                  height: isVertical ? 380 : 340,
                  borderRadius: 8,
                  overflow: 'hidden',
                  flexShrink: 0,
                  backgroundColor: '#0B1120',
                }}
              >
                <Img
                  src={mainSrc}
                  style={{
                    width: '100%',
                    height: '100%',
                    objectFit: 'cover',
                    objectPosition: `${(fx * 100).toFixed(1)}% ${(fy * 100).toFixed(1)}%`,
                    transform: photoTx,
                  }}
                />
              </div>
            )}

            <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 16 }}>
              <div style={{ fontFamily: FONT_HEADING, fontSize: isVertical ? 40 : 38, fontWeight: 900, color: '#0F172A', lineHeight: 1.2 }}>
                {activeCue.headline}
              </div>
              {activeCue.highlightQuote && (
                <div style={{ position: 'relative', padding: '10px 14px', borderRadius: 6, overflow: 'hidden' }}>
                  <div
                    style={{
                      position: 'absolute',
                      left: 0,
                      top: 0,
                      bottom: 0,
                      width: `${markerSweep.toFixed(1)}%`,
                      backgroundColor: '#FDE047',
                    }}
                  />
                  <div style={{ position: 'relative', zIndex: 2, fontFamily: FONT_HEADING, fontSize: isVertical ? 32 : 30, fontWeight: 900, color: '#0F172A', lineHeight: 1.28 }}>
                    {activeCue.highlightQuote}
                  </div>
                </div>
              )}
              {activeCue.subtext && (
                <div style={{ fontFamily: FONT_BODY, fontSize: isVertical ? 26 : 24, fontWeight: 700, color: '#334155', lineHeight: 1.38 }}>
                  {activeCue.subtext}
                </div>
              )}
            </div>
          </div>

          {activeCue.sourceCredit && (
            <div style={{ fontFamily: FONT_HEADING, fontSize: 16, fontWeight: 700, color: '#64748B', letterSpacing: '0.08em' }}>
              {activeCue.sourceCredit}
            </div>
          )}
        </div>
      </AbsoluteFill>
    );
  }

  // ==================== MODE 4: FULL-BLEED REAL-PHOTO DOCUMENTARY SCOOP CUT ====================
  return (
    <AbsoluteFill
      style={{
        backgroundColor: '#0A0F1A',
        opacity: fadeOut,
        pointerEvents: 'none',
      }}
    >
      {/* Top 64% Full-Bleed Edge-to-Edge Real Photograph */}
      {mainSrc && (
        <div
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            height: isVertical ? 1230 : '100%',
            overflow: 'hidden',
          }}
        >
          <Img
            src={mainSrc}
            style={{
              width: '100%',
              height: '100%',
              objectFit: 'cover',
              objectPosition: `${(fx * 100).toFixed(1)}% ${(fy * 100).toFixed(1)}%`,
              transform: photoTx,
              filter: 'contrast(1.06) saturate(1.05)',
            }}
          />
          <div
            style={{
              position: 'absolute',
              inset: 0,
              background: isVertical
                ? 'linear-gradient(180deg, rgba(6,10,18,0.68) 0%, rgba(6,10,18,0.06) 22%, rgba(6,10,18,0.06) 64%, rgba(10,15,26,0.98) 100%)'
                : 'linear-gradient(90deg, rgba(6,10,18,0.86) 0%, rgba(6,10,18,0.22) 52%, rgba(6,10,18,0.52) 100%)',
            }}
          />
        </div>
      )}

      {/* Subtle Photo Source Credit Corner (leaves entire subject face 100% unobstructed!) */}
      {activeCue.sourceCredit && (
        <div
          style={{
            position: 'absolute',
            top: isVertical ? 908 : 84,
            right: isVertical ? 44 : 72,
            zIndex: 20,
            padding: '6px 14px',
            borderRadius: 4,
            backgroundColor: 'rgba(10, 15, 26, 0.84)',
            fontFamily: FONT_HEADING,
            fontSize: 16,
            fontWeight: 700,
            color: '#E2E8F0',
            letterSpacing: '0.06em',
            opacity: enterSpring,
          }}
        >
          {activeCue.sourceCredit}
        </div>
      )}

      {/* Slamming Verdict Rubber Stamp */}
      {activeCue.verdictStamp && stampSpring > 0.01 && (
        <div
          style={{
            position: 'absolute',
            top: isVertical ? 260 : 168,
            right: isVertical ? 44 : 72,
            zIndex: 24,
            padding: '10px 24px',
            border: `5px solid ${tone.border}`,
            borderRadius: 6,
            backgroundColor: tone.stampBg,
            color: tone.stampText,
            fontFamily: FONT_HEADING,
            fontSize: isVertical ? 30 : 28,
            fontWeight: 900,
            letterSpacing: '0.1em',
            opacity: Math.min(1, stampSpring * 1.4),
            transform: `rotate(-5deg) scale(${interpolate(stampSpring, [0, 1], [1.65, 1.0]).toFixed(3)})`,
            boxShadow: '0 14px 32px rgba(0, 0, 0, 0.55)',
          }}
        >
          {activeCue.verdictStamp}
        </div>
      )}

      {/* Lower Archival Dossier Card Safely Above Subtitles */}
      <div
        style={{
          position: 'absolute',
          left: isVertical ? 40 : 72,
          right: isVertical ? 40 : undefined,
          width: isVertical ? undefined : 880,
          top: isVertical ? 962 : undefined,
          bottom: isVertical ? undefined : 165,
          zIndex: 30,
          backgroundColor: '#FAF6EE',
          borderRadius: 12,
          padding: isVertical ? '26px 34px 30px' : '28px 34px',
          borderTop: `8px solid ${tone.solid}`,
          boxShadow: '0 28px 68px rgba(0, 0, 0, 0.82)',
          opacity: enterSpring,
          transform: `translateY(${interpolate(enterSpring, [0, 1], [44, 0]).toFixed(1)}px)`,
          display: 'flex',
          flexDirection: 'column',
          gap: 10,
        }}
      >
        {activeCue.eyebrow && (
          <div
            style={{
              fontFamily: FONT_HEADING,
              fontSize: isVertical ? 20 : 18,
              fontWeight: 900,
              color: tone.stampText,
              letterSpacing: '0.08em',
              textTransform: 'uppercase',
            }}
          >
            {activeCue.eyebrow}
          </div>
        )}

        <div
          style={{
            fontFamily: FONT_HEADING,
            fontSize: isVertical ? 38 : 36,
            fontWeight: 900,
            color: '#0F172A',
            lineHeight: 1.18,
            paddingRight: pipSprite ? 112 : 0,
          }}
        >
          {activeCue.headline}
        </div>

        {activeCue.highlightQuote && (
          <div style={{ position: 'relative', padding: '8px 14px', borderRadius: 6, overflow: 'hidden', marginRight: pipSprite ? 110 : 0 }}>
            <div
              style={{
                position: 'absolute',
                left: 0,
                top: 0,
                bottom: 0,
                width: `${markerSweep.toFixed(1)}%`,
                backgroundColor: '#FDE047',
                borderRadius: 4,
              }}
            />
            <div
              style={{
                position: 'relative',
                zIndex: 2,
                fontFamily: FONT_HEADING,
                fontSize: isVertical ? 30 : 27,
                fontWeight: 900,
                color: '#0F172A',
                lineHeight: 1.26,
              }}
            >
              {activeCue.highlightQuote}
            </div>
          </div>
        )}

        {activeCue.subtext && (
          <div
            style={{
              fontFamily: FONT_BODY,
              fontSize: isVertical ? 25 : 23,
              fontWeight: 700,
              color: '#334155',
              lineHeight: 1.35,
              paddingRight: pipSprite ? 112 : 0,
            }}
          >
            {activeCue.subtext}
          </div>
        )}

        {pipSprite && (
          <div
            style={{
              position: 'absolute',
              right: 22,
              bottom: 22,
              width: 96,
              height: 96,
              borderRadius: '50%',
              overflow: 'hidden',
              border: '3.5px solid #0F172A',
              backgroundColor: '#1E293B',
              boxShadow: '0 8px 20px rgba(0, 0, 0, 0.35)',
            }}
          >
            <Img
              src={pipSprite}
              style={{
                width: '148%',
                height: '148%',
                objectFit: 'cover',
                objectPosition: '50% 10%',
                transform: 'translate(-15%, 4%)',
              }}
            />
          </div>
        )}
      </div>
    </AbsoluteFill>
  );
};
