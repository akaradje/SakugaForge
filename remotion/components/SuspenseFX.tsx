import React from 'react';
import { AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig } from 'remotion';
import type { SuspenseFx } from '../../shared/schema';

/**
 * Returns crisp decaying impact camera shake offset (px) for "shake" or "glitch" FX.
 */
export function getSuspenseShake(
  fx: SuspenseFx | undefined,
  frame: number
): { x: number; y: number } {
  if (fx === 'shake' && frame < 16) {
    const decay = Math.exp(-frame * 0.22);
    return {
      x: Math.sin(frame * 2.9) * 22 * decay,
      y: Math.cos(frame * 3.7) * 16 * decay,
    };
  }
  if (fx === 'glitch' && frame < 12) {
    const step = frame % 3 === 0 ? 1 : -1;
    return {
      x: step * (12 - frame) * 1.4,
      y: 0,
    };
  }
  return { x: 0, y: 0 };
}

interface SuspenseFXProps {
  fx?: SuspenseFx;
  primaryColor?: string;
  accentColor?: string;
}

/**
 * Cinematic Pattern-Interrupt & Suspense Visual Effects Overlay:
 * - speed_lines: Radial anime/comic action energy lines for scroll-stopping hooks & reveals
 * - glitch: Cyber RGB chromatic scanline tear flashes
 * - flash: Crisp 7-frame impact flash synced to Bass Drop / Reveal
 * - vignette_pulse: Dark pulsing suspense vignette closing in during tense moments
 * - spotlight: Dramatic dark stage cone isolating the speaker/reveal
 */
export const SuspenseFX: React.FC<SuspenseFXProps> = ({
  fx = 'none',
  primaryColor = '#06B6D4',
  accentColor = '#FACC15',
}) => {
  const frame = useCurrentFrame();
  const { width, height } = useVideoConfig();

  if (!fx || fx === 'none') return null;

  return (
    <AbsoluteFill style={{ pointerEvents: 'none', zIndex: 38 }}>
      {/* 1. Impact Flash (6-8 frames sharp decay) */}
      {(fx === 'flash' || fx === 'shake') && frame < 9 && (
        <AbsoluteFill
          style={{
            backgroundColor: fx === 'flash' ? '#FFFFFF' : primaryColor,
            opacity: interpolate(frame, [0, 8], [fx === 'flash' ? 0.72 : 0.26, 0], {
              extrapolateRight: 'clamp',
            }),
          }}
        />
      )}

      {/* 2. Cyber Glitch RGB Scanline Burst */}
      {fx === 'glitch' && (
        <AbsoluteFill>
          {frame < 14 && (
            <>
              <div
                style={{
                  position: 'absolute',
                  top: `${(frame * 17) % 75}%`,
                  left: 0,
                  right: 0,
                  height: 34,
                  backgroundColor: '#22D3EE',
                  opacity: 0.35,
                  mixBlendMode: 'screen',
                }}
              />
              <div
                style={{
                  position: 'absolute',
                  top: `${(frame * 29 + 30) % 80}%`,
                  left: 0,
                  right: 0,
                  height: 22,
                  backgroundColor: '#F43F5E',
                  opacity: 0.35,
                  mixBlendMode: 'screen',
                }}
              />
            </>
          )}
          {/* Subtle CRT scanlines throughout glitch scene */}
          <AbsoluteFill
            style={{
              backgroundImage:
                'repeating-linear-gradient(0deg, rgba(0,0,0,0.12) 0px, rgba(0,0,0,0.12) 2px, transparent 2px, transparent 6px)',
              opacity: 0.45,
            }}
          />
        </AbsoluteFill>
      )}

      {/* 3. Dramatic Pulsing Vignette (for suspense / curiosity / tick-tock) */}
      {fx === 'vignette_pulse' && (
        <AbsoluteFill
          style={{
            background: `radial-gradient(circle at center, transparent 42%, rgba(2, 6, 23, ${
              0.52 + 0.16 * Math.sin(frame * 0.24)
            }) 100%)`,
          }}
        />
      )}

      {/* 4. Dramatic Stage Spotlight */}
      {fx === 'spotlight' && (
        <AbsoluteFill
          style={{
            background: `radial-gradient(ellipse 68% 58% at 50% 48%, transparent 32%, rgba(2, 6, 23, 0.72) 100%)`,
          }}
        />
      )}

      {/* 5. High-Energy Comic Radial Speed Lines (for 0-3s Hook & Climax Reveals!) */}
      {fx === 'speed_lines' && (
        <svg
          width={width}
          height={height}
          viewBox={`0 0 ${width} ${height}`}
          style={{ position: 'absolute', inset: 0 }}
        >
          <g
            transform={`translate(${width / 2}, ${height / 2}) rotate(${
              (Math.floor(frame / 2) % 6) * 4
            })`}
            opacity="0.34"
          >
            {Array.from({ length: 28 }).map((_, i) => {
              const angle = (i * 360) / 28;
              const inner = (Math.min(width, height) * 0.42) + (i % 3) * 45;
              const outer = Math.max(width, height) * 0.85;
              return (
                <polygon
                  key={i}
                  points={`${inner},-4 ${outer},-18 ${outer},18 ${inner},4`}
                  fill={i % 2 === 0 ? accentColor : primaryColor}
                  transform={`rotate(${angle})`}
                />
              );
            })}
          </g>
        </svg>
      )}
    </AbsoluteFill>
  );
};
