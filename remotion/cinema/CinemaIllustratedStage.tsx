import React from 'react';
import { CameraMotionBlur } from '@remotion/motion-blur';
import {
  AbsoluteFill,
  Easing,
  Img,
  OffthreadVideo,
  Sequence,
  interpolate,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import type {
  CameraMove,
  CinemaActor,
  CinemaOverlayEffect,
  CinemaShot,
  CinemaVisualBeat,
  SakugaBurstSpec,
} from '../../shared/cinema-schema';
import { FONT_BODY, FONT_HEADING } from '../fonts';
import { ScoopBroadcastLayer } from '../drama/ScoopBroadcastLayer';
import { SakugaDepthCanvas } from '../webgl/SakugaDepthCanvas';
import {
  AnamorphicFlareOverlay,
  BlockbusterTitleSequence,
  DeductionClueWeb,
  MonsoonLightningStorm,
  ViperStrikeSakugaFX,
  VolumetricFlashlightBeam,
} from './BlockbusterCinemaFX';
import { COLOR_GRADE_PALETTES } from './CinemaLighting';

interface CinemaIllustratedStageProps {
  shot: CinemaShot;
  primaryActor: CinemaActor;
}

function resolveDepthPackDir(beat: CinemaVisualBeat, isVertical: boolean): string | null {
  const dc = beat.depthCamera;
  if (!dc || dc.enabled === false) return null;
  const chosen = isVertical
    ? dc.depthPackDir9x16 || dc.depthPackDir || dc.depthPackDir16x9
    : dc.depthPackDir16x9 || dc.depthPackDir || dc.depthPackDir9x16;
  return chosen && chosen.trim().length > 0 ? chosen.replace(/^\/+/, '') : null;
}

function resolvePlateSrc(beat: CinemaVisualBeat, isVertical: boolean): string | null {
  const chosen = isVertical
    ? beat.still9x16 || beat.still16x9
    : beat.still16x9 || beat.still9x16;
  if (!chosen || !chosen.trim()) return null;
  return staticFile(chosen.replace(/^\/+/, ''));
}

function resolveLiveClipSrc(beat: CinemaVisualBeat, isVertical: boolean): string | null {
  const chosen = isVertical
    ? beat.liveClip9x16 || beat.liveClip16x9
    : beat.liveClip16x9 || beat.liveClip9x16;
  if (!chosen || !chosen.trim()) return null;
  return staticFile(chosen.replace(/^\/+/, ''));
}

function resolveSakugaBurst(
  beat: CinemaVisualBeat,
  shot: CinemaShot,
  isVertical: boolean
): { spec: SakugaBurstSpec; src: string } | null {
  const spec = beat.sakugaBurst ?? (beat.atRatio === 0 ? shot.sakugaBurst : undefined);
  if (!spec || spec.enabled === false) return null;
  const rel = isVertical
    ? spec.cachedClip9x16 || spec.cachedClip16x9
    : spec.cachedClip16x9 || spec.cachedClip9x16;
  if (!rel || !rel.trim()) return null;
  return { spec, src: staticFile(rel.replace(/^\/+/, '')) };
}

/**
 * SakugaHybrid™ v15.0 — Surgical 2-Second Locked-Frame Climax Burst Bridge
 * Cross-dissolves seamlessly FROM SakugaDepth™ 2.5D into the cached 24fps AI/Depth burst MP4
 * and smoothly BACK into the deterministic stage with zero flicker or framing jump.
 */
const SakugaBurstOverlay: React.FC<{
  src: string;
  durationInFrames: number;
  crossfadeFrames: number;
  holdFullFrame: boolean;
  isVertical: boolean;
  focalPoint: [number, number];
}> = ({ src, durationInFrames, crossfadeFrames, holdFullFrame, isVertical, focalPoint }) => {
  const burstFrame = useCurrentFrame();
  const cf = Math.max(2, Math.min(Math.floor(durationInFrames / 3), crossfadeFrames));
  const fadeIn = interpolate(burstFrame, [0, cf], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: Easing.out(Easing.cubic),
  });
  const fadeOut = interpolate(burstFrame, [durationInFrames - cf, durationInFrames], [1, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: Easing.in(Easing.cubic),
  });
  const opacity = Math.min(fadeIn, fadeOut);

  const [fx, fy] = focalPoint;
  // Match SakugaDepthCanvas edge-to-edge (100% cover, zero pillarbox strips during impact frames!)
  const videoStyle: React.CSSProperties = {
    width: '100%',
    height: '100%',
    objectFit: 'cover',
    objectPosition: holdFullFrame
      ? '50% 50%'
      : `${(fx * 100).toFixed(1)}% ${(fy * 100).toFixed(1)}%`,
  };

  return (
    <AbsoluteFill style={{ opacity, pointerEvents: 'none', backgroundColor: 'transparent' }}>
      <OffthreadVideo src={src} muted style={videoStyle} />
    </AbsoluteFill>
  );
};

