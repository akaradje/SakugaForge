import React from 'react';
import { AbsoluteFill, useCurrentFrame } from 'remotion';
import type { ColorGradePreset } from '../../shared/cinema-schema';

export interface ColorGradePalette {
  name: ColorGradePreset;
  skyTop: string;
  skyMid: string;
  skyBottom: string;
  midgroundFill: string;
  midgroundEdge: string;
  keyLight: string;
  rimLight: string;
  accentGlow: string;
  washOverlay: string;
  vignetteColor: string;
  subtitleAccent: string;
  lensFlareColor: string;
}

export const COLOR_GRADE_PALETTES: Record<ColorGradePreset, ColorGradePalette> = {
  cyber_teal_orange: {
    name: 'cyber_teal_orange',
    skyTop: '#04121E',
    skyMid: '#0A2538',
    skyBottom: '#1B3A4B',
    midgroundFill: '#071B29',
    midgroundEdge: '#0EA5E9',
    keyLight: '#F97316',
    rimLight: '#22D3EE',
    accentGlow: '#FB923C',
    washOverlay:
      'linear-gradient(135deg, rgba(6, 182, 212, 0.16) 0%, rgba(15, 23, 42, 0.04) 48%, rgba(249, 115, 22, 0.22) 100%)',
    vignetteColor: 'rgba(2, 8, 16, 0.92)',
    subtitleAccent: '#FACC15',
    lensFlareColor: 'rgba(56, 189, 248, 0.55)',
  },
  cold_thriller: {
    name: 'cold_thriller',
    skyTop: '#050814',
    skyMid: '#0E172A',
    skyBottom: '#1E293B',
    midgroundFill: '#0B1120',
    midgroundEdge: '#64748B',
    keyLight: '#94A3B8',
    rimLight: '#7DD3FC',
    accentGlow: '#38BDF8',
    washOverlay:
      'linear-gradient(160deg, rgba(56, 189, 248, 0.14) 0%, rgba(15, 23, 42, 0.18) 55%, rgba(2, 6, 23, 0.36) 100%)',
    vignetteColor: 'rgba(2, 6, 18, 0.95)',
    subtitleAccent: '#7DD3FC',
    lensFlareColor: 'rgba(125, 211, 252, 0.45)',
  },
  warm_hope: {
    name: 'warm_hope',
    skyTop: '#1A1426',
    skyMid: '#4A2C3A',
    skyBottom: '#D97745',
    midgroundFill: '#241827',
    midgroundEdge: '#F59E0B',
    keyLight: '#FDE68A',
    rimLight: '#FBBF24',
    accentGlow: '#FB7185',
    washOverlay:
      'linear-gradient(125deg, rgba(251, 191, 36, 0.2) 0%, rgba(244, 114, 182, 0.08) 55%, rgba(24, 16, 36, 0.18) 100%)',
    vignetteColor: 'rgba(20, 10, 18, 0.85)',
    subtitleAccent: '#FDE68A',
    lensFlareColor: 'rgba(251, 191, 36, 0.6)',
  },
  crimson_alert: {
    name: 'crimson_alert',
    skyTop: '#110308',
    skyMid: '#2D0711',
    skyBottom: '#5B0D1D',
    midgroundFill: '#1B060C',
    midgroundEdge: '#EF4444',
    keyLight: '#FB7185',
    rimLight: '#F43F5E',
    accentGlow: '#EF4444',
    washOverlay:
      'linear-gradient(145deg, rgba(239, 68, 68, 0.24) 0%, rgba(20, 4, 10, 0.12) 50%, rgba(220, 38, 38, 0.26) 100%)',
    vignetteColor: 'rgba(18, 2, 6, 0.95)',
    subtitleAccent: '#FCA5A5',
    lensFlareColor: 'rgba(244, 63, 94, 0.68)',
  },
};

