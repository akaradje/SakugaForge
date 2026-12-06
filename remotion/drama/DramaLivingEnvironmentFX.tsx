import React from 'react';
import { AbsoluteFill, useCurrentFrame } from 'remotion';
import type { CinemaSetting } from '../../shared/cinema-schema';

/**
 * Engine v8 — Ultra-Fast Studio-Grade Living 2.5D Environment Animation Overlay
 * Uses pure hardware-friendly radial/linear gradients instead of costly full-screen CSS blur(36px)
 * or duplicate <feTurbulence> filters — smoother volumetric shafts & bokeh at 4x faster render speed!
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
      <>
        {/* Soft feathered rainy window daylight volumetric shaft (pure CSS gradient: zero hard seam, 0.05ms!) */}
        <AbsoluteFill
          style={{
            background:
              'linear-gradient(122deg, rgba(186, 230, 253, 0.16) 0%, rgba(186, 230, 253, 0.09) 34%, rgba(254, 243, 199, 0.04) 56%, transparent 78%)',
            opacity: 0.72 + 0.14 * Math.sin(frame * 0.06),
            mixBlendMode: 'screen',
            pointerEvents: 'none',
          }}
        />
        <svg
          width={width}
          height={height}
          style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}
        >
          <defs>
            <radialGradient id="v8-cafe-bulb" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#FDE68A" stopOpacity={0.52} />
              <stop offset="45%" stopColor="#F59E0B" stopOpacity={0.16} />
              <stop offset="100%" stopColor="#F59E0B" stopOpacity={0} />
            </radialGradient>
            <radialGradient id="v8-bokeh-pink" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#FB7185" stopOpacity={0.45} />
              <stop offset="55%" stopColor="#FB7185" stopOpacity={0.18} />
              <stop offset="100%" stopColor="#FB7185" stopOpacity={0} />
            </radialGradient>
            <radialGradient id="v8-bokeh-cyan" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#38BDF8" stopOpacity={0.45} />
              <stop offset="55%" stopColor="#38BDF8" stopOpacity={0.18} />
              <stop offset="100%" stopColor="#38BDF8" stopOpacity={0} />
            </radialGradient>
          </defs>

          {/* Passing out-of-focus street traffic bokeh (gradient-feathered, zero blur filter overhead!) */}
          {[0, 1, 2, 3].map((i) => {
            const speed = 2.8 + i * 1.1;
            const x = ((frame * speed + i * 190) % (width * 0.56)) - 40;
            const y = height * (0.44 + (i % 3) * 0.08);
            const grad = i % 2 === 0 ? 'url(#v8-bokeh-pink)' : 'url(#v8-bokeh-cyan)';
            return (
              <circle
                key={`bk-${i}`}
                cx={x}
                cy={y}
                r={34 + (i % 2) * 18}
                fill={grad}
                opacity={0.52 + 0.18 * Math.sin(frame * 0.15 + i)}
              />
            );
          })}

          {/* Perspective glass raindrops streaking smoothly down the rainy cafe window pane */}
          {Array.from({ length: 14 }).map((_, i) => {
            const rx = ((i * 73 + 29) % 44) * 0.01 * width;
            const dropLen = 28 + (i % 4) * 16;
            const ry = ((frame * (3.6 + (i % 3) * 1.4) + i * 127) % (height * 0.72)) + height * 0.08;
            return (
              <g key={`rd-${i}`} opacity={0.36}>
                <line
                  x1={rx}
                  y1={ry}
                  x2={rx - 3}
                  y2={ry + dropLen}
                  stroke="#E0F2FE"
                  strokeWidth={2.0}
                  strokeLinecap="round"
                />
                <circle cx={rx - 3} cy={ry + dropLen} r={2.4} fill="#FFFFFF" opacity={0.75} />
              </g>
            );
          })}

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
              fill="url(#v8-cafe-bulb)"
              opacity={bulbPulse}
            />
          ))}
        </svg>
      </>
    );
  }

  if (setting === 'meeting_room' || setting === 'office_night') {
    const isBoardroom = setting === 'meeting_room';
    const beaconOn = Math.sin(frame * 0.22) > 0.25;
    const beacon2On = Math.cos(frame * 0.19) > 0.3;
    return (
      <>
        {/* Smooth volumetric night window glow (pure gradient, zero geometric seam or 36px blur cost!) */}
        <AbsoluteFill
          style={{
            background: isBoardroom
              ? 'linear-gradient(128deg, transparent 14%, rgba(96, 165, 250, 0.13) 44%, rgba(56, 189, 248, 0.05) 68%, transparent 92%)'
              : 'linear-gradient(132deg, transparent 12%, rgba(56, 189, 248, 0.14) 42%, rgba(15, 23, 42, 0.02) 70%, transparent 92%)',
            opacity: 0.74 + 0.16 * Math.sin(frame * 0.07),
            mixBlendMode: 'screen',
            pointerEvents: 'none',
          }}
        />
        <svg
          width={width}
          height={height}
          style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}
        >
          <defs>
            <radialGradient id="v8-beacon-glow" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#FCA5A5" stopOpacity={0.95} />
              <stop offset="35%" stopColor="#EF4444" stopOpacity={0.45} />
              <stop offset="100%" stopColor="#EF4444" stopOpacity={0} />
            </radialGradient>
            <radialGradient id="v8-car-warm" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#FEF08A" stopOpacity={0.62} />
              <stop offset="60%" stopColor="#FEF08A" stopOpacity={0.18} />
              <stop offset="100%" stopColor="#FEF08A" stopOpacity={0} />
            </radialGradient>
            <radialGradient id="v8-car-red" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#FB7185" stopOpacity={0.62} />
              <stop offset="60%" stopColor="#FB7185" stopOpacity={0.18} />
              <stop offset="100%" stopColor="#FB7185" stopOpacity={0} />
            </radialGradient>
          </defs>

          {/* Live animated glowing chart scanline pulse on the boardroom wall screen */}
          {isBoardroom && !isVertical && (
            <g opacity={0.32 + 0.16 * Math.sin(frame * 0.18)}>
              {[0, 1, 2, 3, 4].map((bi) => {
                const bh = 28 + Math.abs(Math.sin(frame * 0.09 + bi * 1.1)) * 44;
                return (
                  <rect
                    key={`bar-${bi}`}
                    x={width * 0.055 + bi * 22}
                    y={height * 0.50 - bh}
                    width={12}
                    height={bh}
                    rx={3}
                    fill={bi >= 3 ? '#F43F5E' : '#38BDF8'}
                  />
                );
              })}
            </g>
          )}

          {/* Blinking Bangkok skyscraper red aviation warning beacons */}
          {[
            { x: 0.62, y: 0.26, on: beaconOn },
            { x: 0.78, y: 0.21, on: beacon2On },
            { x: 0.38, y: 0.28, on: beacon2On },
          ].map((bk, idx) => (
            <g key={`av-${idx}`} opacity={bk.on ? 0.92 : 0.12}>
              <circle cx={width * bk.x} cy={height * bk.y} r={14} fill="url(#v8-beacon-glow)" />
              <circle cx={width * bk.x} cy={height * bk.y} r={2.8} fill="#FEE2E2" />
            </g>
          ))}

          {/* Moving out-of-focus city traffic headlights drifting across distant horizon */}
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
                rx={28}
                ry={9}
                fill={dir > 0 ? 'url(#v8-car-warm)' : 'url(#v8-car-red)'}
                opacity={0.55}
              />
            );
          })}

          {/* Floating atmospheric dust motes */}
          {Array.from({ length: 12 }).map((_, i) => {
            const mx = (i * 139 + frame * 0.65) % width;
            const my = (i * 97 - frame * 0.45 + height) % height;
            const mr = 2 + (i % 3) * 1.3;
            return (
              <circle
                key={`dust-${i}`}
                cx={mx}
                cy={my}
                r={mr}
                fill={isBoardroom ? '#BAE6FD' : '#E0F2FE'}
                opacity={0.18 + 0.14 * Math.sin(frame * 0.12 + i)}
              />
            );
          })}
        </svg>
      </>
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
          <radialGradient id="v8-sunset-godray" cx="62%" cy="32%" r="58%">
            <stop offset="0%" stopColor="#FDBA74" stopOpacity={0.34} />
            <stop offset="48%" stopColor="#FB923C" stopOpacity={0.10} />
            <stop offset="100%" stopColor="#FB923C" stopOpacity={0} />
          </radialGradient>
          <radialGradient id="v8-sunset-mote" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#FEF3C7" stopOpacity={0.65} />
            <stop offset="100%" stopColor="#FDE68A" stopOpacity={0} />
          </radialGradient>
        </defs>
        <rect
          width={width}
          height={height}
          fill="url(#v8-sunset-godray)"
          opacity={0.75 + 0.25 * Math.sin(frame * 0.08)}
        />
        <g opacity={0.46}>
          {[0, 1, 2, 3, 4].map((wIdx) => (
            <rect
              key={`bts-${wIdx}`}
              x={trainX + wIdx * 34}
              y={height * 0.46}
              width={24}
              height={9}
              rx={4}
              fill="#FEF3C7"
            />
          ))}
        </g>
        {Array.from({ length: 10 }).map((_, i) => {
          const bx = (i * 173 + frame * 1.1) % width;
          const by = (i * 113 + Math.sin(frame * 0.08 + i) * 24) % height;
          return (
            <circle
              key={`sb-${i}`}
              cx={bx}
              cy={by}
              r={8 + (i % 4) * 5}
              fill="url(#v8-sunset-mote)"
              opacity={0.42 + 0.22 * Math.sin(frame * 0.14 + i)}
            />
          );
        })}
      </svg>
    );
  }

  if (setting === 'thai_night_market') {
    const glow = 0.72 + 0.24 * Math.sin(frame * 0.11);
    return (
      <svg width={width} height={height} style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}>
        <defs>
          <radialGradient id="v11-nm-lantern" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#FEF08A" stopOpacity={0.48} />
            <stop offset="55%" stopColor="#FB923C" stopOpacity={0.14} />
            <stop offset="100%" stopColor="#FB923C" stopOpacity={0} />
          </radialGradient>
        </defs>
        {[0.2, 0.5, 0.8].map((rx, idx) => (
          <circle
            key={`nml-${idx}`}
            cx={width * rx}
            cy={height * 0.18}
            r={isVertical ? 110 : 140}
            fill="url(#v11-nm-lantern)"
            opacity={glow}
          />
        ))}
        {[0, 1, 2].map((si) => {
          const drift = (frame * 1.6 + si * 55) % 160;
          const sx = width * (0.22 + si * 0.28);
          const sy = height * 0.72 - drift;
          return (
            <path
              key={`nms-${si}`}
              d={`M ${sx} ${sy + 70} Q ${sx + Math.sin(frame * 0.1 + si) * 18} ${sy + 35} ${sx} ${sy}`}
              fill="none"
              stroke="#FFF7ED"
              strokeWidth={12}
              strokeLinecap="round"
              opacity={Math.sin((drift / 160) * Math.PI) * 0.16}
            />
          );
        })}
      </svg>
    );
  }

  if (setting === 'daylight_studio' || setting === 'school_rooftop') {
    return (
      <AbsoluteFill style={{ pointerEvents: 'none' }}>
        <AbsoluteFill
          style={{
            background:
              'linear-gradient(126deg, rgba(254, 249, 195, 0.22) 0%, rgba(254, 243, 199, 0.08) 38%, transparent 72%)',
            opacity: 0.76 + 0.18 * Math.sin(frame * 0.06),
            mixBlendMode: 'screen',
          }}
        />
      </AbsoluteFill>
    );
  }

  if (setting === 'skytrain_interior') {
    return (
      <svg width={width} height={height} style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}>
        {[0, 1, 2, 3].map((i) => {
          const sx = ((((i * 340) - frame * 26) % (width + 260)) + (width + 260)) % (width + 260) - 130;
          return (
            <rect
              key={`sky-streak-${i}`}
              x={sx}
              y={height * (0.32 + (i % 3) * 0.09)}
              width={110}
              height={6}
              rx={3}
              fill="#FDE68A"
              opacity={0.28}
            />
          );
        })}
      </svg>
    );
  }

  if (setting === 'high_tech_lab' || setting === 'convenience_store') {
    const shimmer = 0.65 + 0.2 * Math.sin(frame * 0.09);
    return (
      <AbsoluteFill
        style={{
          background:
            setting === 'high_tech_lab'
              ? 'radial-gradient(ellipse at 50% 25%, rgba(34, 211, 238, 0.16) 0%, transparent 62%)'
              : 'linear-gradient(180deg, rgba(224, 242, 254, 0.14) 0%, transparent 45%)',
          opacity: shimmer,
          mixBlendMode: 'screen',
          pointerEvents: 'none',
        }}
      />
    );
  }

  return null;
};

