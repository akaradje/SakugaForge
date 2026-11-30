import React from 'react';
import { spring, useCurrentFrame, useVideoConfig } from 'remotion';
import type { SceneInfoCard } from '../../shared/schema';
import { FONT_BODY, FONT_HEADING } from '../fonts';

interface InfoCardProps {
  card: SceneInfoCard;
  primaryColor?: string;
  accentColor?: string;
}

const INK = '#0F172A';

export const InfoCard: React.FC<InfoCardProps> = ({
  card,
  primaryColor = '#06B6D4',
  accentColor = '#FACC15',
}) => {
  const frame = useCurrentFrame();
  const { fps, width } = useVideoConfig();
  const isVertical = width < 1200;

  const popIn = spring({
    frame: Math.max(0, frame - 5),
    fps,
    config: { damping: 14, stiffness: 170, mass: 0.85 },
  });

  const maxNumeric = Math.max(
    1,
    ...card.items.map((item) => item.numericValue ?? 0)
  );

  return (
    <div
      style={{
        position: 'absolute',
        // TikTok 9:16 Safe Zone: clear of top 240px nav & right 185px button rail!
        top: isVertical ? 360 : 146,
        left: isVertical ? 52 : 60,
        width: isVertical ? width - 235 : 670,
        transform: `translateY(${(1 - popIn) * 54}px) scale(${0.88 + popIn * 0.12})`,
        opacity: popIn,
        backgroundColor: '#FFFDF7',
        border: `4.5px solid ${INK}`,
        borderRadius: 24,
        overflow: 'hidden',
        boxShadow: `8px 8px 0px ${INK}`,
        zIndex: 30,
      }}
    >
      {/* Sleek Tech Window Top Strip */}
      <div
        style={{
          backgroundColor: INK,
          padding: '10px 24px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
        <div style={{ display: 'flex', gap: 8 }}>
          <div style={{ width: 12, height: 12, borderRadius: '50%', backgroundColor: '#FB7185' }} />
          <div style={{ width: 12, height: 12, borderRadius: '50%', backgroundColor: '#FACC15' }} />
          <div style={{ width: 12, height: 12, borderRadius: '50%', backgroundColor: '#34D399' }} />
        </div>
        <span
          style={{
            fontFamily: FONT_HEADING,
            fontSize: 15,
            fontWeight: 700,
            color: '#94A3B8',
            letterSpacing: '0.08em',
          }}
        >
          AI INSIGHT PANEL
        </span>
      </div>

      <div style={{ padding: isVertical ? '22px 26px' : '24px 32px' }}>
        {/* Card Title */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 12,
            borderBottom: `3px solid #E2E8F0`,
            paddingBottom: 14,
            marginBottom: 18,
          }}
        >
          <div
            style={{
              width: 12,
              height: 34,
              borderRadius: 6,
              backgroundColor: primaryColor,
              border: `2.5px solid ${INK}`,
            }}
          />
          <div
            style={{
              fontFamily: FONT_HEADING,
              fontSize: isVertical ? 32 : 35,
              fontWeight: 800,
              color: INK,
              lineHeight: 1.2,
            }}
          >
            {card.title}
          </div>
        </div>

        {/* Items / Bar Chart */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {card.items.map((item, idx) => {
            const barSpring = spring({
              frame: Math.max(0, frame - 12 - idx * 5),
              fps,
              config: { damping: 15, stiffness: 125 },
            });

            const ratio =
              card.chartType === 'bar' && typeof item.numericValue === 'number'
                ? Math.max(0.08, item.numericValue / maxNumeric)
                : 0;

            return (
              <div key={idx} style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    fontFamily: FONT_BODY,
                  }}
                >
                  <span
                    style={{
                      fontSize: isVertical ? 25 : 26,
                      fontWeight: item.highlight ? 700 : 600,
                      color: INK,
                    }}
                  >
                    {item.label}
                  </span>
                  <span
                    style={{
                      fontFamily: FONT_HEADING,
                      fontSize: isVertical ? 26 : 28,
                      fontWeight: 800,
                      color: item.highlight ? INK : '#0F172A',
                      backgroundColor: item.highlight ? accentColor : '#F1F5F9',
                      padding: '2px 13px',
                      borderRadius: 10,
                      border: `2.5px solid ${INK}`,
                    }}
                  >
                    {item.value}
                  </span>
                </div>

                {card.chartType === 'bar' && (
                  <div
                    style={{
                      width: '100%',
                      height: 22,
                      backgroundColor: '#E2E8F0',
                      border: `2.8px solid ${INK}`,
                      borderRadius: 11,
                      overflow: 'hidden',
                    }}
                  >
                    <div
                      style={{
                        width: `${Math.round(ratio * barSpring * 100)}%`,
                        height: '100%',
                        background: item.highlight
                          ? `linear-gradient(90deg, ${primaryColor}, #7C3AED)`
                          : idx % 2 === 0
                            ? '#0EA5E9'
                            : '#10B981',
                        borderRight: `2.8px solid ${INK}`,
                      }}
                    />
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {card.footer && (
          <div
            style={{
              marginTop: 18,
              paddingTop: 12,
              borderTop: `2.5px dashed #94A3B8`,
              fontFamily: FONT_BODY,
              fontSize: 21,
              fontWeight: 700,
              color: '#334155',
            }}
          >
            ⚡ {card.footer}
          </div>
        )}
      </div>
    </div>
  );
};