interface CinemaLightingProps {
  colorGradePreset: ColorGradePreset;
  rimLightIntensity: number;
  vignetteStrength: number;
  emotionalTension: number;
  isVertical: boolean;
}

/**
 * Engine 3 — Cinema Lighting, Color Grading, Vignette & Anamorphic Matte
 */
export const CinemaLighting: React.FC<CinemaLightingProps> = ({
  colorGradePreset,
  rimLightIntensity,
  vignetteStrength,
  emotionalTension,
  isVertical,
}) => {
  const frame = useCurrentFrame();
  const palette = COLOR_GRADE_PALETTES[colorGradePreset];

  // Subtle crimson emergency pulse when in crimson_alert or peak tension
  const alertPulse =
    colorGradePreset === 'crimson_alert'
      ? 0.06 + 0.08 * (0.5 + 0.5 * Math.sin(frame * 0.42))
      : emotionalTension >= 8.5
        ? 0.03 * (0.5 + 0.5 * Math.sin(frame * 0.35))
        : 0;

  const vignetteAlpha = Math.max(0.1, Math.min(0.95, vignetteStrength * 0.88));
  const rimGlowAlpha = Math.max(0, Math.min(0.45, rimLightIntensity * 0.32));
  const barHeight = isVertical ? 0 : 62; // Sleek 2.35:1 anamorphic cinema bars on 16:9

  return (
    <AbsoluteFill style={{ pointerEvents: 'none' }}>
      {/* 1. Color Grade LUT Wash */}
      <AbsoluteFill
        style={{
          background: palette.washOverlay,
          mixBlendMode: 'screen',
          opacity: 0.72,
        }}
      />

      {/* 2. Directional Edge Rim Atmosphere Bloom */}
      <AbsoluteFill
        style={{
          background: `radial-gradient(ellipse at 82% 28%, ${palette.rimLight} 0%, transparent 56%)`,
          opacity: rimGlowAlpha,
          mixBlendMode: 'screen',
        }}
      />

      {/* 3. Subtle Tension Alert Pulse */}
      {alertPulse > 0 && (
        <AbsoluteFill
          style={{
            background: `radial-gradient(circle at 50% 50%, transparent 45%, ${palette.accentGlow} 100%)`,
            opacity: alertPulse,
            mixBlendMode: 'screen',
          }}
        />
      )}

      {/* 4. Cinema Lens Vignette */}
      <AbsoluteFill
        style={{
          background: `radial-gradient(ellipse at 50% 48%, transparent ${Math.round(52 - vignetteStrength * 18)}%, ${palette.vignetteColor} 100%)`,
          opacity: vignetteAlpha,
        }}
      />

      {/* 5. Anti-Banding Micro Film Grain Dither (prevents dark-scene TikTok H.264 color banding!) */}
      <svg
        width="100%"
        height="100%"
        style={{
          position: 'absolute',
          inset: 0,
          opacity: 0.058,
          mixBlendMode: 'overlay',
        }}
      >
        <filter id={`cinema-grain-${frame % 4}`}>
          <feTurbulence
            type="fractalNoise"
            baseFrequency="0.78"
            numOctaves="2"
            seed={(frame % 12) + 1}
          />
          <feColorMatrix type="saturate" values="0" />
        </filter>
        <rect
          width="100%"
          height="100%"
          filter={`url(#cinema-grain-${frame % 4})`}
        />
      </svg>

      {/* 6. Anamorphic 2.35:1 Cinema Matte Bars on 16:9 */}
      {barHeight > 0 && (
        <>
          <div
            style={{
              position: 'absolute',
              top: 0,
              left: 0,
              right: 0,
              height: barHeight,
              backgroundColor: '#030508',
            }}
          />
          <div
            style={{
              position: 'absolute',
              bottom: 0,
              left: 0,
              right: 0,
              height: barHeight,
              backgroundColor: '#030508',
            }}
          />
        </>
      )}
    </AbsoluteFill>
  );
};
