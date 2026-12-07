import React from 'react';
import {
  AbsoluteFill,
  Easing,
  Img,
  interpolate,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import type { CinemaActor, DramaPropInsert } from '../../shared/cinema-schema';
import { FONT_BODY, FONT_HEADING } from '../fonts';
import { lookupV7Rig } from './v7RigManifest';
import { IllustratedArtwork } from './IllustratedArtwork';

export interface DramaPropInsertViewProps {
  insert: DramaPropInsert;
  primaryActor?: CinemaActor;
  accentFallback: string;
  /** Optional local frame offset when triggered mid-shot via v6/v7 subBeats (`prop_flash`) */
  localFrame?: number;
  localDuration?: number;
}

/**
 * Engine v7 — Animated 2D Storytelling Prop Inserts ("Show, Don't Tell" Cutaways!)
 * Renders genuine animated 2D cinema cutaways (Thai chat app notifications, ticking office clocks,
 * dramatic laptop slides/resignation emails with glass specular sweep, banking app shock,
 * and Persona 5 / JJK-style real painted character eye-slash cut-ins!).
 */
export const DramaPropInsertView: React.FC<DramaPropInsertViewProps> = ({
  insert,
  primaryActor,
  accentFallback,
  localFrame,
  localDuration,
}) => {
  const globalFrame = useCurrentFrame();
  const frame = localFrame !== undefined ? Math.max(0, localFrame) : globalFrame;
  const { fps, width, height, durationInFrames } = useVideoConfig();
  const isVertical = height > width;
  const dur = Math.max(12, localDuration ?? durationInFrames);
  const progress = Math.min(1, frame / dur);
  const accent = insert.accentColor || accentFallback;

  // ==================== 1. PHONE CHAT INSERT (Animated Thai LINE-Style Viral Cutaway!) ====================
  if (insert.type === 'phone_chat') {
    const messages = insert.messages || [];
    // Vibrate phone violently right as each new incoming message lands!
    let vibAmp = 0;
    for (const msg of messages) {
      const mFrame = Math.round((msg.atRatio ?? 0.12) * dur);
      const dt = frame - mFrame;
      if (dt >= 0 && dt < 9) {
        vibAmp = Math.max(vibAmp, (1 - dt / 9) * 8);
      }
    }
    const vibX = Math.sin(frame * 2.8) * vibAmp;
    const vibRot = Math.cos(frame * 3.1) * (vibAmp * 0.25);
    const enter = spring({ frame, fps, config: { damping: 14, stiffness: 150 } });
    const phoneY = interpolate(enter, [0, 1], [110, 0]);
    const phoneW = isVertical ? 720 : 540;
    const phoneH = isVertical ? 880 : 760;

    return (
      <AbsoluteFill
        style={{
          justifyContent: 'center',
          alignItems: 'center',
          background: 'radial-gradient(ellipse at 50% 45%, rgba(14, 165, 233, 0.16) 0%, rgba(2, 6, 18, 0.72) 76%)',
        }}
      >
        <div
          style={{
            width: phoneW,
            height: phoneH,
            borderRadius: 50,
            backgroundColor: '#0B1220',
            border: '9px solid #1E293B',
            boxShadow: `0 30px 90px rgba(0,0,0,0.85), 0 0 60px rgba(56, 189, 248, 0.24)`,
            overflow: 'hidden',
            display: 'flex',
            flexDirection: 'column',
            transform: `translate3d(${vibX.toFixed(1)}px, ${(phoneY - (isVertical ? 36 : 8)).toFixed(1)}px, 0) rotate(${(-1.6 + vibRot).toFixed(2)}deg)`,
          }}
        >
          {/* Phone Top Notch + Chat Header */}
          <div
            style={{
              padding: '28px 28px 20px',
              backgroundColor: '#131D31',
              borderBottom: '1px solid rgba(148,163,184,0.18)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
              <div
                style={{
                  width: 52,
                  height: 52,
                  borderRadius: '50%',
                  backgroundColor: accent,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontFamily: FONT_HEADING,
                  fontSize: 24,
                  fontWeight: 900,
                  color: '#030712',
                }}
              >
                {(insert.sender || 'B').slice(0, 1)}
              </div>
              <div style={{ display: 'flex', flexDirection: 'column' }}>
                <span
                  style={{
                    fontFamily: FONT_HEADING,
                    fontSize: 27,
                    fontWeight: 800,
                    color: '#F8FAFC',
                  }}
                >
                  {insert.sender || 'หัวหน้า (ด่วนมาก)'}
                </span>
                <span style={{ fontFamily: FONT_BODY, fontSize: 16, color: '#22C55E', fontWeight: 600 }}>
                  ● ออนไลน์อยู่
                </span>
              </div>
            </div>
            <span style={{ fontFamily: FONT_HEADING, fontSize: 18, color: '#94A3B8', fontWeight: 700 }}>
              {insert.clockTo || '22:00'}
            </span>
          </div>

          {/* Chat Thread Canvas */}
          <div
            style={{
              flex: 1,
              padding: '26px 24px',
              background: 'linear-gradient(180deg, #1E293B 0%, #0F172A 100%)',
              display: 'flex',
              flexDirection: 'column',
              gap: 18,
            }}
          >
            {messages.map((msg, idx) => {
              const startF = Math.round((msg.atRatio ?? 0.1 + idx * 0.25) * dur);
              if (frame < startF) return null;
              const pop = spring({
                frame: frame - startF,
                fps,
                config: { damping: 12, stiffness: 210 },
              });
              const isMe = msg.from === 'me';
              const isSys = msg.from === 'system';

              if (isSys) {
                return (
                  <div
                    key={idx}
                    style={{
                      alignSelf: 'center',
                      padding: '6px 18px',
                      borderRadius: 999,
                      backgroundColor: 'rgba(239, 68, 68, 0.2)',
                      border: '1px solid rgba(239, 68, 68, 0.5)',
                      color: '#FCA5A5',
                      fontFamily: FONT_HEADING,
                      fontSize: 18,
                      fontWeight: 700,
                      transform: `scale(${pop.toFixed(3)})`,
                    }}
                  >
                    {msg.text}
                  </div>
                );
              }

              return (
                <div
                  key={idx}
                  style={{
                    alignSelf: isMe ? 'flex-end' : 'flex-start',
                    maxWidth: '84%',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: isMe ? 'flex-end' : 'flex-start',
                    gap: 4,
                    transform: `scale(${pop.toFixed(3)}) translateY(${interpolate(pop, [0, 1], [18, 0]).toFixed(1)}px)`,
                    transformOrigin: isMe ? 'bottom right' : 'bottom left',
                  }}
                >
                  {msg.senderName && !isMe && (
                    <span style={{ fontFamily: FONT_BODY, fontSize: 16, color: '#94A3B8', marginLeft: 6 }}>
                      {msg.senderName}
                    </span>
                  )}
                  <div
                    style={{
                      padding: '16px 22px',
                      borderRadius: isMe ? '24px 24px 6px 24px' : '24px 24px 24px 6px',
                      backgroundColor: isMe ? '#22C55E' : '#F8FAFC',
                      color: isMe ? '#022C22' : '#0F172A',
                      fontFamily: FONT_BODY,
                      fontSize: isVertical ? 28 : 24,
                      fontWeight: 700,
                      lineHeight: 1.38,
                      boxShadow: '0 6px 18px rgba(0,0,0,0.3)',
                    }}
                  >
                    {msg.text}
                  </div>
                  <span style={{ fontFamily: FONT_BODY, fontSize: 15, color: '#94A3B8', padding: '0 6px' }}>
                    {isMe ? 'อ่านแล้ว • ' : ''}
                    {msg.time || '22:00'}
                  </span>
                </div>
              );
            })}

            {/* Live Animated "Typing..." indicator right before the next incoming message lands! */}
            {messages.map((msg, idx) => {
              if (msg.from !== 'other' || idx === 0) return null;
              const prevEnd = Math.round(((messages[idx - 1]?.atRatio ?? 0.1) + 0.14) * dur);
              const msgStart = Math.round((msg.atRatio ?? 0.5) * dur);
              if (frame < prevEnd || frame >= msgStart) return null;
              return (
                <div
                  key={`typing-${idx}`}
                  style={{
                    alignSelf: 'flex-start',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 10,
                    padding: '12px 20px',
                    borderRadius: '22px 22px 22px 6px',
                    backgroundColor: 'rgba(248, 250, 252, 0.14)',
                    border: '1px solid rgba(248, 250, 252, 0.22)',
                  }}
                >
                  <span style={{ fontFamily: FONT_BODY, fontSize: 19, color: '#CBD5E1', fontWeight: 600 }}>
                    {msg.senderName || insert.sender || 'อีกฝ่าย'} กำลังพิมพ์
                  </span>
                  <div style={{ display: 'flex', gap: 5 }}>
                    {[0, 1, 2].map((dot) => {
                      const bounce = Math.sin(frame * 0.45 - dot * 0.9) * 4;
                      return (
                        <div
                          key={dot}
                          style={{
                            width: 8,
                            height: 8,
                            borderRadius: '50%',
                            backgroundColor: '#38BDF8',
                            transform: `translateY(${bounce.toFixed(1)}px)`,
                          }}
                        />
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
          {/* Realistic modern chat composer footer bar (prevents empty dead void at bottom of phone!) */}
          <div
            style={{
              padding: '16px 22px 24px',
              backgroundColor: '#0E1729',
              borderTop: '1px solid rgba(148,163,184,0.16)',
              display: 'flex',
              alignItems: 'center',
              gap: 12,
            }}
          >
            <div
              style={{
                flex: 1,
                padding: '12px 18px',
                borderRadius: 999,
                backgroundColor: 'rgba(30, 41, 59, 0.85)',
                border: '1px solid rgba(148,163,184,0.2)',
                fontFamily: FONT_BODY,
                fontSize: 18,
                color: '#64748B',
              }}
            >
              พิมพ์ข้อความ...
            </div>
            <div
              style={{
                width: 44,
                height: 44,
                borderRadius: '50%',
                backgroundColor: accent,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontFamily: FONT_HEADING,
                fontSize: 20,
                fontWeight: 900,
                color: '#030712',
              }}
            >
              ➤
            </div>
          </div>
        </div>
      </AbsoluteFill>
    );
  }

  // ==================== 2. WALL CLOCK INSERT (Dramatic Time Tick 21:59 -> 22:00!) ====================
  if (insert.type === 'wall_clock') {
    const flipped = progress >= 0.48;
    const snap = flipped
      ? spring({ frame: Math.max(0, frame - Math.round(dur * 0.48)), fps, config: { damping: 10, stiffness: 260 } })
      : 0;
    const minDeg = interpolate(progress, [0, 0.48, 0.54, 1], [354, 359, 360, 360.5]);
    const secDeg = interpolate(progress, [0, 0.48, 1], [330, 360, 378]);

    return (
      <AbsoluteFill
        style={{
          justifyContent: 'center',
          alignItems: 'center',
          background: 'radial-gradient(circle at 50% 45%, rgba(15, 23, 42, 0.72) 0%, rgba(2, 6, 16, 0.94) 100%)',
        }}
      >
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: 28,
            transform: `scale(${(1 + snap * 0.06).toFixed(3)}) translateY(${isVertical ? -90 : -20}px)`,
          }}
        >
          <svg width={isVertical ? 440 : 380} height={isVertical ? 440 : 380} viewBox="0 0 400 400">
            <circle cx={200} cy={200} r={176} fill="#F8FAFC" stroke="#0F172A" strokeWidth={18} />
            <circle cx={200} cy={200} r={156} fill="none" stroke="#CBD5E1" strokeWidth={4} />
            {Array.from({ length: 12 }).map((_, i) => {
              const a = (i * 30 * Math.PI) / 180;
              return (
                <line
                  key={i}
                  x1={200 + Math.sin(a) * 126}
                  y1={200 - Math.cos(a) * 126}
                  x2={200 + Math.sin(a) * 148}
                  y2={200 - Math.cos(a) * 148}
                  stroke="#0F172A"
                  strokeWidth={i % 3 === 0 ? 10 : 5}
                  strokeLinecap="round"
                />
              );
            })}
            {/* Hour hand */}
            <line x1={200} y1={200} x2={128} y2={156} stroke="#0F172A" strokeWidth={12} strokeLinecap="round" />
            {/* Minute hand snapping to 12 */}
            <line
              x1={200}
              y1={200}
              x2={200 + Math.sin((minDeg * Math.PI) / 180) * 118}
              y2={200 - Math.cos((minDeg * Math.PI) / 180) * 118}
              stroke="#0F172A"
              strokeWidth={8}
              strokeLinecap="round"
            />
            {/* Red Second hand */}
            <line
              x1={200}
              y1={200}
              x2={200 + Math.sin((secDeg * Math.PI) / 180) * 134}
              y2={200 - Math.cos((secDeg * Math.PI) / 180) * 134}
              stroke="#EF4444"
              strokeWidth={5}
              strokeLinecap="round"
            />
            <circle cx={200} cy={200} r={11} fill="#EF4444" />
          </svg>

          <div
            style={{
              padding: '12px 34px',
              borderRadius: 14,
              backgroundColor: flipped ? 'rgba(239, 68, 68, 0.22)' : 'rgba(15, 23, 42, 0.85)',
              border: `2px solid ${flipped ? '#EF4444' : '#38BDF8'}`,
              fontFamily: FONT_HEADING,
              fontSize: isVertical ? 64 : 58,
              fontWeight: 900,
              letterSpacing: '0.08em',
              color: flipped ? '#FCA5A5' : '#E0F2FE',
              boxShadow: `0 0 36px ${flipped ? 'rgba(239,68,68,0.4)' : 'rgba(56,189,248,0.25)'}`,
            }}
          >
            {flipped ? insert.clockTo || '22:00' : insert.clockFrom || '21:59'}
          </div>
          {insert.subtext && (
            <div style={{ fontFamily: FONT_BODY, fontSize: 28, color: '#CBD5E1', fontWeight: 600 }}>
              {insert.subtext}
            </div>
          )}
        </div>
      </AbsoluteFill>
    );
  }

  // ==================== 3. LAPTOP SLIDE / RESIGNATION / EMAIL INSERT ====================
  if (insert.type === 'laptop_slide' || insert.type === 'bank_balance') {
    const isBank = insert.type === 'bank_balance';
    const pop = spring({ frame, fps, config: { damping: 14, stiffness: 160 } });
    const cursorOn = Math.floor(frame / 8) % 2 === 0;
    const typedText = insert.headline || (isBank ? '฿ 342.50' : 'เรื่อง: ขอลาออกมีผลทันที');
    const visibleChars = Math.max(
      2,
      Math.floor(interpolate(progress, [0.02, 0.34], [1, typedText.length], { extrapolateRight: 'clamp' }))
    );

    return (
      <AbsoluteFill
        style={{
          justifyContent: 'center',
          alignItems: 'center',
          background: 'radial-gradient(ellipse at 50% 50%, rgba(15, 23, 42, 0.65) 0%, rgba(2, 6, 16, 0.92) 100%)',
        }}
      >
        <div
          style={{
            width: isVertical ? 840 : 1120,
            padding: isVertical ? '44px 40px' : '50px 58px',
            borderRadius: 26,
            backgroundColor: isBank ? '#071B26' : '#0F172A',
            border: `3px solid ${accent}`,
            boxShadow: `0 28px 90px rgba(0,0,0,0.88), 0 0 55px ${accent}44`,
            transform: `scale(${interpolate(pop, [0, 1], [0.88, 1]).toFixed(3)}) translateY(${isVertical ? -90 : -24}px)`,
            display: 'flex',
            flexDirection: 'column',
            gap: 20,
            position: 'relative',
            overflow: 'hidden',
          }}
        >
          {/* Animated Glass Specular Reflection Sweep across laptop/banking card */}
          <div
            style={{
              position: 'absolute',
              inset: 0,
              background:
                'linear-gradient(112deg, transparent 36%, rgba(255,255,255,0.13) 50%, transparent 64%)',
              transform: `translateX(${interpolate(progress, [0, 1], [-120, 140]).toFixed(1)}%)`,
              pointerEvents: 'none',
            }}
          />
          {/* Window chrome */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div style={{ display: 'flex', gap: 10 }}>
              <div style={{ width: 15, height: 15, borderRadius: '50%', backgroundColor: '#EF4444' }} />
              <div style={{ width: 15, height: 15, borderRadius: '50%', backgroundColor: '#F59E0B' }} />
              <div style={{ width: 15, height: 15, borderRadius: '50%', backgroundColor: '#22C55E' }} />
            </div>
            <span style={{ fontFamily: FONT_HEADING, fontSize: 20, color: accent, fontWeight: 700, letterSpacing: '0.1em' }}>
              {insert.title || (isBank ? 'MOBILE BANKING // คงเหลือ' : 'MAIL DRAFT // ส่งถึง HR & CEO')}
            </span>
          </div>

          <div
            style={{
              height: 2,
              backgroundColor: 'rgba(148, 163, 184, 0.2)',
            }}
          />

          <div
            style={{
              fontFamily: FONT_HEADING,
              fontSize: isVertical ? 46 : 58,
              fontWeight: 900,
              color: '#FFFFFF',
              lineHeight: 1.24,
              wordBreak: 'keep-all',
              textWrap: 'balance',
              textShadow: `0 0 24px ${accent}55`,
            }}
          >
            {isBank ? typedText : typedText.slice(0, visibleChars)}
            {!isBank && cursorOn && <span style={{ color: accent }}>|</span>}
          </div>

          {insert.subtext && (
            <div
              style={{
                fontFamily: FONT_BODY,
                fontSize: isVertical ? 30 : 30,
                color: '#CBD5E1',
                lineHeight: 1.45,
                fontWeight: 600,
              }}
            >
              {insert.subtext}
            </div>
          )}

          {insert.badge && progress >= (insert.badgeAtRatio ?? 0) && (
            <div
              style={{
                alignSelf: 'flex-end',
                marginTop: 10,
                padding: '12px 30px',
                borderRadius: 12,
                backgroundColor: accent,
                color: '#030712',
                fontFamily: FONT_HEADING,
                fontSize: 26,
                fontWeight: 900,
                boxShadow: `0 0 28px ${accent}`,
                transform: `scale(${progress > 0.65 ? 1.06 : 1})`,
              }}
            >
              {insert.badge}
            </div>
          )}
        </div>
      </AbsoluteFill>
    );
  }

  // ==================== 4. v7 ANIME EYE-STRIP CUT-IN (Real Painted Character Eyes — Persona 5 / JJK Style!) ====================
  if (insert.type === 'eye_flash') {
    const slashOpen = interpolate(frame, [0, 5], [0, 1], {
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
      easing: Easing.out(Easing.exp),
    });
    const paintedSlideX = interpolate(frame, [0, 8, Math.max(16, dur)], [-140, 0, 26], {
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
      easing: Easing.out(Easing.cubic),
    });
    const paintedZoom = interpolate(frame, [0, Math.max(16, dur)], [isVertical ? 1.04 : 1.12, isVertical ? 1.16 : 1.26], {
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
    });
    const glintSweep = interpolate(frame, [2, 16], [-110, 130], {
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
    });
    const starPulse = interpolate(frame, [3, 8, 16], [0, 1.35, 0.72], {
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
    });

    // Resolve real high-res painted eye-strip from v7 Rig Manifest!
    const eyeSpriteCandidate =
      primaryActor?.spriteRig?.expressions?.scheming_glasses ||
      primaryActor?.spriteRig?.expressions?.shock_wide ||
      primaryActor?.spriteRig?.defaultSprite;
    const v7Rig = lookupV7Rig(eyeSpriteCandidate);
    const eyeStripUrl = v7Rig?.parts.eyeStrip
      ? staticFile(v7Rig.parts.eyeStrip.replace(/^\/+/, ''))
      : null;

    if (eyeStripUrl) {
      const bandH = Math.round((isVertical ? 360 : 310) * slashOpen);
      return (
        <AbsoluteFill style={{ justifyContent: 'center', alignItems: 'center', backgroundColor: 'rgba(2, 6, 16, 0.88)' }}>
          {/* Razor-sharp diagonal Persona 5 / JJK character eye cut-in band */}
          <div
            style={{
              width: '112%',
              height: bandH,
              backgroundColor: '#090D16',
              borderTop: `9px solid ${accent}`,
              borderBottom: `9px solid ${accent}`,
              overflow: 'hidden',
              position: 'relative',
              transform: 'rotate(-2.8deg)',
              boxShadow: `0 0 90px ${accent}99, inset 0 0 40px rgba(0,0,0,0.75)`,
            }}
          >
            {/* Real High-Res Painted Character Eye Strip sliding & zooming dramatically! */}
            <Img
              src={eyeStripUrl}
              style={{
                width: '100%',
                height: '100%',
                objectFit: 'cover',
                objectPosition: '50% 48%',
                transform: `translate3d(${paintedSlideX.toFixed(1)}px, 0, 0) scale(${paintedZoom.toFixed(3)})`,
                filter: 'contrast(1.16) saturate(1.14)',
              }}
            />
            {/* Dramatic crimson/gold cinema edge vignette inside the slash */}
            <div
              style={{
                position: 'absolute',
                inset: 0,
                background:
                  'linear-gradient(90deg, rgba(2,6,18,0.78) 0%, transparent 22%, transparent 78%, rgba(2,6,18,0.78) 100%)',
                pointerEvents: 'none',
              }}
            />
            {/* High-speed anime slash streak lines + razor glint sweep */}
            <svg width={width} height={380} style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}>
              {Array.from({ length: 14 }).map((_, i) => (
                <line
                  key={i}
                  x1={0}
                  y1={18 + i * 26}
                  x2={width}
                  y2={18 + i * 26}
                  stroke={i % 3 === 0 ? accent : '#FFFFFF'}
                  strokeWidth={i % 4 === 0 ? 3.5 : 1.4}
                  opacity={0.24}
                />
              ))}
              {/* Sparkling Anime Eye / Glasses Corner Glint Flare! */}
              <g transform={`translate(${width * (isVertical ? 0.65 : 0.60)}, ${bandH * 0.42}) scale(${(starPulse * 0.72).toFixed(2)})`}>
                <path
                  d="M 0 -46 L 6 -6 L 46 0 L 6 6 L 0 46 L -6 6 L -46 0 L -6 -6 Z"
                  fill="#FFFFFF"
                  style={{ filter: `drop-shadow(0 0 14px ${accent})` }}
                />
              </g>
            </svg>
            {/* Sweeping diagonal specular gleam */}
            <div
              style={{
                position: 'absolute',
                inset: 0,
                background:
                  'linear-gradient(108deg, transparent 36%, rgba(255,255,255,0.48) 50%, transparent 64%)',
                transform: `translateX(${glintSweep.toFixed(1)}%)`,
                mixBlendMode: 'screen',
                pointerEvents: 'none',
              }}
            />
          </div>
        </AbsoluteFill>
      );
    }

    const pupilShrink = interpolate(frame, [4, 16], [26, 13], {
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
    });
    const jitter = (frame % 3 === 0 ? 3 : -2);
    const skin = primaryActor?.skinTone || '#F2C6A0';
    const hair = primaryActor?.hairColor || '#0B1120';

    return (
      <AbsoluteFill style={{ justifyContent: 'center', alignItems: 'center', backgroundColor: 'rgba(2, 6, 16, 0.86)' }}>
        <div
          style={{
            width: '108%',
            height: Math.round((isVertical ? 420 : 340) * slashOpen),
            backgroundColor: skin,
            borderTop: `8px solid ${accent}`,
            borderBottom: `8px solid ${accent}`,
            overflow: 'hidden',
            position: 'relative',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            transform: 'rotate(-2.4deg)',
            boxShadow: `0 0 70px ${accent}88`,
          }}
        >
          {/* Fallback SVG eye cut-in when no painted eye strip exists */}
          <svg
            width={width}
            height={440}
            viewBox={`0 0 ${width} 440`}
            style={{ position: 'absolute', inset: 0 }}
          >
            {Array.from({ length: 18 }).map((_, i) => (
              <line
                key={i}
                x1={0}
                y1={24 + i * 22}
                x2={width}
                y2={24 + i * 22 + (i % 2 === 0 ? 4 : -4)}
                stroke={i % 3 === 0 ? accent : '#090D16'}
                strokeWidth={i % 4 === 0 ? 3 : 1.5}
                opacity={0.18}
              />
            ))}
            <rect x={0} y={0} width={width} height={152} fill="#0F172A" opacity={0.28} />
            <path
              d={`M ${width / 2 - 260} 118 Q ${width / 2} 148 ${width / 2 + 250} 92`}
              fill="none"
              stroke={hair}
              strokeWidth={24}
              strokeLinecap="round"
            />
            <g transform={`translate(${width / 2 + jitter}, 228)`}>
              <path d="M -215 4 Q 0 -106 215 -4 Q 0 86 -215 4 Z" fill="#FFFFFF" stroke="#090D16" strokeWidth={12} />
              <circle cx={0} cy={-2} r={Math.max(22, pupilShrink * 2.5)} fill="#0F172A" />
              <circle cx={0} cy={-2} r={Math.max(18, pupilShrink * 2.1)} fill={accent} />
              <circle cx={0} cy={-2} r={Math.max(9, pupilShrink * 0.95)} fill="#020617" />
              <circle cx={22} cy={-20} r={12} fill="#FFFFFF" />
              <circle cx={-18} cy={14} r={6} fill="#FFFFFF" opacity={0.85} />
              <path d="M -232 -8 Q 0 -118 232 -16" fill="none" stroke="#090D16" strokeWidth={22} strokeLinecap="round" />
            </g>
            <path
              d={`M ${width * 0.14} 0 Q ${width * 0.22} 130 ${width * 0.19} 230 Q ${width * 0.28} 125 ${width * 0.31} 0 Z`}
              fill={hair}
              opacity={0.94}
            />
            <path
              d={`M ${width * 0.68} 0 Q ${width * 0.72} 120 ${width * 0.78} 224 Q ${width * 0.8} 110 ${width * 0.86} 0 Z`}
              fill={hair}
              opacity={0.94}
            />
          </svg>
        </div>
      </AbsoluteFill>
    );
  }

  // ==================== 5. KNOWLEDGE INSERT: MYTH vs FACT (Editorial Slash-Through Duel!) ====================
  if (insert.type === 'myth_vs_fact') {
    const rawIns = insert as unknown as Record<string, string | undefined>;
    const mythCopy = insert.mythText || rawIns.myth || insert.headline || 'ความเชื่อเดิมที่หลายคนเข้าใจผิด';
    const factCopy = insert.factText || rawIns.fact || insert.subtext || 'ข้อเท็จจริงจากเอกสารหลักฐาน';
    const sourceCopy = insert.sourceNote || rawIns.footerNote;

    const mythEnter = spring({ frame, fps, config: { damping: 15, stiffness: 170 } });
    const slashStart = Math.round(dur * 0.24);
    const slashProgress = interpolate(frame, [slashStart, slashStart + 9], [0, 1], {
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
      easing: Easing.out(Easing.cubic),
    });
    const factStart = Math.round(dur * 0.30);
    const factEnter =
      frame >= factStart
        ? spring({ frame: frame - factStart, fps, config: { damping: 14, stiffness: 185 } })
        : 0;

    const cardW = isVertical ? 948 : 1480;
    return (
      <AbsoluteFill
        style={{
          justifyContent: 'center',
          alignItems: 'center',
          background:
            'linear-gradient(180deg, rgba(6, 10, 18, 0.94) 0%, rgba(11, 17, 30, 0.96) 52%, rgba(5, 8, 16, 0.98) 100%)',
          paddingTop: isVertical ? 140 : 20,
          paddingBottom: isVertical ? 340 : 40,
        }}
      >
        <div
          style={{
            width: cardW,
            display: 'flex',
            flexDirection: 'column',
            gap: isVertical ? 24 : 24,
          }}
        >
          {/* Clean Editorial Header Tape */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
            <span
              style={{
                fontFamily: FONT_HEADING,
                fontSize: isVertical ? 24 : 22,
                fontWeight: 900,
                letterSpacing: '0.1em',
                color: '#070B14',
                padding: '7px 18px',
                borderRadius: 4,
                backgroundColor: '#FACC15',
                textTransform: 'uppercase',
              }}
            >
              {insert.badge || 'MYTH vs REALITY'}
            </span>
            {insert.title && (
              <span
                style={{
                  fontFamily: FONT_HEADING,
                  fontSize: isVertical ? 26 : 24,
                  color: '#F8FAFC',
                  fontWeight: 800,
                  textAlign: 'right',
                }}
              >
                {insert.title}
              </span>
            )}
          </div>

          <div
            style={{
              display: 'flex',
              flexDirection: isVertical ? 'column' : 'row',
              gap: isVertical ? 24 : 28,
              alignItems: 'stretch',
            }}
          >
            {/* MYTH CARD (Slashed through cleanly) */}
            <div
              style={{
                flex: 1,
                position: 'relative',
                borderRadius: 14,
                padding: isVertical ? '34px 34px' : '40px 36px',
                backgroundColor: '#1C1116',
                border: '2px solid rgba(239, 68, 68, 0.65)',
                boxShadow: '0 18px 44px rgba(0, 0, 0, 0.55)',
                overflow: 'hidden',
                opacity: interpolate(slashProgress, [0, 1], [1, 0.52]),
                transform: `translateY(${interpolate(mythEnter, [0, 1], [34, 0]).toFixed(1)}px) scale(${interpolate(slashProgress, [0, 1], [1, 0.97]).toFixed(3)})`,
              }}
            >
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 10,
                  fontFamily: FONT_HEADING,
                  fontSize: isVertical ? 25 : 23,
                  fontWeight: 900,
                  color: '#FCA5A5',
                  letterSpacing: '0.06em',
                  marginBottom: 14,
                }}
              >
                <span
                  style={{
                    display: 'inline-block',
                    width: 12,
                    height: 12,
                    borderRadius: 2,
                    backgroundColor: '#EF4444',
                  }}
                />
                สิ่งที่คนส่วนใหญ่เข้าใจผิด (MYTH)
              </div>
              <div
                style={{
                  fontFamily: FONT_BODY,
                  fontSize: isVertical ? 38 : 34,
                  fontWeight: 700,
                  color: '#F8FAFC',
                  lineHeight: 1.36,
                }}
              >
                {mythCopy}
              </div>
              {slashProgress > 0 && (
                <svg
                  style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none' }}
                  viewBox="0 0 100 100"
                  preserveAspectRatio="none"
                >
                  <line
                    x1="4"
                    y1="90"
                    x2={4 + 92 * slashProgress}
                    y2={90 - 80 * slashProgress}
                    stroke="#EF4444"
                    strokeWidth="4.5"
                    strokeLinecap="round"
                  />
                </svg>
              )}
            </div>

            {/* FACT / REALITY CARD (High-contrast ivory archival dossier card!) */}
            <div
              style={{
                flex: 1,
                position: 'relative',
                borderRadius: 14,
                padding: isVertical ? '36px 34px' : '40px 36px',
                backgroundColor: '#FAF7F0',
                border: '3px solid #10B981',
                boxShadow: '0 24px 60px rgba(0, 0, 0, 0.68)',
                overflow: 'hidden',
                opacity: factEnter,
                transform: `scale(${(0.90 + factEnter * 0.10).toFixed(3)}) translateY(${interpolate(factEnter, [0, 1], [38, 0]).toFixed(1)}px)`,
              }}
            >
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 10,
                  fontFamily: FONT_HEADING,
                  fontSize: isVertical ? 25 : 23,
                  fontWeight: 900,
                  color: '#047857',
                  letterSpacing: '0.06em',
                  marginBottom: 14,
                }}
              >
                <span
                  style={{
                    display: 'inline-block',
                    width: 12,
                    height: 12,
                    borderRadius: 2,
                    backgroundColor: '#10B981',
                  }}
                />
                ข้อเท็จจริงตามเอกสาร (REALITY)
              </div>
              <div
                style={{
                  fontFamily: FONT_BODY,
                  fontSize: isVertical ? 40 : 36,
                  fontWeight: 800,
                  color: '#0F172A',
                  lineHeight: 1.35,
                }}
              >
                {factCopy}
              </div>
              {sourceCopy && (
                <div
                  style={{
                    marginTop: 18,
                    paddingTop: 14,
                    borderTop: '1.5px solid rgba(15, 23, 42, 0.14)',
                    fontFamily: FONT_BODY,
                    fontSize: 22,
                    fontWeight: 700,
                    color: '#334155',
                  }}
                >
                  {sourceCopy}
                </div>
              )}
            </div>
          </div>
        </div>
      </AbsoluteFill>
    );
  }

  // ==================== 6. KNOWLEDGE INSERT: STAT EXPLOSION (Kinetic Count-Up Impact!) ====================
  if (insert.type === 'stat_explosion') {
    const enter = spring({ frame, fps, config: { damping: 12, stiffness: 165 } });
    const rawStat = String(insert.statValue || insert.headline || '92%').trim();
    const numMatch = rawStat.match(/^([^0-9.-]*)([0-9][0-9,.]*)(.*)$/);
    let animatedStatText = rawStat;
    if (numMatch) {
      const prefix = numMatch[1];
      const numericStr = numMatch[2];
      const suffix = numMatch[3];
      const targetNum = parseFloat(numericStr.replace(/,/g, ''));
      const decimals = numericStr.includes('.') ? numericStr.split('.')[1].length : 0;
      const hasComma = numericStr.includes(',');
      if (Number.isFinite(targetNum)) {
        const t =
          frame >= 24
            ? 1
            : interpolate(frame, [2, 24], [0, 1], {
                extrapolateLeft: 'clamp',
                extrapolateRight: 'clamp',
                easing: Easing.out(Easing.cubic),
              });
        const cur = t >= 1 ? targetNum : targetNum * t;
        const formatted = decimals > 0
          ? cur.toFixed(decimals)
          : hasComma
            ? Math.round(cur).toLocaleString('en-US')
            : String(Math.round(cur));
        animatedStatText = `${prefix}${formatted}${suffix}`;
      }
    }

    const ringProgress = interpolate(frame, [0, 28], [0, 0.84], {
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
      easing: Easing.out(Easing.cubic),
    });
    const r = isVertical ? 205 : 175;
    const circ = 2 * Math.PI * r;

    return (
      <AbsoluteFill
        style={{
          justifyContent: 'center',
          alignItems: 'center',
          background:
            'radial-gradient(circle at 50% 44%, rgba(255, 93, 42, 0.24) 0%, rgba(7, 10, 20, 0.94) 68%)',
          paddingBottom: isVertical ? 140 : 30,
        }}
      >
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: 22,
            maxWidth: isVertical ? 900 : 1260,
            textAlign: 'center',
            transform: `scale(${(0.86 + enter * 0.14).toFixed(3)})`,
            opacity: enter,
          }}
        >
          <span
            style={{
              fontFamily: FONT_HEADING,
              fontSize: 24,
              fontWeight: 900,
              letterSpacing: '0.14em',
              color: '#070B14',
              padding: '7px 22px',
              borderRadius: 4,
              backgroundColor: accent,
              textTransform: 'uppercase',
            }}
          >
            {insert.title || 'DATA FACT'}
          </span>

          {/* Glowing Radial Ring + Giant Kinetic Stat */}
          <div
            style={{
              position: 'relative',
              width: r * 2 + 50,
              height: r * 2 + 50,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <svg
              width={r * 2 + 50}
              height={r * 2 + 50}
              style={{ position: 'absolute', inset: 0, transform: 'rotate(-90deg)' }}
            >
              <circle
                cx={r + 25}
                cy={r + 25}
                r={r}
                fill="rgba(15, 23, 42, 0.72)"
                stroke="rgba(148, 163, 184, 0.18)"
                strokeWidth="16"
              />
              <circle
                cx={r + 25}
                cy={r + 25}
                r={r}
                fill="none"
                stroke={accent}
                strokeWidth="16"
                strokeLinecap="round"
                strokeDasharray={circ}
                strokeDashoffset={circ * (1 - ringProgress)}
                style={{ filter: `drop-shadow(0 0 18px ${accent})` }}
              />
            </svg>
            <div
              style={{
                position: 'relative',
                zIndex: 2,
                fontFamily: FONT_HEADING,
                fontSize: isVertical ? 124 : 114,
                fontWeight: 900,
                lineHeight: 1,
                color: '#FFFFFF',
                textShadow: `0 0 36px ${accent}99`,
              }}
            >
              {animatedStatText}
            </div>
            {insert.statUnit && (
              <div
                style={{
                  position: 'relative',
                  zIndex: 2,
                  fontFamily: FONT_HEADING,
                  fontSize: 30,
                  fontWeight: 700,
                  color: '#FDE68A',
                  marginTop: 8,
                }}
              >
                {insert.statUnit}
              </div>
            )}
          </div>

          <div
            style={{
              fontFamily: FONT_HEADING,
              fontSize: isVertical ? 44 : 40,
              fontWeight: 800,
              color: '#F8FAFC',
              lineHeight: 1.3,
              padding: '0 24px',
            }}
          >
            {insert.headline || ''}
          </div>

          {insert.statComparison && (
            <div
              style={{
                fontFamily: FONT_BODY,
                fontSize: isVertical ? 28 : 26,
                fontWeight: 700,
                color: '#F8FAFC',
                backgroundColor: 'rgba(15, 23, 42, 0.92)',
                borderLeft: `6px solid ${accent}`,
                borderRadius: 10,
                padding: '14px 28px',
              }}
            >
              {insert.statComparison}
            </div>
          )}
        </div>
      </AbsoluteFill>
    );
  }

  // ==================== 7. KNOWLEDGE INSERT: METAPHOR DIAGRAM (Kurzgesagt × Dr. Stone Flow!) ====================
  if (insert.type === 'metaphor_diagram') {
    const steps =
      insert.steps && insert.steps.length > 0
        ? insert.steps.slice(0, 4)
        : [
            { label: '1. สิ่งกระตุ้น', detail: insert.headline || 'จุดเริ่มต้นกลไก', icon: '⚡' },
            { label: '2. กลไกเบื้องหลัง', detail: insert.subtext || 'สิ่งที่ซ่อนอยู่', icon: '🧠' },
            { label: '3. ผลลัพธ์จริง', detail: insert.sourceNote || 'เปลี่ยนพฤติกรรมทันที', icon: '🎯' },
          ];
    const pulsePct = ((frame * 3.2) % 100);

    return (
      <AbsoluteFill
        style={{
          justifyContent: 'center',
          alignItems: 'center',
          background:
            'radial-gradient(ellipse at 50% 45%, rgba(56, 189, 248, 0.16) 0%, rgba(6, 10, 22, 0.95) 75%)',
          paddingBottom: isVertical ? 140 : 36,
        }}
      >
        <div
          style={{
            width: isVertical ? 900 : 1560,
            display: 'flex',
            flexDirection: 'column',
            gap: isVertical ? 24 : 30,
          }}
        >
          <div style={{ textAlign: 'center' }}>
            <span
              style={{
                fontFamily: FONT_HEADING,
                fontSize: 24,
                fontWeight: 800,
                letterSpacing: '0.14em',
                color: '#7DD3FC',
                padding: '7px 20px',
                borderRadius: 999,
                backgroundColor: 'rgba(56, 189, 248, 0.14)',
                border: '2px solid rgba(56, 189, 248, 0.45)',
              }}
            >
              🧠 {insert.title || 'MECHANISM BLUEPRINT'}
            </span>
            {insert.headline && (
              <div
                style={{
                  fontFamily: FONT_HEADING,
                  fontSize: isVertical ? 40 : 38,
                  fontWeight: 800,
                  color: '#FFFFFF',
                  marginTop: 14,
                }}
              >
                {insert.headline}
              </div>
            )}
          </div>

          <div
            style={{
              display: 'flex',
              flexDirection: isVertical ? 'column' : 'row',
              alignItems: 'center',
              justifyContent: 'center',
              gap: isVertical ? 16 : 18,
            }}
          >
            {steps.map((st, idx) => {
              const startF = Math.round((st.atRatio ?? idx * 0.2) * dur);
              const pop =
                frame >= startF
                  ? spring({ frame: frame - startF, fps, config: { damping: 13, stiffness: 180 } })
                  : 0;
              const isLast = idx === steps.length - 1;
              return (
                <React.Fragment key={idx}>
                  <div
                    style={{
                      flex: 1,
                      width: isVertical ? '100%' : 'auto',
                      borderRadius: 26,
                      padding: isVertical ? '26px 28px' : '34px 26px',
                      background: isLast
                        ? 'linear-gradient(155deg, rgba(255, 93, 42, 0.28), rgba(15, 23, 42, 0.96))'
                        : 'linear-gradient(155deg, rgba(30, 41, 59, 0.92), rgba(11, 17, 32, 0.96))',
                      border: `3px solid ${isLast ? accent : 'rgba(56, 189, 248, 0.5)'}`,
                      boxShadow: isLast
                        ? `0 18px 46px ${accent}38`
                        : '0 14px 36px rgba(0, 0, 0, 0.45)',
                      opacity: pop,
                      transform: `scale(${(0.84 + pop * 0.16).toFixed(3)}) translateY(${interpolate(pop, [0, 1], [32, 0]).toFixed(1)}px)`,
                      display: 'flex',
                      flexDirection: isVertical ? 'row' : 'column',
                      alignItems: 'center',
                      textAlign: isVertical ? 'left' : 'center',
                      gap: 18,
                    }}
                  >
                    <div
                      style={{
                        width: 72,
                        height: 72,
                        borderRadius: 20,
                        backgroundColor: isLast ? accent : 'rgba(56, 189, 248, 0.18)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontSize: 36,
                        flexShrink: 0,
                      }}
                    >
                      {st.icon || String(idx + 1)}
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                      <div
                        style={{
                          fontFamily: FONT_HEADING,
                          fontSize: isVertical ? 30 : 28,
                          fontWeight: 800,
                          color: isLast ? '#FDE68A' : '#FFFFFF',
                        }}
                      >
                        {st.label}
                      </div>
                      {st.detail && (
                        <div
                          style={{
                            fontFamily: FONT_BODY,
                            fontSize: isVertical ? 24 : 22,
                            fontWeight: 600,
                            color: '#CBD5E1',
                            lineHeight: 1.35,
                          }}
                        >
                          {st.detail}
                        </div>
                      )}
                    </div>
                  </div>
                  {!isLast && (
                    <div
                      style={{
                        width: isVertical ? 6 : 46,
                        height: isVertical ? 34 : 6,
                        borderRadius: 999,
                        backgroundColor: 'rgba(56, 189, 248, 0.35)',
                        position: 'relative',
                        overflow: 'hidden',
                        flexShrink: 0,
                        opacity: pop,
                      }}
                    >
                      <div
                        style={{
                          position: 'absolute',
                          width: isVertical ? 6 : 18,
                          height: isVertical ? 14 : 6,
                          borderRadius: 999,
                          backgroundColor: '#FDE68A',
                          boxShadow: '0 0 10px #FDE68A',
                          left: isVertical ? 0 : `${pulsePct}%`,
                          top: isVertical ? `${pulsePct}%` : 0,
                        }}
                      />
                    </div>
                  )}
                </React.Fragment>
              );
            })}
          </div>
        </div>
      </AbsoluteFill>
    );
  }

  // ==================== 8. KNOWLEDGE INSERT: TIMELINE ZOOM (Forensic Era Evolution!) ====================
  if (insert.type === 'timeline_zoom') {
    const steps =
      insert.steps && insert.steps.length > 0
        ? insert.steps.slice(0, 4)
        : [
            { label: 'PHASE 1', detail: insert.headline || 'จุดเริ่มต้น' },
            { label: 'PHASE 2', detail: insert.subtext || 'จุดพลิกผัน' },
          ];
    const spineGrowth = interpolate(progress, [0, 0.78], [0, 100], {
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
    });

    return (
      <AbsoluteFill
        style={{
          justifyContent: 'center',
          alignItems: 'center',
          background:
            'radial-gradient(ellipse at 50% 45%, rgba(99, 102, 241, 0.18) 0%, rgba(5, 8, 18, 0.96) 76%)',
          paddingBottom: isVertical ? 140 : 30,
        }}
      >
        <div
          style={{
            width: isVertical ? 900 : 1440,
            display: 'flex',
            flexDirection: 'column',
            gap: 24,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
            <span
              style={{
                fontFamily: FONT_HEADING,
                fontSize: 22,
                fontWeight: 900,
                letterSpacing: '0.12em',
                color: '#070B14',
                padding: '6px 18px',
                borderRadius: 4,
                backgroundColor: accent,
                textTransform: 'uppercase',
              }}
            >
              {insert.title || 'TIMELINE'}
            </span>
            {insert.headline && (
              <span style={{ fontFamily: FONT_HEADING, fontSize: 32, fontWeight: 800, color: '#F8FAFC' }}>
                {insert.headline}
              </span>
            )}
          </div>

          <div style={{ position: 'relative', paddingLeft: 56, display: 'flex', flexDirection: 'column', gap: 22 }}>
            {/* Growing Glowing Timeline Spine */}
            <div
              style={{
                position: 'absolute',
                left: 18,
                top: 12,
                bottom: 12,
                width: 6,
                borderRadius: 999,
                backgroundColor: 'rgba(148, 163, 184, 0.18)',
              }}
            >
              <div
                style={{
                  width: '100%',
                  height: `${spineGrowth.toFixed(1)}%`,
                  borderRadius: 999,
                  background: `linear-gradient(180deg, #38BDF8, ${accent})`,
                  boxShadow: `0 0 14px ${accent}`,
                }}
              />
            </div>

            {steps.map((st, idx) => {
              const startF = Math.round((st.atRatio ?? idx * 0.2) * dur);
              const pop =
                frame >= startF
                  ? spring({ frame: frame - startF, fps, config: { damping: 14, stiffness: 175 } })
                  : 0;
              return (
                <div
                  key={idx}
                  style={{
                    position: 'relative',
                    borderRadius: 22,
                    padding: '22px 28px',
                    backgroundColor: 'rgba(15, 23, 42, 0.92)',
                    border: '2px solid rgba(148, 163, 184, 0.28)',
                    boxShadow: '0 12px 30px rgba(0, 0, 0, 0.45)',
                    opacity: pop,
                    transform: `translateX(${interpolate(pop, [0, 1], [48, 0]).toFixed(1)}px)`,
                  }}
                >
                  <div
                    style={{
                      position: 'absolute',
                      left: -49,
                      top: '50%',
                      transform: 'translateY(-50%)',
                      width: 24,
                      height: 24,
                      borderRadius: '50%',
                      backgroundColor: idx === steps.length - 1 ? accent : '#38BDF8',
                      border: '4px solid #060913',
                      boxShadow: `0 0 14px ${idx === steps.length - 1 ? accent : '#38BDF8'}`,
                    }}
                  />
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
                    <span
                      style={{
                        fontFamily: FONT_HEADING,
                        fontSize: isVertical ? 30 : 28,
                        fontWeight: 900,
                        color: idx === steps.length - 1 ? '#FDE68A' : '#7DD3FC',
                      }}
                    >
                      {st.icon ? `${st.icon} ` : ''}{st.label}
                    </span>
                    {st.value && (
                      <span
                        style={{
                          fontFamily: FONT_HEADING,
                          fontSize: 20,
                          fontWeight: 700,
                          color: '#CBD5E1',
                          backgroundColor: 'rgba(255, 255, 255, 0.08)',
                          padding: '4px 14px',
                          borderRadius: 999,
                        }}
                      >
                        {st.value}
                      </span>
                    )}
                  </div>
                  {st.detail && (
                    <div
                      style={{
                        fontFamily: FONT_BODY,
                        fontSize: isVertical ? 26 : 24,
                        fontWeight: 600,
                        color: '#F1F5F9',
                        marginTop: 6,
                        lineHeight: 1.35,
                      }}
                    >
                      {st.detail}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </AbsoluteFill>
    );
  }

  // ==================== 9. KNOWLEDGE INSERT: AHA! TAKEAWAY (Golden Save-Worthy Memory Card!) ====================
  if (insert.type === 'aha_takeaway') {
    const enter = spring({ frame, fps, config: { damping: 13, stiffness: 165 } });
    const sheenX = interpolate(frame, [6, 36], [-120, 160], {
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
    });
    const rules = insert.steps || [];

    return (
      <AbsoluteFill
        style={{
          justifyContent: 'center',
          alignItems: 'center',
          background:
            'radial-gradient(ellipse at 50% 42%, rgba(245, 158, 11, 0.22) 0%, rgba(7, 9, 18, 0.95) 72%)',
          paddingBottom: isVertical ? 140 : 32,
        }}
      >
        <div
          style={{
            position: 'relative',
            width: isVertical ? 900 : 1380,
            borderRadius: 34,
            padding: isVertical ? '44px 38px' : '48px 54px',
            background: 'linear-gradient(155deg, #171F34 0%, #0B1020 100%)',
            border: '4px solid #F59E0B',
            boxShadow: '0 28px 84px rgba(0, 0, 0, 0.72), 0 0 60px rgba(245, 158, 11, 0.25)',
            overflow: 'hidden',
            opacity: enter,
            transform: `scale(${(0.88 + enter * 0.12).toFixed(3)}) translateY(${interpolate(enter, [0, 1], [46, 0]).toFixed(1)}px)`,
            display: 'flex',
            flexDirection: 'column',
            gap: 22,
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 14 }}>
            <span
              style={{
                fontFamily: FONT_HEADING,
                fontSize: 24,
                fontWeight: 800,
                color: '#FDE68A',
                letterSpacing: '0.12em',
              }}
            >
              💡 {insert.title || 'AHA! FORMULA'}
            </span>
            <span
              style={{
                fontFamily: FONT_HEADING,
                fontSize: 22,
                fontWeight: 900,
                color: '#090D16',
                backgroundColor: '#FBBF24',
                padding: '6px 18px',
                borderRadius: 999,
              }}
            >
              {insert.badge || '📌 SAVE THIS'}
            </span>
          </div>

          <div
            style={{
              fontFamily: FONT_HEADING,
              fontSize: isVertical ? 46 : 44,
              fontWeight: 900,
              color: '#FFFFFF',
              lineHeight: 1.28,
            }}
          >
            {insert.headline || 'จำสูตรนี้ไว้ใช้ได้จริงพรุ่งนี้ทันที!'}
          </div>

          {rules.length > 0 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14, marginTop: 6 }}>
              {rules.slice(0, 3).map((r, idx) => {
                const startF = Math.round((r.atRatio ?? 0.18 + idx * 0.18) * dur);
                const pop =
                  frame >= startF
                    ? spring({ frame: frame - startF, fps, config: { damping: 14, stiffness: 190 } })
                    : 0;
                return (
                  <div
                    key={idx}
                    style={{
                      display: 'flex',
                      alignItems: 'flex-start',
                      gap: 16,
                      padding: '16px 20px',
                      borderRadius: 18,
                      backgroundColor: 'rgba(245, 158, 11, 0.1)',
                      border: '1.5px solid rgba(245, 158, 11, 0.32)',
                      opacity: pop,
                      transform: `translateX(${interpolate(pop, [0, 1], [34, 0]).toFixed(1)}px)`,
                    }}
                  >
                    <span style={{ fontSize: 28, lineHeight: 1.1 }}>{r.icon || '✅'}</span>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                      <span style={{ fontFamily: FONT_HEADING, fontSize: 26, fontWeight: 800, color: '#FDE68A' }}>
                        {r.label}
                      </span>
                      {r.detail && (
                        <span style={{ fontFamily: FONT_BODY, fontSize: 23, fontWeight: 600, color: '#E2E8F0' }}>
                          {r.detail}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {insert.subtext && (
            <div style={{ fontFamily: FONT_BODY, fontSize: 24, color: '#94A3B8', fontWeight: 600 }}>
              {insert.subtext}
            </div>
          )}

          <div
            style={{
              position: 'absolute',
              inset: 0,
              background:
                'linear-gradient(108deg, transparent 38%, rgba(255,255,255,0.22) 50%, transparent 62%)',
              transform: `translateX(${sheenX.toFixed(1)}%)`,
              mixBlendMode: 'screen',
              pointerEvents: 'none',
            }}
          />
        </div>
      </AbsoluteFill>
    );
  }

  // ==================== 10. v10.0 REAL NEWS VISUAL EVIDENCE CARD (Actual News Photo / X Post + Quote Highlighter!) ====================
  if (insert.type === 'news_evidence') {
    const enter = spring({ frame, fps, config: { damping: 14, stiffness: 165 } });
    const secondaryStart = Math.round(dur * 0.22);
    const secondaryPop =
      frame >= secondaryStart
        ? spring({ frame: frame - secondaryStart, fps, config: { damping: 13, stiffness: 175 } })
        : 0;
    const highlightSweep = interpolate(progress, [0.16, 0.56], [0, 100], {
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
      easing: Easing.out(Easing.cubic),
    });

    const kb = insert.kenBurns || 'zoom_in';
    const imgScale =
      kb === 'zoom_out'
        ? interpolate(progress, [0, 1], [1.14, 1.02])
        : kb === 'zoom_in'
          ? interpolate(progress, [0, 1], [1.02, 1.13])
          : 1.07;
    const imgX =
      kb === 'pan_left'
        ? interpolate(progress, [0, 1], [2.5, -2.5])
        : kb === 'pan_right'
          ? interpolate(progress, [0, 1], [-2.5, 2.5])
          : 0;
    const imgY =
      kb === 'focus_top'
        ? interpolate(progress, [0, 1], [3, -2])
        : kb === 'focus_bottom'
          ? interpolate(progress, [0, 1], [-3, 2])
          : 0;

    const mainSrc = insert.imagePath ? staticFile(insert.imagePath.replace(/^\/+/, '')) : '';
    const secSrc = insert.secondaryImagePath
      ? staticFile(insert.secondaryImagePath.replace(/^\/+/, ''))
      : '';
    const pipSprite =
      insert.showSpeakerPip && primaryActor?.spriteRig?.defaultSprite
        ? staticFile(primaryActor.spriteRig.defaultSprite.replace(/^\/+/, ''))
        : '';

    // 9:16 Viral Full-Bleed Vox / Johnny Harris Documentary Evidence Layout!
    // Eliminates dead black margins: top 56% full-bleed real photo + slamming crimson verdict stamp
    // overlapping an ivory archival dossier sheet with animated yellow highlighter sweep!
    if (isVertical) {
      const stampSpring =
        frame >= 5
          ? spring({ frame: frame - 5, fps, config: { damping: 11, stiffness: 220 } })
          : 0;
      const dossierEnter =
        frame >= 4
          ? spring({ frame: frame - 4, fps, config: { damping: 15, stiffness: 165 } })
          : 0;
      const markerWidth = interpolate(progress, [0.16, 0.56], [0, 100], {
        extrapolateLeft: 'clamp',
        extrapolateRight: 'clamp',
        easing: Easing.out(Easing.cubic),
      });

      return (
        <AbsoluteFill style={{ backgroundColor: '#0A0F1A', overflow: 'hidden' }}>
          {/* TOP 64%: FULL-BLEED EDGE-TO-EDGE REAL NEWS PHOTOGRAPH */}
          {mainSrc && (
            <div
              style={{
                position: 'absolute',
                top: 0,
                left: 0,
                right: 0,
                height: 1240,
                overflow: 'hidden',
              }}
            >
              <Img
                src={mainSrc}
                style={{
                  width: '100%',
                  height: '100%',
                  objectFit: 'cover',
                  objectPosition: '50% 35%',
                  transform: `scale(${imgScale.toFixed(4)}) translate(${imgX.toFixed(2)}%, ${imgY.toFixed(2)}%)`,
                  filter: 'contrast(1.06) saturate(1.04)',
                }}
              />
              {/* Directional Top & Bottom Photo Scrims */}
              <div
                style={{
                  position: 'absolute',
                  inset: 0,
                  background:
                    'linear-gradient(180deg, rgba(6,10,18,0.82) 0%, rgba(6,10,18,0.12) 26%, rgba(6,10,18,0.10) 64%, rgba(10,15,26,0.98) 100%)',
                }}
              />
            </div>
          )}

          {/* Top Safe-Zone Editorial News Source Strip (below TikTok top chrome) */}
          <div
            style={{
              position: 'absolute',
              top: 196,
              left: 44,
              right: 44,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 12,
              zIndex: 20,
              opacity: enter,
            }}
          >
            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                backgroundColor: 'rgba(10, 15, 26, 0.88)',
                borderLeft: '6px solid #DC2626',
                padding: '10px 18px',
                borderRadius: 4,
              }}
            >
              <span
                style={{
                  fontFamily: FONT_HEADING,
                  fontSize: 22,
                  fontWeight: 800,
                  color: '#F8FAFC',
                  letterSpacing: '0.04em',
                }}
              >
                {insert.newsSource || 'VERIFIED DOCUMENTARY SOURCE'}
              </span>
            </div>
            {insert.newsDate && (
              <div
                style={{
                  padding: '9px 16px',
                  borderRadius: 4,
                  backgroundColor: 'rgba(10, 15, 26, 0.86)',
                  fontFamily: FONT_HEADING,
                  fontSize: 20,
                  fontWeight: 800,
                  color: '#FACC15',
                }}
              >
                {insert.newsDate}
              </div>
            )}
          </div>

          {/* Slamming Crimson Verdict Rubber Stamp */}
          {insert.badge && stampSpring > 0.01 && (
            <div
              style={{
                position: 'absolute',
                top: 300,
                right: 46,
                zIndex: 24,
                padding: '10px 24px',
                border: '5px solid #DC2626',
                borderRadius: 6,
                backgroundColor: 'rgba(255, 244, 244, 0.94)',
                color: '#B91C1C',
                fontFamily: FONT_HEADING,
                fontSize: 32,
                fontWeight: 900,
                letterSpacing: '0.1em',
                opacity: Math.min(1, stampSpring * 1.4),
                transform: `rotate(-6deg) scale(${interpolate(stampSpring, [0, 1], [1.65, 1.0]).toFixed(3)})`,
                boxShadow: '0 14px 32px rgba(0, 0, 0, 0.55)',
              }}
            >
              {insert.badge}
            </div>
          )}

          {/* Optional Secondary Social Post Clipping */}
          {secSrc && (
            <div
              style={{
                position: 'absolute',
                top: 520,
                right: 42,
                width: 310,
                height: 360,
                borderRadius: 10,
                overflow: 'hidden',
                backgroundColor: '#FFFFFF',
                border: '6px solid #FAF6EE',
                boxShadow: '0 22px 48px rgba(0, 0, 0, 0.72)',
                zIndex: 25,
                opacity: secondaryPop,
                transform: `rotate(3deg) translateY(${interpolate(secondaryPop, [0, 1], [30, 0]).toFixed(1)}px)`,
              }}
            >
              <Img
                src={secSrc}
                style={{ width: '100%', height: '100%', objectFit: 'contain', backgroundColor: '#FFFFFF' }}
              />
            </div>
          )}

          {/* ARCHIVAL NEWSPRINT DOSSIER CARD WITH LIVE YELLOW HIGHLIGHTER SWEEP! */}
          <div
            style={{
              position: 'absolute',
              left: 40,
              right: 40,
              top: 980,
              zIndex: 30,
              backgroundColor: '#FAF6EE',
              borderRadius: 12,
              padding: '34px 36px 36px',
              borderTop: `8px solid ${accent}`,
              boxShadow: '0 28px 68px rgba(0, 0, 0, 0.82), 0 4px 14px rgba(0, 0, 0, 0.45)',
              opacity: dossierEnter,
              transform: `translateY(${interpolate(dossierEnter, [0, 1], [54, 0]).toFixed(1)}px)`,
              display: 'flex',
              flexDirection: 'column',
              gap: 14,
            }}
          >
            {insert.title && (
              <div
                style={{
                  fontFamily: FONT_HEADING,
                  fontSize: 22,
                  fontWeight: 900,
                  color: '#B91C1C',
                  letterSpacing: '0.08em',
                  textTransform: 'uppercase',
                }}
              >
                {insert.title}
              </div>
            )}

            {/* Key Evidence Quote with Animated Yellow Highlighter Marker Sweep */}
            {(insert.quoteText || insert.headline) && (
              <div
                style={{
                  position: 'relative',
                  padding: '10px 14px',
                  borderRadius: 6,
                  overflow: 'hidden',
                }}
              >
                <div
                  style={{
                    position: 'absolute',
                    left: 0,
                    top: 0,
                    bottom: 0,
                    width: `${markerWidth.toFixed(1)}%`,
                    backgroundColor: '#FDE047',
                    borderRadius: 4,
                    pointerEvents: 'none',
                  }}
                />
                <div
                  style={{
                    position: 'relative',
                    zIndex: 2,
                    fontFamily: FONT_HEADING,
                    fontSize: 36,
                    fontWeight: 900,
                    color: '#0F172A',
                    lineHeight: 1.24,
                  }}
                >
                  {insert.quoteText || insert.headline}
                </div>
              </div>
            )}

            {insert.subtext && (
              <div
                style={{
                  fontFamily: FONT_BODY,
                  fontSize: 26,
                  fontWeight: 700,
                  color: '#334155',
                  lineHeight: 1.38,
                  paddingRight: pipSprite ? 118 : 0,
                }}
              >
                {insert.subtext}
              </div>
            )}

            {/* Clean Circular Speaker PIP Inside Archival Card Corner */}
            {pipSprite && (
              <div
                style={{
                  position: 'absolute',
                  right: 22,
                  bottom: 22,
                  width: 98,
                  height: 98,
                  borderRadius: '50%',
                  overflow: 'hidden',
                  border: `3.5px solid #0F172A`,
                  backgroundColor: '#1E293B',
                  boxShadow: '0 8px 20px rgba(0,0,0,0.35)',
                }}
              >
                <Img
                  src={pipSprite}
                  style={{
                    width: '148%',
                    height: '148%',
                    objectFit: 'cover',
                    objectPosition: '50% 10%',
                    transform: 'translate(-15%, 4%)',
                  }}
                />
              </div>
            )}
          </div>
        </AbsoluteFill>
      );
    }

    return (
      <AbsoluteFill
        style={{
          justifyContent: 'center',
          alignItems: 'center',
          padding: isVertical ? '170px 44px 310px' : '84px 120px 150px',
          background:
            'radial-gradient(circle at 50% 44%, rgba(15,23,42,0.72), rgba(2,6,23,0.92))',
        }}
      >
        <div
          style={{
            width: '100%',
            maxWidth: isVertical ? 992 : 1480,
            borderRadius: 28,
            padding: isVertical ? '24px 26px 26px' : '22px 28px 24px',
            backgroundColor: 'rgba(10, 16, 30, 0.94)',
            border: `2.5px solid ${accent}BB`,
            boxShadow: `0 28px 80px rgba(0,0,0,0.78), 0 0 42px ${accent}33`,
            display: 'flex',
            flexDirection: 'column',
            gap: isVertical ? 18 : 16,
            transform: `translateY(${interpolate(enter, [0, 1], [44, 0]).toFixed(1)}px) scale(${interpolate(enter, [0, 1], [0.94, 1]).toFixed(3)})`,
            opacity: enter,
            position: 'relative',
            overflow: 'hidden',
          }}
        >
          {/* Broadcast Header Bar */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 14,
              flexWrap: 'wrap',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <div
                style={{
                  padding: '6px 16px',
                  borderRadius: 999,
                  backgroundColor: '#DC2626',
                  color: '#FFFFFF',
                  fontFamily: FONT_HEADING,
                  fontSize: isVertical ? 21 : 19,
                  fontWeight: 900,
                  letterSpacing: '0.1em',
                  boxShadow: '0 0 18px rgba(220,38,38,0.65)',
                }}
              >
                {insert.badge || 'LIVE NEWS EVIDENCE'}
              </div>
              {insert.newsSource && (
                <span
                  style={{
                    fontFamily: FONT_HEADING,
                    fontSize: isVertical ? 22 : 20,
                    fontWeight: 700,
                    color: '#E2E8F0',
                  }}
                >
                  {insert.newsSource}
                </span>
              )}
            </div>
            {insert.newsDate && (
              <div
                style={{
                  padding: '5px 14px',
                  borderRadius: 999,
                  backgroundColor: 'rgba(255,255,255,0.08)',
                  border: '1px solid rgba(255,255,255,0.18)',
                  fontFamily: FONT_BODY,
                  fontSize: isVertical ? 19 : 18,
                  fontWeight: 700,
                  color: '#FDE68A',
                }}
              >
                {insert.newsDate}
              </div>
            )}
          </div>

          {/* Real News Visual Frame (Main Photo/Post + Optional Secondary Inset) */}
          <div
            style={{
              display: 'flex',
              flexDirection: isVertical ? 'column' : secSrc ? 'row' : 'column',
              gap: 16,
              alignItems: 'stretch',
            }}
          >
            {mainSrc && (
              <div
                style={{
                  flex: secSrc ? (isVertical ? undefined : 1.35) : 1,
                  height: isVertical ? (secSrc ? 540 : 680) : 450,
                  borderRadius: 20,
                  overflow: 'hidden',
                  position: 'relative',
                  backgroundColor: '#050914',
                  border: '1.5px solid rgba(255,255,255,0.16)',
                  boxShadow: '0 14px 36px rgba(0,0,0,0.55)',
                }}
              >
                <Img
                  src={mainSrc}
                  style={{
                    width: '100%',
                    height: '100%',
                    objectFit: insert.imageFit || 'cover',
                    transform:
                      insert.imageFit === 'contain'
                        ? `scale(${interpolate(progress, [0, 1], [1.0, 1.03]).toFixed(3)})`
                        : `scale(${imgScale.toFixed(3)}) translate(${imgX.toFixed(2)}%, ${imgY.toFixed(2)}%)`,
                  }}
                />
                {/* Subtle Broadcast Corner Brackets */}
                <div
                  style={{
                    position: 'absolute',
                    inset: 12,
                    border: `1px solid ${accent}44`,
                    borderRadius: 12,
                    pointerEvents: 'none',
                  }}
                />
              </div>
            )}

            {secSrc && (
              <div
                style={{
                  flex: isVertical ? undefined : 0.95,
                  height: isVertical ? 340 : 450,
                  borderRadius: 20,
                  overflow: 'hidden',
                  position: 'relative',
                  backgroundColor: '#FFFFFF',
                  border: `2px solid ${accent}`,
                  boxShadow: `0 16px 40px rgba(0,0,0,0.6), 0 0 24px ${accent}44`,
                  opacity: secondaryPop,
                  transform: `translateY(${interpolate(secondaryPop, [0, 1], [28, 0]).toFixed(1)}px) scale(${interpolate(secondaryPop, [0, 1], [0.94, 1]).toFixed(3)})`,
                }}
              >
                <Img
                  src={secSrc}
                  style={{
                    width: '100%',
                    height: '100%',
                    objectFit: 'contain',
                    backgroundColor: '#FFFFFF',
                  }}
                />
              </div>
            )}
          </div>

          {/* Highlighted Real Quote / Headline Strip */}
          {(insert.quoteText || insert.headline) && (
            <div
              style={{
                padding: isVertical ? '16px 20px' : '14px 22px',
                borderRadius: 18,
                backgroundColor: 'rgba(15, 23, 42, 0.9)',
                borderLeft: `6px solid ${accent}`,
                position: 'relative',
                overflow: 'hidden',
              }}
            >
              <div
                style={{
                  position: 'absolute',
                  left: 0,
                  top: 0,
                  bottom: 0,
                  width: `${highlightSweep.toFixed(1)}%`,
                  background: `linear-gradient(90deg, ${accent}2E, ${accent}0D)`,
                  pointerEvents: 'none',
                }}
              />
              {insert.title && (
                <div
                  style={{
                    fontFamily: FONT_HEADING,
                    fontSize: isVertical ? 20 : 18,
                    fontWeight: 800,
                    color: accent,
                    letterSpacing: '0.06em',
                    marginBottom: 4,
                    position: 'relative',
                  }}
                >
                  {insert.title}
                </div>
              )}
              <div
                style={{
                  fontFamily: FONT_HEADING,
                  fontSize: isVertical ? 30 : 27,
                  fontWeight: 800,
                  color: '#FFFFFF',
                  lineHeight: 1.32,
                  position: 'relative',
                }}
              >
                {insert.quoteText || insert.headline}
              </div>
              {insert.subtext && (
                <div
                  style={{
                    fontFamily: FONT_BODY,
                    fontSize: isVertical ? 22 : 20,
                    fontWeight: 600,
                    color: '#CBD5E1',
                    marginTop: 6,
                    position: 'relative',
                  }}
                >
                  {insert.subtext}
                </div>
              )}
            </div>
          )}

          {/* Optional Floating Narrator PIP Badge */}
          {pipSprite && (
            <div
              style={{
                position: 'absolute',
                right: 22,
                bottom: 22,
                width: isVertical ? 116 : 108,
                height: isVertical ? 116 : 108,
                borderRadius: '50%',
                overflow: 'hidden',
                border: `3px solid ${accent}`,
                backgroundColor: '#0F172A',
                boxShadow: `0 10px 28px rgba(0,0,0,0.75), 0 0 20px ${accent}55`,
              }}
            >
              <Img
                src={pipSprite}
                style={{
                  width: '145%',
                  height: '145%',
                  objectFit: 'cover',
                  objectPosition: '50% 10%',
                  transform: 'translate(-15%, 4%)',
                }}
              />
            </div>
          )}
        </div>
      </AbsoluteFill>
    );
  }

  // ==================== 11. v10.0 ILLUSTRATED CONTENT B-ROLL PANEL (Bespoke Editorial Art + Ken Burns + Callouts!) ====================
  if (insert.type === 'illustrated_broll') {
    const enter = spring({ frame, fps, config: { damping: 15, stiffness: 150 } });
    const artSrc = insert.imagePath ? staticFile(insert.imagePath.replace(/^\/+/, '')) : '';
    const artwork = artSrc && (
      <IllustratedArtwork src={artSrc} insert={insert} frame={frame} fps={fps} duration={localDuration ?? durationInFrames} />
    );
    const pipSprite =
      insert.showSpeakerPip && primaryActor?.spriteRig?.defaultSprite
        ? staticFile(primaryActor.spriteRig.defaultSprite.replace(/^\/+/, ''))
        : '';
    const tags = insert.calloutTags || [];
    const steps = insert.steps || [];

    if (isVertical) {
      // 9:16 FULL-BLEED PAN-AND-SCAN DOCUMENTARY B-ROLL (Edge-to-edge crisp painting, ZERO muddy blurred void!)
      return (
        <AbsoluteFill style={{ overflow: 'hidden', backgroundColor: '#060A14' }}>
          {/* Layer 1: Full-Bleed 100% Edge-to-Edge Animated Pan-and-Scan Painting */}
          <AbsoluteFill>{artwork}</AbsoluteFill>

          {/* Layer 2: Directional Cinema Readability Scrims (center 48% stays 100% bright & crisp!) */}
          <AbsoluteFill
            style={{
              background:
                'linear-gradient(180deg, rgba(5, 8, 16, 0.88) 0%, rgba(5, 8, 16, 0.45) 22%, rgba(5, 8, 16, 0.04) 40%, rgba(5, 8, 16, 0.08) 60%, rgba(5, 8, 16, 0.84) 80%, rgba(4, 7, 14, 0.96) 100%)',
              pointerEvents: 'none',
            }}
          />

          {/* Layer 3: Top Safe-Zone Editorial Masthead & Crisp Headline (below channel watermark) */}
          <div
            style={{
              position: 'absolute',
              left: 44,
              right: 44,
              top: 204,
              display: 'flex',
              flexDirection: 'column',
              gap: 12,
              opacity: enter,
              transform: `translateY(${interpolate(enter, [0, 1], [24, 0]).toFixed(1)}px)`,
              zIndex: 20,
            }}
          >
            {(insert.badge || insert.title) && (
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                {insert.badge && (
                  <span
                    style={{
                      padding: '6px 16px',
                      borderRadius: 4,
                      backgroundColor: accent,
                      color: '#070B14',
                      fontFamily: FONT_HEADING,
                      fontSize: 21,
                      fontWeight: 900,
                      letterSpacing: '0.08em',
                      textTransform: 'uppercase',
                    }}
                  >
                    {insert.badge}
                  </span>
                )}
                {insert.title && (
                  <span
                    style={{
                      padding: '6px 14px',
                      borderRadius: 4,
                      backgroundColor: 'rgba(10, 15, 26, 0.84)',
                      borderLeft: `4px solid ${accent}`,
                      fontFamily: FONT_HEADING,
                      fontSize: 20,
                      fontWeight: 800,
                      color: '#F8FAFC',
                    }}
                  >
                    {insert.title}
                  </span>
                )}
              </div>
            )}

            {insert.headline && (
              <div
                style={{
                  fontFamily: FONT_HEADING,
                  fontSize: 44,
                  fontWeight: 900,
                  color: '#FFFFFF',
                  lineHeight: 1.16,
                  textShadow: '0 6px 24px rgba(0, 0, 0, 0.96), 0 2px 0 rgba(0, 0, 0, 0.9)',
                }}
              >
                {insert.headline}
              </div>
            )}
          </div>

          {/* Layer 4: Kinetic Staggered Evidence Callouts Safely ABOVE TikTok Captions (bottom: 430px) */}
          {(tags.length > 0 || steps.length > 0) && (
            <div
              style={{
                position: 'absolute',
                left: 44,
                right: pipSprite ? 168 : 44,
                bottom: 435,
                display: 'flex',
                flexDirection: 'column',
                gap: 12,
                zIndex: 24,
              }}
            >
              {tags.length > 0 && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10, alignItems: 'flex-start' }}>
                  {tags.slice(0, 4).map((tag, idx) => {
                    const startF = Math.round((0.10 + idx * 0.16) * dur);
                    const pop =
                      frame >= startF
                        ? spring({ frame: frame - startF, fps, config: { damping: 14, stiffness: 185 } })
                        : 0;
                    return (
                      <div
                        key={idx}
                        style={{
                          padding: '11px 20px',
                          borderRadius: 8,
                          backgroundColor: 'rgba(10, 15, 26, 0.90)',
                          borderLeft: `6px solid ${accent}`,
                          color: '#F8FAFC',
                          fontFamily: FONT_HEADING,
                          fontSize: 26,
                          fontWeight: 800,
                          boxShadow: '0 10px 26px rgba(0, 0, 0, 0.65)',
                          opacity: pop,
                          transform: `translateX(${interpolate(pop, [0, 1], [-28, 0]).toFixed(1)}px)`,
                        }}
                      >
                        {tag}
                      </div>
                    );
                  })}
                </div>
              )}

              {steps.length > 0 && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  {steps.slice(0, 2).map((st, idx) => {
                    const startF = Math.round((st.atRatio ?? 0.2 + idx * 0.24) * dur);
                    const pop =
                      frame >= startF
                        ? spring({ frame: frame - startF, fps, config: { damping: 14, stiffness: 180 } })
                        : 0;
                    return (
                      <div
                        key={idx}
                        style={{
                          padding: '12px 18px',
                          borderRadius: 8,
                          backgroundColor: 'rgba(10, 15, 26, 0.90)',
                          borderLeft: `6px solid ${accent}`,
                          boxShadow: '0 12px 28px rgba(0, 0, 0, 0.65)',
                          opacity: pop,
                          transform: `translateX(${interpolate(pop, [0, 1], [-24, 0]).toFixed(1)}px)`,
                        }}
                      >
                        <div style={{ fontFamily: FONT_HEADING, fontSize: 25, fontWeight: 800, color: '#FACC15' }}>
                          {st.label}
                        </div>
                        {st.detail && (
                          <div style={{ fontFamily: FONT_BODY, fontSize: 22, fontWeight: 600, color: '#E2E8F0', marginTop: 2 }}>
                            {st.detail}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* Optional Compact Narrator PIP Safely Above Captions */}
          {pipSprite && (
            <div
              style={{
                position: 'absolute',
                right: 40,
                bottom: 435,
                width: 108,
                height: 108,
                borderRadius: '50%',
                overflow: 'hidden',
                border: `3.5px solid ${accent}`,
                backgroundColor: '#0F172A',
                boxShadow: '0 12px 28px rgba(0, 0, 0, 0.72)',
                zIndex: 25,
                opacity: enter,
              }}
            >
              <Img
                src={pipSprite}
                style={{
                  width: '148%',
                  height: '148%',
                  objectFit: 'cover',
                  objectPosition: '50% 10%',
                  transform: 'translate(-15%, 4%)',
                }}
              />
            </div>
          )}
        </AbsoluteFill>
      );
    }

    // 16:9 Widescreen YouTube/Cinema Full-Bleed Editorial B-Roll (Safe-Zone Offset Below Top Slate & Above Bottom Watermark)
    return (
      <AbsoluteFill style={{ overflow: 'hidden', backgroundColor: '#050814' }}>
        {artwork}

        <AbsoluteFill
          style={{
            background:
              'linear-gradient(180deg, rgba(4,8,18,0.74) 0%, rgba(4,8,18,0.10) 28%, rgba(4,8,18,0.12) 66%, rgba(4,8,18,0.92) 100%)',
          }}
        />

        {/* Top-Left Editorial Header Safely Below Location Slate (top: 174px) */}
        <div
          style={{
            position: 'absolute',
            left: 86,
            right: 260,
            top: 174,
            display: 'flex',
            flexDirection: 'column',
            gap: 12,
            opacity: enter,
            transform: `translateY(${interpolate(enter, [0, 1], [22, 0]).toFixed(1)}px)`,
          }}
        >
          {(insert.badge || insert.title) && (
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
              {insert.badge && (
                <span
                  style={{
                    padding: '6px 16px',
                    borderRadius: 999,
                    backgroundColor: accent,
                    color: '#060A14',
                    fontFamily: FONT_HEADING,
                    fontSize: 18,
                    fontWeight: 900,
                    letterSpacing: '0.1em',
                    boxShadow: `0 0 22px ${accent}77`,
                  }}
                >
                  {insert.badge}
                </span>
              )}
              {insert.title && (
                <span
                  style={{
                    padding: '6px 16px',
                    borderRadius: 999,
                    backgroundColor: 'rgba(10, 16, 30, 0.82)',
                    border: `1.5px solid ${accent}88`,
                    fontFamily: FONT_HEADING,
                    fontSize: 19,
                    fontWeight: 800,
                    color: '#F8FAFC',
                  }}
                >
                  {insert.title}
                </span>
              )}
            </div>
          )}

          {insert.headline && (
            <div
              style={{
                maxWidth: '72%',
                fontFamily: FONT_HEADING,
                fontSize: 38,
                fontWeight: 900,
                color: '#FFFFFF',
                lineHeight: 1.18,
                textShadow: `0 6px 26px rgba(0,0,0,0.95), 0 0 20px ${accent}44`,
              }}
            >
              {insert.headline}
            </div>
          )}

          {tags.length > 0 && (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginTop: 2 }}>
              {tags.slice(0, 3).map((tag, idx) => {
                const startF = Math.round((0.12 + idx * 0.16) * dur);
                const pop =
                  frame >= startF
                    ? spring({ frame: frame - startF, fps, config: { damping: 13, stiffness: 190 } })
                    : 0;
                return (
                  <div
                    key={idx}
                    style={{
                      padding: '9px 16px',
                      borderRadius: 14,
                      backgroundColor: 'rgba(8, 14, 28, 0.86)',
                      border: `1.5px solid ${accent}99`,
                      color: '#F8FAFC',
                      fontFamily: FONT_HEADING,
                      fontSize: 21,
                      fontWeight: 800,
                      boxShadow: '0 10px 24px rgba(0,0,0,0.55)',
                      opacity: pop,
                      transform: `translateY(${interpolate(pop, [0, 1], [16, 0]).toFixed(1)}px)`,
                    }}
                  >
                    {tag}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Bottom-Left Insight Strip Safely Above Captions */}
        {(steps.length > 0 || insert.subtext) && (
          <div
            style={{
              position: 'absolute',
              left: 86,
              right: pipSprite ? 260 : 86,
              bottom: 195,
              display: 'flex',
              flexDirection: 'column',
              gap: 10,
            }}
          >
            {steps.slice(0, 2).map((st, idx) => {
              const startF = Math.round((st.atRatio ?? 0.22 + idx * 0.24) * dur);
              const pop =
                frame >= startF
                  ? spring({ frame: frame - startF, fps, config: { damping: 14, stiffness: 180 } })
                  : 0;
              return (
                <div
                  key={idx}
                  style={{
                    padding: '12px 18px',
                    borderRadius: 16,
                    backgroundColor: 'rgba(8, 13, 26, 0.86)',
                    borderLeft: `5px solid ${accent}`,
                    boxShadow: '0 12px 28px rgba(0,0,0,0.55)',
                    opacity: pop,
                    transform: `translateX(${interpolate(pop, [0, 1], [-24, 0]).toFixed(1)}px)`,
                  }}
                >
                  <div style={{ fontFamily: FONT_HEADING, fontSize: 22, fontWeight: 800, color: '#FDE68A' }}>
                    {st.label}
                  </div>
                  {st.detail && (
                    <div style={{ fontFamily: FONT_BODY, fontSize: 19, fontWeight: 600, color: '#E2E8F0', marginTop: 2 }}>
                      {st.detail}
                    </div>
                  )}
                </div>
              );
            })}
            {!steps.length && insert.subtext && (
              <div
                style={{
                  padding: '12px 18px',
                  borderRadius: 16,
                  backgroundColor: 'rgba(8, 13, 26, 0.84)',
                  borderLeft: `5px solid ${accent}`,
                  fontFamily: FONT_BODY,
                  fontSize: 21,
                  fontWeight: 700,
                  color: '#F1F5F9',
                }}
              >
                {insert.subtext}
              </div>
            )}
          </div>
        )}

        {/* Circular Host PIP Badge Positioned Cleanly Above Bottom-Right Watermark Orbit Zone (bottom: 248px) */}
        {pipSprite && (
          <div
            style={{
              position: 'absolute',
              right: 86,
              bottom: 248,
              width: 120,
              height: 120,
              borderRadius: '50%',
              overflow: 'hidden',
              border: `3.5px solid ${accent}`,
              backgroundColor: '#0F172A',
              boxShadow: `0 12px 32px rgba(0,0,0,0.75), 0 0 24px ${accent}66`,
              opacity: enter,
              transform: `scale(${interpolate(enter, [0, 1], [0.85, 1]).toFixed(3)})`,
            }}
          >
            <Img
              src={pipSprite}
              style={{
                width: '148%',
                height: '148%',
                objectFit: 'cover',
                objectPosition: '50% 10%',
                transform: 'translate(-15%, 4%)',
              }}
            />
          </div>
        )}
      </AbsoluteFill>
    );
  }

  // ==================== 12. INCOMING CALL / DOOR CREAK FALLBACK CARD ====================
  return (
    <AbsoluteFill
      style={{
        justifyContent: 'center',
        alignItems: 'center',
        background: 'rgba(3, 7, 18, 0.85)',
      }}
    >
      <div
        style={{
          padding: '44px 56px',
          borderRadius: 32,
          border: `3px solid ${accent}`,
          backgroundColor: '#0F172A',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: 18,
          boxShadow: `0 0 60px ${accent}44`,
        }}
      >
        <span style={{ fontFamily: FONT_HEADING, fontSize: 22, color: accent, letterSpacing: '0.18em', fontWeight: 800 }}>
          {insert.title || 'INCOMING CALL'}
        </span>
        <span style={{ fontFamily: FONT_HEADING, fontSize: 56, color: '#FFFFFF', fontWeight: 900 }}>
          {insert.sender || insert.headline || 'สายเข้าด่วน!'}
        </span>
        {insert.subtext && (
          <span style={{ fontFamily: FONT_BODY, fontSize: 28, color: '#94A3B8', fontWeight: 600 }}>
            {insert.subtext}
          </span>
        )}
      </div>
    </AbsoluteFill>
  );
};
