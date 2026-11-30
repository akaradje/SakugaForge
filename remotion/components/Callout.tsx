import React from 'react';
import { spring, useCurrentFrame, useVideoConfig } from 'remotion';
import type { SceneCallout } from '../../shared/schema';
import { FONT_HEADING } from '../fonts';

interface CalloutProps {
  callout: SceneCallout;
  primaryColor?: string;
  accentColor?: string;
}

const INK = '#0F172A';

export const Callout: React.FC<CalloutProps> = ({
  callout,
  primaryColor = '#06B6D4',
  accentColor = '#FACC15',
}) => {
  const frame = useCurrentFrame();
  const { fps, width } = useVideoConfig();
  const isVertical = width < 1200;

  const pop = spring({
    frame: Math.max(0, frame - 4),
    fps,
    config: { damping: 11, stiffness: 200 },
  });

  const isShout = callout.style === 'shout';
  const isBadge = callout.style === 'badge';
  const bgColor = isShout
    ? accentColor
    : isBadge
      ? INK
      : '#FFFFFF';
  const textColor = isBadge ? '#FFFFFF' : INK;
  const borderColor = isBadge ? primaryColor : INK;

  const positionStyle: React.CSSProperties =
    callout.position === 'left'
      ? { left: isVertical ? 52 : 88, top: isVertical ? 410 : 205 }
      : callout.position === 'right'
        ? { right: isVertical ? 185 : 88, top: isVertical ? 410 : 205 }
        : {
            left: isVertical ? '46%' : '50%',
            top: isVertical ? 365 : 118,
            transform: `translateX(-50%) scale(${pop}) rotate(${isShout ? -2 : 0}deg)`,
          };

  return (
    <div
      style={{
        position: 'absolute',
        zIndex: 35,
        transform:
          callout.position === 'top'
            ? undefined
            : `scale(${pop}) rotate(${isShout ? -2 : 0}deg)`,
        ...positionStyle,
      }}
    >
      <div
        style={{
          backgroundColor: bgColor,
          color: textColor,
          border: `4.5px solid ${borderColor}`,
          borderRadius: isShout ? 18 : 26,
          padding: isVertical ? '14px 28px' : '14px 34px',
          boxShadow: `6px 6px 0px ${INK}`,
          fontFamily: FONT_HEADING,
          fontSize: isVertical ? 40 : 44,
          fontWeight: 800,
          lineHeight: 1.2,
          maxWidth: isVertical ? 900 : 800,
          textAlign: 'center',
          whiteSpace: 'pre-wrap',
        }}
      >
        {callout.style === 'thought' ? `💭 ${callout.text}` : callout.text}
      </div>
    </div>
  );
};