function computeCameraTransform(
  cameraMove: CameraMove,
  beatProgress: number,
  beatLocalFrame: number,
  tension: number,
  dutchAngleDeg: number,
  isVertical: boolean,
  baseScale = 1.0
): { transform: string; scale: number } {
  let tx = 0;
  let ty = 0;
  let scale = 1.05;

  const p = Math.max(0, Math.min(1, beatProgress));

  switch (cameraMove) {
    case 'slow_push_in': {
      const e = Easing.inOut(Easing.cubic)(p);
      scale = interpolate(e, [0, 1], [1.04, 1.15 + tension * 0.004]);
      ty = interpolate(e, [0, 1], [4, -10]);
      break;
    }
    case 'pull_back_reveal': {
      const e = Easing.out(Easing.cubic)(p);
      scale = interpolate(e, [0, 1], [1.18 + tension * 0.004, 1.04]);
      ty = interpolate(e, [0, 1], [-12, 4]);
      break;
    }
    case 'crash_zoom': {
      const snap = interpolate(beatLocalFrame, [0, 9], [0, 1], {
        extrapolateLeft: 'clamp',
        extrapolateRight: 'clamp',
        easing: Easing.out(Easing.exp),
      });
      const drift = interpolate(p, [0, 1], [0, 0.04]);
      scale = interpolate(snap, [0, 1], [1.04, 1.22]) + drift;
      break;
    }
    case 'pan_left': {
      const e = Easing.inOut(Easing.sin)(p);
      scale = 1.15;
      tx = interpolate(e, [0, 1], [isVertical ? 28 : 48, isVertical ? -28 : -48]);
      break;
    }
    case 'pan_right': {
      const e = Easing.inOut(Easing.sin)(p);
      scale = 1.15;
      tx = interpolate(e, [0, 1], [isVertical ? -28 : -48, isVertical ? 28 : 48]);
      break;
    }
    case 'tilt_down': {
      const e = Easing.inOut(Easing.sin)(p);
      scale = 1.15;
      ty = interpolate(e, [0, 1], [isVertical ? 36 : 26, isVertical ? -36 : -26]);
      break;
    }
    case 'tilt_up': {
      const e = Easing.inOut(Easing.sin)(p);
      scale = 1.15;
      ty = interpolate(e, [0, 1], [isVertical ? -36 : -26, isVertical ? 36 : 26]);
      break;
    }
    case 'whip_pan': {
      const whip = interpolate(beatLocalFrame, [0, 10], [0, 1], {
        extrapolateLeft: 'clamp',
        extrapolateRight: 'clamp',
        easing: Easing.out(Easing.exp),
      });
      scale = interpolate(whip, [0, 1], [1.22, 1.08]) + p * 0.03;
      tx = interpolate(whip, [0, 1], [isVertical ? 140 : 220, 0]);
      break;
    }
    case 'handheld_stalk': {
      const e = Easing.inOut(Easing.quad)(p);
      scale = interpolate(e, [0, 1], [1.05, 1.12]);
      tx = Math.sin(beatLocalFrame * 0.06) * 5;
      ty = Math.cos(beatLocalFrame * 0.05) * 4;
      break;
    }
    case 'static_hold':
    default: {
      scale = interpolate(p, [0, 1], [1.03, 1.065]);
      break;
    }
  }

  // Silky-smooth cinema dolly/steadicam motion: ZERO continuous micro-shake buzzing on still plates!
  const microAmp = cameraMove === 'handheld_stalk' ? 0.8 : 0;
  const microX = microAmp > 0 ? Math.sin(beatLocalFrame * 0.12) * microAmp : 0;
  const microY = microAmp > 0 ? Math.cos(beatLocalFrame * 0.10) * microAmp : 0;
  const dutch = Math.max(-5, Math.min(5, dutchAngleDeg * 0.45));

  const finalScale = scale * Math.max(1, baseScale);

  return {
    scale: finalScale,
    transform: `translate3d(${(tx + microX).toFixed(2)}px, ${(ty + microY).toFixed(2)}px, 0) scale(${finalScale.toFixed(4)}) rotate(${dutch.toFixed(2)}deg)`,
  };
}

/**
 * Deterministic Living Rain Layer (parallax streaks + wet lens bokeh)
 */
const RainAtmosphere: React.FC<{
  heavy: boolean;
  frame: number;
  width: number;
  height: number;
  tint: string;
}> = ({ heavy, frame, width, height, tint }) => {
  const count = heavy ? 56 : 28;
  const drops = Array.from({ length: count }, (_, i) => {
    const seed = (i * 197 + 31) % 997;
    const xBase = ((seed * 73) % 1000) / 1000;
    const speed = heavy ? 42 + (i % 7) * 9 : 24 + (i % 5) * 6;
    const len = heavy ? 46 + (i % 4) * 22 : 28 + (i % 4) * 14;
    const yRaw = ((seed * 13 + frame * speed) % (height + 260)) - 130;
    const xRaw = xBase * (width + 180) - 90 - (yRaw / height) * 95;
    const alpha = heavy ? 0.14 + (i % 4) * 0.05 : 0.08 + (i % 3) * 0.04;
    const strokeW = i % 5 === 0 ? 1.8 : 1.05;
    return { x1: xRaw, y1: yRaw, x2: xRaw - len * 0.14, y2: yRaw + len, alpha, strokeW };
  });

  return (
    <svg
      width={width}
      height={height}
      style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}
    >
      {drops.map((d, idx) => (
        <line
          key={idx}
          x1={d.x1}
          y1={d.y1}
          x2={d.x2}
          y2={d.y2}
          stroke={idx % 3 === 0 ? tint : '#CBE7F5'}
          strokeOpacity={d.alpha}
          strokeWidth={d.strokeW}
          strokeLinecap="round"
        />
      ))}
    </svg>
  );
};

/**
 * Drifting backlit subterranean dust motes (for flooded tunnels & vault light shafts)
 */
const DustMotesLayer: React.FC<{
  frame: number;
  width: number;
  height: number;
  color: string;
}> = ({ frame, width, height, color }) => {
  const particles = Array.from({ length: 26 }, (_, i) => {
    const sx = ((i * 137 + 41) % 100) / 100;
    const sy = ((i * 89 + 19) % 100) / 100;
    const cx = (sx * width + Math.sin(frame * 0.03 + i) * 24 + width) % width;
    const cy = (sy * height - frame * (0.45 + (i % 4) * 0.2) + height * 4) % height;
    const r = 1.6 + (i % 4) * 1.1;
    const alpha = 0.16 + 0.18 * (0.5 + 0.5 * Math.sin(frame * 0.09 + i * 1.7));
    return { cx, cy, r, alpha };
  });

  return (
    <svg
      width={width}
      height={height}
      style={{ position: 'absolute', inset: 0, pointerEvents: 'none', mixBlendMode: 'screen' }}
    >
      {particles.map((p, idx) => (
        <circle key={idx} cx={p.cx} cy={p.cy} r={p.r} fill={color} fillOpacity={p.alpha} />
      ))}
    </svg>
  );
};

