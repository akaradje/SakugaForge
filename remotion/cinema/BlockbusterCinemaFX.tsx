import React from 'react';
import { AbsoluteFill, Easing, interpolate } from 'remotion';
import type { CinemaVisualBeat } from '../../shared/cinema-schema';
import { FONT_BODY, FONT_HEADING } from '../fonts';

/**
 * SakugaForge v16.0 : Blockbuster Vertical Cinema Optical FX & Title Sequence Engine
 * Synthesizes Denis Villeneuve vertical atmospheric scale, Makoto Shinkai monsoon rain & bokeh,
 * David Fincher tactical lighting discipline, and ufotable deduction/impact compositing.
 */

export const MonsoonLightningStorm: React.FC<{
  frame: number;
  width: number;
  height: number;
  tension: number;
  accentColor: string;
}> = ({ frame, width, height, tension, accentColor }) => {
  // Deterministic dual-pulse thunder lightning cadence (fires cleanly near frame 14 & frame 74)
  const cycle = frame % 78;
  const flashA =
    cycle === 12 || cycle === 13
      ? 0.58
      : cycle === 15
        ? 0.82
        : cycle === 16
          ? 0.36
          : cycle === 17
            ? 0.14
            : 0;
  const flashB =
    tension >= 7 && (cycle === 52 || cycle === 54)
      ? cycle === 54
        ? 0.48
        : 0.28
      : 0;
  const lightningAlpha = Math.max(flashA, flashB);

  // Multi-depth vertical monsoon rain (mid heavy streaks + fast foreground bokeh rain streaks!)
  const midDrops = Array.from({ length: 64 }, (_, i) => {
    const seed = (i * 223 + 47) % 997;
    const xBase = ((seed * 67) % 1000) / 1000;
    const speed = 46 + (i % 7) * 11;
    const len = 54 + (i % 5) * 24;
    const yRaw = ((seed * 17 + frame * speed) % (height + 320)) - 160;
    const xRaw = xBase * (width + 220) - 110 - (yRaw / height) * 110;
    const alpha = 0.12 + (i % 4) * 0.055 + lightningAlpha * 0.18;
    const strokeW = i % 6 === 0 ? 2.1 : 1.15;
    return { x1: xRaw, y1: yRaw, x2: xRaw - len * 0.12, y2: yRaw + len, alpha, strokeW };
  });

  // v17.0 Fast foreground out-of-focus rain streaks streaking past the lens for true 3D storm parallax
  const fgStreaks = Array.from({ length: 14 }, (_, i) => {
    const seed = (i * 389 + 61) % 991;
    const xBase = ((seed * 53) % 1000) / 1000;
    const speed = 96 + (i % 4) * 22;
    const len = 115 + (i % 4) * 38;
    const yRaw = ((seed * 29 + frame * speed) % (height + 420)) - 210;
    const xRaw = xBase * (width + 240) - 120 - (yRaw / height) * 145;
    const alpha = 0.08 + (i % 3) * 0.035 + lightningAlpha * 0.14;
    return { x1: xRaw, y1: yRaw, x2: xRaw - len * 0.13, y2: yRaw + len, alpha, strokeW: 3.4 };
  });

  // Translucent out-of-focus wet rain bokeh droplets resting on the cinema lens edges
  const lensBokeh = Array.from({ length: 14 }, (_, i) => {
    const seed = (i * 311 + 83) % 991;
    const side = i % 2 === 0 ? 0.04 + ((seed % 18) / 100) : 0.78 + ((seed % 18) / 100);
    const yBase = 0.08 + (((seed * 7) % 74) / 100);
    const driftY = ((frame * (0.28 + (i % 3) * 0.12) + seed) % 180) * 0.35;
    const r = 10 + (i % 4) * 8;
    const alpha = 0.06 + (i % 3) * 0.03 + lightningAlpha * 0.08;
    return { cx: side * width, cy: yBase * height + driftY, r, alpha };
  });

  return (
    <AbsoluteFill style={{ pointerEvents: 'none', overflow: 'hidden' }}>
      {/* Multi-depth slanted monsoon rain */}
      <svg width={width} height={height} style={{ position: 'absolute', inset: 0 }}>
        {midDrops.map((d, idx) => (
          <line
            key={idx}
            x1={d.x1}
            y1={d.y1}
            x2={d.x2}
            y2={d.y2}
            stroke={idx % 5 === 0 ? '#E0F2FE' : '#93C5FD'}
            strokeOpacity={Math.min(0.68, d.alpha)}
            strokeWidth={d.strokeW}
            strokeLinecap="round"
          />
        ))}
        {/* Fast foreground parallax rain streaks */}
        {fgStreaks.map((d, idx) => (
          <line
            key={`fg-${idx}`}
            x1={d.x1}
            y1={d.y1}
            x2={d.x2}
            y2={d.y2}
            stroke="#E0F2FE"
            strokeOpacity={Math.min(0.45, d.alpha)}
            strokeWidth={d.strokeW}
            strokeLinecap="round"
          />
        ))}
        {/* Wet bokeh circles along frame periphery */}
        {lensBokeh.map((b, idx) => (
          <circle
            key={`b-${idx}`}
            cx={b.cx}
            cy={b.cy}
            r={b.r}
            fill={idx % 3 === 0 ? accentColor : '#BAE6FD'}
            fillOpacity={b.alpha}
          />
        ))}
      </svg>

      {/* Atmospheric storm mist gradient at frame bottom & top */}
      <AbsoluteFill
        style={{
          background:
            'linear-gradient(180deg, rgba(4,14,26,0.34) 0%, transparent 28%, transparent 72%, rgba(4,12,24,0.44) 100%)',
        }}
      />

      {/* Branched storm lightning illumination flash */}
      {lightningAlpha > 0.02 && (
        <>
          <AbsoluteFill
            style={{
              background: `radial-gradient(ellipse at 32% 14%, rgba(224, 242, 254, ${(lightningAlpha * 0.85).toFixed(3)}) 0%, rgba(125, 211, 252, ${(lightningAlpha * 0.32).toFixed(3)}) 44%, transparent 82%)`,
              mixBlendMode: 'screen',
            }}
          />
          {lightningAlpha > 0.45 && (
            <svg
              width={width}
              height={height}
              style={{
                position: 'absolute',
                inset: 0,
                opacity: lightningAlpha * 0.9,
                mixBlendMode: 'screen',
              }}
            >
              <polyline
                fill="none"
                stroke="#F0F9FF"
                strokeWidth="3.2"
                strokeLinejoin="round"
                points={`${width * 0.28},0 ${width * 0.24},${height * 0.11} ${width * 0.31},${height * 0.18} ${width * 0.25},${height * 0.31} ${width * 0.29},${height * 0.41}`}
                style={{ filter: 'drop-shadow(0 0 18px #7DD3FC)' }}
              />
              <polyline
                fill="none"
                stroke="#BAE6FD"
                strokeWidth="1.6"
                points={`${width * 0.31},${height * 0.18} ${width * 0.39},${height * 0.25} ${width * 0.42},${height * 0.33}`}
                style={{ filter: 'drop-shadow(0 0 12px #38BDF8)' }}
              />
            </svg>
          )}
        </>
      )}
    </AbsoluteFill>
  );
};

