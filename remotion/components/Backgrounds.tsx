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

      {/* ==================== 7. CINEMATIC OCEAN (PRACHUAP / BANG LAMUNG / SATTAHIP) ==================== */}
      {background === 'ocean' && (
        <g>
          <defs>
            <linearGradient id={`ocean-sky-${timeOfDay}`} x1="0" y1="0" x2="0" y2="1">
              <stop
                offset="0%"
                stopColor={
                  timeOfDay === 'sunset'
                    ? '#0F3D56'
                    : timeOfDay === 'night'
                      ? '#041224'
                      : '#0E7490'
                }
              />
              <stop
                offset="55%"
                stopColor={
                  timeOfDay === 'sunset'
                    ? '#EA580C'
                    : timeOfDay === 'night'
                      ? '#0F2942'
                      : '#38BDF8'
                }
              />
              <stop
                offset="100%"
                stopColor={
                  timeOfDay === 'sunset'
                    ? '#FDE047'
                    : timeOfDay === 'night'
                      ? '#134E4A'
                      : '#FEF3C7'
                }
              />
            </linearGradient>
            <linearGradient id={`ocean-sea-${timeOfDay}`} x1="0" y1="0" x2="0" y2="1">
              <stop
                offset="0%"
                stopColor={
                  timeOfDay === 'sunset'
                    ? '#0F766E'
                    : timeOfDay === 'night'
                      ? '#082F49'
                      : '#0284C7'
                }
              />
              <stop
                offset="100%"
                stopColor={
                  timeOfDay === 'sunset'
                    ? '#0B3B49'
                    : timeOfDay === 'night'
                      ? '#041526'
                      : '#0F4C75'
                }
              />
            </linearGradient>
          </defs>

          {/* Sky */}
          <rect x="0" y="0" width="1920" height="580" fill={`url(#ocean-sky-${timeOfDay})`} />

          {/* Glowing Sun / Golden Hour Orb */}
          <circle
            cx="960"
            cy={timeOfDay === 'sunset' ? 495 : timeOfDay === 'day' ? 280 : 210}
            r={timeOfDay === 'sunset' ? 145 : 85}
            fill={timeOfDay === 'night' ? '#FEF9C3' : '#FDE68A'}
            opacity={timeOfDay === 'sunset' ? 0.32 : 0.22}
          />
          <circle
            cx="960"
            cy={timeOfDay === 'sunset' ? 495 : timeOfDay === 'day' ? 280 : 210}
            r={timeOfDay === 'sunset' ? 88 : 54}
            fill={timeOfDay === 'night' ? '#FEF9C3' : '#FEF08A'}
          />

          {/* Distant Coastal Mountains (Prachuap / Sattahip Headland Silhouette) */}
          <path
            d="M0,580 L0,470 Q180,380 390,465 Q560,520 710,580 Z"
            fill={timeOfDay === 'sunset' ? '#134E4A' : '#0F2942'}
            opacity="0.72"
          />
          <path
            d="M1260,580 Q1460,460 1680,415 Q1820,395 1920,445 L1920,580 Z"
            fill={timeOfDay === 'sunset' ? '#115E59' : '#0F2942'}
            opacity="0.68"
          />

          {/* Ocean Surface */}
          <rect x="0" y="575" width="1920" height="295" fill={`url(#ocean-sea-${timeOfDay})`} />

          {/* Golden Sun Shimmer Path across Waves */}
          {[0, 1, 2, 3, 4, 5, 6].map((wi) => {
            const wy = 602 + wi * 34;
            const ww = 160 + wi * 52 + Math.sin(frame * 0.1 + wi) * 28;
            const wx = 960 - ww / 2 + Math.cos(frame * 0.08 + wi) * 16;
            return (
              <rect
                key={wi}
                x={wx}
                y={wy}
                width={ww}
                height="9"
                rx="4.5"
                fill={timeOfDay === 'night' ? '#38BDF8' : '#FDE047'}
                opacity={0.58 - wi * 0.06}
              />
            );
          })}

          {/* Gentle Rolling Wave Foam Lines */}
          {[640, 720, 810].map((ly, li) => (
            <path
              key={li}
              d={`M-40,${ly} Q480,${ly - 12 + Math.sin(frame * 0.07 + li) * 8} 960,${ly} T1960,${ly}`}
              fill="none"
              stroke="#E0F2FE"
              strokeWidth="4"
              opacity={0.35 + li * 0.14}
            />
          ))}

          {/* Warm Coastal Beach Shore */}
          <path
            d="M0,855 Q520,825 1040,860 T1920,842 L1920,1080 L0,1080 Z"
            fill={timeOfDay === 'night' ? '#1E293B' : timeOfDay === 'sunset' ? '#B45309' : '#E7CBA9'}
            stroke={INK}
            strokeWidth={LINE}
          />
          <path
            d="M0,855 Q520,825 1040,860 T1920,842"
            fill="none"
            stroke="#FFFBEB"
            strokeWidth="8"
            opacity="0.65"
          />

          {/* Framing Coastal Palm Silhouettes */}
          <g fill="#0B1F2A" opacity="0.82">
            <path d="M-20,1080 Q40,620 115,310 L145,320 Q85,620 35,1080 Z" />
            <path d="M128,318 Q245,250 365,305 Q255,295 140,332 Z" />
            <path d="M128,318 Q220,330 325,405 Q225,365 130,336 Z" />
            <path d="M124,314 Q45,245 -30,290 Q45,280 118,326 Z" />
          </g>
        </g>
      )}

      {/* ==================== 8. RMUTR WANG KLAI KANGWON CAMPUS ==================== */}
      {background === 'campus' && (
        <g>
          <rect x="0" y="0" width="1920" height="740" fill={`url(#sky-${timeOfDay})`} />
          {/* Warm Morning Sun Rays */}
          <circle cx="1620" cy="185" r="95" fill="#FDE047" opacity="0.28" />
          <circle cx="1620" cy="185" r="56" fill="#FEF08A" stroke={INK} strokeWidth={THIN + 1} />

          {/* Main Thai University Academic Building */}
          <g stroke={INK} strokeWidth={LINE} strokeLinejoin="round">
            <rect x="240" y="295" width="1440" height="450" rx="14" fill="#FFFBEB" />
            {/* Terracotta Classic Campus Roof */}
            <polygon points="190,305 960,165 1730,305" fill="#C2410C" />
            <polygon points="680,295 960,185 1240,295" fill="#EA580C" />
            {/* Campus Crest Medallion */}
            <circle cx="960" cy="245" r="28" fill="#FACC15" stroke={INK} strokeWidth={THIN + 1} />

            {/* Pillars & Windows */}
            {[320, 480, 640, 1280, 1440, 1600].map((wx) => (
              <g key={wx}>
                <rect x={wx - 36} y="365" width="72" height="115" rx="8" fill="#38BDF8" fillOpacity="0.6" />
                <rect x={wx - 36} y="520" width="72" height="125" rx="8" fill="#0284C7" fillOpacity="0.45" />
              </g>
            ))}
            {/* Central Grand Arch Entrance */}
            <path d="M840,745 L840,510 Q960,420 1080,510 L1080,745 Z" fill="#1E293B" />
            <rect x="760" y="340" width="400" height="62" rx="10" fill="#0F172A" />
            <text
              x="960"
              y="382"
              textAnchor="middle"
              fontSize="28"
              fontWeight="800"
              fill="#FDE047"
              fontFamily="Kanit, sans-serif"
            >
              RMUTR • WANG KLAI KANGWON
            </text>
          </g>

          {/* Campus Lawn & Walkway */}
          <rect x="0" y="740" width="1920" height="340" fill="#15803D" stroke={INK} strokeWidth={LINE} />
          <polygon points="780,740 1140,740 1440,1080 480,1080" fill="#E2E8F0" stroke={INK} strokeWidth={LINE} />

          {/* Campus Trees */}
          {[130, 1790].map((tx) => (
            <g key={tx} transform={`translate(${tx}, 520)`}>
              <rect x="-14" y="90" width="28" height="145" rx="8" fill="#78350F" stroke={INK} strokeWidth={LINE} />
              <circle cx="0" cy="60" r="82" fill="#16A34A" stroke={INK} strokeWidth={LINE} />
            </g>
          ))}
        </g>
      )}

      {/* ==================== 9. SPLIT STUDIO (ACT 2: ART & CINEMA vs TECH & AI) ==================== */}
      {background === 'split_studio' && (
        <g>
          {/* LEFT HALF: Warm Amber Film Color Grading Suite */}
          <rect x="0" y="0" width="960" height="1080" fill="#181210" />
          <rect x="0" y="0" width="960" height="1080" fill="url(#tech-grid)" opacity="0.6" />
          {/* Warm Amber Studio Glow */}
          <circle cx="440" cy="400" r="360" fill="#F59E0B" opacity="0.11" />

          {/* Color Grading Reference Monitor */}
          <g transform="translate(86, 155)">
            <rect x="0" y="0" width="760" height="440" rx="22" fill="#0F172A" stroke="#F59E0B" strokeWidth="4" />
            <rect x="20" y="20" width="720" height="255" rx="12" fill="#0B3B49" />
            {/* Mini Sunset Ocean Preview inside Color Monitor */}
            <rect x="20" y="20" width="720" height="145" rx="10" fill="#EA580C" opacity="0.65" />
            <circle cx="380" cy="145" r="44" fill="#FDE047" />
            <rect x="20" y="160" width="720" height="115" fill="#0F766E" opacity="0.85" />
            {/* 3 Color Wheels (Lift / Gamma / Gain) */}
            {[155, 380, 605].map((cx, wi) => (
              <g key={cx} transform={`translate(${cx}, 355)`}>
                <circle cx="0" cy="0" r="52" fill="#1E293B" stroke={wi === 0 ? '#14B8A6' : wi === 1 ? '#F59E0B' : '#38BDF8'} strokeWidth="4" />
                <circle cx={wi === 0 ? -12 : 14} cy={wi === 1 ? -10 : 8} r="10" fill="#F8FAFC" />
              </g>
            ))}
            <text x="34" y="424" fontSize="18" fontWeight="700" fill="#FCD34D" fontFamily="Consolas, monospace">
              S-LOG3 → S-CINETONE / REC.709 • SONY a6700
            </text>
          </g>

          {/* RIGHT HALF: Cool Cyan PC Hardware & AI Workstation */}
          <rect x="960" y="0" width="960" height="1080" fill="#091322" />
          <rect x="960" y="0" width="960" height="1080" fill="url(#tech-grid)" />
          <circle cx="1480" cy="400" r="360" fill="#06B6D4" opacity="0.12" />

          {/* Custom PC Case Blueprint & Spec Panel */}
          <g transform="translate(1075, 155)">
            <rect x="0" y="0" width="760" height="440" rx="22" fill="#0F172A" stroke="#06B6D4" strokeWidth="4" />
            {/* Motherboard & Ryzen CPU Block */}
            <rect x="38" y="40" width="310" height="360" rx="14" fill="#1E293B" stroke="#334155" strokeWidth="3" />
            <rect x="118" y="80" width="130" height="110" rx="12" fill="#0F172A" stroke="#22D3EE" strokeWidth="3.5" />
            <text x="183" y="130" textAnchor="middle" fontSize="22" fontWeight="800" fill="#22D3EE" fontFamily="Kanit, sans-serif">
              RYZEN 5
            </text>
            <text x="183" y="160" textAnchor="middle" fontSize="20" fontWeight="700" fill="#E2E8F0" fontFamily="Consolas, monospace">
              5600
            </text>
            {/* RTX 5060 Dual-Fan GPU */}
            <rect x="64" y="230" width="256" height="84" rx="10" fill="#0F172A" stroke="#10B981" strokeWidth="3.5" />
            <circle cx="136" cy="272" r="28" fill="none" stroke="#34D399" strokeWidth="4" strokeDasharray="12 8" transform={`rotate(${frame * 4} 136 272)`} />
            <circle cx="246" cy="272" r="28" fill="none" stroke="#34D399" strokeWidth="4" strokeDasharray="12 8" transform={`rotate(${frame * 4} 246 272)`} />
            <text x="192" y="365" textAnchor="middle" fontSize="22" fontWeight="800" fill="#34D399" fontFamily="Consolas, monospace">
              RTX 5060 • NVMe SSD
            </text>

            {/* AI Co-pilot Panel inside right monitor */}
            <rect x="384" y="40" width="338" height="360" rx="14" fill="#0B1120" stroke="#38BDF8" strokeWidth="2.5" />
            <text x="412" y="92" fontSize="24" fontWeight="800" fill="#38BDF8" fontFamily="Kanit, sans-serif">
              AI + HUMAN LOGIC
            </text>
            {[0, 1, 2, 3, 4].map((row) => (
              <rect
                key={row}
                x="412"
                y={124 + row * 46}
                width={row % 2 === 0 ? 260 : 195}
                height="18"
                rx="9"
                fill={row === 0 ? '#22D3EE' : row === 2 ? '#A855F7' : '#334155'}
                opacity="0.88"
              />
            ))}
          </g>

          {/* Center Luminous Split Divider */}
          <line x1="960" y1="0" x2="960" y2="1080" stroke="#F8FAFC" strokeWidth="4" opacity="0.45" />
          {/* Floor */}
          <rect x="0" y="790" width="1920" height="290" fill="#0B1120" stroke={INK} strokeWidth={LINE} />
        </g>
      )}

      {/* ==================== 10. COSMOS, EARTH & DOLPHINS (ACT 3: INTERSTELLAR VIBE) ==================== */}
      {background === 'cosmos' && (
        <g>
          <defs>
            <radialGradient id="cosmos-bg" cx="50%" cy="38%" r="72%">
              <stop offset="0%" stopColor="#123047" />
              <stop offset="55%" stopColor="#091326" />
              <stop offset="100%" stopColor="#020612" />
            </radialGradient>
          </defs>
          <rect x="0" y="0" width="1920" height="1080" fill="url(#cosmos-bg)" />

          {/* Twinkling Starfield */}
          {[
            [140, 110], [280, 210], [420, 95], [580, 180], [740, 80], [920, 140],
            [1120, 95], [1310, 175], [1490, 105], [1680, 195], [1810, 120],
            [210, 340], [490, 310], [820, 290], [1220, 320], [1590, 350], [1760, 410],
          ].map(([sx, sy], idx) => (
            <circle
              key={idx}
              cx={sx}
              cy={sy}
              r={idx % 3 === 0 ? 4.2 : 2.5}
              fill={idx % 4 === 0 ? '#FDE68A' : '#E0F2FE'}
              opacity={0.45 + 0.55 * Math.sin(frame * 0.08 + idx * 1.3)}
            />
          ))}

          {/* Glowing Rotating Earth Horizon in Upper Sky */}
          <g transform={`translate(960, 420) rotate(${frame * 0.12})`}>
            <circle cx="0" cy="0" r="245" fill="#0EA5E9" opacity="0.14" />
            <circle cx="0" cy="0" r="195" fill="#0C4A6E" stroke="#38BDF8" strokeWidth="4" />
            {/* Stylized glowing continents & orbital ring */}
            <path d="M-90,-60 Q-30,-110 40,-70 Q95,-20 55,40 Q-10,70 -85,15 Z" fill="#14B8A6" opacity="0.68" />
            <path d="M60,-95 Q125,-65 135,10 Q95,45 75,-15 Z" fill="#F59E0B" opacity="0.45" />
            <ellipse cx="0" cy="0" rx="310" ry="72" fill="none" stroke="#F59E0B" strokeWidth="3" strokeDasharray="16 12" opacity="0.65" />
          </g>

          {/* Midnight Bioluminescent Ocean + Leaping Dolphin Silhouettes */}
          <rect x="0" y="750" width="1920" height="330" fill="#062033" />
          <line x1="0" y1="750" x2="1920" y2="750" stroke="#22D3EE" strokeWidth="4" opacity="0.55" />

          {/* Graceful Leaping Dolphin Silhouettes */}
          {[
            { x: 260, y: 710, sc: 1.0 },
            { x: 1520, y: 725, sc: -0.95 },
          ].map((d, di) => (
            <g
              key={di}
              transform={`translate(${d.x}, ${d.y + Math.sin(frame * 0.09 + di * 2) * 14}) scale(${d.sc}, 1)`}
              opacity="0.82"
            >
              <path
                d="M-85,36 C-55,-24 25,-34 86,18 C66,18 48,14 28,20 C8,26 -16,42 -58,52 C-72,56 -88,68 -96,52 C-86,44 -82,40 -85,36 Z"
                fill="#38BDF8"
                stroke="#0F172A"
                strokeWidth="3.5"
              />
              {/* Dorsal fin */}
              <path d="M-6,-14 Q14,-44 26,-10 Z" fill="#38BDF8" stroke="#0F172A" strokeWidth="3" />
            </g>
          ))}
        </g>
      )}

      {/* ==================== 11. PRACHUAP CHILDHOOD HOMETOWN (ACT 1: EST. 1998) ==================== */}
      {background === 'hometown' && (
        <g>
          <defs>
            <linearGradient id="hometown-sky" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#0284C7" />
              <stop offset="52%" stopColor="#7DD3FC" />
              <stop offset="100%" stopColor="#FEF3C7" />
            </linearGradient>
          </defs>
          {/* Warm Nostalgic Morning Sky */}
          <rect x="0" y="0" width="1920" height="630" fill="url(#hometown-sky)" />
          <circle cx="1520" cy="215" r="105" fill="#FDE68A" opacity="0.32" />
          <circle cx="1520" cy="215" r="62" fill="#FEF08A" />

          {/* Prachuap Coastal Mountains & Full-Width Turquoise Bay Horizon */}
          <path d="M0,620 Q280,505 620,565 Q960,610 1280,455 Q1620,410 1920,460 L1920,630 L0,630 Z" fill="#0F766E" opacity="0.56" />
          <rect x="0" y="610" width="1920" height="165" fill="#0EA5E9" opacity="0.76" />
          {[650, 700, 745].map((wy, i) => (
            <line
              key={i}
              x1={1040 + i * 60}
              y1={wy}
              x2={1820 - i * 40}
              y2={wy}
              stroke="#FEF9C3"
              strokeWidth="4"
              opacity="0.45"
            />
          ))}

          {/* Green Coastal Lawn & Warm Garden Path */}
          <rect x="0" y="755" width="1920" height="325" fill="#15803D" stroke={INK} strokeWidth={LINE} />
          <path d="M0,755 L980,755 L1180,1080 L0,1080 Z" fill="#16A34A" />
          <polygon points="540,755 820,755 1120,1080 340,1080" fill="#E7D7C1" stroke={INK} strokeWidth={THIN + 1} />

          {/* Warm Thai Family Home Silhouette (Prachuap Khiri Khan, 1998) */}
          <g transform="translate(115, 290)" stroke={INK} strokeWidth={LINE} strokeLinejoin="round">
            {/* Main House Body */}
            <rect x="55" y="165" width="520" height="300" rx="10" fill="#FFFBEB" />
            {/* Warm Terracotta Gable Roof */}
            <polygon points="0,175 315,25 630,175" fill="#C2410C" />
            <polygon points="95,175 315,72 535,175" fill="#EA580C" />
            {/* Cozy Wooden Porch Pillars */}
            <rect x="110" y="295" width="20" height="170" fill="#92400E" />
            <rect x="500" y="295" width="20" height="170" fill="#92400E" />
            {/* Warm Glowing Windows & Wooden Front Door */}
            <rect x="155" y="235" width="96" height="92" rx="8" fill="#FEF08A" />
            <line x1="203" y1="235" x2="203" y2="327" stroke={INK} strokeWidth={THIN} />
            <line x1="155" y1="281" x2="251" y2="281" stroke={INK} strokeWidth={THIN} />
            <rect x="380" y="235" width="96" height="92" rx="8" fill="#FEF08A" />
            <line x1="428" y1="235" x2="428" y2="327" stroke={INK} strokeWidth={THIN} />
            <line x1="380" y1="281" x2="476" y2="281" stroke={INK} strokeWidth={THIN} />
            <rect x="275" y="315" width="84" height="150" rx="8" fill="#92400E" />
            <circle cx="342" cy="395" r="5" fill="#FDE047" />
          </g>

          {/* Warm Coastal Palm Trees */}
          <g fill="#065F46" stroke={INK} strokeWidth={THIN}>
            <rect x="1690" y="450" width="24" height="320" rx="8" fill="#78350F" />
            <path d="M1702,455 Q1580,395 1480,455 Q1590,445 1702,475 Z" />
            <path d="M1702,455 Q1820,390 1910,455 Q1810,445 1702,475 Z" />
            <path d="M1702,455 Q1620,330 1540,365 Q1630,385 1702,465 Z" />
          </g>
        </g>
      )}

      <rect x="0" y="0" width="1920" height="1080" fill={p.ambientOverlay} />
    </svg>
  );
};
