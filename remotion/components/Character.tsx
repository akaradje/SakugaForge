import React from 'react';
import { spring, useCurrentFrame, useVideoConfig } from 'remotion';
import type {
  CharacterArchetype,
  CharacterExpression,
  CharacterProp,
  SceneCharacter,
} from '../../shared/schema';

interface CharacterProps {
  character: SceneCharacter;
  scale?: number;
  animateEntrance?: boolean;
  voiceAmp?: number;
}

const INK = '#0F172A';
const OUTER_STROKE = 5;
const DETAIL_STROKE = 3.2;

function resolveArchetype(character: SceneCharacter): CharacterArchetype {
  if (character.archetype) return character.archetype;
  const tag = `${character.id} ${character.name}`.toLowerCase();
  if (
    tag.includes('bot') ||
    tag.includes('ai') ||
    tag.includes('robot') ||
    tag.includes('b1t') ||
    tag.includes('บิท') ||
    tag.includes('เอไอ') ||
    tag.includes('บอท') ||
    tag.includes('หุ่น')
  ) {
    return 'ai_bot';
  }
  return character.role === 'main' ? 'tech_host' : 'dev_npc';
}

const PropGraphic: React.FC<{
  prop: CharacterProp;
  frame: number;
  neon: string;
  flipped?: boolean;
}> = ({ prop, frame, neon, flipped = false }) => {
  const pulse = 0.78 + 0.22 * Math.sin(frame * 0.22);

  if (prop === 'none') return null;

  if (prop === 'camera') {
    // Detailed Sony a6700 Mirrorless Camera + 16-50mm Lens + Red REC tally
    return (
      <g transform="translate(232, 260) rotate(-6)">
        {/* Top EVF & hot-shoe dial */}
        <rect x="10" y="-8" width="28" height="12" rx="4" fill="#1E293B" stroke={INK} strokeWidth="3.5" />
        <rect x="64" y="-6" width="14" height="8" rx="3" fill="#64748B" stroke={INK} strokeWidth="3" />
        {/* Main Magnesium Body */}
        <rect x="0" y="2" width="92" height="58" rx="10" fill="#1E293B" stroke={INK} strokeWidth="4.5" />
        {/* Right textured grip */}
        <rect x="66" y="4" width="24" height="54" rx="8" fill="#0F172A" />
        {/* Sony E-mount Signature Orange Ring + 16-50mm Lens */}
        <circle cx="42" cy="33" r="24" fill="#0F172A" stroke="#F97316" strokeWidth="3.2" />
        <circle cx="42" cy="33" r="18" fill="#1E293B" stroke={INK} strokeWidth="3" />
        <circle cx="42" cy="33" r="11" fill="#0EA5E9" fillOpacity="0.6" />
        <circle cx="38" cy="28" r="4" fill="#FFFFFF" opacity="0.85" />
        <circle cx="47" cy="38" r="2.2" fill="#FDE047" opacity="0.7" />
        {/* Blinking Red REC Tally LED */}
        <circle
          cx="14"
          cy="14"
          r="4.2"
          fill="#EF4444"
          opacity={Math.sin(frame * 0.25) > -0.2 ? 1 : 0.25}
        />
      </g>
    );
  }

  if (prop === 'ai_orb') {
    return (
      <g transform="translate(244, 244)">
        <circle cx="34" cy="34" r="38" fill={neon} opacity={0.18 * pulse} />
        <ellipse
          cx="34"
          cy="34"
          rx="36"
          ry="13"
          fill="none"
          stroke={neon}
          strokeWidth="3.5"
          transform={`rotate(${(frame * 3) % 360} 34 34)`}
        />
        <ellipse
          cx="34"
          cy="34"
          rx="36"
          ry="13"
          fill="none"
          stroke="#A855F7"
          strokeWidth="3"
          transform={`rotate(${(-frame * 2.4 + 60) % 360} 34 34)`}
        />
        <circle
          cx="34"
          cy="34"
          r="20"
          fill="#0F172A"
          stroke={INK}
          strokeWidth="4.5"
        />
        <circle cx="34" cy="34" r="13" fill={neon} opacity={0.92} />
        <circle cx="28" cy="28" r="5" fill="#FFFFFF" opacity="0.85" />
      </g>
    );
  }

  if (prop === 'chip') {
    return (
      <g transform="translate(242, 260) rotate(-10)">
        {/* Gold IC pins */}
        {[12, 24, 36, 48].map((pos) => (
          <React.Fragment key={pos}>
            <line x1={pos} y1="-7" x2={pos} y2="3" stroke="#F59E0B" strokeWidth="4" strokeLinecap="round" />
            <line x1={pos} y1="57" x2={pos} y2="67" stroke="#F59E0B" strokeWidth="4" strokeLinecap="round" />
            <line x1="-7" y1={pos} x2="3" y2={pos} stroke="#F59E0B" strokeWidth="4" strokeLinecap="round" />
            <line x1="57" y1={pos} x2="67" y2={pos} stroke="#F59E0B" strokeWidth="4" strokeLinecap="round" />
          </React.Fragment>
        ))}
        <rect x="0" y="0" width="60" height="60" rx="10" fill="#1E293B" stroke={INK} strokeWidth="4.5" />
        <rect x="11" y="11" width="38" height="38" rx="6" fill="#0F172A" stroke={neon} strokeWidth="2.8" />
        <g transform={flipped ? 'translate(60, 0) scale(-1, 1)' : undefined}>
          <text
            x="30"
            y="37"
            textAnchor="middle"
            fontSize="20"
            fontWeight="800"
            fill={neon}
            fontFamily="Kanit, sans-serif"
          >
            AI
          </text>
        </g>
      </g>
    );
  }

  if (prop === 'laptop') {
    return (
      <g transform="translate(230, 258) rotate(-8)">
        <rect x="4" y="0" width="92" height="58" rx="8" fill="#1E293B" stroke={INK} strokeWidth="4.5" />
        <rect x="10" y="6" width="80" height="44" rx="4" fill="#0B1120" />
        <circle cx="50" cy="28" r="12" fill={neon} opacity={0.25 * pulse} />
        <path
          d="M42,28 L48,34 L60,21"
          fill="none"
          stroke={neon}
          strokeWidth="3.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M-6,58 L106,58 L98,70 L2,70 Z"
          fill="#94A3B8"
          stroke={INK}
          strokeWidth="4.5"
          strokeLinejoin="round"
        />
      </g>
    );
  }

  if (prop === 'phone') {
    return (
      <g transform="translate(248, 258) rotate(-10)">
        {/* Hologram beam above phone */}
        <polygon
          points="8,0 40,0 56,-34 -8,-34"
          fill={neon}
          opacity={0.22 * pulse}
        />
        <circle cx="24" cy="-24" r="10" fill="none" stroke={neon} strokeWidth="2.5" opacity={0.85} />
        <rect x="0" y="0" width="48" height="78" rx="11" fill="#0F172A" stroke={INK} strokeWidth="4.5" />
        <rect x="5" y="8" width="38" height="60" rx="6" fill="#0EA5E9" />
        <rect x="11" y="16" width="26" height="8" rx="3" fill="#E0F2FE" opacity="0.9" />
        <rect x="11" y="30" width="18" height="6" rx="3" fill="#BAE6FD" opacity="0.75" />
        <rect x="11" y="42" width="24" height="16" rx="4" fill="#0369A1" />
        <rect x="18" y="3" width="12" height="2.5" rx="1.2" fill="#475569" />
      </g>
    );
  }

  if (prop === 'chart') {
    return (
      <g transform="translate(236, 248) rotate(-8)">
        <rect x="0" y="0" width="96" height="72" rx="11" fill="#0F172A" stroke={INK} strokeWidth="4.5" />
        <rect x="6" y="6" width="84" height="60" rx="7" fill="#1E293B" />
        <rect x="16" y="42" width="14" height="18" rx="3" fill="#38BDF8" />
        <rect x="38" y="30" width="14" height="30" rx="3" fill="#A855F7" />
        <rect x="60" y="16" width="16" height="44" rx="3" fill="#34D399" />
        <polyline
          points="16,36 44,24 72,12"
          fill="none"
          stroke="#FACC15"
          strokeWidth="3.2"
          strokeLinecap="round"
        />
        <circle cx="72" cy="12" r="4" fill="#FACC15" />
      </g>
    );
  }

  if (prop === 'tools') {
    return (
      <g transform="translate(242, 246) rotate(24)">
        <rect x="15" y="18" width="16" height="78" rx="7" fill="#64748B" stroke={INK} strokeWidth="4.5" />
        <rect x="19" y="30" width="8" height="42" rx="3" fill={neon} opacity="0.85" />
        <path
          d="M2,20 C2,0 44,0 44,20 L35,30 L35,15 L11,15 L11,30 Z"
          fill="#E2E8F0"
          stroke={INK}
          strokeWidth="4.5"
          strokeLinejoin="round"
        />
      </g>
    );
  }

  // cash
  return (
    <g transform="translate(240, 278) rotate(10)">
      <rect x="4" y="6" width="80" height="46" rx="9" fill="#15803D" stroke={INK} strokeWidth="4.5" />
      <rect x="0" y="0" width="80" height="46" rx="9" fill="#22C55E" stroke={INK} strokeWidth="4.5" />
      <rect x="27" y="0" width="26" height="46" fill="#FDE047" stroke={INK} strokeWidth="4" />
      <g transform={flipped ? 'translate(80, 0) scale(-1, 1)' : undefined}>
        <text
          x="40"
          y="31"
          textAnchor="middle"
          fontSize="24"
          fontWeight="800"
          fill={INK}
          fontFamily="Kanit, sans-serif"
        >
          ฿
        </text>
      </g>
    </g>
  );
};