export const VolumetricFlashlightBeam: React.FC<{
  frame: number;
  beatProgress: number;
  width: number;
  height: number;
  focalPoint: [number, number];
}> = ({ frame, beatProgress, width, height, focalPoint }) => {
  // Smooth tactical flashlight sweep focusing toward focalPoint
  const sweepAngle = interpolate(beatProgress, [0, 0.45, 1], [-14, 0, 5], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: Easing.inOut(Easing.cubic),
  });
  const flicker = 0.88 + 0.12 * Math.sin(frame * 0.23) * Math.cos(frame * 0.09);
  const [fx, fy] = focalPoint;
  const originX = width * 0.86;
  const originY = height * 0.78;
  const targetX = width * fx;
  const targetY = height * fy;

  const dust = Array.from({ length: 34 }, (_, i) => {
    const sx = ((i * 149 + 29) % 100) / 100;
    const sy = ((i * 97 + 17) % 100) / 100;
    const cx = (sx * width + Math.sin(frame * 0.035 + i) * 28 + width) % width;
    const cy = (sy * height - frame * (0.4 + (i % 4) * 0.18) + height * 4) % height;
    const r = 1.4 + (i % 4) * 1.15;
    const distToBeam = Math.hypot(cx - targetX, cy - targetY) / Math.max(width, 1);
    const beamBoost = Math.max(0.08, 1 - distToBeam * 1.6);
    const alpha = beamBoost * (0.28 + 0.22 * Math.sin(frame * 0.1 + i * 1.9));
    return { cx, cy, r, alpha };
  });

  return (
    <AbsoluteFill style={{ pointerEvents: 'none', overflow: 'hidden' }}>
      {/* Soft darkness surrounding the flashlight hotspot */}
      <AbsoluteFill
        style={{
          background: `radial-gradient(ellipse 56% 42% at ${(fx * 100).toFixed(1)}% ${(fy * 100).toFixed(1)}%, transparent 24%, rgba(2, 6, 14, 0.56) 100%)`,
          opacity: 0.78,
        }}
      />
      {/* Volumetric amber tactical light cone */}
      <svg
        width={width}
        height={height}
        style={{
          position: 'absolute',
          inset: 0,
          mixBlendMode: 'screen',
          opacity: 0.52 * flicker,
          transform: `rotate(${sweepAngle.toFixed(2)}deg)`,
          transformOrigin: `${originX}px ${originY}px`,
        }}
      >
        <defs>
          <linearGradient id="v16-flash-beam" x1="1" y1="1" x2="0.2" y2="0.1">
            <stop offset="0%" stopColor="#FEF3C7" stopOpacity="0.58" />
            <stop offset="45%" stopColor="#F59E0B" stopOpacity="0.22" />
            <stop offset="100%" stopColor="#F59E0B" stopOpacity="0" />
          </linearGradient>
        </defs>
        <polygon
          points={`${originX},${originY} ${targetX - width * 0.34},${targetY - height * 0.24} ${targetX + width * 0.28},${targetY + height * 0.16}`}
          fill="url(#v16-flash-beam)"
        />
      </svg>
      {/* Floating dust motes illuminated inside the beam */}
      <svg
        width={width}
        height={height}
        style={{ position: 'absolute', inset: 0, mixBlendMode: 'screen' }}
      >
        {dust.map((p, idx) => (
          <circle
            key={idx}
            cx={p.cx}
            cy={p.cy}
            r={p.r}
            fill={idx % 3 === 0 ? '#FEF3C7' : '#FDE68A'}
            fillOpacity={p.alpha}
          />
        ))}
      </svg>
    </AbsoluteFill>
  );
};

