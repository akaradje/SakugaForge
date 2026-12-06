import React from 'react';
import { AbsoluteFill, useCurrentFrame } from 'remotion';
import type {
  CinemaSetting,
  DramaTimeOfDay,
  DramaWeather,
} from '../../shared/cinema-schema';
import type { ColorGradePalette } from '../cinema/CinemaLighting';
import {
  CinemaPlane0Sky,
  CinemaPlane1Midground,
  CinemaPlane3Foreground,
} from '../cinema/CinemaWorldPlanes';

export interface DramaSetPlaneProps {
  setting: CinemaSetting;
  timeOfDay: DramaTimeOfDay;
  weather: DramaWeather;
  palette: ColorGradePalette;
  tension: number;
  width: number;
  height: number;
}

const V4_SETTINGS = new Set<CinemaSetting>([
  'office_night',
  'cafe_rain',
  'condo_bedroom',
  'bangkok_street',
  'meeting_room',
  'corridor_door',
  // v11.0 Expanded Immersive Thai & Modern Anime Living Sets
  'thai_night_market',
  'daylight_studio',
  'skytrain_interior',
  'convenience_store',
  'school_rooftop',
  'high_tech_lab',
]);

export function isV4LivingSetting(setting: CinemaSetting): boolean {
  return V4_SETTINGS.has(setting);
}

function getSkyStops(timeOfDay: DramaTimeOfDay, palette: ColorGradePalette): [string, string, string] {
  if (timeOfDay === 'day') return ['#1D4ED8', '#60A5FA', '#DBEAFE'];
  if (timeOfDay === 'sunset') return ['#1E1B4B', '#9D174D', '#FB923C'];
  if (timeOfDay === 'late_night') return ['#020617', '#091124', '#16253D'];
  return [palette.skyTop, palette.skyMid, palette.skyBottom];
}

/**
 * PLANE 0 — Deep Exterior World & Sky (Parallax 0.18x)
 * Renders rich anime-style Bangkok skylines, animated clouds, rain-streaked glass exteriors,
 * passing city traffic lights, and light shafts.
 */
