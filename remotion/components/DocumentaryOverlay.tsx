import React from 'react';
import {
  AbsoluteFill,
  interpolate,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import type {
  ColorGrade,
  SceneLowerThird,
  SceneTitleCard,
  ViewfinderMode,
} from '../../shared/schema';
import { FONT_BODY, FONT_HEADING } from '../fonts';

interface DocumentaryOverlayProps {
  colorGrade?: ColorGrade;
  viewfinder?: ViewfinderMode;
  lowerThird?: SceneLowerThird | null;
  titleCard?: SceneTitleCard | null;
  cinemaBars?: boolean;
  sceneDurationInFrames: number;
}

export const DocumentaryOverlay: React.FC<DocumentaryOverlayProps> = ({
  colorGrade = 'normal',
  viewfinder = 'none',
  lowerThird,
  titleCard,
  cinemaBars = false,
  sceneDurationInFrames,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  // Animated S-Log3 -> Teal & Amber Color Wipe (sweeps smoothly across the second half of the scene)
  const wipeStart = Math.round(sceneDurationInFrames * 0.28);
  const wipeEnd = Math.round(sceneDurationInFrames * 0.72);
  const wipePct = interpolate(frame, [wipeStart, wipeEnd], [0, 100], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  const ltSpring = spring({
    frame: Math.max(0, frame - 14),
    fps,
    config: { damping: 18, stiffness: 130 },
  });
  const ltFadeOut = interpolate(
    frame,
    [sceneDurationInFrames - 22, sceneDurationInFrames - 4],
    [1, 0],
    { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }
  );

  const tcOpacity = interpolate(frame, [0, 22], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  // Running documentary timecode for Outro ● REC
  const totalSec = 225 + Math.floor(frame / fps);
  const mins = String(Math.floor(totalSec / 60)).padStart(2, '0');
  const secs = String(totalSec % 60).padStart(2, '0');
  const remFrames = String(frame % fps).padStart(2, '0');

  return (
    <AbsoluteFill style={{ pointerEvents: 'none', zIndex: 42 }}>
      {/* 1A. Full S-Log3 Flat Desaturated RAW Look */}
      {colorGrade === 'slog3' && (
        <AbsoluteFill
          style={{
            backdropFilter: 'saturate(0.24) contrast(0.76) brightness(1.06)',
            WebkitBackdropFilter: 'saturate(0.24) contrast(0.76) brightness(1.06)',
          }}
        />
      )}

      {/* 1B. Animated S-Log3 -> Teal & Warm Amber Color Wipe */}
      {colorGrade === 'slog3_wipe' && (
        <>
          {/* Left graded side gets rich Teal & Warm Amber cinema tint */}
          <div
            style={{
              position: 'absolute',
              top: 0,
              bottom: 0,
              left: 0,
              width: `${wipePct}%`,
              background:
                'linear-gradient(135deg, rgba(13, 148, 136, 0.16) 0%, rgba(245, 158, 11, 0.18) 100%)',
              mixBlendMode: 'soft-light',
            }}
          />
          {/* Right ungraded side stays genuine flat S-Log3 RAW */}
          <div
            style={{
              position: 'absolute',
              top: 0,
              bottom: 0,
              left: `${wipePct}%`,
              right: 0,
              backdropFilter: 'saturate(0.22) contrast(0.74) brightness(1.07)',
              WebkitBackdropFilter: 'saturate(0.22) contrast(0.74) brightness(1.07)',
            }}
          />
          {/* Luminous Color Wipe Divider Bar */}
          {wipePct > 0.5 && wipePct < 99.5 && (
            <div
              style={{
                position: 'absolute',
                top: 0,
                bottom: 0,
                left: `${wipePct}%`,
                width: 4,
                backgroundColor: '#F59E0B',
                boxShadow: '0 0 24px #F59E0B, 0 0 8px #FFFFFF',
              }}
            >
              <div
                style={{
                  position: 'absolute',
                  top: 112,
                  right: 16,
                  backgroundColor: 'rgba(15, 23, 42, 0.85)',
                  border: '2px solid #F59E0B',
                  borderRadius: 8,
                  padding: '4px 12px',
                  fontFamily: FONT_HEADING,
                  fontSize: 18,
                  fontWeight: 700,
                  color: '#FDE68A',
                  whiteSpace: 'nowrap',
                }}
              >
                TEAL & AMBER LUT
              </div>
              <div
                style={{
                  position: 'absolute',
                  top: 112,
                  left: 16,
                  backgroundColor: 'rgba(15, 23, 42, 0.72)',
                  border: '2px solid #94A3B8',
                  borderRadius: 8,
                  padding: '4px 12px',
                  fontFamily: FONT_HEADING,
                  fontSize: 18,
                  fontWeight: 700,
                  color: '#CBD5E1',
                  whiteSpace: 'nowrap',
                }}
              >
                S-LOG3 RAW
              </div>
            </div>
          )}
        </>
      )}

      {/* 1C. Full Teal & Warm Amber Cinema Grade + Subtle Film Vignette */}
      {colorGrade === 'teal_amber' && (
        <AbsoluteFill
          style={{
            background:
              'radial-gradient(ellipse at 50% 42%, rgba(245, 158, 11, 0.08) 0%, rgba(15, 118, 110, 0.14) 68%, rgba(2, 6, 23, 0.42) 100%)',
          }}
        />
      )}

      {/* 2. Sony Mirrorless Camera Viewfinder HUD */}
      {viewfinder !== 'none' && (
        <AbsoluteFill style={{ padding: cinemaBars ? '82px 72px' : '44px 60px' }}>
          {/* 4 Corner Focus Framing Brackets */}
          {[
            { top: cinemaBars ? 82 : 44, left: 60, borderTop: '3px solid rgba(255,255,255,0.68)', borderLeft: '3px solid rgba(255,255,255,0.68)' },
            { top: cinemaBars ? 82 : 44, right: 60, borderTop: '3px solid rgba(255,255,255,0.68)', borderRight: '3px solid rgba(255,255,255,0.68)' },
            { bottom: cinemaBars ? 82 : 44, left: 60, borderBottom: '3px solid rgba(255,255,255,0.68)', borderLeft: '3px solid rgba(255,255,255,0.68)' },
            { bottom: cinemaBars ? 82 : 44, right: 60, borderBottom: '3px solid rgba(255,255,255,0.68)', borderRight: '3px solid rgba(255,255,255,0.68)' },
          ].map((st, idx) => (
            <div
              key={idx}
              style={{
                position: 'absolute',
                width: 44,
                height: 44,
                ...st,
              }}
            />
          ))}

          {/* Subtle Center Crosshair */}
          <div
            style={{
              position: 'absolute',
              top: '50%',
              left: '50%',
              width: 28,
              height: 2,
              backgroundColor: 'rgba(255,255,255,0.28)',
              transform: 'translate(-50%, -50%)',
            }}
          />
          <div
            style={{
              position: 'absolute',
              top: '50%',
              left: '50%',
              width: 2,
              height: 28,
              backgroundColor: 'rgba(255,255,255,0.28)',
              transform: 'translate(-50%, -50%)',
            }}
          />

          {viewfinder === 'slog3_hud' && (
            <>
              <div
                style={{
                  position: 'absolute',
                  top: cinemaBars ? 92 : 54,
                  left: 82,
                  fontFamily: 'Consolas, monospace',
                  fontSize: 22,
                  fontWeight: 700,
                  color: 'rgba(248, 250, 252, 0.86)',
                  letterSpacing: '0.06em',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 16,
                }}
              >
                <span
                  style={{
                    border: '2px solid rgba(255,255,255,0.75)',
                    padding: '2px 10px',
                    borderRadius: 4,
                  }}
                >
                  S-Log3
                </span>
                <span>24fps</span>
                <span>SONY a6700</span>
              </div>

              <div
                style={{
                  position: 'absolute',
                  top: cinemaBars ? 92 : 54,
                  right: 82,
                  fontFamily: 'Consolas, monospace',
                  fontSize: 22,
                  fontWeight: 700,
                  color: 'rgba(248, 250, 252, 0.82)',
                  letterSpacing: '0.06em',
                }}
              >
                1/50 &nbsp; F2.8 &nbsp; ISO 800 &nbsp; RAW
              </div>
            </>
          )}

          {viewfinder === 'rec_outro' && (
            <>
              <div
                style={{
                  position: 'absolute',
                  top: cinemaBars ? 92 : 54,
                  left: 84,
                  display: 'flex',
                  alignItems: 'center',
                  gap: 14,
                  fontFamily: 'Consolas, monospace',
                  fontSize: 28,
                  fontWeight: 800,
                  color: '#FFFFFF',
                  letterSpacing: '0.08em',
                }}
              >
                <span
                  style={{
                    width: 18,
                    height: 18,
                    borderRadius: '50%',
                    backgroundColor: '#EF4444',
                    boxShadow: '0 0 14px #EF4444',
                    opacity: Math.floor(frame / 15) % 2 === 0 ? 1 : 0.25,
                  }}
                />
                <span>REC</span>
                <span style={{ color: '#FDE68A', fontWeight: 600 }}>
                  00:{mins}:{secs}:{remFrames}
                </span>
              </div>
              <div
                style={{
                  position: 'absolute',
                  top: cinemaBars ? 96 : 58,
                  right: 84,
                  fontFamily: 'Consolas, monospace',
                  fontSize: 20,
                  color: 'rgba(248,250,252,0.75)',
                }}
              >
                4K 24p • S-Cinetone
              </div>
            </>
          )}
        </AbsoluteFill>
      )}

      {/* 3. Sleek Netflix Documentary Plate (Upper-Left Safe Zone — 100% separated from bottom subtitles & characters!) */}
      {lowerThird && (
        <div
          style={{
            position: 'absolute',
            left: 68,
            top: cinemaBars ? 80 : 48,
            transform: `translateX(${(1 - ltSpring) * -40}px)`,
            opacity: ltSpring * ltFadeOut,
            display: 'flex',
            alignItems: 'stretch',
            backgroundColor: 'rgba(11, 17, 32, 0.86)',
            borderRadius: '0 14px 14px 0',
            overflow: 'hidden',
            boxShadow: '0 10px 28px rgba(0, 0, 0, 0.35)',
          }}
        >
          <div style={{ width: 8, backgroundColor: '#F59E0B' }} />
          <div style={{ padding: '14px 28px 14px 22px' }}>
            <div
              style={{
                fontFamily: FONT_HEADING,
                fontSize: 30,
                fontWeight: 700,
                color: '#F8FAFC',
                letterSpacing: '0.02em',
                lineHeight: 1.2,
              }}
            >
              {lowerThird.title}
            </div>
            {lowerThird.subtitle && (
              <div
                style={{
                  marginTop: 4,
                  fontFamily: FONT_BODY,
                  fontSize: 21,
                  fontWeight: 600,
                  color: '#FCD34D',
                  letterSpacing: '0.04em',
                }}
              >
                {lowerThird.subtitle}
              </div>
            )}
          </div>
        </div>
      )}

      {/* 4. Full-Screen A24 / Netflix Documentary Title Card / End Credit */}
      {titleCard && (
        <AbsoluteFill
          style={{
            backgroundColor: 'rgba(7, 11, 20, 0.84)',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '0 140px',
            textAlign: 'center',
            opacity: tcOpacity,
            zIndex: 52,
          }}
        >
          {titleCard.kicker && (
            <div
              style={{
                fontFamily: FONT_HEADING,
                fontSize: 24,
                fontWeight: 600,
                color: '#F59E0B',
                letterSpacing: '0.32em',
                textTransform: 'uppercase',
                marginBottom: 18,
              }}
            >
              {titleCard.kicker}
            </div>
          )}
          <div
            style={{
              fontFamily: FONT_HEADING,
              fontSize: 64,
              fontWeight: 800,
              color: '#F8FAFC',
              letterSpacing: '0.08em',
              lineHeight: 1.25,
            }}
          >
            {titleCard.main}
          </div>
          <div
            style={{
              width: 140,
              height: 4,
              backgroundColor: '#14B8A6',
              margin: '26px 0',
              borderRadius: 99,
            }}
          />
          {titleCard.sub && (
            <div
              style={{
                fontFamily: FONT_BODY,
                fontSize: 30,
                fontWeight: 600,
                color: '#CBD5E1',
                letterSpacing: '0.16em',
              }}
            >
              {titleCard.sub}
            </div>
          )}
        </AbsoluteFill>
      )}

      {/* 5. Cinematic 2.35:1 Letterbox Bars */}
      {cinemaBars && (
        <>
          <div
            style={{
              position: 'absolute',
              top: 0,
              left: 0,
              right: 0,
              height: 54,
              backgroundColor: '#020617',
              zIndex: 60,
            }}
          />
          <div
            style={{
              position: 'absolute',
              bottom: 0,
              left: 0,
              right: 0,
              height: 54,
              backgroundColor: '#020617',
              zIndex: 60,
            }}
          />
        </>
      )}
    </AbsoluteFill>
  );
};
