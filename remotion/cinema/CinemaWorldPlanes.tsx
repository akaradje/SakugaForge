import React from 'react';
import { AbsoluteFill, useCurrentFrame } from 'remotion';
import type { CinemaSetting } from '../../shared/cinema-schema';
import type { ColorGradePalette } from './CinemaLighting';

interface PlaneProps {
  setting: CinemaSetting;
  palette: ColorGradePalette;
  tension: number;
  width: number;
  height: number;
}

/**
 * PLANE 0 — Deep Sky & Far Horizon (Parallax 0.15x)
 */
export const CinemaPlane0Sky: React.FC<PlaneProps> = ({
  setting,
  palette,
  tension,
}) => {
  const frame = useCurrentFrame();
  const glowPulse = 0.72 + 0.18 * Math.sin(frame * (0.04 + tension * 0.008));

  return (
    <AbsoluteFill
      style={{
        background: `linear-gradient(180deg, ${palette.skyTop} 0%, ${palette.skyMid} 54%, ${palette.skyBottom} 100%)`,
      }}
    >
      <svg
        viewBox="0 0 1920 1920"
        preserveAspectRatio="xMidYMid slice"
        style={{ width: '100%', height: '100%' }}
      >
        {/* Distant atmospheric light source (Moon / Sunset / Server Reactor) */}
        <defs>
          <radialGradient id="p0-sun" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor={palette.keyLight} stopOpacity={0.85 * glowPulse} />
            <stop offset="45%" stopColor={palette.accentGlow} stopOpacity={0.28 * glowPulse} />
            <stop offset="100%" stopColor={palette.skyMid} stopOpacity={0} />
          </radialGradient>
        </defs>

        {setting === 'sunset_bridge' ? (
          <>
            <circle cx={960} cy={920} r={420} fill="url(#p0-sun)" />
            <circle cx={960} cy={920} r={120} fill={palette.keyLight} opacity={0.82} />
            {/* Dramatic twilight horizon clouds */}
            <ellipse cx={420} cy={740} rx={480} ry={46} fill={palette.accentGlow} opacity={0.18} />
            <ellipse cx={1480} cy={820} rx={520} ry={52} fill={palette.keyLight} opacity={0.16} />
          </>
        ) : setting === 'void_interrogation' ? (
          <>
            {/* A24 Overhead Volumetric Spotlight Cone */}
            <polygon
              points="760,0 1160,0 1480,1920 440,1920"
              fill={palette.rimLight}
              opacity={0.11 * glowPulse}
            />
            <polygon
              points="860,0 1060,0 1240,1920 680,1920"
              fill={palette.keyLight}
              opacity={0.08 * glowPulse}
            />
          </>
        ) : (
          <>
            {/* Megacity Haze & Distant Skyline Silhouette */}
            <circle cx={1280} cy={620} r={460} fill="url(#p0-sun)" />
            <g fill={palette.midgroundFill} opacity={0.55}>
              <rect x={40} y={760} width={160} height={1160} />
              <rect x={230} y={640} width={130} height={1280} />
              <rect x={390} y={810} width={190} height={1110} />
              <rect x={630} y={580} width={150} height={1340} />
              <rect x={830} y={720} width={220} height={1200} />
              <rect x={1100} y={610} width={170} height={1310} />
              <rect x={1310} y={740} width={210} height={1180} />
              <rect x={1560} y={650} width={180} height={1270} />
              <rect x={1770} y={790} width={150} height={1130} />
            </g>
            {/* Distant skyline beacon lights */}
            {[295, 705, 1185, 1650].map((bx, i) => (
              <circle
                key={i}
                cx={bx}
                cy={590 + (i % 2) * 55}
                r={5}
                fill={palette.accentGlow}
                opacity={0.5 + 0.5 * Math.sin(frame * 0.14 + i * 1.6)}
              />
            ))}
          </>
        )}
      </svg>
    </AbsoluteFill>
  );
};