export const DramaPlane0Backdrop: React.FC<DramaSetPlaneProps> = (props) => {
  const { setting, timeOfDay, palette, tension } = props;
  const frame = useCurrentFrame();

  if (!isV4LivingSetting(setting)) {
    return (
      <CinemaPlane0Sky
        setting={setting}
        palette={palette}
        tension={tension}
        width={props.width}
        height={props.height}
      />
    );
  }

  const [skyTop, skyMid, skyBottom] = getSkyStops(timeOfDay, palette);
  const pulse = 0.78 + 0.22 * Math.sin(frame * 0.05);

  return (
    <AbsoluteFill
      style={{
        background: `linear-gradient(180deg, ${skyTop} 0%, ${skyMid} 56%, ${skyBottom} 100%)`,
      }}
    >
      <svg
        viewBox="0 0 1920 1920"
        preserveAspectRatio="xMidYMid slice"
        style={{ width: '100%', height: '100%' }}
      >
        <defs>
          <radialGradient id="drama-city-glow" cx="50%" cy="62%" r="55%">
            <stop offset="0%" stopColor={palette.keyLight} stopOpacity={0.34 * pulse} />
            <stop offset="55%" stopColor={palette.accentGlow} stopOpacity={0.14} />
            <stop offset="100%" stopColor={skyTop} stopOpacity={0} />
          </radialGradient>
          <linearGradient id="drama-moonbeam" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#E0F2FE" stopOpacity={0.18} />
            <stop offset="100%" stopColor="#38BDF8" stopOpacity={0} />
          </linearGradient>
        </defs>

        {/* Atmospheric city/sunset glow */}
        <rect x={0} y={0} width={1920} height={1920} fill="url(#drama-city-glow)" />

        {/* Distant Bangkok megacity towers (visible through office/condo/street windows) */}
        {(setting === 'office_night' ||
          setting === 'condo_bedroom' ||
          setting === 'bangkok_street' ||
          setting === 'cafe_rain') && (
          <g>
            {/* Drifting night/sunset clouds */}
            {[
              { x: 260, y: 310, rx: 340, ry: 48, sp: 0.7 },
              { x: 1220, y: 240, rx: 420, ry: 56, sp: 0.5 },
              { x: 860, y: 420, rx: 380, ry: 44, sp: 0.9 },
            ].map((c, idx) => (
              <ellipse
                key={idx}
                cx={((c.x + frame * c.sp) % 2300) - 200}
                cy={c.y}
                rx={c.rx}
                ry={c.ry}
                fill={timeOfDay === 'sunset' ? '#FDBA74' : '#94A3B8'}
                opacity={timeOfDay === 'sunset' ? 0.24 : 0.1}
              />
            ))}

            {/* Layered Bangkok skyline silhouettes with twinkling office windows */}
            {[
              { x: 30, y: 560, w: 170, h: 1100, cols: 4 },
              { x: 225, y: 420, w: 155, h: 1240, cols: 4 },
              { x: 400, y: 610, w: 195, h: 1050, cols: 5 },
              { x: 620, y: 360, w: 180, h: 1300, cols: 4 }, // Iconic pixelated Mahanakhon-inspired tower
              { x: 830, y: 510, w: 210, h: 1150, cols: 5 },
              { x: 1070, y: 440, w: 175, h: 1220, cols: 4 },
              { x: 1275, y: 580, w: 200, h: 1080, cols: 5 },
              { x: 1505, y: 390, w: 170, h: 1270, cols: 4 },
              { x: 1705, y: 530, w: 195, h: 1130, cols: 4 },
            ].map((b, bIdx) => (
              <g key={bIdx}>
                <rect
                  x={b.x}
                  y={b.y}
                  width={b.w}
                  height={b.h}
                  fill="#0A1424"
                  opacity={0.86}
                />
                {/* Illuminated skyscraper windows */}
                {Array.from({ length: 12 }).map((_, r) =>
                  Array.from({ length: b.cols }).map((__, c) => {
                    const lit = (bIdx * 13 + r * 7 + c * 5) % 5 !== 0;
                    if (!lit) return null;
                    const warm = (bIdx + r + c) % 3 === 0;
                    return (
                      <rect
                        key={`${r}-${c}`}
                        x={b.x + 16 + c * ((b.w - 32) / b.cols)}
                        y={b.y + 32 + r * 48}
                        width={18}
                        height={10}
                        rx={2}
                        fill={warm ? '#FDE68A' : '#7DD3FC'}
                        opacity={0.22 + ((bIdx + r) % 4) * 0.14}
                      />
                    );
                  })
                )}
                {/* Red aviation beacon on tallest towers */}
                {b.y < 450 && (
                  <>
                    <line
                      x1={b.x + b.w / 2}
                      y1={b.y - 64}
                      x2={b.x + b.w / 2}
                      y2={b.y}
                      stroke="#475569"
                      strokeWidth={4}
                    />
                    <circle
                      cx={b.x + b.w / 2}
                      cy={b.y - 64}
                      r={6}
                      fill="#EF4444"
                      opacity={0.35 + 0.65 * Math.abs(Math.sin(frame * 0.12 + bIdx))}
                    />
                  </>
                )}
              </g>
            ))}

            {/* Animated distant car light bokeh streaks (Bangkok traffic far below) */}
            {Array.from({ length: 8 }).map((_, idx) => {
              const dir = idx % 2 === 0 ? 1 : -1;
              const bx = (((idx * 290 + frame * (10 + (idx % 3) * 4) * dir) % 2100) + 2100) % 2100 - 90;
              const by = 1140 + (idx % 4) * 42;
              return (
                <ellipse
                  key={`traffic-${idx}`}
                  cx={bx}
                  cy={by}
                  rx={38 + (idx % 3) * 14}
                  ry={5}
                  fill={dir > 0 ? '#FEF08A' : '#F43F5E'}
                  opacity={0.38}
                />
              );
            })}
          </g>
        )}

        {/* Corridor door light explosion backdrop */}
        {setting === 'corridor_door' && (
          <g>
            <rect x={0} y={0} width={1920} height={1920} fill="#050814" />
            <radialGradient id="door-spill" cx="50%" cy="48%" r="48%">
              <stop offset="0%" stopColor="#FEF3C7" stopOpacity={0.95} />
              <stop offset="42%" stopColor="#F59E0B" stopOpacity={0.42} />
              <stop offset="100%" stopColor="#050814" stopOpacity={0} />
            </radialGradient>
            <circle cx={960} cy={920} r={620} fill="url(#door-spill)" />
          </g>
        )}

        {/* Meeting room bright blurred corporate glass backdrop */}
        {setting === 'meeting_room' && (
          <g>
            <rect x={0} y={0} width={1920} height={1920} fill="#0F1C2E" />
            <polygon points="0,0 780,0 1120,1920 260,1920" fill="url(#drama-moonbeam)" />
          </g>
        )}

        {/* v11.0 Thai Night Market warm tungsten night sky */}
        {setting === 'thai_night_market' && (
          <g>
            <rect x={0} y={0} width={1920} height={1920} fill="#140C18" />
            <radialGradient id="market-warm-glow" cx="50%" cy="56%" r="58%">
              <stop offset="0%" stopColor="#FB923C" stopOpacity={0.44 * pulse} />
              <stop offset="52%" stopColor="#EA580C" stopOpacity={0.18} />
              <stop offset="100%" stopColor="#140C18" stopOpacity={0} />
            </radialGradient>
            <rect x={0} y={0} width={1920} height={1920} fill="url(#market-warm-glow)" />
          </g>
        )}

        {/* v11.0 Daylight Studio sunlit morning sky + drifting clouds */}
        {setting === 'daylight_studio' && (
          <g>
            <linearGradient id="studio-day-sky" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#38BDF8" />
              <stop offset="58%" stopColor="#BAE6FD" />
              <stop offset="100%" stopColor="#FEF3C7" />
            </linearGradient>
            <rect x={0} y={0} width={1920} height={1920} fill="url(#studio-day-sky)" />
            {[
              { x: 320, y: 340, rx: 320, ry: 58, sp: 0.6 },
              { x: 1180, y: 260, rx: 380, ry: 66, sp: 0.45 },
              { x: 1580, y: 460, rx: 280, ry: 48, sp: 0.8 },
            ].map((c, idx) => (
              <ellipse
                key={`ds-c-${idx}`}
                cx={((c.x + frame * c.sp) % 2300) - 200}
                cy={c.y}
                rx={c.rx}
                ry={c.ry}
                fill="#FFFFFF"
                opacity={0.72}
              />
            ))}
          </g>
        )}

        {/* v11.0 BTS Skytrain Interior rushing Bangkok skyline parallax outside windows */}
        {setting === 'skytrain_interior' && (
          <g>
            <linearGradient id="bts-sky-grad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#1E1B4B" />
              <stop offset="48%" stopColor="#9D174D" />
              <stop offset="100%" stopColor="#FB923C" />
            </linearGradient>
            <rect x={0} y={0} width={1920} height={1920} fill="url(#bts-sky-grad)" />
            {Array.from({ length: 12 }).map((_, bi) => {
              const bx = ((((bi * 260) - frame * 22) % 3120) + 3120) % 3120 - 300;
              const bh = 420 + (bi % 4) * 140;
              return (
                <g key={`bts-b-${bi}`}>
                  <rect x={bx} y={1180 - bh} width={180} height={bh} fill="#1E1B4B" opacity={0.82} />
                  <rect x={bx + 24} y={1210 - bh} width={132} height={14} fill="#FEF08A" opacity={0.4} />
                  <rect x={bx + 24} y={1255 - bh} width={96} height={14} fill="#FDBA74" opacity={0.32} />
                </g>
              );
            })}
          </g>
        )}

        {/* v11.0 Convenience Store cool rainy night street outside front glass */}
        {setting === 'convenience_store' && (
          <g>
            <rect x={0} y={0} width={1920} height={1920} fill="#091326" />
            <radialGradient id="cvs-street-glow" cx="50%" cy="62%" r="60%">
              <stop offset="0%" stopColor="#38BDF8" stopOpacity={0.28} />
              <stop offset="55%" stopColor="#22C55E" stopOpacity={0.12} />
              <stop offset="100%" stopColor="#091326" stopOpacity={0} />
            </radialGradient>
            <rect x={0} y={0} width={1920} height={1920} fill="url(#cvs-street-glow)" />
          </g>
        )}

        {/* v11.0 School Rooftop vast Makoto Shinkai cumulus cloud sky */}
        {setting === 'school_rooftop' && (
          <g>
            <linearGradient id="roof-sky-grad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#0284C7" />
              <stop offset="52%" stopColor="#38BDF8" />
              <stop offset="100%" stopColor="#E0F2FE" />
            </linearGradient>
            <rect x={0} y={0} width={1920} height={1920} fill="url(#roof-sky-grad)" />
            {/* Towering billowing anime cumulus clouds */}
            {[
              { x: 460, y: 740, r: 220 },
              { x: 640, y: 630, r: 250 },
              { x: 840, y: 720, r: 210 },
              { x: 1380, y: 690, r: 230 },
              { x: 1580, y: 780, r: 190 },
            ].map((cl, ci) => (
              <circle
                key={`rc-${ci}`}
                cx={cl.x + Math.sin(frame * 0.015 + ci) * 26}
                cy={cl.y}
                r={cl.r}
                fill="#FFFFFF"
                opacity={0.86}
              />
            ))}
          </g>
        )}

        {/* v11.0 High-Tech Lab clean luminous sci-fi atrium */}
        {setting === 'high_tech_lab' && (
          <g>
            <linearGradient id="lab-bg-grad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#082F49" />
              <stop offset="55%" stopColor="#0F172A" />
              <stop offset="100%" stopColor="#020617" />
            </linearGradient>
            <rect x={0} y={0} width={1920} height={1920} fill="url(#lab-bg-grad)" />
            <radialGradient id="lab-core-glow" cx="50%" cy="42%" r="48%">
              <stop offset="0%" stopColor="#22D3EE" stopOpacity={0.32 * pulse} />
              <stop offset="100%" stopColor="#082F49" stopOpacity={0} />
            </radialGradient>
            <rect x={0} y={0} width={1920} height={1920} fill="url(#lab-core-glow)" />
          </g>
        )}
      </svg>
    </AbsoluteFill>
  );
};

