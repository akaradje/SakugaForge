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

interface KineticCaptionsProps {
  narration: string;
  captions?: CaptionChunk[];
  speakerName?: string;
  primaryColor?: string;
  accentColor?: string;
  cinemaBars?: boolean;
}

const INK = '#0F172A';

/**
 * World-Class 100% Frame-Driven Silky Cinema & TikTok Captions:
 * - Zero CSS transitions (eliminates headless frame-capture snap/flicker!)
 * - Proactive -45ms perceptual visual lead so text feels 100% locked to voice onset, NEVER late
 * - Smooth cubic ease-out phrase entrance & graceful fade-out during real human breath pauses
 * - Continuous silky `interpolateColors` word-by-word highlight progression with subtle glow
 */
export const KineticCaptions: React.FC<KineticCaptionsProps> = ({
  narration,
  captions,
  speakerName,
  primaryColor = '#06B6D4',
  accentColor = '#FACC15',
  cinemaBars = false,
}) => {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const isVertical = height > width;

  // Audio starts at frame +2 inside AudioMixer. Add +0.05s perceptual lead so eye sees the word
  // right as the consonant hits the ear (eliminates any "laggy subtitle" feel!).
  const audioSec = Math.max(0, (frame - 2) / fps);
  const visualSec = audioSec + 0.05;

  const chunks: CaptionChunk[] =
    captions && captions.length > 0
      ? captions
      : [{ text: narration, startSec: 0, endSec: 999, emphasis: false }];

  // Determine active phrase with graceful breath-pause handling
  let activeIdx = -1;
  for (let i = 0; i < chunks.length; i++) {
    const c = chunks[i];
    const nextStart = i < chunks.length - 1 ? chunks[i + 1].startSec : c.endSec + 1.2;
    const gapToNext = nextStart - c.endSec;
    // If gap is a short breath (< 0.65s), keep current phrase smoothly until next enters;
    // if gap is a real dramatic documentary breath (>= 0.65s), fade cleanly out after +0.32s hold!
    const holdUntil =
      gapToNext >= 0.65 ? Math.min(nextStart - 0.14, c.endSec + 0.34) : nextStart;

    if (visualSec >= c.startSec - 0.1 && visualSec <= holdUntil) {
      activeIdx = i;
      break;
    }
  }

  // Fallback for very first frame before first word onset
  if (activeIdx === -1 && visualSec < chunks[0].startSec) {
    if (chunks[0].startSec - visualSec <= 0.25) {
      activeIdx = 0;
    } else {
      return null;
    }
  }

  if (activeIdx === -1) return null;

  const activeChunk = chunks[activeIdx];
  const nextChunk = activeIdx < chunks.length - 1 ? chunks[activeIdx + 1] : null;
  const prevChunk = activeIdx > 0 ? chunks[activeIdx - 1] : null;

  // Pure frame-driven smooth enter & exit envelopes (zero jitter!)
  const enterProgress = interpolate(
    visualSec,
    [activeChunk.startSec - 0.08, activeChunk.startSec + 0.14],
    [0, 1],
    {
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
      easing: Easing.out(Easing.cubic),
    }
  );

  const gapAfter = nextChunk ? nextChunk.startSec - activeChunk.endSec : 1.0;
  const fadeOutStart =
    gapAfter >= 0.65
      ? activeChunk.endSec + 0.12
      : (nextChunk ? nextChunk.startSec - 0.12 : activeChunk.endSec + 0.25);
  const fadeOutEnd = fadeOutStart + 0.18;

  const exitProgress = interpolate(visualSec, [fadeOutStart, fadeOutEnd], [1, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: Easing.in(Easing.quad),
  });

  const phraseOpacity = Math.min(enterProgress, exitProgress);
  const phraseY =
    interpolate(enterProgress, [0, 1], [10, 0]) +
    interpolate(exitProgress, [0, 1], [-4, 0]);

  // ==================== 1. TIKTOK 9:16 GOLDEN SAFE-ZONE KINETIC CAPTIONS ====================
  if (isVertical) {
    const chunkStartFrame = Math.max(0, Math.round((activeChunk.startSec - 0.04) * fps) + 2);
    const localF = Math.max(0, frame - chunkStartFrame);
    const popScale = spring({
      frame: localF,
      fps,
      config: { damping: 14, stiffness: 260, mass: 0.65 },
    });

    return (
      <div
        style={{
          position: 'absolute',
          left: 52,
          right: 176,
          bottom: 485,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: 10,
          zIndex: 48,
          pointerEvents: 'none',
          opacity: phraseOpacity,
        }}
      >
        {speakerName && (
          <div
            style={{
              backgroundColor: primaryColor,
              color: INK,
              border: `3.5px solid ${INK}`,
              borderRadius: 12,
              padding: '3px 18px',
              fontFamily: FONT_HEADING,
              fontSize: 24,
              fontWeight: 800,
              boxShadow: `3px 3px 0px ${INK}`,
            }}
          >
            {speakerName}
          </div>
        )}

        <div
          style={{
            transform: `translateY(${phraseY}px) scale(${0.9 + popScale * 0.1})`,
            backgroundColor: 'rgba(11, 17, 32, 0.92)',
            border: `4.5px solid ${activeChunk.emphasis ? accentColor : primaryColor}`,
            borderRadius: 24,
            padding: '16px 28px',
            boxShadow: `0 10px 0 ${INK}, 0 0 28px ${
              activeChunk.emphasis
                ? 'rgba(250, 204, 21, 0.28)'
                : 'rgba(6, 182, 212, 0.25)'
            }`,
            maxWidth: '100%',
            textAlign: 'center',
          }}
        >
          {prevChunk && (
            <div
              style={{
                fontFamily: FONT_BODY,
                fontSize: 24,
                fontWeight: 600,
                color: '#94A3B8',
                marginBottom: 4,
                lineHeight: 1.2,
              }}
            >
              {prevChunk.text}
            </div>
          )}
          <div
            style={{
              fontFamily: FONT_HEADING,
              fontSize: activeChunk.emphasis ? 54 : 50,
              fontWeight: 800,
              lineHeight: 1.18,
              textShadow: `0 4px 0 ${INK}`,
              letterSpacing: '0.01em',
            }}
          >
            {activeChunk.words && activeChunk.words.length > 0 ? (
              activeChunk.words.map((w, wIdx) => {
                const speakIn = interpolate(
                  visualSec,
                  [w.startSec - 0.04, w.startSec + 0.07],
                  [0, 1],
                  { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }
                );
                const speakOut = interpolate(
                  visualSec,
                  [w.endSec, w.endSec + 0.14],
                  [0, 1],
                  { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }
                );
                const wordColor =
                  speakOut > 0
                    ? interpolateColors(speakOut, [0, 1], [accentColor, '#FFFFFF'])
                    : interpolateColors(speakIn, [0, 1], ['#CBD5E1', accentColor]);
                return (
                  <React.Fragment key={wIdx}>
                    <span style={{ color: wordColor }}>{w.text}</span>
                    {w.spaceAfter ? ' ' : ''}
                  </React.Fragment>
                );
              })
            ) : (
              <span style={{ color: activeChunk.emphasis ? accentColor : '#FFFFFF' }}>
                {activeChunk.text}
              </span>
            )}
          </div>
        </div>
      </div>
    );
  }

  // ==================== 2. NETFLIX / A24 DOCUMENTARY CINEMA SUBTITLES (16:9) ====================
  if (cinemaBars) {
    const activeWords = activeChunk.words;

    return (
      <div
        style={{
          position: 'absolute',
          left: 140,
          right: 140,
          bottom: 66,
          display: 'flex',
          justifyContent: 'center',
          zIndex: 62,
          pointerEvents: 'none',
        }}
      >
        <div
          style={{
            transform: `translateY(${phraseY}px)`,
            opacity: phraseOpacity,
            backgroundColor: 'rgba(6, 10, 20, 0.78)',
            borderBottom: '3px solid rgba(245, 158, 11, 0.72)',
            borderRadius: 14,
            padding: '13px 34px',
            maxWidth: 1360,
            textAlign: 'center',
            boxShadow: '0 10px 30px rgba(0, 0, 0, 0.48)',
          }}
        >
          <div
            style={{
              fontFamily: FONT_BODY,
              fontSize: 41,
              fontWeight: 700,
              lineHeight: 1.38,
              letterSpacing: '0.01em',
            }}
          >
            {activeWords && activeWords.length > 0 ? (
              activeWords.map((w, wIdx) => {
                // Silky continuous color interpolation: muted -> luminous amber gold -> crisp white
                const inP = interpolate(
                  visualSec,
                  [w.startSec - 0.05, w.startSec + 0.08],
                  [0, 1],
                  {
                    extrapolateLeft: 'clamp',
                    extrapolateRight: 'clamp',
                    easing: Easing.out(Easing.quad),
                  }
                );
                const settleP = interpolate(
                  visualSec,
                  [w.endSec + 0.02, w.endSec + 0.22],
                  [0, 1],
                  {
                    extrapolateLeft: 'clamp',
                    extrapolateRight: 'clamp',
                    easing: Easing.out(Easing.quad),
                  }
                );
                const color =
                  settleP > 0
                    ? interpolateColors(settleP, [0, 1], ['#FDE047', '#FFFFFF'])
                    : interpolateColors(inP, [0, 1], ['#94A3B8', '#FDE047']);

                const activeGlow = inP * (1 - settleP);

                return (
                  <React.Fragment key={wIdx}>
                    <span
                      style={{
                        color,
                        textShadow:
                          activeGlow > 0.05
                            ? `0 2px 10px rgba(0,0,0,0.92), 0 0 ${Math.round(16 * activeGlow)}px rgba(253, 224, 71, ${(0.55 * activeGlow).toFixed(2)})`
                            : '0 2px 10px rgba(0,0,0,0.92)',
                      }}
                    >
                      {w.text}
                    </span>
                    {w.spaceAfter ? ' ' : ''}
                  </React.Fragment>
                );
              })
            ) : (
              <span
                style={{
                  color: '#FFFFFF',
                  textShadow: '0 2px 10px rgba(0,0,0,0.92)',
                }}
              >
                {activeChunk.text}
              </span>
            )}
          </div>
        </div>
      </div>
    );
  }

  // ==================== 3. STANDARD YOUTUBE 16:9 SUBTITLE BAR ====================
  return (
    <div
      style={{
        position: 'absolute',
        left: 140,
        right: 140,
        bottom: 34,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        zIndex: 45,
        opacity: phraseOpacity,
        transform: `translateY(${phraseY}px)`,
      }}
    >
      {speakerName && (
        <div
          style={{
            backgroundColor: primaryColor,
            color: INK,
            border: `3px solid ${INK}`,
            borderRadius: 12,
            padding: '3px 18px',
            marginBottom: -12,
            zIndex: 2,
            fontFamily: FONT_HEADING,
            fontSize: 24,
            fontWeight: 800,
          }}
        >
          {speakerName}
        </div>
      )}
      <div
        style={{
          backgroundColor: 'rgba(15, 23, 42, 0.94)',
          border: `3.5px solid ${primaryColor}`,
          borderRadius: 20,
          padding: '18px 34px 15px',
          boxShadow: `0px 8px 0px rgba(2, 6, 23, 0.45)`,
          maxWidth: '90%',
          textAlign: 'center',
        }}
      >
        <div
          style={{
            fontFamily: FONT_BODY,
            fontSize: 38,
            fontWeight: 700,
            lineHeight: 1.38,
          }}
        >
          {activeChunk.words && activeChunk.words.length > 0 ? (
            activeChunk.words.map((w, wIdx) => {
              const inP = interpolate(
                visualSec,
                [w.startSec - 0.04, w.startSec + 0.08],
                [0, 1],
                { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }
              );
              const settleP = interpolate(
                visualSec,
                [w.endSec, w.endSec + 0.16],
                [0, 1],
                { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }
              );
              const color =
                settleP > 0
                  ? interpolateColors(settleP, [0, 1], [accentColor, '#FFFFFF'])
                  : interpolateColors(inP, [0, 1], ['#94A3B8', accentColor]);
              return (
                <React.Fragment key={wIdx}>
                  <span style={{ color }}>{w.text}</span>
                  {w.spaceAfter ? ' ' : ''}
                </React.Fragment>
              );
            })
          ) : (
            <span style={{ color: '#FFFFFF' }}>{activeChunk.text}</span>
          )}
        </div>
      </div>
    </div>
  );
};