/**
 * PLANE 1 — Midground Cinema Architecture & Set Design (Parallax 0.45x)
 */
export const CinemaPlane1Midground: React.FC<PlaneProps> = ({
  setting,
  palette,
  tension,
}) => {
  const frame = useCurrentFrame();
  const scanY = (frame * 6) % 1920;

  return (
    <AbsoluteFill>
      <svg
        viewBox="0 0 1920 1920"
        preserveAspectRatio="xMidYMid slice"
        style={{ width: '100%', height: '100%' }}
      >
        {setting === 'server_vault' && (
          <g>
            {/* Towering AI Server Monoliths left & right */}
            {[90, 320, 1410, 1640].map((x, idx) => (
              <g key={idx}>
                <rect
                  x={x}
                  y={240}
                  width={185}
                  height={1620}
                  rx={8}
                  fill={palette.midgroundFill}
                  stroke={palette.midgroundEdge}
                  strokeWidth={3}
                  opacity={0.92}
                />
                {Array.from({ length: 14 }).map((_, row) => {
                  const blink =
                    Math.sin(frame * (0.18 + tension * 0.02) + idx * 2.1 + row * 0.9) > 0.15;
                  return (
                    <g key={row}>
                      <rect
                        x={x + 22}
                        y={300 + row * 95}
                        width={140}
                        height={14}
                        rx={3}
                        fill="#020617"
                      />
                      <circle
                        cx={x + 38}
                        cy={307 + row * 95}
                        r={4.5}
                        fill={blink ? palette.rimLight : palette.accentGlow}
                        opacity={blink ? 0.95 : 0.35}
                      />
                      <rect
                        x={x + 56}
                        y={304 + row * 95}
                        width={60 + ((row * 19 + idx * 27) % 42)}
                        height={6}
                        rx={3}
                        fill={palette.midgroundEdge}
                        opacity={blink ? 0.65 : 0.2}
                      />
                    </g>
                  );
                })}
              </g>
            ))}
            {/* Central glowing floor perspective grid */}
            <path
              d="M 540 1280 L 1380 1280 L 1780 1920 L 140 1920 Z"
              fill={palette.rimLight}
              opacity={0.07}
            />
            <line x1={960} y1={1280} x2={960} y2={1920} stroke={palette.rimLight} strokeWidth={2} opacity={0.35} />
          </g>
        )}

        {setting === 'war_room' && (
          <g>
            {/* Panoramic Tactical Holographic Command Wall */}
            <rect
              x={140}
              y={340}
              width={1640}
              height={760}
              rx={16}
              fill="rgba(4, 14, 26, 0.72)"
              stroke={palette.rimLight}
              strokeWidth={3}
              opacity={0.8}
            />
            {/* Tactical Grid Lines */}
            {[460, 600, 740, 880, 1020].map((y) => (
              <line
                key={y}
                x1={160}
                y1={y}
                x2={1760}
                y2={y}
                stroke={palette.midgroundEdge}
                strokeWidth={1.5}
                opacity={0.22}
              />
            ))}
            {/* Live Oscilloscope / Neural Telemetry Wave */}
            <polyline
              fill="none"
              stroke={palette.rimLight}
              strokeWidth={4}
              opacity={0.75}
              points={Array.from({ length: 34 })
                .map((_, i) => {
                  const px = 220 + i * 44;
                  const py =
                    670 +
                    Math.sin(i * 0.55 + frame * (0.2 + tension * 0.03)) * (34 + tension * 6) +
                    Math.cos(i * 1.1 - frame * 0.14) * 18;
                  return `${px},${py.toFixed(1)}`;
                })
                .join(' ')}
            />
            {/* Circular Radar Scope */}
            <circle cx={420} cy={680} r={140} fill="none" stroke={palette.accentGlow} strokeWidth={2.5} opacity={0.45} />
            <circle cx={420} cy={680} r={84} fill="none" stroke={palette.rimLight} strokeWidth={2} opacity={0.35} />
            <line
              x1={420}
              y1={680}
              x2={420 + Math.cos(frame * 0.08) * 140}
              y2={680 + Math.sin(frame * 0.08) * 140}
              stroke={palette.accentGlow}
              strokeWidth={3}
              opacity={0.75}
            />
            {/* Vertical scanning bar */}
            <rect x={140} y={340 + (scanY % 740)} width={1640} height={4} fill={palette.rimLight} opacity={0.25} />
          </g>
        )}

        {setting === 'cyber_alley' && (
          <g>
            {/* Left & Right Cyberpunk Alley Facades */}
            <polygon points="0,120 460,340 460,1920 0,1920" fill={palette.midgroundFill} stroke={palette.midgroundEdge} strokeWidth={3} />
            <polygon points="1920,120 1460,340 1460,1920 1920,1920" fill={palette.midgroundFill} stroke={palette.midgroundEdge} strokeWidth={3} />
            {/* Glowing Vertical Neon Sign Boxes */}
            <rect x={180} y={420} width={88} height={360} rx={10} fill="none" stroke={palette.rimLight} strokeWidth={6} opacity={0.85} />
            <rect x={1650} y={480} width={88} height={320} rx={10} fill="none" stroke={palette.accentGlow} strokeWidth={6} opacity={0.85} />
            <rect x={310} y={560} width={64} height={220} rx={8} fill={palette.accentGlow} opacity={0.22} />
            <rect x={1520} y={400} width={68} height={240} rx={8} fill={palette.rimLight} opacity={0.22} />
            {/* Wet Street Neon Reflections */}
            <ellipse cx={960} cy={1700} rx={680} ry={90} fill={palette.rimLight} opacity={0.14} />
            <ellipse cx={960} cy={1760} rx={420} ry={45} fill={palette.accentGlow} opacity={0.18} />
          </g>
        )}

        {setting === 'rooftop_rain' && (
          <g>
            {/* Rooftop Parapet Wall + Guardrail + Broadcast Antenna */}
            <line x1={1560} y1={220} x2={1560} y2={1320} stroke={palette.midgroundEdge} strokeWidth={8} opacity={0.6} />
            <circle
              cx={1560}
              cy={220}
              r={10}
              fill="#EF4444"
              opacity={0.4 + 0.6 * Math.abs(Math.sin(frame * 0.12))}
            />
            <rect x={0} y={1360} width={1920} height={560} fill={palette.midgroundFill} opacity={0.88} />
            <line x1={0} y1={1360} x2={1920} y2={1360} stroke={palette.rimLight} strokeWidth={4} opacity={0.55} />
            <line x1={0} y1={1240} x2={1920} y2={1240} stroke={palette.midgroundEdge} strokeWidth={4} opacity={0.45} />
            {[160, 480, 800, 1120, 1440, 1760].map((px) => (
              <line key={px} x1={px} y1={1240} x2={px} y2={1360} stroke={palette.midgroundEdge} strokeWidth={5} opacity={0.5} />
            ))}
          </g>
        )}

        {setting === 'sunset_bridge' && (
          <g>
            {/* Iconic Suspension Bridge Towers & Sweeping Cables */}
            <rect x={280} y={240} width={72} height={1280} fill={palette.midgroundFill} opacity={0.9} />
            <rect x={1568} y={240} width={72} height={1280} fill={palette.midgroundFill} opacity={0.9} />
            <path d="M 0 580 Q 316 280 960 980 Q 1604 280 1920 580" fill="none" stroke={palette.midgroundEdge} strokeWidth={10} opacity={0.7} />
            {Array.from({ length: 16 }).map((_, i) => {
              const cx = 120 + i * 114;
              return (
                <line
                  key={i}
                  x1={cx}
                  y1={640}
                  x2={cx}
                  y2={1420}
                  stroke={palette.keyLight}
                  strokeWidth={2}
                  opacity={0.28}
                />
              );
            })}
            <rect x={0} y={1400} width={1920} height={520} fill={palette.midgroundFill} opacity={0.86} />
          </g>
        )}

        {setting === 'void_interrogation' && (
          <g>
            {/* Minimalist A24 Dark Architectural Pillars & Interrogation Floor Line */}
            <rect x={120} y={0} width={96} height={1920} fill="#020408" opacity={0.85} />
            <rect x={1704} y={0} width={96} height={1920} fill="#020408" opacity={0.85} />
            <line x1={216} y1={0} x2={216} y2={1920} stroke={palette.rimLight} strokeWidth={3} opacity={0.35} />
            <line x1={1704} y1={0} x2={1704} y2={1920} stroke={palette.rimLight} strokeWidth={3} opacity={0.35} />
            <ellipse cx={960} cy={1560} rx={520} ry={65} fill={palette.rimLight} opacity={0.14} />
          </g>
        )}
      </svg>
    </AbsoluteFill>
  );
};