/**
 * PLANE 1 — Midground Illustrated 2.5D Anime Set Architecture & Living Props (Parallax 0.48x)
 * Grounded floors, desks, windows, clocks, BTS skytrain, glowing monitors, steaming mugs & flickering lights!
 */
export const DramaPlane1Set: React.FC<DramaSetPlaneProps> = (props) => {
  const { setting, palette, tension } = props;
  const frame = useCurrentFrame();

  if (!isV4LivingSetting(setting)) {
    return (
      <CinemaPlane1Midground
        setting={setting}
        palette={palette}
        tension={tension}
        width={props.width}
        height={props.height}
      />
    );
  }

  // Subtle fluorescent lamp flicker in office_night
  const flicker =
    (frame % 73 === 0 || frame % 73 === 2) ? 0.48 : 0.94 + 0.04 * Math.sin(frame * 0.4);
  const minuteAngle = ((frame / 24) * 6 + 354) % 360;
  const secondAngle = (frame * 6) % 360;

  return (
    <AbsoluteFill>
      <svg
        viewBox="0 0 1920 1920"
        preserveAspectRatio="xMidYMid slice"
        style={{ width: '100%', height: '100%' }}
      >
        <defs>
          <linearGradient id="office-floor" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#0D1926" />
            <stop offset="100%" stopColor="#060B12" />
          </linearGradient>
          <linearGradient id="desk-surface" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#1E293B" />
            <stop offset="100%" stopColor="#0F172A" />
          </linearGradient>
          <radialGradient id="warm-lamp" cx="50%" cy="20%" r="72%">
            <stop offset="0%" stopColor="#FEF08A" stopOpacity={0.55} />
            <stop offset="55%" stopColor="#F59E0B" stopOpacity={0.18} />
            <stop offset="100%" stopColor="#F59E0B" stopOpacity={0} />
          </radialGradient>
          <linearGradient id="monitor-glow" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#38BDF8" stopOpacity={0.42} />
            <stop offset="100%" stopColor="#38BDF8" stopOpacity={0} />
          </linearGradient>
        </defs>

        {/* ==================== 1. OFFICE NIGHT (Thai Corporate Satire Flagship Set!) ==================== */}
        {setting === 'office_night' && (
          <g>
            {/* Large Panoramic Window Frame */}
            <rect x={0} y={0} width={1920} height={310} fill="#0D1724" />
            <rect x={0} y={310} width={150} height={1060} fill="#111E2E" />
            <rect x={1770} y={310} width={150} height={1060} fill="#111E2E" />
            {/* Window mullions */}
            {[560, 1020, 1460].map((mx) => (
              <rect key={mx} x={mx} y={300} width={20} height={960} fill="#0F1A29" />
            ))}
            {/* Horizontal window sill */}
            <rect x={140} y={1180} width={1640} height={34} fill="#1E293B" stroke="#070B14" strokeWidth={4} />

            {/* Semi-open Venetian blinds at top of window */}
            {Array.from({ length: 7 }).map((_, i) => (
              <rect
                key={`blind-${i}`}
                x={150}
                y={316 + i * 26}
                width={1620}
                height={10}
                fill="#1E293B"
                opacity={0.78}
              />
            ))}

            {/* Ceiling Overhead Fluorescent Tubes (one subtly flickers!) */}
            {[420, 1220].map((lx, idx) => (
              <g key={lx} opacity={idx === 1 ? flicker : 0.96}>
                <rect x={lx} y={120} width={340} height={24} rx={8} fill="#E0F2FE" />
                <polygon
                  points={`${lx - 40},144 ${lx + 380},144 ${lx + 540},1180 ${lx - 200},1180`}
                  fill="#BAE6FD"
                  opacity={0.07}
                />
              </g>
            ))}

            {/* Right-wall Office Analog Clock (ticking toward 22:00 / overtime!) */}
            <g transform="translate(1610, 480)">
              <circle cx={0} cy={0} r={76} fill="#F8FAFC" stroke="#0F172A" strokeWidth={10} />
              <circle cx={0} cy={0} r={66} fill="none" stroke="#94A3B8" strokeWidth={2} />
              {Array.from({ length: 12 }).map((_, t) => {
                const a = (t * 30 * Math.PI) / 180;
                return (
                  <line
                    key={t}
                    x1={Math.sin(a) * 52}
                    y1={-Math.cos(a) * 52}
                    x2={Math.sin(a) * 62}
                    y2={-Math.cos(a) * 62}
                    stroke="#0F172A"
                    strokeWidth={t % 3 === 0 ? 5 : 2.5}
                  />
                );
              })}
              {/* Hour hand (~10 PM) */}
              <line x1={0} y1={0} x2={-30} y2={-18} stroke="#0F172A" strokeWidth={6} strokeLinecap="round" />
              {/* Minute hand */}
              <line
                x1={0}
                y1={0}
                x2={Math.sin((minuteAngle * Math.PI) / 180) * 48}
                y2={-Math.cos((minuteAngle * Math.PI) / 180) * 48}
                stroke="#0F172A"
                strokeWidth={4}
                strokeLinecap="round"
              />
              {/* Ticking Red Second Hand */}
              <line
                x1={0}
                y1={0}
                x2={Math.sin((secondAngle * Math.PI) / 180) * 54}
                y2={-Math.cos((secondAngle * Math.PI) / 180) * 54}
                stroke="#EF4444"
                strokeWidth={2.5}
                strokeLinecap="round"
              />
              <circle cx={0} cy={0} r={5} fill="#EF4444" />
            </g>

            {/* Left-wall Corporate Sticky-Note Kanban Board ("KPI / URGENT") */}
            <g transform="translate(185, 530)">
              <rect x={0} y={0} width={310} height={240} rx={8} fill="#E2E8F0" stroke="#0F172A" strokeWidth={6} />
              <rect x={16} y={18} width={110} height={14} rx={3} fill="#EF4444" />
              {/* Colorful overdue sticky notes */}
              {[
                { x: 20, y: 52, c: '#FDE047' },
                { x: 96, y: 56, c: '#FDA4AF' },
                { x: 172, y: 50, c: '#FDE047' },
                { x: 238, y: 58, c: '#93C5FD' },
                { x: 26, y: 128, c: '#FDA4AF' },
                { x: 108, y: 124, c: '#FDE047' },
                { x: 188, y: 132, c: '#FDA4AF' },
              ].map((n, ni) => (
                <rect
                  key={ni}
                  x={n.x}
                  y={n.y}
                  width={56}
                  height={56}
                  rx={3}
                  fill={n.c}
                  stroke="#0F172A"
                  strokeWidth={2}
                  transform={`rotate(${(ni % 3 - 1) * 4}, ${n.x + 28}, ${n.y + 28})`}
                />
              ))}
            </g>

            {/* Office Floor + Perspective Cubicle Dividers */}
            <rect x={0} y={1214} width={1920} height={706} fill="url(#office-floor)" />
            <rect x={0} y={1020} width={440} height={240} fill="#172536" stroke="#070B14" strokeWidth={5} />
            <rect x={1480} y={1020} width={440} height={240} fill="#172536" stroke="#070B14" strokeWidth={5} />

            {/* Midground Work Desk + Glowing Dual Monitors + Coffee Stack */}
            <rect x={280} y={1340} width={1360} height={54} rx={8} fill="url(#desk-surface)" stroke="#070B14" strokeWidth={5} />
            <rect x={320} y={1394} width={1280} height={420} fill="#0B1320" />
            {/* Desk Lamp Warm Cone */}
            <ellipse cx={1430} cy={1320} rx={240} ry={180} fill="url(#warm-lamp)" />
            <path d="M 1490 1340 L 1510 1190 L 1435 1170" fill="none" stroke="#475569" strokeWidth={10} strokeLinecap="round" />
            <polygon points="1400,1165 1475,1165 1460,1205 1412,1205" fill="#F59E0B" stroke="#070B14" strokeWidth={4} />
            {/* Glowing Office Monitor */}
            <rect x={440} y={1145} width={290} height={175} rx={10} fill="#082F49" stroke="#070B14" strokeWidth={6} />
            <rect x={456} y={1161} width={258} height={140} rx={4} fill="#0EA5E9" opacity={0.28} />
            {/* Monitor lines */}
            <rect x={474} y={1180} width={130} height={12} rx={4} fill="#7DD3FC" opacity={0.8} />
            <rect x={474} y={1204} width={210} height={8} rx={3} fill="#BAE6FD" opacity={0.5} />
            <rect x={474} y={1222} width={180} height={8} rx={3} fill="#BAE6FD" opacity={0.5} />
            <rect x={474} y={1242} width={160} height={36} rx={4} fill="#F43F5E" opacity={0.55} />
            <rect x={566} y={1320} width={38} height={24} fill="#334155" />
            <polygon points="440,1320 730,1320 820,1440 360,1440" fill="url(#monitor-glow)" />

            {/* Tall stack of paper folders & steaming coffee mug on desk */}
            <rect x={1230} y={1272} width={120} height={68} rx={4} fill="#CBD5E1" stroke="#070B14" strokeWidth={4} />
            <line x1={1234} y1={1294} x2={1346} y2={1294} stroke="#64748B" strokeWidth={3} />
            <line x1={1234} y1={1316} x2={1346} y2={1316} stroke="#64748B" strokeWidth={3} />
            {/* Steaming Coffee Cup */}
            <g transform="translate(1150, 1290)">
              <rect x={0} y={0} width={44} height={50} rx={6} fill="#F8FAFC" stroke="#070B14" strokeWidth={4} />
              <path d="M 44 12 C 62 12 62 38 44 38" fill="none" stroke="#F8FAFC" strokeWidth={6} />
              <path
                d={`M 14 -10 Q ${8 + Math.sin(frame * 0.12) * 8} -36 18 -64`}
                fill="none"
                stroke="#E2E8F0"
                strokeWidth={3.5}
                strokeLinecap="round"
                opacity={0.48}
              />
              <path
                d={`M 28 -14 Q ${34 + Math.cos(frame * 0.14) * 8} -40 24 -72`}
                fill="none"
                stroke="#E2E8F0"
                strokeWidth={3}
                strokeLinecap="round"
                opacity={0.38}
              />
            </g>
          </g>
        )}

        {/* ==================== 2. MEETING ROOM (Corporate Glass Boardroom) ==================== */}
        {setting === 'meeting_room' && (
          <g>
            {/* Glass partition frame + back wall */}
            <rect x={0} y={0} width={1920} height={1240} fill="#142336" />
            <rect x={160} y={240} width={1600} height={680} rx={14} fill="#09131F" stroke="#334155" strokeWidth={8} />
            {/* Big Presentation Screen ("SYNERGY / KPI / FAMILY") */}
            <rect x={440} y={310} width={1040} height={540} rx={10} fill="#F8FAFC" stroke="#0F172A" strokeWidth={8} />
            <rect x={480} y={352} width={340} height={36} rx={6} fill="#0F172A" />
            <rect x={850} y={356} width={190} height={28} rx={6} fill="#EF4444" />
            {/* Animated corporate bar chart */}
            {[0, 1, 2, 3, 4].map((bi) => {
              const barH = 120 + bi * 52 + Math.sin(frame * 0.08 + bi) * 8;
              return (
                <rect
                  key={bi}
                  x={520 + bi * 110}
                  y={760 - barH}
                  width={68}
                  height={barH}
                  rx={6}
                  fill={bi === 4 ? '#EF4444' : '#0EA5E9'}
                />
              );
            })}
            {/* Dramatic jagged KPI arrow */}
            <polyline
              points="540,660 660,610 780,520 900,460 1040,740"
              fill="none"
              stroke="#EF4444"
              strokeWidth={10}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            {/* Sleek Conference Table Perspective Surface */}
            <polygon points="180,1240 1740,1240 1920,1920 0,1920" fill="#1E293B" stroke="#070B14" strokeWidth={6} />
            <polygon points="360,1280 1560,1280 1700,1480 220,1480" fill="#334155" opacity={0.35} />
          </g>
        )}

        {/* ==================== 3. CAFE RAIN (Cozy Warm Bangkok Coffee Shop) ==================== */}
        {setting === 'cafe_rain' && (
          <g>
            {/* Warm wood wall panels left & right */}
            <rect x={0} y={0} width={280} height={1920} fill="#3B2314" stroke="#180D07" strokeWidth={6} />
            <rect x={1640} y={0} width={280} height={1920} fill="#3B2314" stroke="#180D07" strokeWidth={6} />
            <rect x={0} y={0} width={1920} height={280} fill="#2A170D" />
            {/* Large arched cafe window framing the rainy evening */}
            <rect x={280} y={280} width={1360} height={920} fill="none" stroke="#1C0F08" strokeWidth={18} />
            <line x1={960} y1={280} x2={960} y2={1200} stroke="#1C0F08" strokeWidth={14} />
            <line x1={280} y1={740} x2={1640} y2={740} stroke="#1C0F08" strokeWidth={10} />
            {/* Warm Edison Hanging Bulbs */}
            {[560, 960, 1360].map((bx, idx) => {
              const sway = Math.sin(frame * 0.04 + idx * 1.3) * 4;
              return (
                <g key={bx}>
                  <line x1={bx} y1={0} x2={bx + sway} y2={350} stroke="#1C0F08" strokeWidth={5} />
                  <circle cx={bx + sway} cy={375} r={140} fill="url(#warm-lamp)" />
                  <path d={`M ${bx + sway - 28} 348 L ${bx + sway + 28} 348 L ${bx + sway + 40} 375 L ${bx + sway - 40} 375 Z`} fill="#1C0F08" />
                  <circle cx={bx + sway} cy={382} r={14} fill="#FEF08A" />
                </g>
              );
            })}
            {/* Wooden Cafe Counter / Table */}
            <rect x={0} y={1200} width={1920} height={720} fill="#2B180E" />
            <rect x={200} y={1330} width={1520} height={72} rx={12} fill="#7C4A2B" stroke="#1C0F08" strokeWidth={6} />
            {/* Steaming ceramic latte cup */}
            <g transform="translate(880, 1272)">
              <rect x={0} y={0} width={64} height={58} rx={12} fill="#FFF7ED" stroke="#1C0F08" strokeWidth={5} />
              <ellipse cx={32} cy={6} rx={26} ry={8} fill="#78350F" />
              <path
                d={`M 22 -14 Q ${16 + Math.sin(frame * 0.1) * 10} -46 30 -84`}
                fill="none"
                stroke="#FFF7ED"
                strokeWidth={4}
                opacity={0.45}
                strokeLinecap="round"
              />
            </g>
          </g>
        )}

        {/* ==================== 4. CONDO BEDROOM (Late-Night Scroll / Slice of Life) ==================== */}
        {setting === 'condo_bedroom' && (
          <g>
            {/* Bedroom walls + balcony sliding window */}
            <rect x={0} y={0} width={420} height={1920} fill="#141B2D" />
            <rect x={1500} y={0} width={420} height={1920} fill="#141B2D" />
            <rect x={0} y={0} width={1920} height={240} fill="#0F1524" />
            {/* Gently swaying sheer curtains from AC breeze */}
            <path
              d={`M 400 240 Q ${470 + Math.sin(frame * 0.07) * 18} 760 430 1320 L 340 1320 L 340 240 Z`}
              fill="#CBD5E1"
              opacity={0.22}
            />
            <path
              d={`M 1520 240 Q ${1450 - Math.sin(frame * 0.07) * 18} 760 1490 1320 L 1580 1320 L 1580 240 Z`}
              fill="#CBD5E1"
              opacity={0.22}
            />
            {/* Bedroom floor & cozy bed headboard + nightstand */}
            <rect x={0} y={1280} width={1920} height={640} fill="#0D121F" />
            <rect x={360} y={1180} width={1200} height={320} rx={22} fill="#1E293B" stroke="#070B14" strokeWidth={6} />
            <rect x={320} y={1360} width={1280} height={560} rx={26} fill="#334155" stroke="#070B14" strokeWidth={6} />
            {/* Warm bedside lamp + glowing digital clock 02:47 */}
            <circle cx={230} cy={1120} r={220} fill="url(#warm-lamp)" />
            <rect x={140} y={1240} width={180} height={240} rx={8} fill="#1E293B" stroke="#070B14" strokeWidth={5} />
            <rect x={175} y={1190} width={96} height={46} rx={8} fill="#020617" stroke="#38BDF8" strokeWidth={3} />
          </g>
        )}

        {/* ==================== 5. BANGKOK STREET (Animated BTS Skytrain + Neon Wet Road!) ==================== */}
        {setting === 'bangkok_street' && (
          <g>
            {/* Elevated Concrete BTS Skytrain Viaduct */}
            <rect x={0} y={640} width={1920} height={94} fill="#1E293B" stroke="#070B14" strokeWidth={5} />
            {/* Concrete support pillars */}
            {[260, 960, 1660].map((px) => (
              <rect key={px} x={px - 44} y={734} width={88} height={860} fill="#141F2E" stroke="#070B14" strokeWidth={5} />
            ))}
            {/* ANIMATED BTS SKYTRAIN GLIDING ACROSS THE VIADUCT! */}
            {(() => {
              const trainX = ((frame * 26) % 3400) - 1100;
              return (
                <g transform={`translate(${trainX}, 548)`}>
                  <rect x={0} y={0} width={980} height={92} rx={16} fill="#E2E8F0" stroke="#070B14" strokeWidth={5} />
                  <rect x={0} y={56} width={980} height={18} fill="#2563EB" />
                  <rect x={0} y={74} width={980} height={8} fill="#EF4444" />
                  {/* Glowing train windows */}
                  {Array.from({ length: 11 }).map((_, wi) => (
                    <rect
                      key={wi}
                      x={36 + wi * 84}
                      y={16}
                      width={62}
                      height={32}
                      rx={6}
                      fill="#FEF08A"
                      opacity={0.92}
                    />
                  ))}
                  {/* Headlight cone */}
                  <polygon points="980,44 1280,10 1280,110 980,76" fill="#FEF08A" opacity={0.28} />
                </g>
              );
            })()}

            {/* Side Shophouses & Glowing Neon Vertical Signboards */}
            <rect x={0} y={420} width={220} height={1500} fill="#0F172A" stroke="#070B14" strokeWidth={5} />
            <rect x={1700} y={380} width={220} height={1540} fill="#0F172A" stroke="#070B14" strokeWidth={5} />
            <rect x={150} y={760} width={96} height={320} rx={12} fill="#06B6D4" opacity={0.22} stroke="#22D3EE" strokeWidth={6} />
            <rect x={1670} y={700} width={96} height={360} rx={12} fill="#F97316" opacity={0.22} stroke="#FB923C" strokeWidth={6} />

            {/* Wet Bangkok Street & Sidewalk Reflecting Neon Lights */}
            <rect x={0} y={1360} width={1920} height={560} fill="#09111D" />
            <line x1={0} y1={1360} x2={1920} y2={1360} stroke="#334155" strokeWidth={6} />
            <ellipse cx={360} cy={1560} rx={240} ry={28} fill="#22D3EE" opacity={0.18} />
            <ellipse cx={1540} cy={1580} rx={280} ry={30} fill="#FB923C" opacity={0.2} />
            <ellipse cx={960} cy={1680} rx={520} ry={34} fill="#FACC15" opacity={0.12} />
          </g>
        )}

        {/* ==================== 6. CORRIDOR DOOR (Suspense / Dramatic Reveal Set) ==================== */}
        {setting === 'corridor_door' && (
          <g>
            {/* Perspective hallway walls framing a central doorway */}
            <polygon points="0,0 640,260 640,1420 0,1920" fill="#0E1726" stroke="#050812" strokeWidth={6} />
            <polygon points="1920,0 1280,260 1280,1420 1920,1920" fill="#0E1726" stroke="#050812" strokeWidth={6} />
            <polygon points="0,0 1920,0 1280,260 640,260" fill="#09101B" />
            <polygon points="640,1420 1280,1420 1920,1920 0,1920" fill="#0A111D" />
            {/* Doorway opening dynamically ajar */}
            {(() => {
              const openRatio = Math.min(1, frame / 54);
              const gapW = 48 + openRatio * 240;
              return (
                <g>
                  {/* Volumetric floor light spill */}
                  <polygon
                    points={`${960 - gapW / 2},1420 ${960 + gapW / 2},1420 ${960 + gapW * 2.1},1920 ${960 - gapW * 2.1},1920`}
                    fill="#FDE68A"
                    opacity={0.24 + openRatio * 0.28}
                  />
                  {/* Door frame & dark heavy slab swinging open */}
                  <rect x={680} y={320} width={560} height={1100} fill="none" stroke="#1E293B" strokeWidth={24} />
                  <polygon
                    points={`692,332 ${1228 - gapW},360 ${1228 - gapW},1396 692,1408`}
                    fill="#162133"
                    stroke="#050812"
                    strokeWidth={6}
                  />
                  {/* Metallic door handle */}
                  <circle cx={1192 - gapW} cy={920} r={14} fill="#F59E0B" />
                </g>
              );
            })()}
          </g>
        )}

        {/* ==================== 7. THAI NIGHT MARKET (Warm Street Stall & Lanterns) ==================== */}
        {setting === 'thai_night_market' && (
          <g>
            {/* Overhead string lights catenary */}
            <path d="M 0 260 Q 960 440 1920 260" fill="none" stroke="#1C1917" strokeWidth={6} />
            {[220, 480, 740, 960, 1180, 1440, 1700].map((lx, idx) => {
              const ly = 290 + Math.sin(((lx / 1920) * Math.PI)) * 96;
              return (
                <g key={`nm-bulb-${idx}`}>
                  <circle cx={lx} cy={ly + 14} r={78} fill="url(#warm-lamp)" opacity={0.72 + 0.18 * Math.sin(frame * 0.1 + idx)} />
                  <circle cx={lx} cy={ly + 14} r={14} fill="#FEF08A" stroke="#78350F" strokeWidth={3} />
                </g>
              );
            })}
            {/* Left & right market stall striped awnings */}
            <polygon points="0,340 520,440 470,560 0,520" fill="#DC2626" stroke="#1C1917" strokeWidth={5} />
            <polygon points="1920,340 1400,440 1450,560 1920,520" fill="#EA580C" stroke="#1C1917" strokeWidth={5} />
            {/* Stainless noodle cart & rising steam on left */}
            <rect x={80} y={960} width={440} height={420} rx={8} fill="#CBD5E1" stroke="#0F172A" strokeWidth={6} />
            <rect x={110} y={840} width={380} height={120} rx={6} fill="#FEF3C7" opacity={0.28} stroke="#F59E0B" strokeWidth={4} />
            {[180, 290, 390].map((sx, si) => (
              <path
                key={`nm-st-${si}`}
                d={`M ${sx} 840 Q ${sx + Math.sin(frame * 0.12 + si) * 26} 700 ${sx - 12} 560`}
                fill="none"
                stroke="#FFF7ED"
                strokeWidth={14}
                strokeLinecap="round"
                opacity={0.28}
              />
            ))}
            {/* Wet alley pavement floor with warm lantern reflections */}
            <rect x={0} y={1340} width={1920} height={580} fill="#181216" />
            <line x1={0} y1={1340} x2={1920} y2={1340} stroke="#44403C" strokeWidth={6} />
            <ellipse cx={640} cy={1560} rx={260} ry={24} fill="#FB923C" opacity={0.22} />
            <ellipse cx={1360} cy={1620} rx={300} ry={26} fill="#FACC15" opacity={0.18} />
            {/* Iconic Thai red plastic stools grounded on right */}
            {[1360, 1520].map((rx, ri) => (
              <g key={`stool-${ri}`} transform={`translate(${rx}, 1270)`}>
                <rect x={0} y={0} width={92} height={24} rx={8} fill="#DC2626" stroke="#1C1917" strokeWidth={4} />
                <line x1={14} y1={24} x2={8} y2={116} stroke="#B91C1C" strokeWidth={11} strokeLinecap="round" />
                <line x1={78} y1={24} x2={84} y2={116} stroke="#B91C1C" strokeWidth={11} strokeLinecap="round" />
              </g>
            ))}
          </g>
        )}

        {/* ==================== 8. DAYLIGHT STUDIO (Bright Warm Creative Loft) ==================== */}
        {setting === 'daylight_studio' && (
          <g>
            {/* Sunlit plaster architectural walls framing tall studio windows */}
            <rect x={0} y={0} width={260} height={1340} fill="#F5F0E6" stroke="#D6D3D1" strokeWidth={4} />
            <rect x={1660} y={0} width={260} height={1340} fill="#F5F0E6" stroke="#D6D3D1" strokeWidth={4} />
            <rect x={0} y={0} width={1920} height={210} fill="#EDE7DB" />
            {/* Black steel loft window mullions */}
            {[260, 720, 1200, 1660].map((wx) => (
              <rect key={`ds-m-${wx}`} x={wx - 10} y={210} width={20} height={1130} fill="#292524" />
            ))}
            <rect x={260} y={760} width={1400} height={16} fill="#292524" />
            {/* Diagonal golden daylight sunbeams across the studio */}
            <polygon points="280,210 920,210 1420,1680 620,1680" fill="#FEF9C3" opacity={0.22} />
            {/* Warm oak wood plank studio floor (grounded plane for full-body actors!) */}
            <rect x={0} y={1320} width={1920} height={600} fill="#C29B6C" />
            <line x1={0} y1={1320} x2={1920} y2={1320} stroke="#785A3A" strokeWidth={6} />
            {[1430, 1560, 1710].map((fy) => (
              <line key={`oak-${fy}`} x1={0} y1={fy} x2={1920} y2={fy} stroke="#A17B4F" strokeWidth={3} opacity={0.55} />
            ))}
            {/* Potted Monstera studio plant on left */}
            <rect x={140} y={1200} width={110} height={130} rx={12} fill="#D6D3D1" stroke="#44403C" strokeWidth={4} />
            <ellipse cx={165} cy={1130} rx={58} ry={34} fill="#15803D" transform="rotate(-24, 165, 1130)" />
            <ellipse cx={230} cy={1110} rx={62} ry={34} fill="#16A34A" transform="rotate(20, 230, 1110)" />
          </g>
        )}

        {/* ==================== 9. SKYTRAIN INTERIOR (Moving Bangkok BTS Carriage) ==================== */}
        {setting === 'skytrain_interior' && (
          <g>
            {/* Carriage ceiling & LED strip light */}
            <rect x={0} y={0} width={1920} height={310} fill="#E2E8F0" stroke="#334155" strokeWidth={6} />
            <rect x={260} y={110} width={1400} height={38} rx={18} fill="#FFFFFF" opacity={0.95} />
            {/* Side wall panels & panoramic window frames */}
            <rect x={0} y={310} width={170} height={1060} fill="#CBD5E1" stroke="#334155" strokeWidth={6} />
            <rect x={1750} y={310} width={170} height={1060} fill="#CBD5E1" stroke="#334155" strokeWidth={6} />
            <rect x={890} y={310} width={140} height={1060} fill="#CBD5E1" stroke="#334155" strokeWidth={6} />
            {/* Lower bench & stainless vertical grab poles */}
            <rect x={0} y={1040} width={1920} height={220} fill="#94A3B8" stroke="#334155" strokeWidth={6} />
            <rect x={190} y={1040} width={680} height={74} rx={12} fill="#FACC15" stroke="#1E293B" strokeWidth={5} />
            <rect x={1050} y={1040} width={680} height={74} rx={12} fill="#FACC15" stroke="#1E293B" strokeWidth={5} />
            {[420, 960, 1500].map((px) => (
              <rect key={`pole-${px}`} x={px - 10} y={260} width={20} height={1060} fill="#E2E8F0" stroke="#475569" strokeWidth={3} />
            ))}
            {/* Gently swaying overhead BTS hand straps */}
            {[310, 560, 740, 1180, 1360, 1610].map((hx, hi) => {
              const sway = Math.sin(frame * 0.14 + hi * 0.5) * 8;
              return (
                <g key={`strap-${hi}`} transform={`rotate(${sway.toFixed(1)}, ${hx}, 300)`}>
                  <line x1={hx} y1={300} x2={hx} y2={420} stroke="#334155" strokeWidth={6} />
                  <circle cx={hx} cy={456} r={34} fill="none" stroke="#F8FAFC" strokeWidth={10} />
                </g>
              );
            })}
            {/* Clean grounded train floor */}
            <rect x={0} y={1255} width={1920} height={665} fill="#475569" />
            <line x1={0} y1={1310} x2={1920} y2={1310} stroke="#FACC15" strokeWidth={10} opacity={0.78} />
          </g>
        )}

        {/* ==================== 10. CONVENIENCE STORE (Late-Night Bright Aisles) ==================== */}
        {setting === 'convenience_store' && (
          <g>
            {/* Bright fluorescent ceiling grid */}
            <rect x={0} y={0} width={1920} height={240} fill="#F1F5F9" />
            {[240, 780, 1320].map((lx) => (
              <rect key={`cvs-l-${lx}`} x={lx} y={96} width={360} height={32} rx={8} fill="#FFFFFF" />
            ))}
            {/* Classic convenience store green-orange-red stripe banner */}
            <rect x={0} y={240} width={1920} height={26} fill="#16A34A" />
            <rect x={0} y={266} width={1920} height={20} fill="#F97316" />
            <rect x={0} y={286} width={1920} height={18} fill="#DC2626" />
            {/* Left beverage chiller & right snack shelving */}
            <rect x={60} y={360} width={480} height={960} rx={10} fill="#E0F2FE" stroke="#1E293B" strokeWidth={8} />
            <rect x={1380} y={360} width={480} height={960} rx={10} fill="#1E293B" stroke="#0F172A" strokeWidth={8} />
            {[460, 620, 780, 940, 1100].map((sy, si) => (
              <g key={`shelf-${si}`}>
                <line x1={80} y1={sy} x2={520} y2={sy} stroke="#38BDF8" strokeWidth={6} />
                <line x1={1400} y1={sy} x2={1840} y2={sy} stroke="#64748B" strokeWidth={6} />
                <rect x={1430} y={sy - 72} width={88} height={66} rx={6} fill={si % 2 === 0 ? '#FACC15' : '#FB7185'} />
                <rect x={1540} y={sy - 72} width={88} height={66} rx={6} fill={si % 2 === 0 ? '#38BDF8' : '#4ADE80'} />
                <rect x={1650} y={sy - 72} width={88} height={66} rx={6} fill="#F97316" />
              </g>
            ))}
            {/* Glossy tiled floor */}
            <rect x={0} y={1320} width={1920} height={600} fill="#CBD5E1" />
            <line x1={0} y1={1320} x2={1920} y2={1320} stroke="#475569" strokeWidth={6} />
          </g>
        )}

        {/* ==================== 11. SCHOOL ROOFTOP (Shinkai Sky & Chain-Link Fence) ==================== */}
        {setting === 'school_rooftop' && (
          <g>
            {/* Distant urban city silhouette along horizon */}
            {[80, 260, 480, 720, 1020, 1280, 1520, 1740].map((bx, bi) => (
              <rect
                key={`rf-city-${bi}`}
                x={bx}
                y={960 + (bi % 3) * 45}
                width={150}
                height={380}
                fill="#7DD3FC"
                opacity={0.48}
              />
            ))}
            {/* Perimeter chain-link rooftop fence */}
            <line x1={0} y1={560} x2={1920} y2={560} stroke="#475569" strokeWidth={10} />
            <line x1={0} y1={1180} x2={1920} y2={1180} stroke="#475569" strokeWidth={12} />
            {[160, 560, 960, 1360, 1760].map((fx) => (
              <line key={`rf-p-${fx}`} x1={fx} y1={560} x2={fx} y2={1260} stroke="#334155" strokeWidth={12} />
            ))}
            {Array.from({ length: 16 }).map((_, di) => (
              <line
                key={`rf-d-${di}`}
                x1={di * 140 - 100}
                y1={560}
                x2={di * 140 + 260}
                y2={1180}
                stroke="#64748B"
                strokeWidth={2}
                opacity={0.45}
              />
            ))}
            {/* Concrete parapet & sunlit rooftop floor */}
            <rect x={0} y={1180} width={1920} height={150} fill="#94A3B8" stroke="#475569" strokeWidth={5} />
            <rect x={0} y={1330} width={1920} height={590} fill="#CBD5E1" />
            <polygon points="0,1330 620,1330 420,1920 0,1920" fill="#94A3B8" opacity={0.35} />
          </g>
        )}

        {/* ==================== 12. HIGH-TECH LAB (Future AI & Robotics Studio) ==================== */}
        {setting === 'high_tech_lab' && (
          <g>
            {/* Architectural glass panels & glowing structural ribs */}
            <polygon points="0,0 440,220 440,1235 0,1680" fill="#0F172A" stroke="#1E293B" strokeWidth={6} />
            <polygon points="1920,0 1480,220 1480,1235 1920,1680" fill="#0F172A" stroke="#1E293B" strokeWidth={6} />
            {/* Central floating holographic telemetry array (positioned cleanly for both 16:9 & 9:16!) */}
            <rect x={540} y={480} width={840} height={360} rx={16} fill="#082F49" opacity={0.62} stroke="#22D3EE" strokeWidth={4} />
            {[0, 1, 2, 3, 4, 5].map((bi) => {
              const barH = 72 + Math.abs(Math.sin(frame * 0.09 + bi * 0.9)) * 165;
              return (
                <rect
                  key={`lab-b-${bi}`}
                  x={610 + bi * 116}
                  y={800 - barH}
                  width={68}
                  height={barH}
                  rx={6}
                  fill={bi % 2 === 0 ? '#22D3EE' : '#38BDF8'}
                  opacity={0.78}
                />
              );
            })}
            {/* Polished reflective laboratory floor */}
            <rect x={0} y={1235} width={1920} height={685} fill="#0B192C" />
            <line x1={0} y1={1235} x2={1920} y2={1235} stroke="#22D3EE" strokeWidth={4} opacity={0.65} />
            <ellipse cx={960} cy={1420} rx={520} ry={46} fill="#22D3EE" opacity={0.14} />
          </g>
        )}
      </svg>
    </AbsoluteFill>
  );
};

