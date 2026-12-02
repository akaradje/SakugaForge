import React from 'react';
import { AbsoluteFill, useCurrentFrame } from 'remotion';
import type { CinemaSetting } from '../../shared/cinema-schema';

/**
 * Engine v7 — Living 2.5D Environment Animation Overlay
 * Brings static Makoto Shinkai painted sets to life behind the characters:
 * - cafe_rain: glass rain trails, passing exterior traffic bokeh, warm Edison bulb halation, sunlit mist
 * - office_night: Bangkok tower blinking aviation beacons, window glass rain, fluorescent subtle hum
 * - meeting_room: live animated KPI boardroom bar-chart pulse, skyline beacons, neon window shafts
 * - bangkok_street: golden sunset god-rays, gliding elevated BTS skytrain lights, floating sunset motes
 */
export const LivingSetMidgroundFX: React.FC<{
  setting: CinemaSetting;
  width: number;
  height: number;
}> = ({ setting, width, height }) => {
  const frame = useCurrentFrame();
  const isVertical = height > width;

  if (setting === 'cafe_rain') {
    const bulbPulse = 0.78 + 0.22 * Math.sin(frame * 0.11);
    return (
      <svg
        width={width}
        height={height}
        style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}
      >
        <defs>
          <radialGradient id="v7-cafe-bulb" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#FDE68A" stopOpacity={0.55} />
            <stop offset="45%" stopColor="#F59E0B" stopOpacity={0.18} />
            <stop offset="100%" stopColor="#F59E0B" stopOpacity={0} />
          </radialGradient>
          <linearGradient id="v7-cafe-shaft" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#BAE6FD" stopOpacity={0.18} />
            <stop offset="100%" stopColor="#BAE6FD" stopOpacity={0} />
          </linearGradient>
        </defs>

        {/* Passing out-of-focus street traffic bokeh outside left rainy cafe windows */}
        {[0, 1, 2, 3].map((i) => {
          const speed = 2.8 + i * 1.1;
          const x = ((frame * speed + i * 190) % (width * 0.56)) - 40;
          const y = height * (0.44 + (i % 3) * 0.08);
          const col = i % 2 === 0 ? '#FB7185' : '#38BDF8';
          return (
            <circle
              key={`bk-${i}`}
              cx={x}
              cy={y}
              r={18 + (i % 2) * 12}
              fill={col}
              opacity={0.22 + 0.1 * Math.sin(frame * 0.15 + i)}
              style={{ filter: 'blur(12px)' }}
            />
          );
        })}

        {/* Perspective glass raindrops streaking slowly down the rainy cafe window pane */}
        {Array.from({ length: 16 }).map((_, i) => {
          const rx = ((i * 73 + 29) % 44) * 0.01 * width;
          const dropLen = 28 + (i % 4) * 16;
          const ry = ((frame * (3.6 + (i % 3) * 1.4) + i * 127) % (height * 0.72)) + height * 0.08;
          return (
            <g key={`rd-${i}`} opacity={0.38}>
              <line
                x1={rx}
                y1={ry}
                x2={rx - 3}
                y2={ry + dropLen}
                stroke="#E0F2FE"
                strokeWidth={2.2}
                strokeLinecap="round"
              />
              <circle cx={rx - 3} cy={ry + dropLen} r={2.6} fill="#FFFFFF" opacity={0.75} />
            </g>
          );
        })}

        {/* Soft rainy window daylight volumetric shaft */}
        <polygon
          points={`0,${height * 0.12} ${width * 0.45},${height * 0.08} ${width * 0.72},${height * 0.92} 0,${height * 0.88}`}
          fill="url(#v7-cafe-shaft)"
          opacity={0.52 + 0.12 * Math.sin(frame * 0.06)}
        />

        {/* Warm Edison cafe pendant bulb breathing halos */}
        {[
          { x: isVertical ? 0.34 : 0.46, y: 0.27, r: 120 },
          { x: isVertical ? 0.74 : 0.72, y: 0.25, r: 105 },
        ].map((b, idx) => (
          <circle
            key={`bulb-${idx}`}
            cx={width * b.x}
            cy={height * b.y}
            r={b.r}
            fill="url(#v7-cafe-bulb)"
            opacity={bulbPulse}
          />
        ))}
      </svg>
    );
  }

  if (setting === 'meeting_room' || setting === 'office_night') {
    const isBoardroom = setting === 'meeting_room';
    const beaconOn = Math.sin(frame * 0.22) > 0.25;
    const beacon2On = Math.cos(frame * 0.19) > 0.3;
    return (
      <svg
        width={width}
        height={height}
        style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}
      >
        <defs>
          <linearGradient id="v7-city-beam" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor={isBoardroom ? '#60A5FA' : '#38BDF8'} stopOpacity={0.18} />
            <stop offset="100%" stopColor="#0F172A" stopOpacity={0} />
          </linearGradient>
        </defs>

        {/* Live animated glowing chart scanline pulse on the boardroom wall screen! */}
        {isBoardroom && !isVertical && (
          <g opacity={0.35 + 0.18 * Math.sin(frame * 0.18)}>
            {[0, 1, 2, 3, 4].map((bi) => {
              const bh = 28 + Math.abs(Math.sin(frame * 0.09 + bi * 1.1)) * 44;
              return (
                <rect
                  key={`bar-${bi}`}
                  x={width * 0.055 + bi * 22}
                  y={height * 0.50 - bh}
                  width={12}
                  height={bh}
                  rx={2}
                  fill={bi >= 3 ? '#F43F5E' : '#38BDF8'}
                  style={{ filter: 'blur(2px)' }}
                />
              );
            })}
          </g>
        )}

        {/* Blinking Bangkok skyscraper red aviation warning beacons outside panoramic windows */}
        {[
          { x: 0.62, y: 0.26, on: beaconOn },
          { x: 0.78, y: 0.21, on: beacon2On },
          { x: 0.38, y: 0.28, on: beacon2On },
        ].map((bk, idx) => (
          <g key={`av-${idx}`} opacity={bk.on ? 0.92 : 0.12}>
            <circle cx={width * bk.x} cy={height * bk.y} r={10} fill="#EF4444" opacity={0.35} style={{ filter: 'blur(4px)' }} />
            <circle cx={width * bk.x} cy={height * bk.y} r={3} fill="#FCA5A5" />
          </g>
        ))}

        {/* Moving out-of-focus city traffic headlights drifting across the distant horizon */}
        {[0, 1, 2, 3, 4].map((ci) => {
          const dir = ci % 2 === 0 ? 1 : -1;
          const span = width * 0.7;
          const x =
            dir > 0
              ? ((frame * (2.2 + ci * 0.6) + ci * 180) % span) + width * 0.15
              : width * 0.85 - ((frame * (2.0 + ci * 0.5) + ci * 140) % span);
          const y = height * (0.56 + (ci % 3) * 0.045);
          return (
            <ellipse
              key={`car-${ci}`}
              cx={x}
              cy={y}
              rx={18}
              ry={5}
              fill={dir > 0 ? '#FEF08A' : '#FB7185'}
              opacity={0.32}
              style={{ filter: 'blur(5px)' }}
            />
          );
        })}

        {/* Floating atmospheric light shafts & dust motes */}
        <polygon
          points={`${width * 0.35},0 ${width * 0.88},0 ${width * 0.55},${height} ${width * 0.08},${height}`}
          fill="url(#v7-city-beam)"
          opacity={0.48 + 0.14 * Math.sin(frame * 0.07)}
        />
        {Array.from({ length: 14 }).map((_, i) => {
          const mx = ((i * 139 + frame * 0.65) % width);
          const my = ((i * 97 - frame * 0.45 + height) % height);
          const mr = 2 + (i % 3) * 1.4;
          return (
            <circle
              key={`dust-${i}`}
              cx={mx}
              cy={my}
              r={mr}
              fill={isBoardroom ? '#BAE6FD' : '#E0F2FE'}
              opacity={0.18 + 0.15 * Math.sin(frame * 0.12 + i)}
            />
          );
        })}
      </svg>
    );
  }

  if (setting === 'bangkok_street') {
    const trainX = ((frame * 12) % (width + 460)) - 230;
    return (
      <svg
        width={width}
        height={height}
        style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}
      >
        <defs>
          <radialGradient id="v7-sunset-godray" cx="62%" cy="32%" r="58%">
            <stop offset="0%" stopColor="#FDBA74" stopOpacity={0.34} />
            <stop offset="48%" stopColor="#FB923C" stopOpacity={0.10} />
            <stop offset="100%" stopColor="#FB923C" stopOpacity={0} />
          </radialGradient>
        </defs>
        <rect width={width} height={height} fill="url(#v7-sunset-godray)" opacity={0.75 + 0.25 * Math.sin(frame * 0.08)} />
        {/* Passing elevated BTS skytrain window streak along the Bangkok viaduct */}
        <g opacity={0.48} style={{ filter: 'blur(3px)' }}>
          {[0, 1, 2, 3, 4].map((wIdx) => (
            <rect
              key={`bts-${wIdx}`}
              x={trainX + wIdx * 34}
              y={height * 0.46}
              width={24}
              height={9}
              rx={3}
              fill="#FEF3C7"
            />
          ))}
        </g>
        {/* Warm golden sunset floating bokeh */}
        {Array.from({ length: 12 }).map((_, i) => {
          const bx = (i * 173 + frame * 1.1) % width;
          const by = (i * 113 + Math.sin(frame * 0.08 + i) * 24) % height;
          return (
            <circle
              key={`sb-${i}`}
              cx={bx}
              cy={by}
              r={4 + (i % 4) * 3}
              fill="#FDE68A"
              opacity={0.22 + 0.14 * Math.sin(frame * 0.14 + i)}
              style={{ filter: 'blur(2px)' }}
            />
          );
        })}
      </svg>
    );
  }

  return null;
};

