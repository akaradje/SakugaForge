import React from 'react';
import { AbsoluteFill, useCurrentFrame } from 'remotion';
import type { ColorGradePreset, PresentationMode } from '../../shared/cinema-schema';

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
  warm_cafe: {
    name: 'warm_cafe',
    skyTop: '#231610',
    skyMid: '#4A2C1D',
    skyBottom: '#8C5332',
    midgroundFill: '#2E1B12',
    midgroundEdge: '#F59E0B',
    keyLight: '#FDE68A',
    rimLight: '#FBBF24',
    accentGlow: '#FB923C',
    washOverlay:
      'linear-gradient(135deg, rgba(251, 191, 36, 0.16) 0%, rgba(120, 53, 15, 0.05) 55%, rgba(251, 146, 60, 0.18) 100%)',
    vignetteColor: 'rgba(22, 11, 5, 0.72)',
    subtitleAccent: '#FDE047',
    lensFlareColor: 'rgba(253, 224, 71, 0.45)',
  },
  office_fluorescent: {
    name: 'office_fluorescent',
    skyTop: '#08141E',
    skyMid: '#122738',
    skyBottom: '#1F3B4D',
    midgroundFill: '#10212E',
    midgroundEdge: '#38BDF8',
    keyLight: '#E0F2FE',
    rimLight: '#67E8F9',
    accentGlow: '#F59E0B',
    washOverlay:
      'linear-gradient(155deg, rgba(103, 232, 249, 0.14) 0%, rgba(15, 23, 42, 0.06) 52%, rgba(245, 158, 11, 0.12) 100%)',
    vignetteColor: 'rgba(4, 12, 20, 0.82)',
    subtitleAccent: '#38BDF8',
    lensFlareColor: 'rgba(125, 211, 252, 0.48)',
  },
  pop_satire: {
    name: 'pop_satire',
    skyTop: '#161B33',
    skyMid: '#273056',
    skyBottom: '#424874',
    midgroundFill: '#1E2440',
    midgroundEdge: '#FACC15',
    keyLight: '#FEF08A',
    rimLight: '#FACC15',
    accentGlow: '#FB7185',
    washOverlay:
      'linear-gradient(130deg, rgba(250, 204, 21, 0.14) 0%, rgba(30, 41, 59, 0.03) 50%, rgba(244, 63, 94, 0.16) 100%)',
    vignetteColor: 'rgba(10, 12, 28, 0.74)',
    subtitleAccent: '#FDE047',
    lensFlareColor: 'rgba(250, 204, 21, 0.52)',
  },
  sunset_nostalgia: {
    name: 'sunset_nostalgia',
    skyTop: '#1E1B4B',
    skyMid: '#7C2D52',
    skyBottom: '#F97316',
    midgroundFill: '#2B1B3D',
    midgroundEdge: '#FB923C',
    keyLight: '#FED7AA',
    rimLight: '#FDBA74',
    accentGlow: '#F472B6',
    washOverlay:
      'linear-gradient(145deg, rgba(249, 115, 22, 0.2) 0%, rgba(190, 24, 93, 0.1) 52%, rgba(30, 27, 75, 0.22) 100%)',
    vignetteColor: 'rgba(20, 8, 28, 0.78)',
    subtitleAccent: '#FDBA74',
    lensFlareColor: 'rgba(251, 146, 60, 0.56)',
  },
  noir_mansion_gold: {
    name: 'noir_mansion_gold',
    skyTop: '#030B16',
    skyMid: '#0A1E32',
    skyBottom: '#162F44',
    midgroundFill: '#071422',
    midgroundEdge: '#F59E0B',
    keyLight: '#FEF3C7',
    rimLight: '#7DD3FC',
    accentGlow: '#F59E0B',
    washOverlay:
      'linear-gradient(155deg, rgba(14, 116, 144, 0.14) 0%, rgba(6, 14, 28, 0.04) 48%, rgba(245, 158, 11, 0.18) 100%)',
    vignetteColor: 'rgba(2, 6, 14, 0.94)',
    subtitleAccent: '#FDE68A',
    lensFlareColor: 'rgba(251, 191, 36, 0.52)',
  },
};

interface CinemaLightingProps {
  colorGradePreset: ColorGradePreset;
  rimLightIntensity: number;
  vignetteStrength: number;
  emotionalTension: number;
  isVertical: boolean;
  /** When true, uses theatrical subtlety so rich AI-painted plates preserve deep contrast and color */
  isIllustrated?: boolean;
  /** v16.0 Blockbuster Vertical mode adds subtle anamorphic edge bloom & theatrical film rolloff */
  presentationMode?: PresentationMode;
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
  isIllustrated = false,
  presentationMode = 'standard',
}) => {
  const frame = useCurrentFrame();
  const palette = COLOR_GRADE_PALETTES[colorGradePreset];

  // Subtle crimson emergency pulse when in crimson_alert or peak tension
  const alertPulse =
    colorGradePreset === 'crimson_alert'
      ? (isIllustrated ? 0.04 : 0.06) + (isIllustrated ? 0.05 : 0.08) * (0.5 + 0.5 * Math.sin(frame * 0.42))
      : emotionalTension >= 8.5
        ? 0.025 * (0.5 + 0.5 * Math.sin(frame * 0.35))
        : 0;

  const vignetteAlpha = Math.max(0.1, Math.min(0.92, vignetteStrength * (isIllustrated ? 0.68 : 0.88)));
  const rimGlowAlpha = Math.max(0, Math.min(0.45, rimLightIntensity * (isIllustrated ? 0.14 : 0.32)));
  const barHeight = isVertical ? 0 : 72; // Sleek 2.35:1 anamorphic cinema bars on 16:9

  return (
    <AbsoluteFill style={{ pointerEvents: 'none' }}>
      {/* 1. Color Grade LUT Wash (subtle on painted cinema plates to keep blacks deep & crisp!) */}
      <AbsoluteFill
        style={{
          background: palette.washOverlay,
          mixBlendMode: 'screen',
          opacity: isIllustrated ? 0.18 : 0.72,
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

      {/* 4.5 Blockbuster Vertical Pro-Mist Optical Halation & Edge Split-Tone */}
      {presentationMode === 'blockbuster_vertical' && (
        <AbsoluteFill
          style={{
            background: `linear-gradient(180deg, rgba(2, 6, 14, 0.42) 0%, transparent 18%, transparent 80%, rgba(2, 5, 12, 0.52) 100%)`,
            pointerEvents: 'none',
          }}
        />
      )}

      {/* 5. Anti-Banding Micro Film Grain Dither (single lightweight numOctaves=1 tiled pattern -> 3x faster!) */}
      <svg
        width="100%"
        height="100%"
        style={{
          position: 'absolute',
          inset: 0,
          opacity: 0.045,
          mixBlendMode: 'overlay',
        }}
      >
        <defs>
          <filter id={`cinema-grain-${frame % 4}`} x="0%" y="0%" width="100%" height="100%">
            <feTurbulence
              type="fractalNoise"
              baseFrequency="0.85"
              numOctaves="1"
              seed={(frame % 8) + 1}
            />
            <feColorMatrix type="saturate" values="0" />
          </filter>
          <pattern
            id={`cinema-grain-tile-${frame % 4}`}
            width="256"
            height="256"
            patternUnits="userSpaceOnUse"
          >
            <rect width="256" height="256" filter={`url(#cinema-grain-${frame % 4})`} />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill={`url(#cinema-grain-tile-${frame % 4})`} />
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
