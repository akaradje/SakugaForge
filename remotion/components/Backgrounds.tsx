import React from 'react';
import { useCurrentFrame, useVideoConfig } from 'remotion';
import type { BackgroundType, TimeOfDay } from '../../shared/schema';

interface BackgroundsProps {
  background: BackgroundType;
  timeOfDay: TimeOfDay;
  primaryColor?: string;
  accentColor?: string;
}

const INK = '#0F172A';
const LINE = 4;
const THIN = 2.6;

const PALETTE: Record<
  TimeOfDay,
  {
    skyTop: string;
    skyBottom: string;
    celestial: string;
    cloud: string;
    ambientOverlay: string;
    windowGlow: string;
    buildingA: string;
    buildingB: string;
    ground: string;
    floor: string;
    wallTop: string;
    wallBottom: string;
    neon: string;
  }
> = {
  day: {
    skyTop: '#38BDF8',
    skyBottom: '#E0F2FE',
    celestial: '#FDE047',
    cloud: '#FFFFFF',
    ambientOverlay: 'rgba(255, 255, 255, 0)',
    windowGlow: '#BAE6FD',
    buildingA: '#CBD5E1',
    buildingB: '#94A3B8',
    ground: '#34D399',
    floor: '#E2E8F0',
    wallTop: '#F8FAFC',
    wallBottom: '#E2E8F0',
    neon: '#06B6D4',
  },
  sunset: {
    skyTop: '#312E81',
    skyBottom: '#FB7185',
    celestial: '#FDE047',
    cloud: '#FECDD3',
    ambientOverlay: 'rgba(249, 115, 22, 0.12)',
    windowGlow: '#FDBA74',
    buildingA: '#6D28D9',
    buildingB: '#4C1D95',
    ground: '#10B981',
    floor: '#CBD5E1',
    wallTop: '#FFF1F2',
    wallBottom: '#FFE4E6',
    neon: '#F97316',
  },
  night: {
    skyTop: '#020617',
    skyBottom: '#0F172A',
    celestial: '#FEF08A',
    cloud: '#1E293B',
    ambientOverlay: 'rgba(2, 6, 23, 0.22)',
    windowGlow: '#38BDF8',
    buildingA: '#1E293B',
    buildingB: '#0F172A',
    ground: '#065F46',
    floor: '#1E293B',
    wallTop: '#0F172A',
    wallBottom: '#1E293B',
    neon: '#22D3EE',
  },
};

