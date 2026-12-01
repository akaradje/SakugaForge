import React from 'react';
import { AbsoluteFill, useVideoConfig } from 'remotion';
import type { EpisodeScript, SceneCharacter } from '../../shared/schema';
import { FONT_BODY, FONT_HEADING } from '../fonts';
import { Backgrounds } from './Backgrounds';
import { Character } from './Character';

interface ThumbnailProps {
  script: EpisodeScript;
}

const INK = '#0F172A';

export const Thumbnail: React.FC<ThumbnailProps> = ({ script }) => {
  const { width, height } = useVideoConfig();
  const isVertical = height > width;

  const primaryColor = script.theme?.primaryColor || '#06B6D4';
  const accentColor = script.theme?.accentColor || '#FACC15';
  const thumb = script.thumbnail;

  const allChars = script.chapters
    .flatMap((c) => c.scenes)
    .flatMap((s) => s.characters);

  const firstMainChar = allChars.find((ch) => ch.role === 'main');
  const firstAiBot = allChars.find(
    (ch) =>
      ch.archetype === 'ai_bot' ||
      `${ch.id} ${ch.name}`.toLowerCase().includes('bot') ||
      `${ch.id} ${ch.name}`.toLowerCase().includes('ai') ||
      `${ch.id} ${ch.name}`.toLowerCase().includes('บิท')
  );

  const isDocPortrait = firstMainChar?.archetype === 'top_filmmaker';
  const heroChar: SceneCharacter = {
    id: 'thumb-hero',
    name: firstMainChar?.name || 'นีโอ',
    role: 'main',
    archetype: firstMainChar?.archetype || 'tech_host',
    position: 'right',
    flip: false,
    expression: thumb?.expression || (isDocPortrait ? 'neutral' : 'shock'),
    pose: isDocPortrait ? 'idle' : 'point',
    prop: thumb?.prop || (isDocPortrait ? 'camera' : 'ai_orb'),
    shirtColor: firstMainChar?.shirtColor || (isDocPortrait ? '#CBD5E1' : '#1E293B'),
    accentColor: firstMainChar?.accentColor || primaryColor,
    hairColor: firstMainChar?.hairColor || '#111827',
    speaking: false,
  };

  const botChar: SceneCharacter | null = firstAiBot
    ? {
        id: 'thumb-bot',
        name: firstAiBot.name,
        role: 'npc',
        archetype: 'ai_bot',
        position: 'right',
        flip: true,
        expression: 'happy',
        pose: 'idle',
        prop: 'none',
        accentColor: firstAiBot.accentColor || '#22D3EE',
        speaking: false,
      }
    : null;

  const headline = thumb?.headline || script.title;
  const badge = thumb?.badge || 'AI & TECH';
  const bgType = thumb?.background || 'abstract';

  return (
    <AbsoluteFill style={{ overflow: 'hidden', backgroundColor: '#0B1120' }}>
      <Backgrounds
        background={bgType}
        timeOfDay={bgType === 'ocean' ? 'sunset' : 'night'}
        primaryColor={primaryColor}
        accentColor={accentColor}
      />

      {/* Sleek Cyber Frame */}
      <div
        style={{
          position: 'absolute',
          inset: isVertical ? 26 : 22,
          border: `6px solid ${primaryColor}`,
          borderRadius: 28,
          boxShadow: `inset 0 0 36px rgba(6, 182, 212, 0.25)`,
          pointerEvents: 'none',
          zIndex: 50,
        }}
      />

      {isVertical ? (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '105px 60px 85px',
          }}
        >
          <div
            style={{
              backgroundColor: accentColor,
              color: INK,
              border: `5px solid ${INK}`,
              borderRadius: 20,
              padding: '12px 36px',
              fontFamily: FONT_HEADING,
              fontSize: 42,
              fontWeight: 800,
              boxShadow: `7px 7px 0px ${INK}`,
              transform: 'rotate(-1.8deg)',
            }}
          >
            ⚡ {badge}
          </div>

          <div
            style={{
              backgroundColor: '#FFFDF7',
              border: `6px solid ${INK}`,
              borderRadius: 30,
              padding: '34px 38px',
              boxShadow: `12px 12px 0px ${primaryColor}`,
              textAlign: 'center',
              width: '100%',
            }}
          >
            <div
              style={{
                fontFamily: FONT_HEADING,
                fontSize: 80,
                fontWeight: 800,
                color: INK,
                lineHeight: 1.18,
              }}
            >
              {headline}
            </div>
            {script.subtitle && (
              <div
                style={{
                  marginTop: 16,
                  fontFamily: FONT_BODY,
                  fontSize: 36,
                  fontWeight: 700,
                  color: '#0284C7',
                }}
              >
                {script.subtitle}
              </div>
            )}
          </div>

          <div style={{ display: 'flex', alignItems: 'flex-end', gap: -30 }}>
            <div style={{ transform: 'scale(1.65)', transformOrigin: 'bottom center' }}>
              <Character character={heroChar} animateEntrance={false} />
            </div>
            {botChar && (
              <div style={{ transform: 'scale(1.15)', transformOrigin: 'bottom center', marginBottom: 40 }}>
                <Character character={botChar} animateEntrance={false} />
              </div>
            )}
          </div>
        </div>
      ) : (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '64px 80px',
          }}
        >
          {/* Left: Badge + Impactful Headline Card */}
          <div
            style={{
              width: '55%',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'flex-start',
              gap: 24,
              zIndex: 20,
            }}
          >
            <div
              style={{
                backgroundColor: accentColor,
                color: INK,
                border: `5px solid ${INK}`,
                borderRadius: 18,
                padding: '10px 30px',
                fontFamily: FONT_HEADING,
                fontSize: 38,
                fontWeight: 800,
                boxShadow: `7px 7px 0px ${INK}`,
                transform: 'rotate(-1.5deg)',
              }}
            >
              ⚡ {badge}
            </div>

            <div
              style={{
                backgroundColor: '#FFFDF7',
                border: `6px solid ${INK}`,
                borderRadius: 30,
                padding: '34px 42px',
                boxShadow: `12px 12px 0px ${primaryColor}`,
              }}
            >
              <div
                style={{
                  fontFamily: FONT_HEADING,
                  fontSize: 82,
                  fontWeight: 800,
                  color: INK,
                  lineHeight: 1.16,
                }}
              >
                {headline}
              </div>
              {script.subtitle && (
                <div
                  style={{
                    marginTop: 16,
                    fontFamily: FONT_BODY,
                    fontSize: 34,
                    fontWeight: 700,
                    color: '#0284C7',
                  }}
                >
                  {script.subtitle}
                </div>
              )}
            </div>
          </div>

          {/* Right: Neo Tech Host + Floating B1T AI Bot Duo */}
          <div
            style={{
              width: '44%',
              position: 'relative',
              display: 'flex',
              justifyContent: 'center',
              alignItems: 'flex-end',
              height: '100%',
              paddingBottom: 12,
              zIndex: 20,
            }}
          >
            {/* Soft Cyber Spotlight Halo behind characters for strong separation */}
            <div
              style={{
                position: 'absolute',
                width: 680,
                height: 680,
                borderRadius: '50%',
                background: `radial-gradient(circle, ${primaryColor}55 0%, rgba(124, 58, 237, 0.18) 48%, transparent 72%)`,
                top: '50%',
                left: '50%',
                transform: 'translate(-50%, -48%)',
                pointerEvents: 'none',
              }}
            />
            {botChar && (
              <div
                style={{
                  position: 'absolute',
                  right: 10,
                  top: 65,
                  transform: 'scale(0.95)',
                  zIndex: 25,
                }}
              >
                <Character character={botChar} animateEntrance={false} />
              </div>
            )}
            <div
              style={{
                transform: 'scale(1.68)',
                transformOrigin: 'bottom center',
                marginRight: botChar ? 120 : 0,
              }}
            >
              <Character character={heroChar} animateEntrance={false} />
            </div>
          </div>
        </div>
      )}
    </AbsoluteFill>
  );
};