/**
 * PLANE 3 — Foreground Depth-of-Field Occluders, Weather, Steam & Bokeh (Parallax 1.65x)
 */
export const DramaPlane3Foreground: React.FC<DramaSetPlaneProps> = (props) => {
  const { setting, weather, palette, tension, width, height } = props;
  const frame = useCurrentFrame();

  if (!isV4LivingSetting(setting)) {
    return (
      <CinemaPlane3Foreground
        setting={setting}
        palette={palette}
        tension={tension}
        width={width}
        height={height}
      />
    );
  }

  const isRain = weather === 'rain_light' || weather === 'rain_heavy';
  const rainCount = weather === 'rain_heavy' ? 48 : 22;

  return (
    <AbsoluteFill style={{ pointerEvents: 'none' }}>
      <svg
        width={width}
        height={height}
        viewBox={`0 0 ${width} ${height}`}
        style={{ position: 'absolute', inset: 0 }}
      >
        {/* Foreground Soft-Focus Framing Silhouettes (gives instant 2.5D film camera depth!) */}
        {setting === 'office_night' && (
          <g opacity={0.52} style={{ filter: 'blur(7px)' }}>
            {/* Foreground blurred corner monitor edge + office plant leaf */}
            <path d={`M -30 ${height} L -30 ${height - 290} Q 70 ${height - 320} 120 ${height - 240} L 140 ${height} Z`} fill="#050B14" />
            <path d={`M ${width + 30} ${height} Q ${width - 140} ${height - 210} ${width - 20} ${height - 360} L ${width + 40} ${height} Z`} fill="#071520" />
          </g>
        )}

        {setting === 'cafe_rain' && (
          <g opacity={0.46} style={{ filter: 'blur(6px)' }}>
            {/* Foreground hanging botanical leaves */}
            <ellipse cx={60} cy={40} rx={95} ry={42} fill="#14291E" transform="rotate(24, 60, 40)" />
            <ellipse cx={width - 60} cy={50} rx={105} ry={44} fill="#14291E" transform="rotate(-22, 1860, 50)" />
          </g>
        )}

        {/* Slanted Anime Rain Streaks */}
        {isRain &&
          Array.from({ length: rainCount }).map((_, i) => {
            const speed = weather === 'rain_heavy' ? 40 + (i % 6) * 9 : 24 + (i % 5) * 6;
            const rx = ((i * 193 + frame * 9) % (width + 220)) - 110;
            const ry = ((i * 137 + frame * speed) % (height + 260)) - 130;
            const len = weather === 'rain_heavy' ? 48 + (i % 4) * 18 : 28 + (i % 3) * 12;
            return (
              <line
                key={`drain-${i}`}
                x1={rx}
                y1={ry}
                x2={rx - len * 0.18}
                y2={ry + len}
                stroke={i % 3 === 0 ? palette.rimLight : '#E0F2FE'}
                strokeWidth={i % 4 === 0 ? 2.1 : 1.2}
                strokeOpacity={weather === 'rain_heavy' ? 0.24 : 0.14}
                strokeLinecap="round"
              />
            );
          })}

        {/* Floating Wind Leaves / Petals */}
        {weather === 'wind_leaves' &&
          Array.from({ length: 14 }).map((_, i) => {
            const lx = ((i * 211 + frame * (7 + (i % 4) * 2)) % (width + 160)) - 80;
            const ly = ((i * 173 + frame * 3 + Math.sin(frame * 0.08 + i) * 32) % (height + 120)) - 60;
            const rot = (frame * (4 + (i % 5)) + i * 45) % 360;
            return (
              <ellipse
                key={`leaf-${i}`}
                cx={lx}
                cy={ly}
                rx={12}
                ry={5}
                fill={i % 2 === 0 ? '#FB923C' : '#FDE047'}
                opacity={0.55}
                transform={`rotate(${rot}, ${lx}, ${ly})`}
              />
            );
          })}

        {/* Cozy Rising Steam / Warm Dust Shafts */}
        {(weather === 'dust_shafts' || weather === 'steam_cozy' || weather === 'clear') &&
          Array.from({ length: 14 }).map((_, i) => {
            const seed = i + 1;
            const x = ((seed * 269) % width) + Math.sin(frame * 0.03 + seed) * 24;
            const y = (((seed * 197 - frame * (0.7 + (i % 3) * 0.4)) % height) + height) % height;
            const r = weather === 'steam_cozy' ? 14 + (i % 4) * 8 : 3 + (i % 4) * 2.5;
            return (
              <circle
                key={`mote-${i}`}
                cx={x}
                cy={y}
                r={r}
                fill={i % 2 === 0 ? palette.keyLight : palette.rimLight}
                opacity={weather === 'steam_cozy' ? 0.09 : 0.18}
                style={{ filter: `blur(${weather === 'steam_cozy' ? 10 : 2}px)` }}
              />
            );
          })}
      </svg>
    </AbsoluteFill>
  );
};