export const Backgrounds: React.FC<BackgroundsProps> = ({
  background,
  timeOfDay,
  primaryColor = '#06B6D4',
  accentColor = '#FACC15',
}) => {
  const frame = useCurrentFrame();
  const { width, height } = useVideoConfig();
  const p = PALETTE[timeOfDay];
  const cloudDrift = (frame * 0.55) % 2200;
  const pulse = 0.72 + 0.28 * Math.sin(frame * 0.14);

  return (
    <svg
      width={width}
      height={height}
      viewBox="0 0 1920 1080"
      preserveAspectRatio="xMidYMid slice"
      style={{ position: 'absolute', inset: 0 }}
    >
      <defs>
        <linearGradient id={`sky-${timeOfDay}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={p.skyTop} />
          <stop offset="100%" stopColor={p.skyBottom} />
        </linearGradient>
        <linearGradient id={`wall-${timeOfDay}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={p.wallTop} />
          <stop offset="100%" stopColor={p.wallBottom} />
        </linearGradient>
        <linearGradient id="cyber-glow" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor={primaryColor} stopOpacity="0.28" />
          <stop offset="100%" stopColor="#7C3AED" stopOpacity="0.12" />
        </linearGradient>
        <pattern
          id="tech-grid"
          width="64"
          height="64"
          patternUnits="userSpaceOnUse"
        >
          <path
            d="M 64 0 L 0 0 0 64"
            fill="none"
            stroke={timeOfDay === 'night' ? '#38BDF8' : INK}
            strokeWidth="1.2"
            opacity={timeOfDay === 'night' ? '0.16' : '0.07'}
          />
        </pattern>
      </defs>

      {/* ==================== 1. AI RESEARCH LAB (NEW) ==================== */}
      {background === 'lab' && (
        <g>
          <rect
            x="0"
            y="0"
            width="1920"
            height="770"
            fill={timeOfDay === 'day' ? '#E2E8F0' : '#0B1120'}
          />
          <rect x="0" y="0" width="1920" height="770" fill="url(#tech-grid)" />

          {/* Reflective Lab Floor */}
          <rect
            x="0"
            y="770"
            width="1920"
            height="310"
            fill={timeOfDay === 'day' ? '#CBD5E1' : '#111827'}
            stroke={INK}
            strokeWidth={LINE}
          />
          {/* Perspective floor grid lines */}
          {[240, 520, 820, 1100, 1400, 1680].map((fx) => (
            <line
              key={fx}
              x1={fx}
              y1="770"
              x2={960 + (fx - 960) * 1.45}
              y2="1080"
              stroke={primaryColor}
              strokeWidth="2"
              opacity="0.25"
            />
          ))}

          {/* Left & Right AI Server Racks */}
          {[90, 1570].map((rx, rackIdx) => (
            <g key={rx} transform={`translate(${rx}, 150)`}>
              <rect
                x="0"
                y="0"
                width="260"
                height="620"
                rx="18"
                fill="#1E293B"
                stroke={INK}
                strokeWidth={LINE}
              />
              <rect x="18" y="24" width="224" height="572" rx="10" fill="#0F172A" />
              {[0, 1, 2, 3, 4, 5].map((slot) => (
                <g key={slot} transform={`translate(30, ${44 + slot * 88})`}>
                  <rect
                    x="0"
                    y="0"
                    width="200"
                    height="66"
                    rx="8"
                    fill="#1E293B"
                    stroke="#334155"
                    strokeWidth="2"
                  />
                  {/* Vent slits */}
                  <rect x="16" y="18" width="96" height="8" rx="4" fill="#334155" />
                  <rect x="16" y="38" width="76" height="8" rx="4" fill="#334155" />
                  {/* Blinking server LEDs */}
                  <circle
                    cx="152"
                    cy="33"
                    r="6"
                    fill={
                      (Math.floor(frame / 10) + slot + rackIdx) % 3 === 0
                        ? '#22D3EE'
                        : '#0EA5E9'
                    }
                    opacity={
                      (Math.floor(frame / 10) + slot) % 2 === 0 ? 1 : 0.35
                    }
                  />
                  <circle
                    cx="176"
                    cy="33"
                    r="6"
                    fill={slot % 2 === 0 ? '#34D399' : '#A855F7'}
                    opacity={pulse}
                  />
                </g>
              ))}
            </g>
          ))}

          {/* Central Giant Holographic Neural Core Wall */}
          <g transform="translate(430, 120)">
            <rect
              x="0"
              y="0"
              width="1060"
              height="530"
              rx="26"
              fill="#0F172A"
              stroke={INK}
              strokeWidth={LINE + 1}
            />
            <rect
              x="16"
              y="16"
              width="1028"
              height="498"
              rx="18"
              fill="url(#cyber-glow)"
              stroke={primaryColor}
              strokeWidth="2.5"
              opacity="0.9"
            />

            {/* Animated Neural Network Synapses */}
            {[
              [170, 140, 410, 220],
              [170, 290, 410, 220],
              [170, 400, 410, 340],
              [410, 220, 680, 160],
              [410, 220, 680, 310],
              [410, 340, 680, 310],
              [680, 160, 900, 240],
              [680, 310, 900, 240],
            ].map(([x1, y1, x2, y2], i) => (
              <line
                key={i}
                x1={x1}
                y1={y1}
                x2={x2}
                y2={y2}
                stroke={i % 2 === 0 ? '#22D3EE' : '#A855F7'}
                strokeWidth="3.5"
                opacity={0.45 + 0.35 * Math.sin(frame * 0.12 + i)}
              />
            ))}

            {[
              [170, 140],
              [170, 290],
              [170, 400],
              [410, 220],
              [410, 340],
              [680, 160],
              [680, 310],
              [900, 240],
            ].map(([nx, ny], i) => (
              <g key={i}>
                <circle
                  cx={nx}
                  cy={ny}
                  r={18 + Math.sin(frame * 0.15 + i) * 3}
                  fill="#22D3EE"
                  opacity="0.22"
                />
                <circle
                  cx={nx}
                  cy={ny}
                  r="10"
                  fill={i === 7 ? accentColor : '#22D3EE'}
                  stroke="#FFFFFF"
                  strokeWidth="2.5"
                />
              </g>
            ))}

            {/* Glowing status bar at top of screen */}
            <rect x="44" y="42" width="180" height="14" rx="7" fill="#22D3EE" opacity="0.8" />
            <rect x="240" y="42" width="90" height="14" rx="7" fill="#A855F7" opacity="0.7" />
          </g>
        </g>
      )}

      {/* ==================== 2. SMART-CITY STREET ==================== */}
      {background === 'street' && (
        <g>
          <rect x="0" y="0" width="1920" height="750" fill={`url(#sky-${timeOfDay})`} />
          {timeOfDay === 'night' &&
            [
              [180, 110],
              [420, 80],
              [690, 145],
              [1040, 100],
              [1380, 75],
              [1640, 135],
              [1790, 195],
            ].map(([cx, cy], idx) => (
              <circle
                key={idx}
                cx={cx}
                cy={cy}
                r={idx % 2 === 0 ? 4 : 2.8}
                fill="#FEF9C3"
                opacity={0.55 + 0.45 * Math.sin(frame * 0.1 + idx)}
              />
            ))}

          {/* Sun / Moon with soft aura */}
          <circle
            cx={timeOfDay === 'sunset' ? 1480 : 1580}
            cy={timeOfDay === 'sunset' ? 420 : 170}
            r={timeOfDay === 'sunset' ? 115 : 88}
            fill={p.celestial}
            opacity="0.22"
          />
          <circle
            cx={timeOfDay === 'sunset' ? 1480 : 1580}
            cy={timeOfDay === 'sunset' ? 420 : 170}
            r={timeOfDay === 'sunset' ? 76 : 56}
            fill={p.celestial}
            stroke={INK}
            strokeWidth={LINE}
          />

          {/* Smooth sleek clouds */}
          {[0, 640, 1320].map((offset, idx) => {
            const x = ((offset + cloudDrift) % 2200) - 240;
            const y = 120 + idx * 52;
            return (
              <g key={idx} transform={`translate(${x}, ${y})`}>
                <path
                  d="M0,42 Q0,16 34,16 Q56,-8 96,6 Q132,-4 156,20 Q186,20 186,44 Q186,62 156,62 L28,62 Q0,62 0,42 Z"
                  fill={p.cloud}
                  stroke={INK}
                  strokeWidth={THIN + 0.8}
                />
              </g>
            );
          })}

          {/* Modern Glass Smart-City Skyline */}
          <g stroke={INK} strokeWidth={LINE} strokeLinejoin="round">
            <rect x="60" y="310" width="220" height="440" fill={p.buildingA} rx="12" />
            <rect x="300" y="210" width="240" height="540" fill={p.buildingB} rx="12" />
            <rect x="560" y="360" width="200" height="390" fill={p.buildingA} rx="12" />
            <rect x="1140" y="270" width="250" height="480" fill={p.buildingB} rx="12" />
            <rect x="1410" y="190" width="230" height="560" fill={p.buildingA} rx="12" />
            <rect x="1660" y="340" width="210" height="410" fill={p.buildingB} rx="12" />

            {/* Cyan architectural glass strips */}
            {[100, 185, 340, 440, 1185, 1285, 1455, 1550].map((wx, wi) => (
              <rect
                key={wi}
                x={wx}
                y={wi % 2 === 0 ? 350 : 270}
                width="44"
                height="340"
                rx="8"
                fill={p.windowGlow}
                fillOpacity={timeOfDay === 'night' ? 0.55 : 0.78}
                stroke={INK}
                strokeWidth={THIN}
              />
            ))}
          </g>

          {/* Neon Rooftop Tech Billboard */}
          <g transform="translate(1165, 200)">
            <rect x="0" y="0" width="200" height="62" rx="12" fill="#0F172A" stroke={INK} strokeWidth={LINE} />
            <rect x="12" y="14" width="120" height="12" rx="6" fill={p.neon} />
            <rect x="12" y="34" width="80" height="10" rx="5" fill={accentColor} />
            <circle cx="168" cy="31" r="14" fill={primaryColor} opacity={pulse} />
          </g>

          {/* Stylized Modern Trees */}
          {[820, 960, 1075].map((tx, i) => (
            <g key={i} transform={`translate(${tx}, 580)`}>
              <rect x="-8" y="74" width="16" height="96" rx="6" fill="#64748B" stroke={INK} strokeWidth={THIN + 1} />
              <circle cx="0" cy="48" r="56" fill={p.ground} stroke={INK} strokeWidth={LINE} />
              <path d="M-24,30 Q0,10 24,30" fill="none" stroke="#FFFFFF" strokeWidth="4" strokeLinecap="round" opacity="0.3" />
            </g>
          ))}

          {/* Clean Sidewalk & Smart Road */}
          <rect x="0" y="745" width="1920" height="82" fill="#E2E8F0" stroke={INK} strokeWidth={LINE} />
          <rect x="0" y="827" width="1920" height="253" fill="#334155" stroke={INK} strokeWidth={LINE} />
          {[90, 360, 630, 900, 1170, 1440, 1710].map((dx) => (
            <rect key={dx} x={dx} y="942" width="130" height="14" rx="7" fill="#F8FAFC" opacity="0.85" />
          ))}

          {/* Sleek Smart Streetlamp */}
          <g transform="translate(260, 425)">
            <rect x="-6" y="0" width="12" height="330" rx="4" fill="#334155" stroke={INK} strokeWidth={THIN + 1} />
            <path d="M0,8 Q0,-18 46,-18 L82,-18" fill="none" stroke={INK} strokeWidth="8" strokeLinecap="round" />
            <rect x="52" y="-22" width="44" height="12" rx="6" fill={timeOfDay === 'night' ? '#38BDF8' : '#E2E8F0'} stroke={INK} strokeWidth={THIN} />
            {timeOfDay === 'night' && (
              <polygon points="54,-10 94,-10 175,330 -25,330" fill="#38BDF8" opacity="0.14" />
            )}
          </g>
        </g>
      )}

      {/* ==================== 3. CREATOR TECH STUDIO ROOM ==================== */}
      {background === 'room' && (
        <g>
          <rect x="0" y="0" width="1920" height="760" fill={`url(#wall-${timeOfDay})`} />
          <rect x="0" y="0" width="1920" height="760" fill="url(#tech-grid)" />
          <rect x="0" y="760" width="1920" height="320" fill={p.floor} stroke={INK} strokeWidth={LINE} />

          {/* Ambient Neon LED Strip along wall */}
          <rect x="80" y="84" width="1760" height="8" rx="4" fill={p.neon} opacity={timeOfDay === 'night' ? 0.85 : 0.45} />

          {/* Modern Corner Window */}
          <g transform="translate(150, 145)">
            <rect x="0" y="0" width="410" height="310" rx="18" fill={`url(#sky-${timeOfDay})`} stroke={INK} strokeWidth={LINE + 1} />
            <circle cx="310" cy="86" r="34" fill={p.celestial} stroke={INK} strokeWidth={THIN + 1} />
            <line x1="205" y1="0" x2="205" y2="310" stroke={INK} strokeWidth={LINE} />
            <line x1="0" y1="165" x2="410" y2="165" stroke={INK} strokeWidth={LINE} />
          </g>

          {/* Acoustic Hex Panels + Tech Wall Poster */}
          <g transform="translate(760, 155)" opacity="0.9">
            {[0, 95, 190].map((hx, hi) => (
              <polygon
                key={hi}
                points={`${hx + 40},0 ${hx + 80},24 ${hx + 80},72 ${hx + 40},96 ${hx},72 ${hx},24`}
                fill={hi === 1 ? primaryColor : '#334155'}
                stroke={INK}
                strokeWidth={THIN + 1}
              />
            ))}
          </g>

          {/* Dual-Monitor AI Creator Desk */}
          <g transform="translate(1150, 530)">
            <rect x="0" y="45" width="610" height="28" rx="10" fill="#475569" stroke={INK} strokeWidth={LINE} />
            <rect x="42" y="73" width="22" height="190" rx="6" fill="#1E293B" stroke={INK} strokeWidth={LINE} />
            <rect x="546" y="73" width="22" height="190" rx="6" fill="#1E293B" stroke={INK} strokeWidth={LINE} />

            {/* Ultrawide Main Monitor */}
            <rect x="120" y="-128" width="290" height="154" rx="14" fill="#0F172A" stroke={INK} strokeWidth={LINE} />
            <rect x="134" y="-114" width="262" height="126" rx="8" fill="#0B1120" />
            {/* Code & AI waveform on monitor */}
            <rect x="150" y="-96" width="110" height="10" rx="5" fill="#22D3EE" />
            <rect x="150" y="-76" width="160" height="8" rx="4" fill="#A855F7" opacity="0.8" />
            <rect x="150" y="-58" width="90" height="8" rx="4" fill="#34D399" opacity="0.8" />
            <polyline
              points="154,-14 194,-32 234,-18 274,-42 314,-24 374,-52"
              fill="none"
              stroke="#38BDF8"
              strokeWidth="4"
              strokeLinecap="round"
            />
            <rect x="245" y="26" width="40" height="20" fill="#334155" stroke={INK} strokeWidth={THIN} />

            {/* Secondary Vertical Code Monitor */}
            <rect x="434" y="-148" width="116" height="174" rx="12" fill="#0F172A" stroke={INK} strokeWidth={LINE} />
            <rect x="444" y="-136" width="96" height="150" rx="6" fill="#1E293B" />
            {[0, 1, 2, 3, 4, 5].map((l) => (
              <rect
                key={l}
                x="456"
                y={-120 + l * 22}
                width={l % 2 === 0 ? 68 : 48}
                height="8"
                rx="4"
                fill={l % 3 === 0 ? '#22D3EE' : '#94A3B8'}
              />
            ))}
          </g>

          {/* Studio Carpet */}
          <ellipse cx="960" cy="915" rx="490" ry="62" fill={primaryColor} opacity="0.16" />
        </g>
      )}

      {/* ==================== 4. SMART TECH SHOP / CAFE ==================== */}
      {background === 'shop' && (
        <g>
          <rect x="0" y="0" width="1920" height="760" fill={`url(#sky-${timeOfDay})`} />
          <rect x="0" y="760" width="1920" height="320" fill="#CBD5E1" stroke={INK} strokeWidth={LINE} />

          <rect x="140" y="155" width="1640" height="620" rx="22" fill={p.wallTop} stroke={INK} strokeWidth={LINE + 1} />

          {/* Sleek Two-Tone Canopy */}
          {Array.from({ length: 12 }).map((_, i) => (
            <path
              key={i}
              d={`M${140 + i * 136.6},250 L${140 + (i + 1) * 136.6},250 L${140 + (i + 1) * 136.6},336 Q${140 + (i + 0.5) * 136.6},364 ${140 + i * 136.6},336 Z`}
              fill={i % 2 === 0 ? primaryColor : '#0F172A'}
              stroke={INK}
              strokeWidth={THIN + 1}
            />
          ))}

          {/* Neon Tech Signboard */}
          <rect x="590" y="116" width="740" height="104" rx="20" fill="#0F172A" stroke={INK} strokeWidth={LINE + 1} />
          <rect x="604" y="128" width="712" height="80" rx="14" fill="none" stroke={p.neon} strokeWidth="3" />
          <text
            x="960"
            y="186"
            textAnchor="middle"
            fontSize="50"
            fontWeight="800"
            fill="#FFFFFF"
            fontFamily="Kanit, Sarabun, sans-serif"
          >
            SMART HUB • 24H
          </text>

          {/* Glass Showcase */}
          <rect x="240" y="400" width="760" height="325" rx="16" fill={p.windowGlow} fillOpacity="0.65" stroke={INK} strokeWidth={LINE} />
          {[495, 595, 685].map((sy) => (
            <g key={sy}>
              <line x1="255" y1={sy} x2="985" y2={sy} stroke={INK} strokeWidth={THIN + 1} />
              {[295, 405, 515, 635, 755, 865].map((bx, bi) => (
                <rect
                  key={bx}
                  x={bx}
                  y={sy - 54}
                  width="54"
                  height="52"
                  rx="10"
                  fill={bi % 3 === 0 ? '#38BDF8' : bi % 3 === 1 ? '#A855F7' : '#34D399'}
                  stroke={INK}
                  strokeWidth={THIN}
                />
              ))}
            </g>
          ))}

          {/* Smart Counter & Tablet POS */}
          <rect x="1115" y="540" width="570" height="230" rx="16" fill="#1E293B" stroke={INK} strokeWidth={LINE} />
          <rect x="1115" y="540" width="570" height="18" rx="6" fill={p.neon} />
          <rect x="1325" y="448" width="160" height="92" rx="12" fill="#0F172A" stroke={INK} strokeWidth={LINE} />
          <rect x="1342" y="464" width="126" height="58" rx="6" fill="#22D3EE" opacity="0.85" />
        </g>
      )}

      {/* ==================== 5. MODERN TECH STARTUP OFFICE ==================== */}
      {background === 'office' && (
        <g>
          <rect x="0" y="0" width="1920" height="760" fill={timeOfDay === 'night' ? '#0F172A' : '#F1F5F9'} />
          <rect x="0" y="0" width="1920" height="760" fill="url(#tech-grid)" />
          <rect x="0" y="760" width="1920" height="320" fill={timeOfDay === 'night' ? '#1E293B' : '#CBD5E1'} stroke={INK} strokeWidth={LINE} />

          {/* Floor-to-ceiling Smart City Window */}
          <rect x="110" y="96" width="1020" height="450" rx="18" fill={`url(#sky-${timeOfDay})`} stroke={INK} strokeWidth={LINE + 1} />
          <g fill={p.buildingB} stroke={INK} strokeWidth={THIN + 0.8}>
            <rect x="150" y="340" width="125" height="206" rx="6" />
            <rect x="305" y="240" width="150" height="306" rx="6" />
            <rect x="485" y="300" width="135" height="246" rx="6" />
            <rect x="655" y="210" width="175" height="336" rx="6" />
            <rect x="860" y="280" width="155" height="266" rx="6" />
          </g>
          <line x1="455" y1="96" x2="455" y2="546" stroke={INK} strokeWidth={LINE} />
          <line x1="800" y1="96" x2="800" y2="546" stroke={INK} strokeWidth={LINE} />

          {/* Sleek Holographic Glass Metrics Board */}
          <g transform="translate(1220, 125)">
            <rect x="0" y="0" width="570" height="360" rx="20" fill="#0F172A" stroke={INK} strokeWidth={LINE + 1} />
            <rect x="14" y="14" width="542" height="332" rx="12" fill="#1E293B" />
            <polyline
              points="55,275 165,220 265,245 385,125 505,70"
              fill="none"
              stroke="#22D3EE"
              strokeWidth="10"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <circle cx="505" cy="70" r="14" fill={accentColor} stroke={INK} strokeWidth={THIN + 1} />
            <rect x="52" y="44" width="140" height="14" rx="7" fill="#38BDF8" opacity="0.7" />
          </g>

          {/* Modern Standing Desk */}
          <rect x="170" y="645" width="640" height="150" rx="16" fill="#334155" stroke={INK} strokeWidth={LINE} />
          <rect x="170" y="645" width="640" height="16" rx="6" fill={p.neon} opacity="0.75" />
          <rect x="250" y="510" width="220" height="135" rx="12" fill="#0F172A" stroke={INK} strokeWidth={LINE} />
          <rect x="266" y="526" width="188" height="102" rx="6" fill="#38BDF8" opacity="0.85" />
        </g>
      )}

      {/* ==================== 6. CYBER-CLEAN ABSTRACT ==================== */}
      {background === 'abstract' && (
        <g>
          <rect
            x="0"
            y="0"
            width="1920"
            height="1080"
            fill={
              timeOfDay === 'night'
                ? '#0B1120'
                : timeOfDay === 'sunset'
                  ? '#1E1B4B'
                  : '#F8FAFC'
            }
          />
          <rect x="0" y="0" width="1920" height="1080" fill="url(#tech-grid)" />

          {/* Glowing Concentric Tech Rings */}
          <g transform="translate(960, 520)">
            <circle
              cx="0"
              cy="0"
              r="420"
              fill="none"
              stroke={primaryColor}
              strokeWidth="3"
              strokeDasharray="24 18"
              opacity={timeOfDay === 'day' ? 0.35 : 0.45}
              transform={`rotate(${frame * 0.25})`}
            />
            <circle
              cx="0"
              cy="0"
              r="290"
              fill="none"
              stroke="#A855F7"
              strokeWidth="3"
              strokeDasharray="14 14"
              opacity={timeOfDay === 'day' ? 0.28 : 0.4}
              transform={`rotate(${-frame * 0.35})`}
            />
            <circle cx="0" cy="0" r="190" fill={primaryColor} opacity="0.09" />
          </g>

          {/* Floating Tech Geometric Nodes */}
          <g transform={`translate(220, ${220 + Math.sin(frame * 0.06) * 18})`}>
            <polygon
              points="55,0 110,32 110,96 55,128 0,96 0,32"
              fill={primaryColor}
              fillOpacity="0.22"
              stroke={primaryColor}
              strokeWidth="4"
            />
          </g>

          <g transform={`translate(1590, ${175 + Math.cos(frame * 0.05) * 16})`}>
            <rect
              x="0"
              y="0"
              width="116"
              height="116"
              rx="22"
              transform="rotate(14 58 58)"
              fill={accentColor}
              fillOpacity="0.25"
              stroke={accentColor}
              strokeWidth="4"
            />
          </g>

          {/* Subtle Horizon Shadow */}
          <ellipse cx="960" cy="925" rx="680" ry="62" fill={primaryColor} opacity="0.1" />
        </g>
      )}

      <rect x="0" y="0" width="1920" height="1080" fill={p.ambientOverlay} />
    </svg>
  );
};