/**
 * Signature Companion Character: "B1T" — Floating OLED AI Robot
 */
const AIBotSVG: React.FC<{
  character: SceneCharacter;
  frame: number;
  neon: string;
  voiceAmp?: number;
}> = ({ character, frame, neon, voiceAmp }) => {
  const isSleeping = character.pose === 'sleep';
  const isPointing = character.pose === 'point';
  const isWalking = character.pose === 'walk';

  const hoverY = isSleeping ? 32 : Math.sin(frame * 0.14) * 11;
  const tilt = isWalking ? 8 : Math.sin(frame * 0.08) * 2.5;
  const pulse = 0.72 + 0.28 * Math.sin(frame * 0.24);
  const isBlinking = !isSleeping && frame % 96 >= 92;
  const talkLevel =
    character.speaking !== false && !isSleeping
      ? typeof voiceAmp === 'number'
        ? voiceAmp
        : Math.abs(Math.sin(frame * 0.55))
      : 0;

  const eyeColor =
    character.expression === 'shock'
      ? '#FACC15'
      : character.expression === 'worried' || character.expression === 'sad'
        ? '#FB7185'
        : neon;

  const shellPrimary = character.shirtColor || '#F8FAFC';
  const shellShadow = '#CBD5E1';

  return (
    <svg width="360" height="490" viewBox="0 0 380 500" overflow="visible">
      {/* Anti-gravity ground shadow + cyan glow ring */}
      <ellipse cx="190" cy="462" rx={68 - hoverY * 0.4} ry="15" fill={INK} opacity="0.22" />
      <ellipse
        cx="190"
        cy="458"
        rx={46 - hoverY * 0.3}
        ry="8"
        fill={neon}
        opacity={0.28 * pulse}
      />

      <g transform={`translate(0, ${hoverY}) rotate(${tilt} 190 270)`}>
        {/* Thruster flame / plasma core */}
        {!isSleeping && (
          <g transform="translate(190, 396)">
            <polygon
              points={`-22,0 22,0 0,${34 + pulse * 14}`}
              fill={neon}
              opacity={0.45 * pulse}
            />
            <polygon
              points={`-12,0 12,0 0,${20 + pulse * 8}`}
              fill="#FFFFFF"
              opacity={0.85}
            />
          </g>
        )}

        {/* Twin Cyber Antennae */}
        <line x1="142" y1="126" x2="120" y2="76" stroke={INK} strokeWidth="5.5" strokeLinecap="round" />
        <circle cx="118" cy="70" r="10" fill={neon} stroke={INK} strokeWidth="4" />
        <circle cx="118" cy="70" r="18" fill={neon} opacity={0.25 * pulse} />

        <line x1="238" y1="126" x2="260" y2="76" stroke={INK} strokeWidth="5.5" strokeLinecap="round" />
        <circle cx="262" cy="70" r="10" fill="#A855F7" stroke={INK} strokeWidth="4" />

        {/* Back Floating Magnetic Hand (Left) */}
        <g transform={`translate(76, ${278 + Math.sin(frame * 0.16 + 1) * 6})`}>
          <path
            d="M28,12 C10,12 2,26 4,44 C6,58 18,66 32,64 C42,62 46,48 44,34 C42,20 38,12 28,12 Z"
            fill={shellPrimary}
            stroke={INK}
            strokeWidth={OUTER_STROKE}
          />
          <circle cx="24" cy="38" r="7" fill={neon} />
        </g>

        {/* Lower Torso Pod */}
        <path
          d="M132,292 L248,292 L236,374 C232,394 214,404 190,404 C166,404 148,394 144,374 Z"
          fill={shellPrimary}
          stroke={INK}
          strokeWidth={OUTER_STROKE}
          strokeLinejoin="round"
        />
        {/* Cel shadow on lower body */}
        <path
          d="M144,374 C148,394 166,404 190,404 C174,394 164,376 160,295 L135,295 Z"
          fill={shellShadow}
          opacity="0.7"
        />
        {/* Chest AI Core / Audio Equalizer */}
        <rect x="158" y="318" width="64" height="36" rx="12" fill="#0F172A" stroke={INK} strokeWidth="3.5" />
        {[-18, -6, 6, 18].map((dx, i) => {
          const barH = isSleeping
            ? 4
            : 8 + Math.round(talkLevel * 14 * (0.6 + 0.4 * Math.sin(frame * 0.4 + i * 1.4)));
          return (
            <rect
              key={i}
              x={187 + dx}
              y={336 - barH / 2}
              width="6"
              height={barH}
              rx="3"
              fill={eyeColor}
            />
          );
        })}

        {/* Neck Connector Ring */}
        <rect x="156" y="278" width="68" height="22" rx="10" fill="#334155" stroke={INK} strokeWidth="4.5" />

        {/* Ear Pods */}
        <rect x="86" y="176" width="22" height="58" rx="11" fill="#334155" stroke={INK} strokeWidth={OUTER_STROKE} />
        <rect x="92" y="188" width="8" height="34" rx="4" fill={neon} />
        <rect x="272" y="176" width="22" height="58" rx="11" fill="#334155" stroke={INK} strokeWidth={OUTER_STROKE} />
        <rect x="280" y="188" width="8" height="34" rx="4" fill={neon} />

        {/* Main Head Capsule */}
        <rect
          x="104"
          y="112"
          width="172"
          height="172"
          rx="62"
          fill={shellPrimary}
          stroke={INK}
          strokeWidth={OUTER_STROKE}
        />
        {/* Subtle cel highlight & shadow on head shell */}
        <path
          d="M140,126 Q190,118 240,126"
          fill="none"
          stroke="#FFFFFF"
          strokeWidth="6"
          strokeLinecap="round"
        />

        {/* Curved Obsidian OLED Faceplate */}
        <rect
          x="122"
          y="138"
          width="136"
          height="120"
          rx="42"
          fill="#0B1120"
          stroke={INK}
          strokeWidth="4"
        />
        {/* Glass sheen reflection */}
        <path
          d="M140,152 Q160,146 186,150"
          fill="none"
          stroke="#FFFFFF"
          strokeWidth="4"
          strokeLinecap="round"
          opacity="0.22"
        />

        {/* Glowing Digital OLED Eyes */}
        {isSleeping || isBlinking ? (
          <>
            <line x1="146" y1="194" x2="176" y2="194" stroke={eyeColor} strokeWidth="7" strokeLinecap="round" />
            <line x1="204" y1="194" x2="234" y2="194" stroke={eyeColor} strokeWidth="7" strokeLinecap="round" />
          </>
        ) : character.expression === 'happy' ? (
          <>
            <path d="M144,200 Q160,174 176,200" fill="none" stroke={eyeColor} strokeWidth="8" strokeLinecap="round" />
            <path d="M204,200 Q220,174 236,200" fill="none" stroke={eyeColor} strokeWidth="8" strokeLinecap="round" />
          </>
        ) : character.expression === 'shock' ? (
          <>
            <circle cx="160" cy="194" r="16" fill="none" stroke={eyeColor} strokeWidth="7" />
            <circle cx="160" cy="194" r="5" fill="#FFFFFF" />
            <circle cx="220" cy="194" r="16" fill="none" stroke={eyeColor} strokeWidth="7" />
            <circle cx="220" cy="194" r="5" fill="#FFFFFF" />
          </>
        ) : character.expression === 'worried' || character.expression === 'sad' ? (
          <>
            <path d="M144,190 L176,180" stroke={eyeColor} strokeWidth="6" strokeLinecap="round" />
            <rect x="150" y="192" width="20" height="22" rx="10" fill={eyeColor} />
            <path d="M236,190 L204,180" stroke={eyeColor} strokeWidth="6" strokeLinecap="round" />
            <rect x="210" y="192" width="20" height="22" rx="10" fill={eyeColor} />
          </>
        ) : (
          <>
            <rect x="148" y="178" width="24" height="32" rx="12" fill={eyeColor} />
            <circle cx="155" cy="187" r="4" fill="#FFFFFF" />
            <rect x="208" y="178" width="24" height="32" rx="12" fill={eyeColor} />
            <circle cx="215" cy="187" r="4" fill="#FFFFFF" />
          </>
        )}

        {/* Digital OLED Mouth */}
        {!isSleeping && (
          character.expression === 'shock' ? (
            <circle cx="190" cy="232" r={8 + talkLevel * 4} fill="none" stroke={eyeColor} strokeWidth="5" />
          ) : character.expression === 'sad' || character.expression === 'worried' ? (
            <path d="M174,238 Q190,226 206,238" fill="none" stroke={eyeColor} strokeWidth="5" strokeLinecap="round" />
          ) : talkLevel > 0.35 ? (
            <rect x="172" y="226" width="36" height={8 + talkLevel * 8} rx="6" fill={eyeColor} />
          ) : (
            <path d="M174,228 Q190,242 206,228" fill="none" stroke={eyeColor} strokeWidth="5.5" strokeLinecap="round" />
          )
        )}

        {/* Front Floating Hand (Right) + Prop */}
        <g
          transform={
            isPointing
              ? `translate(274, 240) rotate(-32)`
              : `translate(262, ${276 + Math.cos(frame * 0.16) * 6})`
          }
        >
          <path
            d="M16,12 C34,12 42,26 40,44 C38,58 26,66 12,64 C2,62 -2,48 0,34 C2,20 6,12 16,12 Z"
            fill={shellPrimary}
            stroke={INK}
            strokeWidth={OUTER_STROKE}
          />
          <circle cx="20" cy="38" r="7" fill={neon} />
        </g>

        <PropGraphic
          prop={character.prop}
          frame={frame}
          neon={neon}
          flipped={Boolean(character.flip)}
        />
      </g>

      {isSleeping && (
        <g
          transform={`translate(245, ${130 - (frame % 45)})`}
          opacity={1 - (frame % 45) / 45}
        >
          <text fontSize="38" fontWeight="800" fill={neon} stroke={INK} strokeWidth="2.5">
            Zzz
          </text>
        </g>
      )}
    </svg>
  );
};