/**
 * PLANE 3 — Foreground Depth-of-Field Atmosphere, Rain, Bokeh & Anamorphic Lens Flare (Parallax 1.65x)
 */
export const CinemaPlane3Foreground: React.FC<PlaneProps> = ({
  setting,
  palette,
  tension,
  width,
  height,
}) => {
  const frame = useCurrentFrame();
  const isRainy = setting === 'rooftop_rain' || setting === 'cyber_alley';

  return (
    <AbsoluteFill style={{ pointerEvents: 'none' }}>
      {/* Anamorphic Horizontal Lens Flare Streak */}
      <div
        style={{
          position: 'absolute',
          top: '31%',
          left: '-10%',
          width: '120%',
          height: 5,
          background: `linear-gradient(90deg, transparent 5%, ${palette.lensFlareColor} 45%, #FFFFFF 50%, ${palette.lensFlareColor} 55%, transparent 95%)`,
          filter: 'blur(3px)',
          opacity: 0.22 + (tension / 10) * 0.25,
        }}
      />

      <svg
        width={width}
        height={height}
        viewBox={`0 0 ${width} ${height}`}
        style={{ position: 'absolute', inset: 0 }}
      >
        {/* Cinema Slanted Rain Streaks */}
        {isRainy &&
          Array.from({ length: 28 }).map((_, i) => {
            const speed = 34 + (i % 5) * 9;
            const rx = ((i * 197 + frame * 11) % (width + 200)) - 100;
            const ry = ((i * 131 + frame * speed) % (height + 260)) - 130;
            const len = 46 + (i % 4) * 18;
            return (
              <line
                key={`rain-${i}`}
                x1={rx}
                y1={ry}
                x2={rx - len * 0.24}
                y2={ry + len}
                stroke={palette.rimLight}
                strokeWidth={i % 3 === 0 ? 2.4 : 1.4}
                opacity={0.22 + (i % 3) * 0.12}
                strokeLinecap="round"
              />
            );
          })}

        {/* Floating Foreground Depth-of-Field Bokeh Motes */}
        {Array.from({ length: 14 }).map((_, i) => {
          const seed = i + 1;
          const x =
            ((seed * 271) % width) +
            Math.sin(frame * 0.03 + seed * 1.4) * (28 + tension * 3);
          const y =
            ((seed * 193 - frame * (0.9 + (i % 3) * 0.5)) % height + height) % height;
          const r = 6 + (i % 5) * 5.5;
          return (
            <circle
              key={`bokeh-${i}`}
              cx={x}
              cy={y}
              r={r}
              fill={i % 2 === 0 ? palette.rimLight : palette.accentGlow}
              opacity={0.14 + (i % 3) * 0.06}
              style={{ filter: 'blur(4px)' }}
            />
          );
        })}
      </svg>
    </AbsoluteFill>
  );
};