/**
 * Engine v7 — Foreground Cinema Depth Occluders (1.55x Parallax Plane IN FRONT of actors!)
 * Grounds characters INSIDE the 3D scene instead of looking pasted onto a background wallpaper:
 * - cafe_rain: blurred foreground wooden cafe table lip + curling hot coffee steam wisps
 * - meeting_room: sleek dark reflective glass conference table lip at the bottom frame edge
 * - bangkok_street: soft golden lens bokeh flare circles drifting in foreground
 */
export const LivingSetForegroundOccluders: React.FC<{
  setting: CinemaSetting;
  width: number;
  height: number;
  disabled?: boolean;
}> = ({ setting, width, height, disabled }) => {
  const frame = useCurrentFrame();
  if (disabled) return null;
  const isVertical = height > width;

  if (setting === 'cafe_rain') {
    const steamDrift = (frame * 1.4) % 140;
    return (
      <svg
        width={width}
        height={height}
        style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}
      >
        <defs>
          <linearGradient id="v7-fg-wood" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#3B2314" stopOpacity={0.95} />
            <stop offset="100%" stopColor="#140A05" stopOpacity={0.98} />
          </linearGradient>
        </defs>
        {/* Subtle out-of-focus foreground cafe wooden table rim anchoring actors inside the cafe! */}
        <path
          d={`M -40 ${height * (isVertical ? 0.945 : 0.915)} Q ${width * 0.5} ${height * (isVertical ? 0.928 : 0.892)} ${width + 40} ${height * (isVertical ? 0.945 : 0.915)} L ${width + 40} ${height + 40} L -40 ${height + 40} Z`}
          fill="url(#v7-fg-wood)"
          stroke="#78350F"
          strokeWidth={3}
          strokeOpacity={0.55}
          style={{ filter: 'blur(2.5px)' }}
        />
        {/* Rising translucent curling hot coffee steam wisps floating softly across foreground! */}
        {[0, 1, 2].map((s) => {
          const sx = width * (isVertical ? 0.24 + s * 0.26 : 0.34 + s * 0.16);
          const sy = height * (isVertical ? 0.82 : 0.76) - ((steamDrift + s * 46) % 140);
          const wave = Math.sin(frame * 0.08 + s * 2.1) * 14;
          const op = Math.sin((((steamDrift + s * 46) % 140) / 140) * Math.PI) * 0.24;
          return (
            <path
              key={`st-${s}`}
              d={`M ${sx} ${sy + 75} Q ${sx + wave} ${sy + 35} ${sx - wave * 0.6} ${sy}`}
              fill="none"
              stroke="#FEF3C7"
              strokeWidth={10}
              strokeLinecap="round"
              opacity={op}
              style={{ filter: 'blur(7px)' }}
            />
          );
        })}
      </svg>
    );
  }

  if (setting === 'meeting_room') {
    return (
      <svg
        width={width}
        height={height}
        style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}
      >
        <defs>
          <linearGradient id="v7-glass-table" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#091124" stopOpacity={0.96} />
            <stop offset="48%" stopColor="#1E3A5F" stopOpacity={0.86} />
            <stop offset="100%" stopColor="#070C1A" stopOpacity={0.96} />
          </linearGradient>
        </defs>
        {/* Sleek dark glass conference table lip with cool specular reflection */}
        <path
          d={`M -30 ${height * (isVertical ? 0.955 : 0.925)} L ${width + 30} ${height * (isVertical ? 0.935 : 0.905)} L ${width + 30} ${height + 30} L -30 ${height + 30} Z`}
          fill="url(#v7-glass-table)"
          stroke="#38BDF8"
          strokeWidth={2.5}
          strokeOpacity={0.42}
          style={{ filter: 'blur(1.8px)' }}
        />
      </svg>
    );
  }

  return null;
};