export const DeductionClueWeb: React.FC<{
  nodes: NonNullable<CinemaVisualBeat['deductionNodes']>;
  beatProgress: number;
  frame: number;
  width: number;
  height: number;
  accentColor: string;
}> = ({ nodes, beatProgress, frame, width, height, accentColor }) => {
  if (!nodes || nodes.length === 0) return null;

  const sorted = [...nodes].sort((a, b) => a.atRatio - b.atRatio);

  return (
    <AbsoluteFill style={{ pointerEvents: 'none', overflow: 'hidden' }}>
      {/* Connecting luminous forensic threads (ufotable x Sherlock visual deduction) */}
      <svg width={width} height={height} style={{ position: 'absolute', inset: 0 }}>
        {sorted.map((node, idx) => {
          if (idx === 0) return null;
          const prev = sorted[idx - 1];
          const lineProg = interpolate(
            beatProgress,
            [node.atRatio - 0.04, node.atRatio + 0.1],
            [0, 1],
            { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: Easing.out(Easing.cubic) }
          );
          if (lineProg <= 0.01) return null;
          const x1 = prev.x * width;
          const y1 = prev.y * height;
          const x2 = x1 + (node.x * width - x1) * lineProg;
          const y2 = y1 + (node.y * height - y1) * lineProg;
          return (
            <g key={`link-${idx}`}>
              <line
                x1={x1}
                y1={y1}
                x2={x2}
                y2={y2}
                stroke={accentColor}
                strokeWidth="2.4"
                strokeDasharray="10 6"
                strokeOpacity={0.78 * lineProg}
                style={{ filter: `drop-shadow(0 0 8px ${accentColor})` }}
              />
            </g>
          );
        })}

        {sorted.map((node, idx) => {
          const pop = interpolate(
            beatProgress,
            [node.atRatio, node.atRatio + 0.09],
            [0, 1],
            { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: Easing.out(Easing.back(1.3)) }
          );
          if (pop <= 0.01) return null;
          const cx = node.x * width;
          const cy = node.y * height;
          const pulseR = 14 + 5 * Math.sin(frame * 0.16 + idx * 1.5);
          return (
            <g key={`pin-${idx}`} opacity={pop}>
              <circle
                cx={cx}
                cy={cy}
                r={pulseR}
                fill="none"
                stroke={accentColor}
                strokeWidth="1.8"
                strokeOpacity="0.72"
              />
              <circle
                cx={cx}
                cy={cy}
                r="5.5"
                fill="#FEF3C7"
                style={{ filter: `drop-shadow(0 0 10px ${accentColor})` }}
              />
            </g>
          );
        })}
      </svg>

      {/* Crisp minimal forensic label chips anchored beside each clue node */}
      {sorted.map((node, idx) => {
        const pop = interpolate(
          beatProgress,
          [node.atRatio + 0.02, node.atRatio + 0.11],
          [0, 1],
          { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: Easing.out(Easing.cubic) }
        );
        if (pop <= 0.01) return null;
        const alignRight = node.x > 0.56;
        return (
          <div
            key={`lbl-${idx}`}
            style={{
              position: 'absolute',
              left: alignRight ? undefined : Math.min(width - 360, node.x * width + 24),
              right: alignRight ? Math.max(96, (1 - node.x) * width + 24) : undefined,
              top: Math.max(130, Math.min(height - 420, node.y * height - 22)),
              opacity: pop,
              transform: `translateY(${interpolate(pop, [0, 1], [8, 0]).toFixed(1)}px)`,
              padding: '6px 14px',
              borderRadius: 6,
              backgroundColor: 'rgba(4, 10, 20, 0.78)',
              borderLeft: `3px solid ${accentColor}`,
              backdropFilter: 'blur(6px)',
              boxShadow: '0 8px 24px rgba(0, 0, 0, 0.65)',
            }}
          >
            <div
              style={{
                fontFamily: FONT_HEADING,
                fontSize: 21,
                fontWeight: 700,
                letterSpacing: '0.03em',
                color: '#F8FAFC',
                whiteSpace: 'nowrap',
                textShadow: '0 2px 8px rgba(0,0,0,0.95)',
              }}
            >
              {node.label}
            </div>
          </div>
        );
      })}
    </AbsoluteFill>
  );
};