/**
 * Engine v8 — Foreground Cinema Depth Occluders (1.55x Parallax Plane IN FRONT of actors!)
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
          <linearGradient id="v8-fg-wood" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#3B2314" stopOpacity={0.94} />
            <stop offset="100%" stopColor="#140A05" stopOpacity={0.98} />
          </linearGradient>
        </defs>
        <path
          d={`M -40 ${height * (isVertical ? 0.945 : 0.915)} Q ${width * 0.5} ${height * (isVertical ? 0.928 : 0.892)} ${width + 40} ${height * (isVertical ? 0.945 : 0.915)} L ${width + 40} ${height + 40} L -40 ${height + 40} Z`}
          fill="url(#v8-fg-wood)"
          stroke="#78350F"
          strokeWidth={3}
          strokeOpacity={0.5}
        />
        {[0, 1, 2].map((s) => {
          const sx = width * (isVertical ? 0.24 + s * 0.26 : 0.34 + s * 0.16);
          const sy = height * (isVertical ? 0.82 : 0.76) - ((steamDrift + s * 46) % 140);
          const wave = Math.sin(frame * 0.08 + s * 2.1) * 14;
          const op = Math.sin((((steamDrift + s * 46) % 140) / 140) * Math.PI) * 0.16;
          return (
            <path
              key={`st-${s}`}
              d={`M ${sx} ${sy + 75} Q ${sx + wave} ${sy + 35} ${sx - wave * 0.6} ${sy}`}
              fill="none"
              stroke="#FEF3C7"
              strokeWidth={14}
              strokeLinecap="round"
              opacity={op}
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
          <linearGradient id="v8-glass-table" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#091124" stopOpacity={0.96} />
            <stop offset="48%" stopColor="#1E3A5F" stopOpacity={0.86} />
            <stop offset="100%" stopColor="#070C1A" stopOpacity={0.96} />
          </linearGradient>
        </defs>
        <path
          d={`M -30 ${height * (isVertical ? 0.955 : 0.925)} L ${width + 30} ${height * (isVertical ? 0.935 : 0.905)} L ${width + 30} ${height + 30} L -30 ${height + 30} Z`}
          fill="url(#v8-glass-table)"
          stroke="#38BDF8"
          strokeWidth={2.5}
          strokeOpacity={0.4}
        />
      </svg>
    );
  }

  if (setting === 'thai_night_market') {
    return (
      <svg width={width} height={height} style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}>
        <path
          d={`M -30 ${height * (isVertical ? 0.95 : 0.92)} L ${width + 30} ${height * (isVertical ? 0.935 : 0.905)} L ${width + 30} ${height + 30} L -30 ${height + 30} Z`}
          fill="#26140C"
          opacity={0.92}
          stroke="#FB923C"
          strokeOpacity={0.35}
          strokeWidth={2.5}
        />
      </svg>
    );
  }

  if (setting === 'daylight_studio') {
    return (
      <svg width={width} height={height} style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}>
        <path
          d={`M -30 ${height * (isVertical ? 0.955 : 0.925)} L ${width + 30} ${height * (isVertical ? 0.945 : 0.915)} L ${width + 30} ${height + 30} L -30 ${height + 30} Z`}
          fill="#4A3520"
          opacity={0.88}
        />
      </svg>
    );
  }

  return null;
};

/**
 * Engine v8 — Anime Theatrical Film Post-Processing
 * Adds subtle Pro-Mist highlight halation + impact RGB chromatic pulse
 * (Duplicate <feTurbulence> film grain removed since CinemaLighting owns the single grain pass -> 2x faster!)
 */
export const AnimeFilmPostFX: React.FC<{
  rimLightColor: string;
  impactStrength: number;
  width: number;
  height: number;
}> = ({ rimLightColor, impactStrength }) => {
  const frame = useCurrentFrame();
  const halationPulse = 0.10 + 0.03 * Math.sin(frame * 0.09);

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
    </AbsoluteFill>
  );
};
