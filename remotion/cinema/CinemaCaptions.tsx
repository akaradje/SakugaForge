import React from 'react';
import {
  Easing,
  interpolate,
  interpolateColors,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import type { PresentationMode, VoiceEmotionTag } from '../../shared/cinema-schema';
import type { CaptionChunk } from '../../shared/schema';
import { FONT_BODY, FONT_HEADING } from '../fonts';

interface CinemaCaptionsProps {
  dialogue?: string;
  captions?: CaptionChunk[];
  captions9x16?: CaptionChunk[];
  speakerName?: string;
  accentColor: string;
  prePauseSec?: number;
  presentationMode?: PresentationMode;
  emotionTag?: VoiceEmotionTag;
}

/**
 * Lifts low-luminance / saturated red colors (like #EF4444) into crisp high-contrast broadcast
 * highlight tints so H.264 4:2:0 chroma subsampling NEVER causes blurry/muddy active karaoke words!
 */
function toBroadcastReadableAccent(hex: string): string {
  const m = hex.trim().match(/^#([0-9a-fA-F]{6})$/);
  if (!m) return hex;
  const r = parseInt(m[1].slice(0, 2), 16);
  const g = parseInt(m[1].slice(2, 4), 16);
  const b = parseInt(m[1].slice(4, 6), 16);
  const luma = 0.299 * r + 0.587 * g + 0.114 * b;
  const isDeepRed = r > 180 && g < 115 && b < 115;
  if (luma >= 165 && !isDeepRed) return hex;
  // Blend toward crisp warm ivory/white so chroma stays vibrant yet razor-sharp in YUV420p!
  const lift = isDeepRed ? 0.46 : Math.min(0.52, (175 - luma) / 180);
  const nr = Math.round(r + (255 - r) * lift);
  const ng = Math.round(g + (248 - g) * lift);
  const nb = Math.round(b + (240 - b) * lift);
  return `#${nr.toString(16).padStart(2, '0')}${ng.toString(16).padStart(2, '0')}${nb.toString(16).padStart(2, '0')}`;
}

/**
 * Cinema Engine v8 — Theatrical Frame-Driven Thai Subtitles (Netflix / A24 / TikTok Cinema)
 * - Uses dedicated aspect-shaped Thai clauses (`captions` for 16:9, `captions9x16` for 9:16)
 * - Broadcast-safe YUV420p high-contrast karaoke highlight + crisp dark outline shadow
 * - Clean speaker eyebrow separated above subtitle line; smooth bottom gradient scrim
 * - Synced directly to Audio-First timeline (+45ms perceptual visual lead)
 */
export const CinemaCaptions: React.FC<CinemaCaptionsProps> = ({
  dialogue,
  captions,
  captions9x16,
  speakerName,
  accentColor,
  prePauseSec = 0.4,
  presentationMode = 'standard',
  emotionTag,
}) => {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const isVertical = height > width;
  const readableAccent = toBroadcastReadableAccent(accentColor);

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

      const baseColor = interpolateColors(spokenYet, [0, 1], ['#DCE4EE', '#FFFFFF']);
      const finalColor = interpolateColors(activeProg, [0, 1], [baseColor, readableAccent]);

      return (
        <span
          key={idx}
          style={{
            color: finalColor,
            textShadow:
              activeProg > 0.45
                ? `0 0 12px ${accentColor}88, 0 3px 10px rgba(0,0,0,0.98), 0 1px 2px rgba(0,0,0,1), 0 -1px 2px rgba(0,0,0,0.9)`
                : '0 3px 10px rgba(0,0,0,0.98), 0 1px 2px rgba(0,0,0,1), 0 -1px 2px rgba(0,0,0,0.85)',
          }}
        >
          {w.text}
          {w.spaceAfter ? ' ' : ''}
        </span>
      );
    });
  };

  if (isVertical && presentationMode === 'blockbuster_vertical') {
    const isWhisper = emotionTag === 'whisper';
    const renderTheatricalWords = () => {
      if (!words) {
        return (
          <span
            style={{
              color: isWhisper ? '#E2E8F0' : '#F8FAFC',
              textShadow: '0 4px 16px rgba(0,0,0,0.98), 0 1px 4px rgba(0,0,0,0.98)',
            }}
          >
            {active.text}
          </span>
        );
      }
      return words.map((w, idx) => {
        const start = w.startSec;
        const end = Math.max(w.endSec, start + 0.08);
        const activeProg = interpolate(
          visualSec,
          [start - 0.03, start + 0.04, end, end + 0.18],
          [0, 1, 1, 0.12],
          { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }
        );
        const spokenYet = interpolate(visualSec, [start - 0.03, start + 0.05], [0, 1], {
          extrapolateLeft: 'clamp',
          extrapolateRight: 'clamp',
        });
        const baseColor = interpolateColors(
          spokenYet,
          [0, 1],
          [isWhisper ? '#CBD5E1' : '#E2E8F0', '#FFFFFF']
        );
        const finalColor = interpolateColors(
          activeProg,
          [0, 1],
          [baseColor, isWhisper ? '#FEF3C7' : '#FDE68A']
        );
        return (
          <span
            key={idx}
            style={{
              color: finalColor,
              textShadow:
                activeProg > 0.45
                  ? '0 0 14px rgba(253, 230, 138, 0.35), 0 4px 16px rgba(0,0,0,0.98), 0 1px 3px rgba(0,0,0,1)'
                  : '0 4px 16px rgba(0,0,0,0.98), 0 1px 3px rgba(0,0,0,1)',
            }}
          >
            {w.text}
            {w.spaceAfter ? ' ' : ''}
          </span>
        );
      });
    };

    return (
      <>
        {/* Ultra-smooth feathered lower theatrical scrim (keeps vertical IMAX art crisp!) */}
        <div
          style={{
            position: 'absolute',
            left: 0,
            right: 0,
            bottom: 0,
            height: 520,
            background:
              'linear-gradient(180deg, transparent 0%, rgba(2, 5, 11, 0.42) 48%, rgba(2, 5, 11, 0.86) 100%)',
            opacity: opacity * 0.92,
            pointerEvents: 'none',
          }}
        />
        <div
          style={{
            position: 'absolute',
            left: 48,
            right: 104, // Safe clearance from TikTok/Reels right-hand icon rail
            bottom: 244, // Clean theatrical lower-third above bottom TikTok UI
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: 8,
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
                gap: 10,
                fontFamily: FONT_HEADING,
                fontSize: 19,
                fontWeight: 600,
                letterSpacing: '0.18em',
                color: readableAccent,
                textShadow: '0 2px 12px rgba(0,0,0,1)',
              }}
            >
              <span
                style={{
                  width: 18,
                  height: 1.5,
                  backgroundColor: readableAccent,
                  opacity: 0.72,
                }}
              />
              {speakerName}
              <span
                style={{
                  width: 18,
                  height: 1.5,
                  backgroundColor: readableAccent,
                  opacity: 0.72,
                }}
              />
            </div>
          )}
          <div
            style={{
              fontFamily: FONT_BODY,
              fontSize: active.text.length > 36 ? 33 : isWhisper ? 35 : 37,
              fontWeight: 700,
              fontStyle: isWhisper ? 'italic' : 'normal',
              lineHeight: 1.38,
              letterSpacing: '0.015em',
              textAlign: 'center',
              textWrap: 'balance',
              wordBreak: 'keep-all',
              overflowWrap: 'break-word',
              maxWidth: 916,
              padding: '2px 10px',
            }}
          >
            {renderTheatricalWords()}
          </div>
        </div>
      </>
    );
  }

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
            height: 580,
            background:
              'linear-gradient(180deg, transparent 0%, rgba(2, 6, 14, 0.50) 44%, rgba(2, 6, 14, 0.88) 100%)',
            opacity: opacity * 0.94,
            pointerEvents: 'none',
          }}
        />
        <div
          style={{
            position: 'absolute',
            left: 48,
            right: 118, // Safe clearance from TikTok/Reels right-hand icon rail
            bottom: 248, // Clean lower-third zone: above bottom TikTok UI, well below faces & split-screen chin!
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
                padding: '4px 16px',
                borderRadius: 7,
                backgroundColor: 'rgba(3, 8, 18, 0.78)',
                borderLeft: `4px solid ${accentColor}`,
                color: readableAccent,
                fontFamily: FONT_HEADING,
                fontSize: 22,
                fontWeight: 700,
                letterSpacing: '0.08em',
                boxShadow: '0 4px 14px rgba(0,0,0,0.55)',
                textShadow: '0 2px 6px rgba(0,0,0,0.95)',
              }}
            >
              {speakerName}
            </div>
          )}
          <div
            style={{
              fontFamily: FONT_HEADING,
              fontSize: 41,
              fontWeight: 800,
              lineHeight: 1.32,
              textAlign: 'center',
              wordBreak: 'keep-all',
              overflowWrap: 'break-word',
              maxWidth: 900,
              padding: '4px 12px',
              WebkitTextStroke: '1.2px rgba(2, 6, 14, 0.72)',
              paintOrder: 'stroke fill',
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
            'linear-gradient(180deg, transparent 0%, rgba(2, 5, 12, 0.72) 100%)',
          opacity: opacity * 0.92,
          pointerEvents: 'none',
        }}
      />
      <div
        style={{
          position: 'absolute',
          left: 160,
          right: 160,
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
              fontSize: 20,
              fontWeight: 700,
              letterSpacing: '0.14em',
              color: readableAccent,
              textShadow: '0 2px 10px rgba(0,0,0,1)',
              padding: '2px 14px',
              borderRadius: 5,
              backgroundColor: 'rgba(3, 8, 18, 0.62)',
              borderBottom: `2px solid ${accentColor}`,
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
            lineHeight: 1.34,
            textAlign: 'center',
            wordBreak: 'keep-all',
            overflowWrap: 'break-word',
            maxWidth: 1460,
            padding: '2px 18px',
            WebkitTextStroke: '1px rgba(2, 6, 14, 0.65)',
            paintOrder: 'stroke fill',
          }}
        >
          {renderWords()}
        </div>
      </div>
    </>
  );
};