export const AnamorphicFlareOverlay: React.FC<{
  frame: number;
  width: number;
  height: number;
  rimColor: string;
  accentColor: string;
}> = ({ frame, width, height, rimColor, accentColor }) => {
  const drift = 0.5 + 0.5 * Math.sin(frame * 0.06);
  const yStreak = height * (0.28 + 0.03 * Math.sin(frame * 0.04));

  return (
    <AbsoluteFill style={{ pointerEvents: 'none', overflow: 'hidden' }}>
      {/* Primary horizontal anamorphic optical streak */}
      <div
        style={{
          position: 'absolute',
          left: -width * 0.1,
          right: -width * 0.1,
          top: yStreak,
          height: 6,
          background: `linear-gradient(90deg, transparent 0%, ${rimColor}44 22%, #FFFFFF88 50%, ${accentColor}44 78%, transparent 100%)`,
          filter: 'blur(6px)',
          opacity: 0.34 + drift * 0.18,
          mixBlendMode: 'screen',
        }}
      />
      {/* Secondary wider soft anamorphic halo */}
      <div
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          top: yStreak - 36,
          height: 78,
          background: `radial-gradient(ellipse 68% 46% at 50% 50%, ${accentColor}38 0%, transparent 72%)`,
          opacity: 0.32 + drift * 0.14,
          mixBlendMode: 'screen',
        }}
      />
    </AbsoluteFill>
  );
};

