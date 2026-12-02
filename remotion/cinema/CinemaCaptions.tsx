import React from 'react';
import {
  Easing,
  interpolate,
  interpolateColors,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import type { CaptionChunk } from '../../shared/schema';
import { FONT_BODY, FONT_HEADING } from '../fonts';

interface CinemaCaptionsProps {
  dialogue?: string;
  captions?: CaptionChunk[];
  captions9x16?: CaptionChunk[];
  speakerName?: string;
  accentColor: string;
  prePauseSec?: number;
}

/**
 * Cinema Engine v3 — Theatrical Frame-Driven Thai Subtitles (Netflix / A24 / TikTok Cinema)
 * - Uses dedicated aspect-shaped Thai clauses (`captions` for 16:9, `captions9x16` for 9:16)
 * - Strictly 1-2 balanced lines per phrase; NEVER renders wall-of-text paragraphs or covers faces/HUD
 * - Clean speaker eyebrow separated above subtitle line; smooth bottom gradient scrim (no clunky pill boxes!)
 * - Synced directly to Audio-First timeline (+45ms perceptual visual lead)
 */
export const CinemaCaptions: React.FC<CinemaCaptionsProps> = ({
  dialogue,
  captions,
  captions9x16,
  speakerName,
  accentColor,
  prePauseSec = 0.4,
}) => {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const isVertical = height > width;

  if (!dialogue || !dialogue.trim()) return null;

  const currentSec = frame / fps;
  const visualSec = currentSec + 0.045;

  const activeCaptionList =
    isVertical && captions9x16 && captions9x16.length > 0 ? captions9x16 : captions;

  const chunks: CaptionChunk[] =
    activeCaptionList && activeCaptionList.length > 0
      ? activeCaptionList
      : [{ text: dialogue.trim(), startSec: prePauseSec, endSec: 999, emphasis: false }];

  let activeIdx = -1;
  for (let i = 0; i < chunks.length; i++) {
    const c = chunks[i];
    const nextStart = i < chunks.length - 1 ? chunks[i + 1].startSec : c.endSec + 0.9;
    const gapToNext = nextStart - c.endSec;
    const holdUntil =
      gapToNext >= 0.6 ? Math.min(nextStart - 0.1, c.endSec + 0.32) : nextStart;

    if (visualSec >= c.startSec - 0.08 && visualSec <= holdUntil) {
      activeIdx = i;
      break;
    }
  }

  if (activeIdx === -1) return null;

  const active = chunks[activeIdx];
  const nextChunk = activeIdx < chunks.length - 1 ? chunks[activeIdx + 1] : null;

  const enterProgress =
    active.startSec <= 0
      ? 1
      : interpolate(visualSec, [active.startSec - 0.08, active.startSec + 0.12], [0, 1], {
          extrapolateLeft: 'clamp',
          extrapolateRight: 'clamp',
          easing: Easing.out(Easing.cubic),
        });

  const gapAfter = nextChunk ? nextChunk.startSec - active.endSec : 0.9;
  const fadeOutStart =
    gapAfter >= 0.6
      ? active.endSec + 0.12
      : nextChunk
        ? nextChunk.startSec - 0.1
        : active.endSec + 0.25;
  const fadeOutEnd = fadeOutStart + 0.16;

  const exitProgress = interpolate(visualSec, [fadeOutStart, fadeOutEnd], [1, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: Easing.in(Easing.quad),
  });

  const opacity = Math.min(enterProgress, exitProgress);
  if (opacity <= 0.01) return null;

  const translateY =
    interpolate(enterProgress, [0, 1], [8, 0]) +
    interpolate(exitProgress, [0, 1], [-3, 0]);

  const words = active.words && active.words.length > 0 ? active.words : null;

  const renderWords = () => {
    if (!words) {
      return <span style={{ color: '#F8FAFC' }}>{active.text}</span>;
    }
    return words.map((w, idx) => {
      const start = w.startSec;
      const end = Math.max(w.endSec, start + 0.08);
      const activeProg = interpolate(
        visualSec,
        [start - 0.03, start + 0.04, end, end + 0.16],
        [0, 1, 1, 0.22],
        { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }
      );
      const spokenYet = interpolate(visualSec, [start - 0.03, start + 0.04], [0, 1], {
        extrapolateLeft: 'clamp',
        extrapolateRight: 'clamp',
      });

      const baseColor = interpolateColors(spokenYet, [0, 1], ['#CBD5E1', '#F8FAFC']);
      const finalColor = interpolateColors(activeProg, [0, 1], [baseColor, accentColor]);

      return (
        <span
          key={idx}
          style={{
            color: finalColor,
            textShadow:
              activeProg > 0.45
                ? `0 0 14px ${accentColor}, 0 3px 12px rgba(0,0,0,0.98), 0 1px 3px rgba(0,0,0,1)`
                : '0 3px 12px rgba(0,0,0,0.98), 0 1px 3px rgba(0,0,0,1)',
          }}
        >
          {w.text}
          {w.spaceAfter ? ' ' : ''}
        </span>
      );
    });
  };

  if (isVertical) {
    return (
      <>
        {/* Soft cinematic lower scrim so Thai text is razor-sharp without ugly boxed overlays */}
        <div
          style={{
            position: 'absolute',
            left: 0,
            right: 0,
            bottom: 0,
            height: 620,
            background:
              'linear-gradient(180deg, transparent 0%, rgba(2, 6, 14, 0.46) 44%, rgba(2, 6, 14, 0.86) 100%)',
            opacity: opacity * 0.92,
            pointerEvents: 'none',
          }}
        />
        <div
          style={{
            position: 'absolute',
            left: 52,
            right: 126, // Safe clearance from TikTok/Reels right-hand icon rail
            bottom: 278, // Clean lower-third zone: above bottom TikTok UI, well below faces!
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: 10,
            opacity,
            transform: `translateY(${translateY.toFixed(2)}px)`,
            pointerEvents: 'none',
          }}
        >
          {speakerName && (
            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 8,
                padding: '3px 14px',
                borderRadius: 6,
                backgroundColor: 'rgba(3, 8, 18, 0.68)',
                borderLeft: `3px solid ${accentColor}`,
                color: accentColor,
                fontFamily: FONT_HEADING,
                fontSize: 21,
                fontWeight: 700,
                letterSpacing: '0.1em',
                textShadow: '0 2px 8px rgba(0,0,0,0.95)',
              }}
            >
              {speakerName}
            </div>
          )}
          <div
            style={{
              fontFamily: FONT_HEADING,
              fontSize: 42,
              fontWeight: 800,
              lineHeight: 1.28,
              textAlign: 'center',
              wordBreak: 'keep-all',
              overflowWrap: 'break-word',
              maxWidth: 880,
              padding: '4px 12px',
            }}
          >
            {renderWords()}
          </div>
        </div>
      </>
    );
  }

  // 16:9 Theatrical Anamorphic Subtitle Style (Netflix / A24)
  return (
    <>
      {/* Subtle lower cinema scrim right above bottom matte bar */}
      <div
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          bottom: 72,
          height: 210,
          background:
            'linear-gradient(180deg, transparent 0%, rgba(2, 5, 12, 0.68) 100%)',
          opacity: opacity * 0.9,
          pointerEvents: 'none',
        }}
      />
      <div
        style={{
          position: 'absolute',
          left: 180,
          right: 180,
          bottom: 92, // Sits cleanly above the 72px bottom 2.35:1 matte bar
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: 6,
          opacity,
          transform: `translateY(${translateY.toFixed(2)}px)`,
          pointerEvents: 'none',
        }}
      >
        {speakerName && (
          <div
            style={{
              fontFamily: FONT_HEADING,
              fontSize: 19,
              fontWeight: 700,
              letterSpacing: '0.16em',
              color: accentColor,
              textShadow: '0 2px 10px rgba(0,0,0,1)',
              padding: '2px 12px',
              borderBottom: `1.5px solid ${accentColor}`,
            }}
          >
            {speakerName}
          </div>
        )}
        <div
          style={{
            fontFamily: FONT_BODY,
            fontSize: 42,
            fontWeight: 700,
            lineHeight: 1.32,
            textAlign: 'center',
            wordBreak: 'keep-all',
            overflowWrap: 'break-word',
            maxWidth: 1440,
            padding: '2px 18px',
          }}
        >
          {renderWords()}
        </div>
      </div>
    </>
  );
};