/**
 * Stylized Modern Tech Human Characters:
 * - "tech_host" ("นีโอ"): Techwear bomber jacket, AR Smart Visor, cyber neck headphones, electric cyan hair highlight
 * - "dev_npc" (Tech Expert / Developer): Smart glasses, crisp turtleneck + tailored blazer, sleek modern hair
 */
export const Character: React.FC<CharacterProps> = ({
  character,
  scale = 1,
  animateEntrance = true,
  voiceAmp,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const enter = animateEntrance
    ? 0.86 +
      0.14 *
        spring({
          frame,
          fps,
          config: { damping: 14, stiffness: 165, mass: 0.8 },
        })
    : 1;

  const archetype = resolveArchetype(character);
  const neon =
    character.accentColor || (archetype === 'ai_bot' ? '#22D3EE' : '#06B6D4');

  if (archetype === 'ai_bot') {
    return (
      <div
        style={{
          transform: `scale(${enter * scale}) scaleX(${character.flip ? -1 : 1})`,
          transformOrigin: 'bottom center',
          display: 'inline-block',
        }}
      >
        <AIBotSVG character={character} frame={frame} neon={neon} voiceAmp={voiceAmp} />
      </div>
    );
  }

  const isHost = archetype === 'tech_host';
  const isTop = archetype === 'top_filmmaker';
  const isTopChild = archetype === 'top_child';
  const isPartner = archetype === 'partner_female';

  const jacketColor =
    character.shirtColor ||
    (isTop
      ? '#CBD5E1'
      : isTopChild
        ? '#0D9488'
        : isPartner
          ? '#FFF7ED'
          : isHost
            ? '#1E293B'
            : '#334155');
  const jacketShade = isTop
    ? '#94A3B8'
    : isTopChild
      ? '#0F766E'
      : isPartner
        ? '#FED7AA'
        : isHost
          ? '#0F172A'
          : '#1E293B';
  const innerTee = isTop
    ? '#111827'
    : isTopChild
      ? '#0D9488'
      : isPartner
        ? '#FFF7ED'
        : isHost
          ? '#F8FAFC'
          : '#E2E8F0';
  const hairColor =
    character.hairColor ||
    (isTop || isTopChild ? '#111827' : isPartner ? '#1F1614' : isHost ? '#111827' : '#3E2723');
  const skinColor =
    isTop || isTopChild
      ? '#E8B88C'
      : isPartner
        ? '#F4C9A4'
        : isHost
          ? '#FDE4C8'
          : '#F7D3B1';
  const skinShadow =
    isTop || isTopChild
      ? '#CE986A'
      : isPartner
        ? '#DCA77F'
        : isHost
          ? '#EBC39D'
          : '#DFB38D';
  const pantsColor = isTop
    ? '#111827'
    : isTopChild
      ? '#1E3A5F'
      : isPartner
        ? '#334155'
        : isHost
          ? '#0F172A'
          : '#1E293B';

  const isWalking = character.pose === 'walk';
  const isSleeping = character.pose === 'sleep';
  const isPointing = character.pose === 'point';
  const isHoldingHands = character.pose === 'hold_hands';

  const walkCycle = Math.sin(frame * 0.32);
  const idleBob = isSleeping ? 0 : Math.sin(frame * 0.13) * 4.5;
  const walkBob = isWalking ? Math.abs(walkCycle) * -13 : 0;
  const bodyY = idleBob + walkBob;

  const isBlinking = !isSleeping && frame % 102 >= 98;
  // Real Audio-Reactive Lip Sync when voiceAmp is provided (mouth closes naturally during breaths!)
  const talkOpen =
    character.speaking !== false && !isSleeping
      ? typeof voiceAmp === 'number'
        ? voiceAmp > 0.14
        : Math.abs(Math.sin(frame * 0.56)) > 0.44
      : false;

  const leftLegAngle = isWalking ? walkCycle * 20 : 0;
  const rightLegAngle = isWalking ? -walkCycle * 20 : 0;
  const leftArmAngle = isWalking ? -walkCycle * 18 : isSleeping ? 14 : 5;
  const rightArmAngle = isHoldingHands
    ? -42
    : isPointing
      ? -62
      : character.prop !== 'none'
        ? -34
        : isWalking
          ? walkCycle * 18
          : -5;

  const visorPulse = 0.7 + 0.3 * Math.sin(frame * 0.18);
  const childScaleFactor = isTopChild ? 0.78 : 1;

  return (
    <div
      style={{
        transform: `scale(${enter * scale * childScaleFactor}) scaleX(${character.flip ? -1 : 1})`,
        transformOrigin: 'bottom center',
        display: 'inline-block',
      }}
    >
      <svg width="360" height="490" viewBox="0 0 380 500" overflow="visible">
        {/* Soft Ground Shadow */}
        <ellipse
          cx="190"
          cy="466"
          rx={isSleeping ? 128 : 86}
          ry="17"
          fill={INK}
          opacity="0.22"
        />

        <g
          transform={
            isSleeping
              ? `translate(48, 320) rotate(-78 190 270)`
              : `translate(0, ${bodyY})`
          }
        >
          {/* Back Long Flowing Hair Layer for Partner Character */}
          {isPartner && (
            <path
              d="M114,108 C100,154 96,222 108,268 C132,276 248,276 272,268 C284,222 280,154 266,108 C252,58 228,36 190,36 C152,36 128,58 114,108 Z"
              fill={hairColor}
              stroke={INK}
              strokeWidth={OUTER_STROKE}
              strokeLinejoin="round"
            />
          )}

          {/* Left Leg + Modern Chunky Tech Sneaker */}
          <g transform={`rotate(${leftLegAngle} 162 340)`}>
            <path
              d="M144,334 L179,334 L175,432 L149,432 Z"
              fill={pantsColor}
              stroke={INK}
              strokeWidth={OUTER_STROKE}
              strokeLinejoin="round"
            />
            {/* Ankle cuff */}
            <rect x="148" y="420" width="28" height="12" rx="4" fill="#334155" stroke={INK} strokeWidth={DETAIL_STROKE} />
            {/* Sneaker */}
            <path
              d="M132,452 C132,438 144,432 162,432 L176,432 C182,432 184,440 184,452 L184,458 L132,458 Z"
              fill="#F8FAFC"
              stroke={INK}
              strokeWidth={OUTER_STROKE}
              strokeLinejoin="round"
            />
            <rect x="131" y="452" width="54" height="9" rx="4" fill="#0F172A" />
            <path d="M148,442 L172,442" stroke={neon} strokeWidth="4" strokeLinecap="round" />
          </g>

          {/* Right Leg + Modern Chunky Tech Sneaker */}
          <g transform={`rotate(${rightLegAngle} 218 340)`}>
            <path
              d="M201,334 L236,334 L231,432 L205,432 Z"
              fill={pantsColor}
              stroke={INK}
              strokeWidth={OUTER_STROKE}
              strokeLinejoin="round"
            />
            <rect x="204" y="420" width="28" height="12" rx="4" fill="#334155" stroke={INK} strokeWidth={DETAIL_STROKE} />
            <path
              d="M196,452 C196,440 198,432 204,432 L218,432 C236,432 248,438 248,452 L248,458 L196,458 Z"
              fill="#F8FAFC"
              stroke={INK}
              strokeWidth={OUTER_STROKE}
              strokeLinejoin="round"
            />
            <rect x="195" y="452" width="54" height="9" rx="4" fill="#0F172A" />
            <path d="M208,442 L232,442" stroke={neon} strokeWidth="4" strokeLinecap="round" />
          </g>

          {/* Back Arm (Left) */}
          <g transform={`rotate(${leftArmAngle} 134 236)`}>
            <path
              d="M122,226 C112,232 108,260 110,322 L138,322 L144,236 Z"
              fill={jacketColor}
              stroke={INK}
              strokeWidth={OUTER_STROKE}
              strokeLinejoin="round"
            />
            {/* Cuff stripe */}
            <rect x="110" y="308" width="28" height="10" rx="3" fill={neon} stroke={INK} strokeWidth={DETAIL_STROKE} />
            {/* Sculpted Hand */}
            <path
              d="M112,322 C108,336 114,348 126,348 C136,348 140,338 138,322 Z"
              fill={skinColor}
              stroke={INK}
              strokeWidth={DETAIL_STROKE + 0.8}
            />
          </g>

          {/* Torso — Layered Techwear Jacket (Host) or Tailored Blazer (Dev NPC) */}
          <g>
            {/* Outer silhouette */}
            <path
              d="M132,224 C132,208 152,202 190,202 C228,202 248,208 248,224 L254,340 C254,350 244,356 232,356 L148,356 C136,356 126,350 126,340 Z"
              fill={jacketColor}
              stroke={INK}
              strokeWidth={OUTER_STROKE}
              strokeLinejoin="round"
            />
            {/* Cel shadow on left side of jacket */}
            <path
              d="M134,224 C134,212 146,207 160,206 L154,352 L146,352 C136,352 130,348 130,340 Z"
              fill={jacketShade}
              opacity="0.55"
            />
            {/* Inner Shirt Panel */}
            <path
              d="M166,206 L214,206 L208,352 L172,352 Z"
              fill={innerTee}
              stroke={INK}
              strokeWidth={DETAIL_STROKE}
            />

            {isTop ? (
              <>
                {/* Top's Iconic Open Light-Grey Campus/Workshop Shirt over Black Graphic Tee */}
                <path
                  d="M156,204 L168,236 L165,352"
                  fill="none"
                  stroke={INK}
                  strokeWidth="3.5"
                />
                <path
                  d="M224,204 L212,236 L215,352"
                  fill="none"
                  stroke={INK}
                  strokeWidth="3.5"
                />
                {/* Subtle White/Silver Graphic Print on Inner Black Tee */}
                <path
                  d="M180,256 C186,244 200,248 198,264 C196,278 182,284 180,298"
                  fill="none"
                  stroke="#E2E8F0"
                  strokeWidth="3.2"
                  strokeLinecap="round"
                  opacity="0.85"
                />
                <rect x="177" y="310" width="26" height="5" rx="2" fill="#E2E8F0" opacity="0.7" />
                <rect x="181" y="320" width="18" height="4" rx="2" fill="#E2E8F0" opacity="0.55" />
                {/* Shirt Collar + Campus Crest Emblem + Pocket */}
                <path
                  d="M152,204 L170,228 L162,236 L142,216 Z"
                  fill={jacketColor}
                  stroke={INK}
                  strokeWidth={DETAIL_STROKE}
                  strokeLinejoin="round"
                />
                <path
                  d="M228,204 L210,228 L218,236 L238,216 Z"
                  fill={jacketColor}
                  stroke={INK}
                  strokeWidth={DETAIL_STROKE}
                  strokeLinejoin="round"
                />
                {/* Small Gold-Orange Campus/Studio Crest on Right Chest */}
                <circle cx="146" cy="252" r="7" fill="#EA580C" stroke={INK} strokeWidth="2.2" />
                <circle cx="146" cy="252" r="2.8" fill="#FDE047" />
                {/* Left Chest Pocket */}
                <rect x="220" y="256" width="22" height="24" rx="4" fill={jacketColor} stroke={INK} strokeWidth="2.6" />
              </>
            ) : isTopChild ? (
              <>
                {/* Young Top's Warm Striped Kid T-Shirt (Teal & Amber) + Curious Star Badge */}
                <rect x="134" y="246" width="112" height="16" rx="4" fill="#FDE68A" opacity="0.92" />
                <rect x="134" y="280" width="112" height="12" rx="4" fill="#F59E0B" opacity="0.88" />
                <path
                  d="M168,204 Q190,224 212,204"
                  fill="none"
                  stroke="#FFFBEB"
                  strokeWidth="5"
                  strokeLinecap="round"
                />
                {/* Little Golden Star Sketch Emblem on Chest */}
                <polygon
                  points="190,226 194,236 205,237 196,243 199,254 190,248 181,254 184,243 175,237 186,236"
                  fill="#FACC15"
                  stroke={INK}
                  strokeWidth="2.2"
                />
              </>
            ) : isPartner ? (
              <>
                {/* Elegant Warm Cream/Amber Blouse Collar & Soft Waist Detail */}
                <path
                  d="M168,204 Q190,226 212,204"
                  fill="none"
                  stroke={INK}
                  strokeWidth="3.5"
                  strokeLinecap="round"
                />
                <circle cx="190" cy="242" r="4" fill="#F59E0B" stroke={INK} strokeWidth="2" />
                <circle cx="190" cy="272" r="4" fill="#F59E0B" stroke={INK} strokeWidth="2" />
              </>
            ) : isHost ? (
              <>
                {/* Glowing Tech Emblem on inner shirt */}
                <polygon
                  points="190,248 202,262 190,276 178,262"
                  fill={neon}
                  stroke={INK}
                  strokeWidth="2.8"
                />
                <circle cx="190" cy="262" r="3.5" fill="#FFFFFF" />
                {/* Techwear diagonal zip pocket & neon trim */}
                <line x1="166" y1="214" x2="170" y2="352" stroke={neon} strokeWidth="3.5" />
                <line x1="214" y1="214" x2="210" y2="352" stroke={neon} strokeWidth="3.5" />
                <line x1="222" y1="304" x2="244" y2="298" stroke="#64748B" strokeWidth="3.5" strokeLinecap="round" />
                {/* High Jacket Collar */}
                <path
                  d="M156,204 L172,226 L190,214 L208,226 L224,204"
                  fill="none"
                  stroke={INK}
                  strokeWidth="4.5"
                  strokeLinejoin="round"
                />
              </>
            ) : (
              <>
                {/* Crisp turtleneck collar + blazer lapels */}
                <rect x="172" y="196" width="36" height="20" rx="6" fill="#0F172A" stroke={INK} strokeWidth={DETAIL_STROKE} />
                <path
                  d="M154,208 L174,258 L166,264 L144,228 Z"
                  fill="#475569"
                  stroke={INK}
                  strokeWidth={DETAIL_STROKE}
                  strokeLinejoin="round"
                />
                <path
                  d="M226,208 L206,258 L214,264 L236,228 Z"
                  fill="#475569"
                  stroke={INK}
                  strokeWidth={DETAIL_STROKE}
                  strokeLinejoin="round"
                />
                {/* ID Badge */}
                <rect x="218" y="252" width="22" height="14" rx="4" fill={neon} stroke={INK} strokeWidth="2.5" />
              </>
            )}
          </g>

          {/* Signature Cyber Headphones around Neck (Tech Host only) */}
          {isHost && (
            <g>
              <path
                d="M152,212 Q190,234 228,212"
                fill="none"
                stroke="#334155"
                strokeWidth="9"
                strokeLinecap="round"
              />
              <ellipse cx="154" cy="214" rx="14" ry="18" fill="#1E293B" stroke={INK} strokeWidth="4" />
              <ellipse cx="154" cy="214" rx="6" ry="9" fill={neon} />
              <ellipse cx="226" cy="214" rx="14" ry="18" fill="#1E293B" stroke={INK} strokeWidth="4" />
              <ellipse cx="226" cy="214" rx="6" ry="9" fill={neon} />
            </g>
          )}

          {/* Neck with chin shadow */}
          <rect
            x="176"
            y="180"
            width="28"
            height="30"
            rx="10"
            fill={skinColor}
            stroke={INK}
            strokeWidth={DETAIL_STROKE + 1}
          />
          <path d="M178,186 Q190,196 202,186 L202,196 Q190,204 178,196 Z" fill={skinShadow} />

          {/* Sculpted Head & Expressive Face */}
          <g>
            {/* Stylized Ears */}
            <path
              d="M124,116 C110,114 106,136 122,144"
              fill={skinColor}
              stroke={INK}
              strokeWidth={OUTER_STROKE - 0.5}
              strokeLinecap="round"
            />
            <path
              d="M256,116 C270,114 274,136 258,144"
              fill={skinColor}
              stroke={INK}
              strokeWidth={OUTER_STROKE - 0.5}
              strokeLinecap="round"
            />

            {/* Sculpted Jaw & Face Contour */}
            <path
              d="M124,114 C124,64 152,46 190,46 C228,46 256,64 256,114 C256,158 232,190 190,192 C148,190 124,158 124,114 Z"
              fill={skinColor}
              stroke={INK}
              strokeWidth={OUTER_STROKE}
            />
            {/* Soft Cel Shadow along left jaw */}
            <path
              d="M127,118 C128,156 149,186 188,189 C160,182 140,154 139,116 Z"
              fill={skinShadow}
              opacity="0.5"
            />

            {/* Subtle Nose */}
            <path
              d="M190,126 L193,138 L187,139"
              fill="none"
              stroke={skinShadow}
              strokeWidth="3.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />

            {/* Blush cheeks for happy */}
            {character.expression === 'happy' && (
              <>
                <ellipse cx="146" cy="146" rx="13" ry="6.5" fill="#FB7185" opacity="0.48" />
                <ellipse cx="234" cy="146" rx="13" ry="6.5" fill="#FB7185" opacity="0.48" />
              </>
            )}

            {/* Sweat drop for worried / shock */}
            {(character.expression === 'worried' ||
              character.expression === 'shock') && (
              <path
                d="M242,96 Q252,114 242,122 Q232,114 242,96 Z"
                fill="#38BDF8"
                stroke={INK}
                strokeWidth="3.2"
              />
            )}

            {/* Refined Expressive Eyes */}
            {isSleeping || isBlinking ? (
              <>
                <path d="M148,124 Q162,134 176,124" fill="none" stroke={INK} strokeWidth="4.8" strokeLinecap="round" />
                <path d="M204,124 Q218,134 232,124" fill="none" stroke={INK} strokeWidth="4.8" strokeLinecap="round" />
              </>
            ) : character.expression === 'happy' ? (
              <>
                <path d="M147,128 Q162,110 177,128" fill="none" stroke={INK} strokeWidth="5.5" strokeLinecap="round" />
                <path d="M203,128 Q218,110 233,128" fill="none" stroke={INK} strokeWidth="5.5" strokeLinecap="round" />
              </>
            ) : character.expression === 'shock' ? (
              <>
                <ellipse cx="162" cy="124" rx="14" ry="16" fill="#FFFFFF" stroke={INK} strokeWidth="4.5" />
                <circle cx="162" cy="124" r="5" fill={INK} />
                <circle cx="159" cy="120" r="2" fill="#FFFFFF" />
                <ellipse cx="218" cy="124" rx="14" ry="16" fill="#FFFFFF" stroke={INK} strokeWidth="4.5" />
                <circle cx="218" cy="124" r="5" fill={INK} />
                <circle cx="215" cy="120" r="2" fill="#FFFFFF" />
              </>
            ) : (
              <>
                {/* Crisp stylized eyes with iris highlight */}
                <ellipse cx="162" cy="124" rx="11" ry="13" fill="#FFFFFF" stroke={INK} strokeWidth="3.6" />
                <ellipse cx="163" cy="125" rx="7.5" ry="9" fill="#0F172A" />
                <circle cx="160" cy="121" r="2.8" fill="#FFFFFF" />
                <circle cx="166" cy="129" r="1.5" fill={neon} />

                <ellipse cx="218" cy="124" rx="11" ry="13" fill="#FFFFFF" stroke={INK} strokeWidth="3.6" />
                <ellipse cx="217" cy="125" rx="7.5" ry="9" fill="#0F172A" />
                <circle cx="214" cy="121" r="2.8" fill="#FFFFFF" />
                <circle cx="220" cy="129" r="1.5" fill={neon} />
              </>
            )}

            {/* Dev NPC Smart Glasses */}
            {!isHost && !isTop && !isTopChild && !isPartner && (
              <g>
                <rect x="143" y="109" width="38" height="29" rx="9" fill="#38BDF8" fillOpacity="0.14" stroke={INK} strokeWidth="3.6" />
                <rect x="199" y="109" width="38" height="29" rx="9" fill="#38BDF8" fillOpacity="0.14" stroke={INK} strokeWidth="3.6" />
                <line x1="181" y1="122" x2="199" y2="122" stroke={INK} strokeWidth="3.6" />
              </g>
            )}

            {/* Top's Signature Mustache & Subtle Goatee (from photo reference) */}
            {isTop && (
              <g>
                <path
                  d="M166,153 Q178,144 190,149 Q202,144 214,153 Q202,155 190,153 Q178,155 166,153 Z"
                  fill="#1F2937"
                  stroke={INK}
                  strokeWidth="2.2"
                  strokeLinejoin="round"
                />
                <path
                  d="M177,178 Q190,185 203,178 Q198,187 190,188 Q182,187 177,178 Z"
                  fill="#1F2937"
                  opacity="0.88"
                />
              </g>
            )}

            {/* Expressive Eyebrows */}
            {character.expression === 'worried' || character.expression === 'sad' ? (
              <>
                <path d="M146,105 Q160,103 174,97" fill="none" stroke={INK} strokeWidth="4.6" strokeLinecap="round" />
                <path d="M234,105 Q220,103 206,97" fill="none" stroke={INK} strokeWidth="4.6" strokeLinecap="round" />
              </>
            ) : character.expression === 'shock' ? (
              <>
                <path d="M146,98 Q162,86 176,97" fill="none" stroke={INK} strokeWidth="4.6" strokeLinecap="round" />
                <path d="M204,97 Q218,86 234,98" fill="none" stroke={INK} strokeWidth="4.6" strokeLinecap="round" />
              </>
            ) : (
              <>
                <path d="M146,103 Q162,99 175,103" fill="none" stroke={INK} strokeWidth="4.6" strokeLinecap="round" />
                <path d="M205,103 Q218,99 234,103" fill="none" stroke={INK} strokeWidth="4.6" strokeLinecap="round" />
              </>
            )}

            {/* Expressive Mouth */}
            {character.expression === 'shock' ? (
              <ellipse
                cx="190"
                cy="162"
                rx="13"
                ry={talkOpen ? 18 : 14}
                fill="#DC2626"
                stroke={INK}
                strokeWidth="4.2"
              />
            ) : character.expression === 'sad' || character.expression === 'worried' ? (
              talkOpen ? (
                <ellipse cx="190" cy="164" rx="12" ry="8.5" fill="#991B1B" stroke={INK} strokeWidth="3.8" />
              ) : (
                <path d="M174,167 Q190,154 206,167" fill="none" stroke={INK} strokeWidth="4.5" strokeLinecap="round" />
              )
            ) : character.expression === 'happy' ? (
              talkOpen ? (
                <g>
                  <path d="M168,154 Q190,180 212,154 Z" fill="#DC2626" stroke={INK} strokeWidth="4.2" strokeLinejoin="round" />
                  <path d="M176,166 Q190,174 204,166" fill="none" stroke="#FB7185" strokeWidth="4" strokeLinecap="round" />
                </g>
              ) : (
                <path d="M168,155 Q190,173 212,155" fill="none" stroke={INK} strokeWidth="4.8" strokeLinecap="round" />
              )
            ) : talkOpen ? (
              <ellipse cx="190" cy="161" rx="12" ry="8.5" fill="#DC2626" stroke={INK} strokeWidth="3.8" />
            ) : (
              <path d="M174,159 Q190,167 206,158" fill="none" stroke={INK} strokeWidth="4.5" strokeLinecap="round" />
            )}

            {/* Signature Hair Silhouette */}
            {isTop ? (
              <g>
                {/* Top's Full Swept Black Bangs (from photo reference) */}
                <path
                  d="M118,124 C112,68 136,34 190,32 C244,34 268,68 262,124 C252,102 240,86 226,88 C216,96 202,96 186,98 C170,100 150,96 134,104 C126,108 122,116 118,124 Z"
                  fill={hairColor}
                  stroke={INK}
                  strokeWidth={OUTER_STROKE}
                  strokeLinejoin="round"
                />
                {/* Swept bang parting strands */}
                <path d="M164,74 Q188,88 214,82" fill="none" stroke="#334155" strokeWidth="3" strokeLinecap="round" opacity="0.65" />
                {/* Subtle Warm Amber Rim-Light */}
                <path
                  d="M124,96 C122,60 146,35 190,33 C234,35 258,60 256,96"
                  fill="none"
                  stroke="#F59E0B"
                  strokeWidth="2.8"
                  strokeLinecap="round"
                  opacity="0.5"
                />
                {/* Top's Signature Dark Sunglasses Perched on Top of Hair! */}
                <g transform="translate(132, 34)">
                  <path d="M2,18 Q58,12 114,18" fill="none" stroke="#0F172A" strokeWidth="5" strokeLinecap="round" />
                  <rect x="6" y="6" width="46" height="28" rx="12" fill="#0F172A" stroke="#334155" strokeWidth="3.5" />
                  <line x1="16" y1="12" x2="26" y2="26" stroke="#FFFFFF" strokeWidth="3" strokeLinecap="round" opacity="0.45" />
                  <path d="M52,18 Q58,13 64,18" fill="none" stroke="#334155" strokeWidth="4" strokeLinecap="round" />
                  <rect x="64" y="6" width="46" height="28" rx="12" fill="#0F172A" stroke="#334155" strokeWidth="3.5" />
                  <line x1="74" y1="12" x2="84" y2="26" stroke="#FFFFFF" strokeWidth="3" strokeLinecap="round" opacity="0.45" />
                </g>
              </g>
            ) : isTopChild ? (
              <g>
                {/* Young Boy Top's Playful Swept Kid Bangs (No sunglasses, no facial hair!) */}
                <path
                  d="M118,124 C112,68 138,34 190,34 C242,34 268,68 262,124 C252,100 238,86 220,88 C206,96 190,94 176,98 C158,100 142,96 132,106 C126,110 122,118 118,124 Z"
                  fill={hairColor}
                  stroke={INK}
                  strokeWidth={OUTER_STROKE}
                  strokeLinejoin="round"
                />
                <path d="M154,54 Q188,42 222,52" fill="none" stroke="#FFFFFF" strokeWidth="3.8" strokeLinecap="round" opacity="0.25" />
              </g>
            ) : isPartner ? (
              <g>
                {/* Graceful Front Swept Side Bangs for Partner */}
                <path
                  d="M116,124 C114,62 146,34 190,34 C234,34 266,62 264,124 C248,96 226,80 198,78 C168,78 140,94 116,124 Z"
                  fill={hairColor}
                  stroke={INK}
                  strokeWidth={OUTER_STROKE}
                  strokeLinejoin="round"
                />
                <path d="M150,52 Q188,42 224,52" fill="none" stroke="#FFFFFF" strokeWidth="3.8" strokeLinecap="round" opacity="0.24" />
              </g>
            ) : isHost ? (
              <g>
                {/* Dynamic spiky-swept modern creator haircut */}
                <path
                  d="M118,118 C110,72 134,36 178,28 C186,20 202,22 212,30 C246,32 270,62 262,116 C252,92 240,82 224,84 C214,68 194,76 178,86 C166,74 148,80 136,96 C128,96 122,106 118,118 Z"
                  fill={hairColor}
                  stroke={INK}
                  strokeWidth={OUTER_STROKE}
                  strokeLinejoin="round"
                />
                {/* Signature Electric Cyan Hair Highlight Lock */}
                <path
                  d="M180,46 C198,48 214,62 220,82 C208,74 194,74 182,82 C188,68 186,54 180,46 Z"
                  fill={neon}
                  stroke={INK}
                  strokeWidth="2.8"
                  strokeLinejoin="round"
                />
                {/* Subtle Rim-Light Outline so dark hair pops on dark tech backgrounds */}
                <path
                  d="M120,104 C116,66 138,34 178,28 C188,20 204,22 214,30 C246,34 266,62 260,104"
                  fill="none"
                  stroke={neon}
                  strokeWidth="3.5"
                  strokeLinecap="round"
                  opacity="0.7"
                />
                {/* Glossy crown highlight */}
                <path
                  d="M152,48 Q174,39 196,43"
                  fill="none"
                  stroke="#FFFFFF"
                  strokeWidth="4"
                  strokeLinecap="round"
                  opacity="0.34"
                />

                {/* Signature AR Smart Visor perched cleanly on forehead */}
                <g transform="translate(124, 62)">
                  <rect
                    x="0"
                    y="0"
                    width="132"
                    height="28"
                    rx="14"
                    fill="#0F172A"
                    stroke={INK}
                    strokeWidth="4"
                  />
                  <rect
                    x="8"
                    y="5"
                    width="116"
                    height="18"
                    rx="9"
                    fill={neon}
                    fillOpacity={0.68 * visorPulse}
                  />
                  {/* Diagonal visor reflection */}
                  <line x1="26" y1="6" x2="18" y2="22" stroke="#FFFFFF" strokeWidth="4" strokeLinecap="round" opacity="0.85" />
                  <line x1="40" y1="6" x2="34" y2="22" stroke="#FFFFFF" strokeWidth="2.5" strokeLinecap="round" opacity="0.65" />
                  {/* Side LED node */}
                  <circle cx="122" cy="14" r="4" fill="#FACC15" />
                </g>
              </g>
            ) : (
              <g>
                {/* Modern smooth wavy side-part haircut for Dev NPC */}
                <path
                  d="M116,126 C112,62 146,32 192,32 C238,32 268,62 264,126 C250,94 228,82 200,82 C178,76 154,84 134,102 C126,104 120,114 116,126 Z"
                  fill={hairColor}
                  stroke={INK}
                  strokeWidth={OUTER_STROKE}
                  strokeLinejoin="round"
                />
                <path
                  d="M154,50 Q188,40 222,52"
                  fill="none"
                  stroke="#FFFFFF"
                  strokeWidth="4"
                  strokeLinecap="round"
                  opacity="0.24"
                />
              </g>
            )}
          </g>

          {/* Front Arm (Right) + Upgraded Tech Props */}
          <g transform={`rotate(${rightArmAngle} 246 236)`}>
            <path
              d="M236,236 L258,226 C268,232 272,260 270,322 L242,322 Z"
              fill={jacketColor}
              stroke={INK}
              strokeWidth={OUTER_STROKE}
              strokeLinejoin="round"
            />
            <rect x="242" y="308" width="28" height="10" rx="3" fill={neon} stroke={INK} strokeWidth={DETAIL_STROKE} />
            <path
              d="M242,322 C240,338 244,348 254,348 C266,348 272,336 268,322 Z"
              fill={skinColor}
              stroke={INK}
              strokeWidth={DETAIL_STROKE + 0.8}
            />
            <PropGraphic
          prop={character.prop}
          frame={frame}
          neon={neon}
          flipped={Boolean(character.flip)}
        />
          </g>
        </g>

        {/* Floating Zzz when sleeping */}
        {isSleeping && (
          <g
            transform={`translate(240, ${170 - (frame % 45)})`}
            opacity={1 - (frame % 45) / 45}
          >
            <text fontSize="40" fontWeight="800" fill={neon} stroke={INK} strokeWidth="2.5">
              Zzz
            </text>
          </g>
        )}
      </svg>
    </div>
  );
};
