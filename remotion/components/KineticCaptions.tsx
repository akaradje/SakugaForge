import React from 'react';
import { spring, useCurrentFrame, useVideoConfig } from 'remotion';
import type { CaptionChunk } from '../../shared/schema';
import { FONT_BODY, FONT_HEADING } from '../fonts';

interface KineticCaptionsProps {
  narration: string;
  captions?: CaptionChunk[];
  speakerName?: string;
  primaryColor?: string;
  accentColor?: string;
}

const INK = '#0F172A';

export const KineticCaptions: React.FC<KineticCaptionsProps> = ({
  narration,
  captions,
  speakerName,
  primaryColor = '#06B6D4',
  accentColor = '#FACC15',
}) => {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const isVertical = height > width;
  const currentSec = Math.max(0, (frame - 2) / fps);

  const chunks: CaptionChunk[] =
    captions && captions.length > 0
      ? captions
      : [{ text: narration, startSec: 0, endSec: 999, emphasis: false }];

  // Find active chunk synchronized to voice playback
  let activeIdx = chunks.findIndex(
    (c) => currentSec >= c.startSec && currentSec <= c.endSec
  );
  if (activeIdx === -1) {
    if (currentSec < chunks[0].startSec) activeIdx = 0;
    else activeIdx = chunks.length - 1;
  }

  const activeChunk = chunks[activeIdx];
  const prevChunk = activeIdx > 0 ? chunks[activeIdx - 1] : null;
  const chunkStartFrame = Math.round(activeChunk.startSec * fps) + 2;
  const localChunkFrame = Math.max(0, frame - chunkStartFrame);

  const popScale = spring({
    frame: localChunkFrame,
    fps,
    config: { damping: 11, stiffness: 260, mass: 0.6 },
  });

  if (isVertical) {
    // TIKTOK 9:16 GOLDEN SAFE-ZONE KINETIC POP-UP CAPTIONS
    // Positioned above bottom 510px (clear of TikTok username/caption)
    // and clear of right 175px action rail (Like/Comment/Share buttons)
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

        {/* Active Viral Kinetic Pop-Up Phrase */}
        <div
          style={{
            transform: `scale(${0.86 + popScale * 0.14})`,
            backgroundColor: 'rgba(11, 17, 32, 0.92)',
            border: `4.5px solid ${activeChunk.emphasis ? accentColor : primaryColor}`,
            borderRadius: 24,
            padding: '16px 28px',
            boxShadow: `0 10px 0 ${INK}, 0 0 28px ${
              activeChunk.emphasis ? 'rgba(250, 204, 21, 0.28)' : 'rgba(6, 182, 212, 0.25)'
            }`,
            maxWidth: '100%',
            textAlign: 'center',
          }}
        >
          {prevChunk && (
            <div
              style={{
                fontFamily: FONT_BODY,
                fontSize: 25,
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
              color: activeChunk.emphasis ? accentColor : '#FFFFFF',
              lineHeight: 1.18,
              textShadow: `0 4px 0 ${INK}`,
              letterSpacing: '0.01em',
            }}
          >
            {activeChunk.text}
          </div>
        </div>
      </div>
    );
  }

  // YOUTUBE 16:9 WIDESCREEN SUBTITLE BAR WITH ACTIVE PHRASE HIGHLIGHT
  return (
    <div
      style={{
        position: 'absolute',
        left: 120,
        right: 120,
        bottom: 34,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        zIndex: 45,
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
          maxWidth: '100%',
          textAlign: 'center',
        }}
      >
        <div
          style={{
            fontFamily: FONT_BODY,
            fontSize: 37,
            fontWeight: 700,
            color: '#E2E8F0',
            lineHeight: 1.38,
          }}
        >
          {chunks.map((c, idx) => (
            <span
              key={idx}
              style={{
                color:
                  idx === activeIdx
                    ? c.emphasis
                      ? accentColor
                      : '#FFFFFF'
                    : idx < activeIdx
                      ? '#CBD5E1'
                      : '#94A3B8',
                backgroundColor:
                  idx === activeIdx ? 'rgba(6, 182, 212, 0.18)' : 'transparent',
                borderRadius: 8,
                padding: idx === activeIdx ? '0 6px' : '0 2px',
              }}
            >
              {c.text}{' '}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
};
