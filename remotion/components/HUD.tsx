import React from 'react';
import { interpolate, spring, useVideoConfig } from 'remotion';
import type { HudConfig } from '../../shared/schema';
import { FONT_HEADING } from '../fonts';

interface HUDProps {
  config: HudConfig;
  day: number;
  prevValue: number;
  targetValue: number;
  delta?: number;
  deltaText?: string;
  sceneFrame: number;
}

const INK = '#0F172A';

export const HUD: React.FC<HUDProps> = ({
  config,
  day,
  prevValue,
  targetValue,
  delta,
  deltaText,
  sceneFrame,
}) => {
  const { fps, width } = useVideoConfig();
  const isVertical = width < 1200;

  if (!config.enabled) return null;

  const rollProgress = interpolate(sceneFrame, [0, 24], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const displayValue = Math.round(
    prevValue + (targetValue - prevValue) * rollProgress
  );

  const computedDelta =
    typeof delta === 'number' && delta !== 0
      ? delta
      : targetValue - prevValue;

  const showDelta =
    (computedDelta !== 0 || Boolean(deltaText)) && sceneFrame < 75;

  const popupSpring = spring({
    frame: Math.max(0, sceneFrame - 4),
    fps,
    config: { damping: 12, stiffness: 190 },
  });

  const popupY = interpolate(sceneFrame, [4, 70], [0, -34], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const popupOpacity = interpolate(sceneFrame, [45, 72], [1, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  const isPositive = computedDelta >= 0;
  const formattedDelta =
    deltaText ||
    `${isPositive ? '+' : ''}${config.currencySymbol}${computedDelta.toLocaleString('th-TH')}`;

  return (
    <div
      style={{
        position: 'absolute',
        // TikTok 9:16 Safe Zone: below top 235px nav bar & well above right action rail (Y=840)
        top: isVertical ? 236 : 34,
        right: isVertical ? 44 : 42,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'flex-end',
        gap: 10,
        zIndex: 40,
        fontFamily: FONT_HEADING,
      }}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 14,
          backgroundColor: 'rgba(15, 23, 42, 0.94)',
          border: `3.5px solid #38BDF8`,
          borderRadius: 20,
          padding: isVertical ? '10px 20px' : '10px 24px',
          boxShadow: `5px 5px 0px ${INK}`,
        }}
      >
        {/* Phase / Day / Level Pill */}
        <div
          style={{
            backgroundColor: '#06B6D4',
            border: `3px solid ${INK}`,
            borderRadius: 12,
            padding: '5px 14px',
            display: 'flex',
            alignItems: 'baseline',
            gap: 7,
          }}
        >
          <span
            style={{
              fontSize: isVertical ? 19 : 21,
              fontWeight: 700,
              color: INK,
            }}
          >
            {config.dayLabel}
          </span>
          <span
            style={{
              fontSize: isVertical ? 28 : 30,
              fontWeight: 800,
              color: INK,
            }}
          >
            {day}
          </span>
        </div>

        {/* Metric Counter */}
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'flex-end',
            minWidth: isVertical ? 136 : 164,
          }}
        >
          <span
            style={{
              fontSize: 15,
              fontWeight: 600,
              color: '#94A3B8',
              lineHeight: 1.1,
            }}
          >
            {config.metricLabel}
          </span>
          <span
            style={{
              fontSize: isVertical ? 32 : 36,
              fontWeight: 800,
              color: displayValue < 0 ? '#FB7185' : '#34D399',
              lineHeight: 1.15,
            }}
          >
            {config.currencySymbol}
            {displayValue.toLocaleString('th-TH')}
          </span>
        </div>
      </div>

      {/* Floating +/- Delta Popup */}
      {showDelta && (
        <div
          style={{
            transform: `translateY(${popupY}px) scale(${popupSpring})`,
            opacity: popupOpacity,
            backgroundColor: isPositive ? '#10B981' : '#EF4444',
            color: '#FFFFFF',
            border: `3.5px solid ${INK}`,
            borderRadius: 14,
            padding: '5px 16px',
            fontSize: isVertical ? 25 : 27,
            fontWeight: 800,
            boxShadow: `4px 4px 0px ${INK}`,
          }}
        >
          {formattedDelta}
        </div>
      )}
    </div>
  );
};
