import React from 'react';
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from 'remotion';
import type { BackgroundType, TimeOfDay } from '../../shared/schema';

interface CinemaAtmosphereProps {
  background: BackgroundType;
  timeOfDay: TimeOfDay;
  primaryColor?: string;
  accentColor?: string;
}

const MOTES = [
  { x: 0.08, y: 0.22, r: 6, speed: 0.35, phase: 0.4 },
  { x: 0.19, y: 0.64, r: 10, speed: 0.25, phase: 1.7 },
  { x: 0.28, y: 0.34, r: 5, speed: 0.42, phase: 2.9 },
  { x: 0.41, y: 0.18, r: 8, speed: 0.28, phase: 0.9 },
  { x: 0.54, y: 0.52, r: 12, speed: 0.22, phase: 3.6 },
  { x: 0.67, y: 0.28, r: 6, speed: 0.38, phase: 4.5 },
  { x: 0.76, y: 0.61, r: 9, speed: 0.26, phase: 5.1 },
  { x: 0.85, y: 0.24, r: 7, speed: 0.34, phase: 1.2 },
  { x: 0.92, y: 0.48, r: 11, speed: 0.24, phase: 2.4 },
  { x: 0.34, y: 0.74, r: 5, speed: 0.31, phase: 4.0 },
  { x: 0.62, y: 0.78, r: 7, speed: 0.29, phase: 0.7 },
  { x: 0.14, y: 0.44, r: 8, speed: 0.33, phase: 3.1 },
];

/**
 * Adds subtle A24/Kurzgesagt-style atmospheric depth particles:
 * - Warm golden sun bokeh motes on ocean/hometown/campus/sunset scenes
 * - Slow twinkling cosmic stardust on cosmos scenes
 * - Soft cyber data motes on lab/split_studio/office night scenes
 */
export const CinemaAtmosphere: React.FC<CinemaAtmosphereProps> = ({
  background,
  timeOfDay,
  primaryColor = '#06B6D4',
  accentColor = '#F59E0B',
}) => {
  const frame = useCurrentFrame();
  const { width, height } = useVideoConfig();

  const isWarm =
    timeOfDay === 'sunset' ||
    background === 'hometown' ||
    background === 'campus' ||
    background === 'ocean';
  const isTech =
    background === 'lab' ||
    background === 'split_studio' ||
    background === 'abstract';

  const colorA = isWarm ? '#FDE68A' : isTech ? primaryColor : '#E0F2FE';
  const colorB = isWarm ? accentColor : isTech ? '#A855F7' : '#BAE6FD';

  return (
    <AbsoluteFill style={{ pointerEvents: 'none', zIndex: 26 }}>
      <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`}>
        {MOTES.map((m, i) => {
          const cx =
            ((m.x * width + Math.sin(frame * 0.015 + m.phase) * 34) + width) %
            width;
          const cy =
            ((m.y * height - frame * m.speed) % height + height) % height;
          const op = 0.14 + 0.18 * (0.5 + 0.5 * Math.sin(frame * 0.06 + m.phase));
          return (
            <circle
              key={i}
              cx={cx}
              cy={cy}
              r={m.r}
              fill={i % 2 === 0 ? colorA : colorB}
              opacity={op}
            />
          );
        })}
      </svg>
    </AbsoluteFill>
  );
};