/**
 * Live Diegetic ECG Heartbeat Monitor (pulses cleanly in top-right corner during pulse tracking beats)
 */
const LiveEcgTelemetry: React.FC<{
  bpm: number;
  frame: number;
  fps: number;
  accent: string;
  isVertical: boolean;
  label?: string;
}> = ({ bpm, frame, fps, accent, isVertical, label }) => {
  const sec = frame / fps;
  const beatPeriod = 60 / Math.max(40, bpm);
  const w = isVertical ? 230 : 250;
  const h = 54;
  const pts: string[] = [];

  for (let x = 0; x <= w; x += 4) {
    const t = sec - (w - x) * 0.008;
    const phase = ((t % beatPeriod) + beatPeriod) % beatPeriod;
    const u = phase / beatPeriod;
    let y = 0;
    if (u > 0.1 && u < 0.18) y = -0.18 * Math.sin(((u - 0.1) / 0.08) * Math.PI);
    else if (u >= 0.22 && u < 0.25) y = 0.22;
    else if (u >= 0.25 && u < 0.29) y = -1.0;
    else if (u >= 0.29 && u < 0.33) y = 0.42;
    else if (u >= 0.4 && u < 0.54) y = -0.26 * Math.sin(((u - 0.4) / 0.14) * Math.PI);
    pts.push(`${x},${(h * 0.56 + y * (h * 0.38)).toFixed(1)}`);
  }

  const pulsePhase = ((sec % beatPeriod) + beatPeriod) % beatPeriod;
  const beatFlash = pulsePhase < 0.16 ? 1 : 0.45;

  return (
    <div
      style={{
        position: 'absolute',
        top: isVertical ? 146 : 94,
        right: isVertical ? 40 : 62,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'flex-end',
        gap: 4,
        padding: '8px 14px',
        borderRadius: 10,
        backgroundColor: 'rgba(4, 10, 18, 0.58)',
        border: `1px solid rgba(56, 189, 248, 0.28)`,
        backdropFilter: 'blur(6px)',
        pointerEvents: 'none',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <div
          style={{
            width: 8,
            height: 8,
            borderRadius: '50%',
            backgroundColor: accent,
            opacity: beatFlash,
            boxShadow: `0 0 12px ${accent}`,
          }}
        />
        <span
          style={{
            fontFamily: FONT_HEADING,
            fontSize: 14,
            fontWeight: 700,
            letterSpacing: '0.14em',
            color: accent,
          }}
        >
          {label || `LIFE SIGN // ${bpm} BPM`}
        </span>
      </div>
      <svg width={w} height={h}>
        <polyline
          fill="none"
          stroke={accent}
          strokeWidth={2.2}
          strokeLinejoin="round"
          points={pts.join(' ')}
          style={{ filter: `drop-shadow(0 0 6px ${accent})` }}
        />
      </svg>
    </div>
  );
};

/**
 * Voice-reactive holographic VELA-CORE audio spectrum (shows AI presence organically without cartoon avatar!)
 */
const HologramVoiceOverlay: React.FC<{
  frame: number;
  voiceEnvelope?: number[];
  accent: string;
  isVertical: boolean;
  hideBadge?: boolean;
}> = ({ frame, voiceEnvelope, accent, isVertical, hideBadge = false }) => {
  const amp =
    voiceEnvelope && voiceEnvelope.length > 0
      ? voiceEnvelope[Math.min(voiceEnvelope.length - 1, Math.max(0, frame))] ?? 0.2
      : 0.25 + 0.25 * Math.sin(frame * 0.45);
  const bars = 18;

  return (
    <AbsoluteFill style={{ pointerEvents: 'none' }}>
      {/* Ultra-fine holographic horizontal scanline shimmer */}
      <AbsoluteFill
        style={{
          backgroundImage:
            'repeating-linear-gradient(0deg, rgba(245, 158, 11, 0.035) 0px, rgba(245, 158, 11, 0.035) 1px, transparent 1px, transparent 4px)',
          opacity: 0.55 + amp * 0.4,
        }}
      />
      {/* Compact sleek diegetic VELA-CORE waveform badge top-right (suppressed when a casefile stamp owns top-right) */}
      {!hideBadge && (
        <div
          style={{
            position: 'absolute',
            top: isVertical ? 148 : 96,
            right: isVertical ? 40 : 62,
            padding: '8px 14px',
            borderRadius: 10,
            backgroundColor: 'rgba(18, 11, 4, 0.56)',
            border: `1px solid rgba(245, 158, 11, 0.35)`,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'flex-end',
            gap: 6,
          }}
        >
          <span
            style={{
              fontFamily: FONT_HEADING,
              fontSize: 13,
              fontWeight: 700,
              letterSpacing: '0.16em',
              color: accent,
            }}
          >
            VELA-CORE // AUDIO LINK
          </span>
          <div style={{ display: 'flex', alignItems: 'center', gap: 3, height: 24 }}>
            {Array.from({ length: bars }, (_, idx) => {
              const centerBoost = 1 - Math.abs(idx - (bars - 1) / 2) / (bars / 2);
              const h = Math.max(
                4,
                Math.min(
                  24,
                  4 +
                    (0.2 + amp * 0.95) *
                      centerBoost *
                      (12 + 10 * Math.abs(Math.sin(frame * 0.38 + idx * 0.62)))
                )
              );
              return (
                <div
                  key={idx}
                  style={{
                    width: 3,
                    height: h,
                    borderRadius: 2,
                    backgroundColor: accent,
                    opacity: 0.55 + centerBoost * 0.45,
                    boxShadow: `0 0 8px ${accent}`,
                  }}
                />
              );
            })}
          </div>
        </div>
      )}
    </AbsoluteFill>
  );
};

/**
 * Diegetic Evidence / Casefile Stamp Overlay (compact corner dossier tag + subtle optical glare)
 */
const CasefileInsertOverlay: React.FC<{
  insertMeta?: CinemaVisualBeat['insertMeta'];
  beatLocalFrame: number;
  isVertical: boolean;
  accent: string;
}> = ({ insertMeta, beatLocalFrame, isVertical, accent }) => {
  if (!insertMeta?.stamp && !insertMeta?.subtext) return null;

  const stampPop = interpolate(beatLocalFrame, [4, 12], [1.22, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: Easing.out(Easing.back(1.4)),
  });
  const stampOpacity = interpolate(beatLocalFrame, [4, 10], [0, 0.96], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const glareX = interpolate(beatLocalFrame, [0, 48], [-35, 135], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  return (
    <AbsoluteFill style={{ pointerEvents: 'none' }}>
      {/* Soft diagonal glass/light-table optical glint */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          background: `linear-gradient(115deg, transparent ${glareX - 14}%, rgba(255,244,214,0.08) ${glareX}%, transparent ${glareX + 14}%)`,
          mixBlendMode: 'screen',
        }}
      />
      <div
        style={{
          position: 'absolute',
          top: isVertical ? 148 : 96,
          right: isVertical ? 40 : 64,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'flex-end',
          gap: 6,
          opacity: stampOpacity,
          transform: `scale(${stampPop.toFixed(3)})`,
          transformOrigin: 'top right',
        }}
      >
        {insertMeta.tag && (
          <div
            style={{
              fontFamily: FONT_HEADING,
              fontSize: 13,
              fontWeight: 700,
              letterSpacing: '0.16em',
              color: '#CBD5E1',
              backgroundColor: 'rgba(3, 7, 16, 0.72)',
              padding: '4px 10px',
              borderRadius: 6,
              border: '1px solid rgba(148, 163, 184, 0.28)',
            }}
          >
            {insertMeta.tag}
          </div>
        )}
        {insertMeta.stamp && (
          <div
            style={{
              fontFamily: FONT_HEADING,
              fontSize: isVertical ? 22 : 20,
              fontWeight: 900,
              letterSpacing: '0.14em',
              color: '#FCA5A5',
              padding: '5px 14px',
              border: '2px solid rgba(239, 68, 68, 0.85)',
              borderRadius: 6,
              backgroundColor: 'rgba(127, 29, 29, 0.42)',
              textShadow: '0 2px 10px rgba(0,0,0,0.9)',
              boxShadow: '0 0 18px rgba(239, 68, 68, 0.35)',
            }}
          >
            {insertMeta.stamp}
          </div>
        )}
        {insertMeta.subtext && (
          <div
            style={{
              fontFamily: FONT_BODY,
              fontSize: 15,
              fontWeight: 600,
              color: accent,
              backgroundColor: 'rgba(3, 7, 16, 0.68)',
              padding: '4px 10px',
              borderRadius: 6,
            }}
          >
            {insertMeta.subtext}
          </div>
        )}
      </div>
    </AbsoluteFill>
  );
};

const FxOverlayLayer: React.FC<{
  fx: CinemaOverlayEffect;
  frame: number;
  localFrame: number;
  beatProgress: number;
  fps: number;
  width: number;
  height: number;
  isVertical: boolean;
  shot: CinemaShot;
  beat: CinemaVisualBeat;
  rimColor: string;
  accentColor: string;
}> = ({
  fx,
  frame,
  localFrame,
  beatProgress,
  fps,
  width,
  height,
  isVertical,
  shot,
  beat,
  rimColor,
  accentColor,
}) => {
  switch (fx) {
    case 'lightning_storm':
      return (
        <MonsoonLightningStorm
          frame={frame}
          width={width}
          height={height}
          tension={shot.emotionalTension}
          accentColor={accentColor}
        />
      );
    case 'flashlight_beam':
      return (
        <VolumetricFlashlightBeam
          frame={frame}
          beatProgress={beatProgress}
          width={width}
          height={height}
          focalPoint={beat.focalPoint || [0.5, 0.45]}
        />
      );
    case 'deduction_web':
      return (
        <DeductionClueWeb
          nodes={beat.deductionNodes || []}
          beatProgress={beatProgress}
          frame={frame}
          width={width}
          height={height}
          accentColor={accentColor}
        />
      );
    case 'anamorphic_flare':
      return (
        <AnamorphicFlareOverlay
          frame={frame}
          width={width}
          height={height}
          rimColor={rimColor}
          accentColor={accentColor}
        />
      );
    case 'viper_strike_fx':
      return (
        <ViperStrikeSakugaFX
          localFrame={localFrame}
          width={width}
          height={height}
          accentColor={accentColor}
        />
      );
    case 'rain_heavy':
      return <RainAtmosphere heavy frame={frame} width={width} height={height} tint={rimColor} />;
    case 'rain_mist':
      return <RainAtmosphere heavy={false} frame={frame} width={width} height={height} tint={rimColor} />;
    case 'dust_motes':
      return <DustMotesLayer frame={frame} width={width} height={height} color="#FDE68A" />;
    case 'pulse_radar':
      return (
        <>
          <RainAtmosphere heavy={false} frame={frame} width={width} height={height} tint="#38BDF8" />
          <LiveEcgTelemetry
            bpm={beat.insertMeta?.ecgBpm || 84}
            frame={frame}
            fps={fps}
            accent="#38BDF8"
            isVertical={isVertical}
            label={beat.insertMeta?.tag}
          />
        </>
      );
    case 'hologram_scan':
      return (
        <HologramVoiceOverlay
          frame={frame}
          voiceEnvelope={shot.voiceEnvelope}
          accent="#F59E0B"
          isVertical={isVertical}
          hideBadge={Boolean(beat.insertMeta?.stamp || beat.kind === 'casefile_insert' || shot.dramaStage?.useActionPlates)}
        />
      );
    case 'red_alarm_strobe': {
      const pulse = 0.08 + 0.14 * (0.5 + 0.5 * Math.sin(frame * 0.48));
      return (
        <AbsoluteFill
          style={{
            background:
              'radial-gradient(ellipse at 50% 50%, transparent 46%, rgba(239, 68, 68, 0.72) 100%)',
            opacity: pulse,
            mixBlendMode: 'screen',
            pointerEvents: 'none',
          }}
        />
      );
    }
    case 'golden_flare': {
      const bloom = 0.24 + 0.14 * (0.5 + 0.5 * Math.sin(frame * 0.11));
      return (
        <>
          <DustMotesLayer frame={frame} width={width} height={height} color="#FDE68A" />
          <AbsoluteFill
            style={{
              background:
                'radial-gradient(ellipse at 50% 50%, rgba(254, 240, 138, 0.58) 0%, rgba(245, 158, 11, 0.22) 32%, transparent 68%)',
              opacity: bloom,
              mixBlendMode: 'screen',
              pointerEvents: 'none',
            }}
          />
          <AbsoluteFill
            style={{
              background:
                'linear-gradient(125deg, transparent 22%, rgba(253, 224, 71, 0.18) 49%, transparent 74%)',
              opacity: bloom * 0.85,
              mixBlendMode: 'screen',
              pointerEvents: 'none',
            }}
          />
        </>
      );
    }
    case 'none':
    default:
      return null;
  }
};

const IllustratedPlateViewport: React.FC<{
  shot: CinemaShot;
  beats: CinemaVisualBeat[];
  activeIdx: number;
  activeStartFrame: number;
  activeEndFrame: number;
  prevIdx: number;
  isVertical: boolean;
}> = ({ shot, beats, activeIdx, activeStartFrame, activeEndFrame, prevIdx, isVertical }) => {
  const frame = useCurrentFrame();
  const { fps, width, height, durationInFrames } = useVideoConfig();
  const palette = COLOR_GRADE_PALETTES[shot.lighting.colorGradePreset];

  const activeBeat = beats[activeIdx];
  const prevBeat = prevIdx >= 0 ? beats[prevIdx] : null;
  const localFrame = Math.max(0, frame - activeStartFrame);
  const beatSpanFrames = Math.max(12, activeEndFrame - activeStartFrame);
  const beatProgress = Math.min(1, localFrame / beatSpanFrames);

  const activeSrc = resolvePlateSrc(activeBeat, isVertical);
  const activeLiveClipSrc = resolveLiveClipSrc(activeBeat, isVertical);
  const activeDepthDir = resolveDepthPackDir(activeBeat, isVertical);
  const activeBurst = resolveSakugaBurst(activeBeat, shot, isVertical);
  const prevSrc = prevBeat ? resolvePlateSrc(prevBeat, isVertical) : null;

  const burstStartLocal = activeBurst
    ? Math.max(
        0,
        Math.min(
          beatSpanFrames - 14,
          Math.floor((activeBurst.spec.startRatio ?? 0.14) * beatSpanFrames)
        )
      )
    : 0;
  const burstSpanFrames = activeBurst
    ? Math.max(
        12,
        Math.min(
          beatSpanFrames - burstStartLocal,
          Math.round((activeBurst.spec.durationSec ?? 2.0) * fps)
        )
      )
    : 0;
  const fullFrameStyle: React.CSSProperties = {
    position: 'absolute',
    top: isVertical ? 0 : 72,
    width: '100%',
    height: isVertical ? '100%' : 'calc(100% - 144px)',
    objectFit: 'contain',
  };
  // Subtle living cinema drift even when holdFullFrame protects feet/hands from being cropped
  const fullFrameMotion =
    activeBeat.holdFullFrame && activeBeat.cameraMove !== 'static_hold'
      ? `scale(${interpolate(beatProgress, [0, 1], [1.0, 1.032]).toFixed(4)}) translate3d(0, ${interpolate(beatProgress, [0, 1], [0, -6]).toFixed(1)}px, 0)`
      : undefined;

  const [fx, fy] = activeBeat.focalPoint || [0.5, 0.45];
  const cam = computeCameraTransform(
    activeBeat.cameraMove,
    beatProgress,
    localFrame,
    shot.emotionalTension,
    shot.framing.dutchAngleDeg,
    isVertical,
    activeBeat.baseScale ?? 1.0
  );

  // Smooth dissolve transition from previous beat when cutStyle === 'dissolve'
  const dissolveOpacity =
    activeIdx > 0 && activeBeat.cutStyle === 'dissolve'
      ? interpolate(localFrame, [0, 8], [0, 1], {
          extrapolateLeft: 'clamp',
          extrapolateRight: 'clamp',
          easing: Easing.out(Easing.quad),
        })
      : 1;

  // Sharp 3-frame cinema exposure flash on twist/impact flash cuts
  const flashOpacity =
    activeBeat.cutStyle === 'flash_cut'
      ? interpolate(localFrame, [0, 1, 5], [0.72, 0.45, 0], {
          extrapolateLeft: 'clamp',
          extrapolateRight: 'clamp',
        })
      : 0;

  // v17.0 Luma Fade: luminous highlight-bloom exposure bridge (Villeneuve / Nolan memory & revelation cut)
  const lumaBloomOpacity =
    activeBeat.cutStyle === 'luma_fade'
      ? interpolate(localFrame, [0, 3, 11], [0.85, 0.52, 0], {
          extrapolateLeft: 'clamp',
          extrapolateRight: 'clamp',
          easing: Easing.out(Easing.cubic),
        })
      : 0;

  // v17.0 Shutter Slam: 2-frame 35mm cinema mechanical shutter blackout + punchy lens settle
  const shutterBlackOpacity =
    activeBeat.cutStyle === 'shutter_slam'
      ? localFrame <= 1
        ? 1
        : interpolate(localFrame, [1, 4], [0.55, 0], {
            extrapolateLeft: 'clamp',
            extrapolateRight: 'clamp',
          })
      : 0;

  // v17.0 Real Directional Whip-Cut Slide, Shutter Recoil & Match-Cut Momentum Zoom
  let cutTransform = '';
  if (activeBeat.cutStyle === 'whip_cut' && localFrame <= 8) {
    const whipProg = interpolate(localFrame, [0, 7], [0, 1], {
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
      easing: Easing.out(Easing.exp),
    });
    const dir = activeIdx % 2 === 0 ? 1 : -1;
    const slidePx = interpolate(whipProg, [0, 1], [dir * (isVertical ? 190 : 280), 0]);
    const stretchX = interpolate(whipProg, [0, 0.4, 1], [1.12, 1.04, 1.0]);
    cutTransform = `translate3d(${slidePx.toFixed(1)}px, 0, 0) scaleX(${stretchX.toFixed(4)}) scale(1.06)`;
  } else if (activeBeat.cutStyle === 'match_cut_zoom' && localFrame <= 10) {
    const zoomScale = interpolate(localFrame, [0, 9], [1.16, 1.0], {
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
      easing: Easing.out(Easing.exp),
    });
    cutTransform = `scale(${zoomScale.toFixed(4)})`;
  } else if (activeBeat.cutStyle === 'shutter_slam' && localFrame >= 2 && localFrame <= 7) {
    const punchScale = interpolate(localFrame, [2, 7], [1.055, 1.0], {
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
      easing: Easing.out(Easing.cubic),
    });
    cutTransform = `scale(${punchScale.toFixed(4)})`;
  }

  // v16.0/v17.0 Damped impact camera tremor on lightning cracks, strikes & shock beats
  const shakeGain = activeBeat.impactShake ?? 0;
  const shakeDecay = shakeGain > 0 ? Math.exp(-localFrame * 0.16) : 0;
  const shakeX =
    shakeDecay > 0.02
      ? Math.sin(localFrame * 2.45) * 18 * shakeGain * shakeDecay
      : 0;
  const shakeY =
    shakeDecay > 0.02
      ? Math.cos(localFrame * 1.95) * 14 * shakeGain * shakeDecay
      : 0;
  const shakePart =
    Math.abs(shakeX) > 0.1 || Math.abs(shakeY) > 0.1
      ? `translate3d(${shakeX.toFixed(2)}px, ${shakeY.toFixed(2)}px, 0) scale(1.03)`
      : '';
  const combinedViewportTransform = [cutTransform, shakePart].filter(Boolean).join(' ') || undefined;

  // v17.0 Subtle optical chromatic impact fringe on peak strikes/thunder shocks
  const impactChromaAlpha =
    shakeGain >= 0.45 && localFrame <= 9
      ? interpolate(localFrame, [0, 2, 9], [0.42 * shakeGain, 0.28 * shakeGain, 0], {
          extrapolateLeft: 'clamp',
          extrapolateRight: 'clamp',
        })
      : 0;

  // Frame-exact aligned speech energy (respecting prePauseSec, J-Cut & Hard Silence Drop!)
  const voiceOffsetSec = shot.voiceOffsetSec ?? shot.performance.prePauseSec ?? 0.35;
  const alignedVoiceIdx = Math.round(frame - voiceOffsetSec * fps);
  const alignedSpeechEnergy =
    shot.voiceEnvelope && shot.voiceEnvelope.length > 0
      ? alignedVoiceIdx >= 0 && alignedVoiceIdx < shot.voiceEnvelope.length
        ? shot.voiceEnvelope[alignedVoiceIdx] ?? 0
        : 0
      : 0;

  return (
    <AbsoluteFill
      style={{
        backgroundColor: '#030509',
        overflow: 'hidden',
        transform: combinedViewportTransform,
      }}
    >
      {/* Previous beat underneath during dissolve crossfade */}
      {prevBeat && prevSrc && dissolveOpacity < 0.99 && (
        <AbsoluteFill style={{ overflow: 'hidden' }}>
          <Img
            src={prevSrc}
            style={{
              width: '100%',
              height: '100%',
              objectFit: 'cover',
              objectPosition: `${((prevBeat.focalPoint?.[0] ?? 0.5) * 100).toFixed(1)}% ${((prevBeat.focalPoint?.[1] ?? 0.45) * 100).toFixed(1)}%`,
              transform: 'scale(1.12)',
              ...(prevBeat.holdFullFrame ? fullFrameStyle : {}),
            }}
          />
        </AbsoluteFill>
      )}

      {/* Active painted cinema plate:
          1) v18.0 SakugaAlive™ Neural 3D LivePortrait Clip (real rigid 3D head/neck physics, neural eyelids & phoneme lip-sync!)
          2) v12/v13 SakugaDepth™ 2.5D Neural Depth-Parallax + SakugaLight (environments, clues, props & deduction webs)
          3) Pure 2D focal-point choreography fallback */}
      {activeLiveClipSrc ? (
        <AbsoluteFill
          style={{
            opacity: dissolveOpacity,
            transform: activeBeat.holdFullFrame ? fullFrameMotion : cam.transform,
            transformOrigin: `${(fx * 100).toFixed(1)}% ${(fy * 100).toFixed(1)}%`,
          }}
        >
          <Sequence from={activeStartFrame} durationInFrames={beatSpanFrames} layout="none">
            <OffthreadVideo
              src={activeLiveClipSrc}
              muted
              style={{
                width: '100%',
                height: '100%',
                objectFit: 'cover',
                objectPosition: `${(fx * 100).toFixed(1)}% ${(fy * 100).toFixed(1)}%`,
                ...(activeBeat.holdFullFrame ? fullFrameStyle : {}),
              }}
            />
          </Sequence>
        </AbsoluteFill>
      ) : activeSrc && activeDepthDir && activeBeat.depthCamera ? (
        <AbsoluteFill style={{ opacity: dissolveOpacity }}>
          <SakugaDepthCanvas
            plateSrc={activeSrc}
            depthPackDir={activeDepthDir}
            depthCamera={activeBeat.depthCamera}
            beatProgress={beatProgress}
            localFrame={localFrame}
            focalPoint={[fx, fy]}
            holdFullFrame={Boolean(activeBeat.holdFullFrame)}
            emotionalTension={shot.emotionalTension}
            setting={shot.setting}
            sceneLights={shot.lighting.sceneLights}
            sakugaLightEnabled={shot.lighting.sakugaLightEnabled !== false}
            celShadowTint={shot.lighting.celShadowTint}
            rimLightIntensity={shot.lighting.rimLightIntensity}
            speechEnergy={alignedSpeechEnergy}
            shot={shot}
            beat={activeBeat}
          />
        </AbsoluteFill>
      ) : activeSrc ? (
        <AbsoluteFill
          style={{
            opacity: dissolveOpacity,
            transform: activeBeat.holdFullFrame ? fullFrameMotion : cam.transform,
            transformOrigin: `${(fx * 100).toFixed(1)}% ${(fy * 100).toFixed(1)}%`,
          }}
        >
          <Img
            src={activeSrc}
            style={{
              width: '100%',
              height: '100%',
              objectFit: 'cover',
              objectPosition: `${(fx * 100).toFixed(1)}% ${(fy * 100).toFixed(1)}%`,
              ...(activeBeat.holdFullFrame ? fullFrameStyle : {}),
            }}
          />
        </AbsoluteFill>
      ) : null}

      {/* SakugaHybrid™ v15.0 Surgical 2s Locked-Frame AI / Depth Climax Burst Bridge */}
      {activeBurst && burstSpanFrames >= 12 && (
        <Sequence
          from={activeStartFrame + burstStartLocal}
          durationInFrames={burstSpanFrames}
          layout="none"
        >
          <SakugaBurstOverlay
            src={activeBurst.src}
            durationInFrames={burstSpanFrames}
            crossfadeFrames={activeBurst.spec.crossfadeFrames ?? 5}
            holdFullFrame={Boolean(activeBeat.holdFullFrame)}
            isVertical={isVertical}
            focalPoint={[fx, fy]}
          />
        </Sequence>
      )}

      {/* Optional Backlit Vault Silhouette Reveal (mysterious trench-coat & fedora figure inside Gate B9 golden mist!) */}
      {activeBeat.silhouetteReveal && (
        <AbsoluteFill
          style={{
            alignItems: 'center',
            justifyContent: 'center',
            pointerEvents: 'none',
            opacity: interpolate(localFrame, [0, 18], [0.15, 0.92], {
              extrapolateLeft: 'clamp',
              extrapolateRight: 'clamp',
              easing: Easing.out(Easing.cubic),
            }),
          }}
        >
          {/* Intense volumetric golden halo behind silhouette */}
          <div
            style={{
              position: 'absolute',
              width: isVertical ? 640 : 720,
              height: isVertical ? 640 : 520,
              borderRadius: '50%',
              background:
                'radial-gradient(circle, rgba(254, 240, 138, 0.68) 0%, rgba(245, 158, 11, 0.28) 42%, transparent 74%)',
              filter: 'blur(18px)',
              mixBlendMode: 'screen',
              transform: `translateY(${isVertical ? -40 : 12}px)`,
            }}
          />
          <svg
            width={isVertical ? 380 : 340}
            height={isVertical ? 540 : 480}
            viewBox="0 0 240 340"
            style={{
              transform: `translateY(${isVertical ? 10 : 52}px) scale(${interpolate(beatProgress, [0, 1], [0.92, 1.06]).toFixed(3)})`,
              filter: 'blur(0.7px) drop-shadow(0 0 22px rgba(253, 224, 71, 0.72))',
            }}
          >
            {/* Fedora crown & brim */}
            <path
              d="M84 58 C88 32, 108 26, 120 30 C132 26, 152 32, 156 58 Z"
              fill="#07090E"
            />
            <ellipse cx="120" cy="60" rx="52" ry="9" fill="#06080D" />
            {/* Head & upturned noir coat collar */}
            <path
              d="M96 63 C95 88, 104 102, 120 102 C136 102, 145 88, 144 63 Z"
              fill="#080B12"
            />
            <path
              d="M84 106 L102 90 L120 108 L138 90 L156 106 L186 132 L176 338 L64 338 L54 132 Z"
              fill="#05070C"
            />
            {/* Rim-light amber edge highlights along fedora brim & coat shoulders */}
            <path
              d="M70 60 Q120 51 170 60"
              fill="none"
              stroke="#FDE68A"
              strokeWidth="2.2"
              strokeOpacity="0.85"
            />
            <path
              d="M57 132 L85 107 M183 132 L155 107"
              fill="none"
              stroke="#FBBF24"
              strokeWidth="2.6"
              strokeOpacity="0.78"
            />
          </svg>
        </AbsoluteFill>
      )}

      {/* Organic Living Atmospheric FX */}
      <FxOverlayLayer
        fx={activeBeat.fxOverlay}
        frame={frame}
        localFrame={localFrame}
        beatProgress={beatProgress}
        fps={fps}
        width={width}
        height={height}
        isVertical={isVertical}
        shot={shot}
        beat={activeBeat}
        rimColor={palette.rimLight}
        accentColor={palette.accentGlow}
      />

      {/* Optional Deduction Clue Web can also layer alongside flashlight/lightning when deductionNodes exist */}
      {activeBeat.fxOverlay !== 'deduction_web' &&
        activeBeat.deductionNodes &&
        activeBeat.deductionNodes.length > 0 && (
          <DeductionClueWeb
            nodes={activeBeat.deductionNodes}
            beatProgress={beatProgress}
            frame={frame}
            width={width}
            height={height}
            accentColor={palette.accentGlow}
          />
        )}

      {/* Optional Diegetic Evidence / Casefile Stamp Overlay */}
      {(activeBeat.kind === 'casefile_insert' || activeBeat.insertMeta?.stamp) && (
        <CasefileInsertOverlay
          insertMeta={activeBeat.insertMeta}
          beatLocalFrame={localFrame}
          isVertical={isVertical}
          accent={palette.subtitleAccent}
        />
      )}

      {/* Flash-cut exposure burst */}
      {flashOpacity > 0.01 && (
        <AbsoluteFill
          style={{
            backgroundColor: '#FEF3C7',
            opacity: flashOpacity,
            mixBlendMode: 'screen',
            pointerEvents: 'none',
          }}
        />
      )}

      {/* v17.0 Luma Fade luminous cinema exposure bridge */}
      {lumaBloomOpacity > 0.01 && (
        <AbsoluteFill
          style={{
            background:
              'radial-gradient(ellipse at 50% 42%, rgba(254, 243, 199, 0.96) 0%, rgba(251, 191, 36, 0.42) 55%, rgba(15, 23, 42, 0.15) 100%)',
            opacity: lumaBloomOpacity,
            mixBlendMode: 'screen',
            pointerEvents: 'none',
          }}
        />
      )}

      {/* v17.0 35mm Cinema Shutter Slam blackout frame */}
      {shutterBlackOpacity > 0.01 && (
        <AbsoluteFill
          style={{
            backgroundColor: '#020408',
            opacity: shutterBlackOpacity,
            pointerEvents: 'none',
          }}
        />
      )}

      {/* v17.0 Anamorphic Optical Impact Chromatic Edge Dispersion */}
      {impactChromaAlpha > 0.01 && (
        <AbsoluteFill
          style={{
            boxShadow: `inset 10px 0 36px rgba(56, 189, 248, ${impactChromaAlpha.toFixed(3)}), inset -10px 0 36px rgba(244, 63, 94, ${impactChromaAlpha.toFixed(3)})`,
            mixBlendMode: 'screen',
            pointerEvents: 'none',
          }}
        />
      )}

      {/* Optional Sleek Cinema Title / Cliffhanger End Card */}
      {shot.titleCard &&
      (shot.titleCard.style === 'blockbuster_opening' ||
        shot.titleCard.style === 'blockbuster_cliffhanger') ? (
        <BlockbusterTitleSequence
          titleCard={shot.titleCard}
          frame={frame}
          durationInFrames={durationInFrames}
          isVertical={isVertical}
          rimColor={palette.rimLight}
          accentColor={palette.accentGlow}
        />
      ) : shot.titleCard ? (
        <AbsoluteFill
          style={{
            justifyContent: 'center',
            alignItems: 'center',
            background:
              'radial-gradient(ellipse at 50% 50%, rgba(2,6,14,0.42) 0%, rgba(2,6,14,0.78) 100%)',
            padding: isVertical ? '0 64px' : '0 160px',
            opacity: interpolate(frame, [6, 20], [0, 1], {
              extrapolateLeft: 'clamp',
              extrapolateRight: 'clamp',
              easing: Easing.out(Easing.cubic),
            }),
          }}
        >
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: isVertical ? 18 : 14,
              textAlign: 'center',
            }}
          >
            {shot.titleCard.eyebrow && (
              <div
                style={{
                  fontFamily: FONT_HEADING,
                  fontSize: isVertical ? 24 : 20,
                  fontWeight: 700,
                  letterSpacing: '0.28em',
                  color: palette.accentGlow,
                  textShadow: '0 2px 14px rgba(0,0,0,0.95)',
                }}
              >
                {shot.titleCard.eyebrow}
              </div>
            )}
            <div
              style={{
                fontFamily: FONT_HEADING,
                fontSize: isVertical ? 76 : 82,
                fontWeight: 900,
                letterSpacing: '0.06em',
                lineHeight: 1.12,
                color: '#F8FAFC',
                textShadow: `0 6px 32px rgba(0,0,0,0.95), 0 0 28px ${palette.rimLight}`,
              }}
            >
              {shot.titleCard.headline}
            </div>
            {shot.titleCard.subline && (
              <div
                style={{
                  fontFamily: FONT_BODY,
                  fontSize: isVertical ? 30 : 28,
                  fontWeight: 600,
                  letterSpacing: '0.1em',
                  color: palette.subtitleAccent,
                  textShadow: '0 3px 16px rgba(0,0,0,0.95)',
                }}
              >
                {shot.titleCard.subline}
              </div>
            )}
          </div>
        </AbsoluteFill>
      ) : null}
    </AbsoluteFill>
  );
};

/**
 * Cinema Engine v3 — Multi-Cut AI-Illustrated Cinema Stage
 * Cuts seamlessly across shot.visualBeats with focal-point-locked camera choreography,
 * living rain/dust/ECG/hologram FX, diegetic casefile inserts, and conditional Motion Blur.
 */
export const CinemaIllustratedStage: React.FC<CinemaIllustratedStageProps> = ({
  shot,
  primaryActor,
}) => {
  const frame = useCurrentFrame();
  const { width, height, durationInFrames } = useVideoConfig();
  const isVertical = height > width;

  const beats = [...(shot.visualBeats || [])].sort((a, b) => a.atRatio - b.atRatio);
  if (beats.length === 0) return null;

  const dur = Math.max(12, durationInFrames);
  const starts = beats.map((b, idx) => (idx === 0 ? 0 : Math.floor(b.atRatio * dur)));

  let activeIdx = 0;
  for (let i = 0; i < starts.length; i++) {
    if (frame >= starts[i]) activeIdx = i;
  }
  const activeStartFrame = starts[activeIdx];
  const activeEndFrame = activeIdx < starts.length - 1 ? starts[activeIdx + 1] : dur;
  const localFrame = Math.max(0, frame - activeStartFrame);
  const activeBeat = beats[activeIdx];

  const enableBlur =
    (activeBeat.cameraMove === 'whip_pan' || activeBeat.cutStyle === 'whip_cut') &&
    localFrame <= 10;

  const viewport = (
    <IllustratedPlateViewport
      shot={shot}
      beats={beats}
      activeIdx={activeIdx}
      activeStartFrame={activeStartFrame}
      activeEndFrame={activeEndFrame}
      prevIdx={activeIdx - 1}
      isVertical={isVertical}
    />
  );

  const scoopCues = shot.dramaStage?.scoopCues;
  const stageWithScoop = (
    <AbsoluteFill>
      {enableBlur ? (
        <CameraMotionBlur shutterAngle={160} samples={6}>
          {viewport}
        </CameraMotionBlur>
      ) : (
        viewport
      )}
      {scoopCues && scoopCues.length > 0 && (
        <ScoopBroadcastLayer scoopCues={scoopCues} primaryActor={primaryActor} />
      )}
    </AbsoluteFill>
  );

  return stageWithScoop;
};