/**
 * Engine v7 — Anime Theatrical Film Post-Processing
 * Adds subtle CoMix Wave / Ufotable Pro-Mist highlight halation + micro chromatic impact pulse!
 */
export const AnimeFilmPostFX: React.FC<{
  rimLightColor: string;
  impactStrength: number; // 0..1 on punch/flash frames
  width: number;
  height: number;
}> = ({ rimLightColor, impactStrength, width, height }) => {
  const frame = useCurrentFrame();
  // Soft Pro-Mist film halation glaze in upper highlight zone
  const halationPulse = 0.11 + 0.03 * Math.sin(frame * 0.09);

  return (
    <AbsoluteFill style={{ pointerEvents: 'none' }}>
      {/* Soft Optical Pro-Mist Halation Bloom */}
      <AbsoluteFill
        style={{
          background: `radial-gradient(ellipse at 50% 18%, ${rimLightColor}24 0%, transparent 58%)`,
          mixBlendMode: 'screen',
          opacity: halationPulse,
        }}
      />

      {/* Anamorphic Impact Chromatic Aberration Edge Pulse (strictly during sakuga impacts!) */}
      {impactStrength > 0.08 && (
        <AbsoluteFill
          style={{
            boxShadow: `inset ${(impactStrength * 14).toFixed(1)}px 0 ${(impactStrength * 26).toFixed(1)}px rgba(239, 68, 68, ${(impactStrength * 0.48).toFixed(2)}), inset ${(-impactStrength * 14).toFixed(1)}px 0 ${(impactStrength * 26).toFixed(1)}px rgba(56, 189, 248, ${(impactStrength * 0.48).toFixed(2)})`,
          }}
        />
      )}

      {/* Subtle Deterministic 35mm Anime Film Texture Overlay (ultra-fine, zero muddiness) */}
      <svg width={width} height={height} style={{ position: 'absolute', inset: 0, opacity: 0.04 }}>
        <filter id={`v7-grain-${Math.floor(frame / 2) % 4}`}>
          <feTurbulence
            type="fractalNoise"
            baseFrequency="0.82"
            numOctaves={1}
            seed={Math.floor(frame / 2) % 8}
          />
          <feColorMatrix type="saturate" values="0" />
        </filter>
        <rect width={width} height={height} filter={`url(#v7-grain-${Math.floor(frame / 2) % 4})`} />
      </svg>
    </AbsoluteFill>
  );
};