export const ViperStrikeSakugaFX: React.FC<{
  localFrame: number;
  width: number;
  height: number;
  accentColor: string;
}> = ({ localFrame, width, height, accentColor }) => {
  // 2-frame ufotable high-contrast impact flash on beat entry (frames 0..3)
  const impactFlash = localFrame <= 1 ? 0.78 : localFrame === 2 ? 0.35 : 0;
  const slashProg = interpolate(localFrame, [2, 11], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: Easing.out(Easing.exp),
  });
  const slashFade = interpolate(localFrame, [10, 22], [1, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  const cx = width * 0.5;
  const cy = height * 0.44;
  const maxR = Math.hypot(width, height) * 0.72;

  return (
    <AbsoluteFill style={{ pointerEvents: 'none', overflow: 'hidden' }}>
      {/* Kinetic vertical-focused action speedlines */}
      <svg
        width={width}
        height={height}
        style={{ position: 'absolute', inset: 0, opacity: 0.32 * Math.max(0.35, slashFade) }}
      >
        {Array.from({ length: 36 }).map((_, i) => {
          const angle = (i / 36) * Math.PI * 2 + (localFrame % 3) * 0.03;
          const innerR = maxR * (0.38 + ((i * 17 + localFrame * 9) % 14) / 100);
          return (
            <line
              key={i}
              x1={cx + Math.cos(angle) * innerR}
              y1={cy + Math.sin(angle) * innerR}
              x2={cx + Math.cos(angle) * maxR}
              y2={cy + Math.sin(angle) * maxR}
              stroke={i % 4 === 0 ? accentColor : '#FEF3C7'}
              strokeWidth={i % 3 === 0 ? 4.2 : 1.8}
              strokeLinecap="round"
            />
          );
        })}
      </svg>

      {/* Luminous curved upward strike arc (ufotable steel/gold smear frame!) */}
      {slashProg > 0.01 && slashFade > 0.01 && (
        <svg
          width={width}
          height={height}
          style={{
            position: 'absolute',
            inset: 0,
            opacity: slashFade * 0.92,
            mixBlendMode: 'screen',
          }}
        >
          <path
            d={`M ${width * 0.14} ${height * 0.66} Q ${width * 0.46} ${height * 0.34} ${width * 0.88} ${height * 0.22}`}
            fill="none"
            stroke="#FEF9C3"
            strokeWidth={18 * slashFade}
            strokeLinecap="round"
            strokeDasharray="1600"
            strokeDashoffset={(1 - slashProg) * 1600}
            style={{ filter: `drop-shadow(0 0 24px ${accentColor})` }}
          />
          <path
            d={`M ${width * 0.18} ${height * 0.68} Q ${width * 0.48} ${height * 0.37} ${width * 0.86} ${height * 0.25}`}
            fill="none"
            stroke={accentColor}
            strokeWidth={7 * slashFade}
            strokeLinecap="round"
            strokeDasharray="1600"
            strokeDashoffset={(1 - slashProg) * 1600}
          />
        </svg>
      )}

      {/* High-contrast impact flash */}
      {impactFlash > 0 && (
        <AbsoluteFill
          style={{
            backgroundColor: localFrame === 1 ? '#04070D' : '#FFFBEB',
            opacity: impactFlash,
            mixBlendMode: localFrame === 1 ? 'difference' : 'screen',
          }}
        />
      )}
    </AbsoluteFill>
  );
};

export const BlockbusterTitleSequence: React.FC<{
  titleCard: NonNullable<{
    eyebrow?: string;
    headline: string;
    subline?: string;
    style?: 'standard' | 'blockbuster_opening' | 'blockbuster_cliffhanger';
    creditLine?: string;
    nextEpisodeTeaser?: string;
  }>;
  frame: number;
  durationInFrames: number;
  isVertical: boolean;
  rimColor: string;
  accentColor: string;
}> = ({ titleCard, frame, durationInFrames, isVertical, rimColor, accentColor }) => {
  const isCliffhanger = titleCard.style === 'blockbuster_cliffhanger';

  const reveal = interpolate(frame, [4, 22], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: Easing.out(Easing.cubic),
  });
  const exitFade = isCliffhanger
    ? 1
    : interpolate(frame, [Math.max(24, durationInFrames - 12), durationInFrames], [1, 0], {
        extrapolateLeft: 'clamp',
        extrapolateRight: 'clamp',
        easing: Easing.in(Easing.quad),
      });
  const masterOpacity = reveal * exitFade;

  const scaleBloom = interpolate(frame, [0, durationInFrames], [0.96, 1.045], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: Easing.out(Easing.quad),
  });
  const slashWidth = interpolate(frame, [4, 26], [0, isVertical ? 520 : 620], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: Easing.out(Easing.exp),
  });
  const teaserReveal = interpolate(frame, [20, 38], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: Easing.out(Easing.cubic),
  });

  return (
    <AbsoluteFill
      style={{
        justifyContent: 'center',
        alignItems: 'center',
        background: isCliffhanger
          ? 'radial-gradient(ellipse at 50% 46%, rgba(3,8,16,0.68) 0%, rgba(2,5,11,0.92) 100%)'
          : 'radial-gradient(ellipse at 50% 48%, rgba(4,9,18,0.48) 0%, rgba(2,5,11,0.88) 100%)',
        padding: isVertical ? '0 72px' : '0 160px',
        opacity: masterOpacity,
        pointerEvents: 'none',
      }}
    >
      {/* Subtle horizontal anamorphic golden flare behind the title */}
      <div
        style={{
          position: 'absolute',
          width: slashWidth * 1.45,
          height: 3,
          background: `linear-gradient(90deg, transparent 0%, ${accentColor} 35%, #FFFBEB 50%, ${accentColor} 65%, transparent 100%)`,
          filter: 'blur(3px)',
          opacity: 0.85,
          transform: 'translateY(-10px)',
        }}
      />

      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: isVertical ? 22 : 16,
          textAlign: 'center',
          transform: `scale(${scaleBloom.toFixed(4)})`,
        }}
      >
        {titleCard.eyebrow && (
          <div
            style={{
              fontFamily: FONT_HEADING,
              fontSize: isVertical ? 22 : 19,
              fontWeight: 700,
              letterSpacing: '0.32em',
              color: '#FDE68A',
              textTransform: 'uppercase',
              textShadow: '0 2px 16px rgba(0,0,0,0.98)',
            }}
          >
            {titleCard.eyebrow}
          </div>
        )}

        <div
          style={{
            fontFamily: FONT_HEADING,
            fontSize: isVertical ? 82 : 88,
            fontWeight: 900,
            letterSpacing: isCliffhanger ? '0.06em' : '0.08em',
            lineHeight: 1.1,
            background: 'linear-gradient(180deg, #FFFFFF 0%, #FEF3C7 56%, #F59E0B 100%)',
            WebkitBackgroundClip: 'text',
            WebkitTextFillColor: 'transparent',
            filter: `drop-shadow(0 10px 28px rgba(0,0,0,0.96)) drop-shadow(0 0 24px ${rimColor}66)`,
          }}
        >
          {titleCard.headline}
        </div>

        {/* Sleek metallic divider hairline */}
        <div
          style={{
            width: Math.min(slashWidth, isVertical ? 360 : 460),
            height: 2,
            background: `linear-gradient(90deg, transparent 0%, ${accentColor} 50%, transparent 100%)`,
            opacity: 0.9,
          }}
        />

        {titleCard.subline && (
          <div
            style={{
              fontFamily: FONT_BODY,
              fontSize: isVertical ? 32 : 28,
              fontWeight: 600,
              letterSpacing: '0.12em',
              color: '#E2E8F0',
              textShadow: '0 4px 18px rgba(0,0,0,0.98)',
            }}
          >
            {titleCard.subline}
          </div>
        )}

        {titleCard.creditLine && (
          <div
            style={{
              marginTop: 8,
              fontFamily: FONT_BODY,
              fontSize: isVertical ? 20 : 18,
              fontWeight: 500,
              letterSpacing: '0.14em',
              color: '#94A3B8',
              textShadow: '0 2px 12px rgba(0,0,0,0.98)',
            }}
          >
            {titleCard.creditLine}
          </div>
        )}

        {titleCard.nextEpisodeTeaser && (
          <div
            style={{
              marginTop: 22,
              opacity: teaserReveal,
              transform: `translateY(${interpolate(teaserReveal, [0, 1], [14, 0]).toFixed(1)}px)`,
              padding: '12px 28px',
              borderRadius: 6,
              border: `1.5px solid ${accentColor}AA`,
              backgroundColor: 'rgba(4, 10, 20, 0.78)',
              boxShadow: `0 12px 32px rgba(0,0,0,0.85), 0 0 24px ${accentColor}33`,
            }}
          >
            <div
              style={{
                fontFamily: FONT_HEADING,
                fontSize: isVertical ? 26 : 22,
                fontWeight: 700,
                letterSpacing: '0.06em',
                color: '#FEF3C7',
              }}
            >
              {titleCard.nextEpisodeTeaser}
            </div>
          </div>
        )}
      </div>
    </AbsoluteFill>
  );
};
