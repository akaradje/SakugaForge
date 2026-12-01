import React from 'react';
import {
  Easing,
  interpolate,
  interpolateColors,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import type { CaptionChunk } from '../../shared/schema';
import { FONT_BODY, FONT_HEADING } from '../fonts';

interface CinemaCaptionsProps {
  dialogue?: string;
  captions?: CaptionChunk[];
  speakerName?: string;
  accentColor: string;
  prePauseSec?: number;
}

/**
 * 100% Frame-Driven Cinema & TikTok Subtitles (Zero CSS Transitions!)
 * - Synced directly to Audio-First timeline (captions already shifted by prePauseSec)
 * - Proactive +45ms perceptual lead so eye reads the word right as sound hits the ear
 * - Dual-Aspect Safe Zone compliant:
 *   - 9:16 TikTok: Bottom golden zone (above description bar, clear of right action rail)
 *   - 16:9 Cinema: Sleek Netflix/A24 position neatly above the 2.35:1 bottom matte bar
 */
export const CinemaCaptions: React.FC<CinemaCaptionsProps> = ({
  dialogue,
  captions,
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

  const chunks: CaptionChunk[] =
    captions && captions.length > 0
      ? captions
      : [{ text: dialogue.trim(), startSec: prePauseSec, endSec: 999, emphasis: false }];

  let activeIdx = -1;
  for (let i = 0; i < chunks.length; i++) {
    const c = chunks[i];
    const nextStart = i < chunks.length - 1 ? chunks[i + 1].startSec : c.endSec + 1.0;
    const gapToNext = nextStart - c.endSec;
    const holdUntil =
      gapToNext >= 0.65 ? Math.min(nextStart - 0.12, c.endSec + 0.32) : nextStart;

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
      : interpolate(
          visualSec,
          [active.startSec - 0.08, active.startSec + 0.14],
          [0, 1],
          {
            extrapolateLeft: 'clamp',
            extrapolateRight: 'clamp',
            easing: Easing.out(Easing.cubic),
          }
        );

  const gapAfter = nextChunk ? nextChunk.startSec - active.endSec : 1.0;
  const fadeOutStart =
    gapAfter >= 0.65
      ? active.endSec + 0.12
      : nextChunk
        ? nextChunk.startSec - 0.12
        : active.endSec + 0.25;
  const fadeOutEnd = fadeOutStart + 0.18;

  const exitProgress = interpolate(visualSec, [fadeOutStart, fadeOutEnd], [1, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: Easing.in(Easing.quad),
  });

  const opacity = Math.min(enterProgress, exitProgress);
  if (opacity <= 0.01) return null;

  const translateY =
    interpolate(enterProgress, [0, 1], [10, 0]) +
    interpolate(exitProgress, [0, 1], [-4, 0]);

  const chunkStartFrame = Math.max(0, Math.round((active.startSec - 0.04) * fps));
  const popScale = isVertical
    ? interpolate(
        spring({
          frame: Math.max(0, frame - chunkStartFrame),
          fps,
          config: { damping: 16, stiffness: 220, mass: 0.7 },
        }),
        [0, 1],
        [0.94, 1]
      )
    : 1;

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
        [start - 0.04, start + 0.05, end, end + 0.16],
        [0, 1, 1, 0.25],
        { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }
      );
      const spokenYet = interpolate(visualSec, [start - 0.04, start + 0.04], [0, 1], {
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
                ? `0 0 18px ${accentColor}, 0 3px 10px rgba(0,0,0,0.95)`
                : '0 3px 10px rgba(0,0,0,0.95)',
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
      <div
        style={{
          position: 'absolute',
          left: 48,
          right: 148, // Safe clearance from TikTok right-side Like/Comment/Share rail!
          bottom: 365, // Safe clearance above TikTok bottom caption/audio bar while keeping faces clear!
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          opacity,
          transform: `translateY(${translateY.toFixed(2)}px) scale(${popScale.toFixed(4)})`,
          pointerEvents: 'none',
        }}
      >
        {speakerName && (
          <div
            style={{
              marginBottom: 10,
              padding: '5px 18px',
              borderRadius: 999,
              backgroundColor: 'rgba(6, 12, 24, 0.84)',
              border: `1.5px solid ${accentColor}`,
              color: accentColor,
              fontFamily: FONT_HEADING,
              fontSize: 23,
              fontWeight: 700,
              letterSpacing: '0.06em',
              textTransform: 'uppercase',
            }}
          >
            {speakerName}
          </div>
        )}
        <div
          style={{
            padding: '14px 26px',
            borderRadius: 20,
            backgroundColor: 'rgba(5, 10, 20, 0.78)',
            border: '1px solid rgba(255, 255, 255, 0.14)',
            backdropFilter: 'blur(8px)',
            fontFamily: FONT_HEADING,
            fontSize: 48,
            fontWeight: 800,
            lineHeight: 1.24,
            textAlign: 'center',
            wordBreak: 'keep-all',
            overflowWrap: 'break-word',
          }}
        >
          {renderWords()}
        </div>
      </div>
    );
  }

  // 16:9 Cinema Anamorphic Subtitle Style (Netflix / A24)
  return (
    <div
      style={{
        position: 'absolute',
        left: 160,
        right: 160,
        bottom: 84, // Sits cleanly above the 62px bottom 2.35:1 matte bar
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        opacity,
        transform: `translateY(${translateY.toFixed(2)}px)`,
        pointerEvents: 'none',
      }}
    >
      <div
        style={{
          padding: '10px 30px',
          borderRadius: 12,
          backgroundColor: 'rgba(4, 8, 16, 0.72)',
          borderBottom: `2px solid ${accentColor}`,
          fontFamily: FONT_BODY,
          fontSize: 40,
          fontWeight: 700,
          lineHeight: 1.32,
          textAlign: 'center',
          maxWidth: 1460,
        }}
      >
        {speakerName && (
          <span
            style={{
              color: accentColor,
              fontFamily: FONT_HEADING,
              marginRight: 14,
              fontSize: 32,
              fontWeight: 700,
            }}
          >
            {speakerName}:
          </span>
        )}
        {renderWords()}
      </div>
    </div>
  );
};
