import React from 'react';
import { Easing, Img, interpolate, staticFile } from 'remotion';
import type {
  CinemaActor,
  CinemaSetting,
  DramaActorAction,
  DramaActorAngle,
  DramaActorExpression,
  DramaAnimeFx,
} from '../../shared/cinema-schema';
import type { MouthViseme, ProceduralActingState } from '../cinema/useProceduralActing';
import { lookupV7Rig, type V7SpriteRigEntry } from './v7RigManifest';

export interface PaintedAnimeActorProps {
  actor: CinemaActor;
  acting: ProceduralActingState;
  angle: DramaActorAngle;
  action: DramaActorAction;
  expression: DramaActorExpression;
  animeFx: DramaAnimeFx;
  rimLightColor: string;
  rimLightIntensity: number;
  setting?: CinemaSetting;
  actFrame: number;
  shotProgress: number;
  scale?: number;
  blurPx?: number;
  dimFactor?: number;
}

const INK = '#131622';

interface EnvLightProfile {
  ambientMultiply: string;
  keyGradient: string;
  rimGlow: string;
  rimDirX: number;
}

const ENV_LIGHT_PROFILES: Partial<Record<CinemaSetting, EnvLightProfile>> = {
  cafe_rain: {
    ambientMultiply: 'rgba(154, 96, 40, 0.16)',
    keyGradient:
      'linear-gradient(108deg, rgba(186, 230, 253, 0.24) 0%, rgba(254, 240, 138, 0.12) 48%, rgba(44, 22, 8, 0.34) 100%)',
    rimGlow: 'rgba(253, 224, 71, 0.44)',
    rimDirX: -2.2,
  },
  office_night: {
    ambientMultiply: 'rgba(22, 54, 96, 0.25)',
    keyGradient:
      'linear-gradient(142deg, rgba(125, 211, 252, 0.30) 0%, rgba(15, 23, 42, 0.08) 54%, rgba(2, 6, 23, 0.40) 100%)',
    rimGlow: 'rgba(56, 189, 248, 0.54)',
    rimDirX: -2.5,
  },
  meeting_room: {
    ambientMultiply: 'rgba(34, 30, 92, 0.28)',
    keyGradient:
      'linear-gradient(116deg, rgba(96, 165, 250, 0.28) 0%, rgba(244, 114, 182, 0.10) 52%, rgba(8, 12, 34, 0.42) 100%)',
    rimGlow: 'rgba(125, 211, 252, 0.54)',
    rimDirX: 2.5,
  },
  bangkok_street: {
    ambientMultiply: 'rgba(154, 52, 18, 0.22)',
    keyGradient:
      'linear-gradient(244deg, rgba(253, 186, 116, 0.34) 0%, rgba(251, 146, 60, 0.12) 48%, rgba(30, 27, 75, 0.36) 100%)',
    rimGlow: 'rgba(251, 146, 60, 0.56)',
    rimDirX: 2.5,
  },
  condo_bedroom: {
    ambientMultiply: 'rgba(30, 41, 82, 0.26)',
    keyGradient:
      'linear-gradient(125deg, rgba(147, 197, 253, 0.22) 0%, rgba(15, 23, 42, 0.12) 55%, rgba(2, 6, 23, 0.40) 100%)',
    rimGlow: 'rgba(147, 197, 253, 0.46)',
    rimDirX: -2.2,
  },
  corridor_door: {
    ambientMultiply: 'rgba(30, 45, 76, 0.22)',
    keyGradient:
      'linear-gradient(135deg, rgba(226, 232, 240, 0.22) 0%, rgba(15, 23, 42, 0.10) 56%, rgba(2, 6, 23, 0.36) 100%)',
    rimGlow: 'rgba(186, 230, 253, 0.46)',
    rimDirX: 2.0,
  },
};

const DEFAULT_ENV_LIGHT: EnvLightProfile = {
  ambientMultiply: 'rgba(30, 41, 59, 0.14)',
  keyGradient:
    'linear-gradient(120deg, rgba(255, 255, 255, 0.16) 0%, rgba(15, 23, 42, 0.05) 55%, rgba(2, 6, 23, 0.28) 100%)',
  rimGlow: 'rgba(186, 230, 253, 0.42)',
  rimDirX: 2.2,
};

function resolveSpriteForExpression(
  actor: CinemaActor,
  expression: DramaActorExpression
): string {
  const rig = actor.spriteRig!;
  const map = rig.expressions || {};

  if (map[expression]) return map[expression];

  const fallbackGroups: Record<DramaActorExpression, DramaActorExpression[]> = {
    neutral: ['deadpan', 'exhausted', 'smug'],
    deadpan: ['exhausted', 'neutral'],
    exhausted: ['deadpan', 'heartbreak', 'neutral'],
    forced_smile: ['deadpan', 'smug', 'neutral'],
    smug: ['scheming_glasses', 'forced_smile', 'neutral'],
    scheming_glasses: ['smug', 'neutral'],
    sweat_panic: ['shock_wide', 'angry_vein', 'exhausted'],
    shock_wide: ['sweat_panic', 'angry_vein'],
    angry_vein: ['shock_wide', 'sweat_panic', 'smug'],
    heartbreak: ['exhausted', 'deadpan', 'shock_wide'],
  };

  for (const fb of fallbackGroups[expression] || []) {
    if (map[fb]) return map[fb];
  }
  return rig.defaultSprite;
}

/**
 * Alpha-Masked Anime Film Compositing Layer:
 * Clips environmental color wash + directional window key-light strictly to the PNG's alpha silhouette!
 */
const LitSpriteLayer: React.FC<{
  url: string;
  envLight: EnvLightProfile;
  isBackSilhouette: boolean;
}> = ({ url, envLight, isBackSilhouette }) => {
  const maskStyle: React.CSSProperties = {
    position: 'absolute',
    inset: 0,
    width: '100%',
    height: '100%',
    WebkitMaskImage: `url("${url}")`,
    maskImage: `url("${url}")`,
    WebkitMaskSize: '100% 100%',
    maskSize: '100% 100%',
    WebkitMaskRepeat: 'no-repeat',
    maskRepeat: 'no-repeat',
    pointerEvents: 'none',
  };

  return (
    <div style={{ position: 'absolute', inset: 0, isolation: 'isolate' }}>
      <Img
        src={url}
        style={{
          position: 'absolute',
          inset: 0,
          width: '100%',
          height: '100%',
          objectFit: 'fill',
        }}
      />
      {!isBackSilhouette && (
        <>
          {/* 1. Ambient Room Atmosphere Integration (white shirts absorb warm cafe / night room mood!) */}
          <div
            style={{
              ...maskStyle,
              backgroundColor: envLight.ambientMultiply,
              mixBlendMode: 'multiply',
            }}
          />
          {/* 2. Directional Window Key-Light & Cel Shadow Falloff */}
          <div
            style={{
              ...maskStyle,
              background: envLight.keyGradient,
              mixBlendMode: 'soft-light',
            }}
          />
        </>
      )}
    </div>
  );
};

/**
 * v7 Live2D Facial Animation Overlay (Locked 1:1 to Head Layer Transform!):
 * - Natural downward blinking eyelids matched to sampled local skin tone (preserves glasses frames!)
 * - 5-Viseme cel-shaded Japanese anime talking mouth synced to real vocal spectrum!
 */
const V7FacialAnimationSvg: React.FC<{
  v7Rig: V7SpriteRigEntry;
  eyeOpenRatio: number;
  mouthShape: MouthViseme;
  speechEnergy: number;
  expression: DramaActorExpression;
  actFrame: number;
  uid: string;
}> = ({ v7Rig, eyeOpenRatio, mouthShape, speechEnergy, expression, actFrame, uid }) => {
  const { width: w, height: h, leftEye, rightEye, mouth, hasGlasses, colors } = v7Rig;

  // Compute smooth blink closure (0 = fully open, 1 = fully closed)
  const isWideShock = expression === 'shock_wide' || expression === 'sweat_panic';
  const blinkAmt = isWideShock ? 0 : Math.max(0, Math.min(1, 1 - eyeOpenRatio));
  // Subtle deadpan/smug upper lid droop for extra personality!
  const lidRelax =
    !isWideShock && (expression === 'deadpan' || expression === 'exhausted')
      ? 0.08 + 0.04 * Math.sin(actFrame * 0.09)
      : 0;
  const effLid = Math.min(1, Math.max(blinkAmt, lidRelax));

  const renderEyeBlink = (eye: { cx: number; cy: number; w: number; h: number }, key: string) => {
    if (effLid <= 0.14) return null;
    const cx = eye.cx * w;
    const cy = eye.cy * h;
    const scaleIn = hasGlasses ? 0.92 : 1.04;
    const rx = eye.w * w * 0.54 * scaleIn;
    const ry = eye.h * h * 0.62 * scaleIn;
    const lidBottomY = cy - ry + ry * 2.04 * effLid;
    const clipId = `eye-clip-${uid}-${key}`;
    const strokeW = Math.max(2.6, w * 0.0052);
    const curveDip = ry * 0.28 * effLid;

    return (
      <g key={key}>
        <defs>
          <clipPath id={clipId}>
            <ellipse cx={cx} cy={cy} rx={rx * 1.05} ry={ry * 1.06} />
          </clipPath>
        </defs>
        <g clipPath={`url(#${clipId})`}>
          {/* Descending skin-matched upper eyelid curtain */}
          <rect
            x={cx - rx * 1.15}
            y={cy - ry * 1.2}
            width={rx * 2.3}
            height={Math.max(0, lidBottomY - (cy - ry * 1.2))}
            fill={colors.eyeSkin}
          />
          {/* Subtle upper eyelid fold crease */}
          {effLid > 0.55 && (
            <path
              d={`M ${cx - rx * 0.65} ${lidBottomY - ry * 0.42} Q ${cx} ${lidBottomY - ry * 0.62} ${cx + rx * 0.65} ${lidBottomY - ry * 0.42}`}
              fill="none"
              stroke={colors.eyeShadow}
              strokeWidth={strokeW * 0.55}
              strokeLinecap="round"
              opacity={0.7}
            />
          )}
          {/* Crisp natural downward anime closed-lash arc */}
          <path
            d={`M ${cx - rx * 0.96} ${lidBottomY - curveDip * 0.45} Q ${cx} ${lidBottomY + curveDip} ${cx + rx * 0.96} ${lidBottomY - curveDip * 0.45}`}
            fill="none"
            stroke={INK}
            strokeWidth={strokeW}
            strokeLinecap="round"
          />
          {/* If character wears glasses, paint subtle translucent lens glint ON TOP so lenses stay realistic! */}
          {hasGlasses && (
            <path
              d={`M ${cx - rx * 0.7} ${cy - ry * 0.9} L ${cx - rx * 0.15} ${cy - ry * 0.9} L ${cx - rx * 0.55} ${cy + ry * 0.9} L ${cx - rx * 0.95} ${cy + ry * 0.9} Z`}
              fill="#FFFFFF"
              opacity={0.22}
            />
          )}
        </g>
      </g>
    );
  };

  const renderMouthViseme = () => {
    const mx = mouth.cx * w;
    const my = mouth.cy * h;
    const mw = mouth.w * w;
    const mh = mouth.h * h;
    const strokeW = Math.max(2.2, w * 0.0038);

    // Case A: Already-open shouting sprites (`ton_shock`, `boss_panic`) -> live vocal resonance modulation!
    if (mouth.baseOpen) {
      if (speechEnergy < 0.12) return null;
      const pulse = 0.85 + Math.sin(actFrame * 0.95) * 0.15 * speechEnergy;
      return (
        <g opacity={Math.min(0.65, speechEnergy * 0.65)}>
          <ellipse
            cx={mx}
            cy={my + mh * 0.26}
            rx={mw * 0.26 * pulse}
            ry={mh * 0.16 * pulse}
            fill="#DC6B7C"
          />
        </g>
      );
    }

    // Case B: Resting closed/smirk sprites (`ton_tired`, `boss_smug`, `may_smug`, `may_serious`) -> Real 5-Viseme Anime Mouth!
    if (mouthShape === 'closed') return null;

    const patchId = `mouth-skin-${uid}`;
    // Boss Chai's 3/4 left cheek edge is close to his mouth -> tighter safe skin patch; May's smile corners need slightly wider patch
    const patchRx = v7Rig.name.startsWith('boss')
      ? mw * 0.54
      : v7Rig.name.startsWith('may')
        ? mw * 0.66
        : mw * 0.60;
    const patchRy = mh * 0.82;

    const isSmugTalk = expression === 'smug' || expression === 'scheming_glasses';

    // Viseme shape geometry
    const openW =
      mouthShape === 'wide_ah'
        ? mw * 0.44
        : mouthShape === 'medium_eh'
          ? mw * 0.40
          : mw * 0.25; // narrow_oo
    const openH =
      mouthShape === 'wide_ah'
        ? Math.max(mh * 0.78, h * 0.017)
        : mouthShape === 'medium_eh'
          ? Math.max(mh * 0.56, h * 0.012)
          : Math.max(mh * 0.52, h * 0.011);

    const tiltY = isSmugTalk ? -openH * 0.14 : 0;
    const mouthClipId = `mouth-cav-${uid}`;

    // Organic cel-shaded anime D-mouth / rounded-O path
    const mouthPath =
      mouthShape === 'narrow_oo'
        ? `M ${mx - openW} ${my - openH * 0.15} C ${mx - openW} ${my - openH}, ${mx + openW} ${my - openH}, ${mx + openW} ${my - openH * 0.15} C ${mx + openW} ${my + openH * 0.95}, ${mx - openW} ${my + openH * 0.95}, ${mx - openW} ${my - openH * 0.15} Z`
        : `M ${mx - openW} ${my - openH * 0.42 + tiltY} Q ${mx} ${my - openH * 0.62} ${mx + openW} ${my - openH * 0.42 - tiltY} Q ${mx + openW * 0.96} ${my + openH * 0.88} ${mx} ${my + openH * 0.96} Q ${mx - openW * 0.96} ${my + openH * 0.88} ${mx - openW} ${my - openH * 0.42 + tiltY} Z`;

    return (
      <g>
        <defs>
          <radialGradient id={patchId} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor={colors.mouthSkin} stopOpacity={1} />
            <stop offset="76%" stopColor={colors.mouthSkin} stopOpacity={1} />
            <stop offset="100%" stopColor={colors.mouthSkin} stopOpacity={0} />
          </radialGradient>
          <clipPath id={mouthClipId}>
            <path d={mouthPath} />
          </clipPath>
        </defs>

        {/* Soft-feathered local skin patch erasing resting closed mouth seamlessly */}
        <ellipse cx={mx} cy={my + mh * 0.06} rx={patchRx} ry={patchRy} fill={`url(#${patchId})`} />

        {/* Cel-Shaded Anime Mouth Cavity + Teeth + Tongue */}
        <g clipPath={`url(#${mouthClipId})`}>
          <rect
            x={mx - openW * 1.2}
            y={my - openH * 1.2}
            width={openW * 2.4}
            height={openH * 2.4}
            fill="#68202D"
          />
          {/* Deep upper cavity roof shadow */}
          <ellipse cx={mx} cy={my - openH * 0.55} rx={openW * 0.95} ry={openH * 0.45} fill="#4A141F" />
          {/* Clean white anime upper teeth highlight (for medium_eh & wide_ah) */}
          {mouthShape !== 'narrow_oo' && (
            <path
              d={`M ${mx - openW * 0.92} ${my - openH * 0.62} L ${mx + openW * 0.92} ${my - openH * 0.62} L ${mx + openW * 0.78} ${my - openH * 0.08} Q ${mx} ${my + openH * 0.02} ${mx - openW * 0.78} ${my - openH * 0.08} Z`}
              fill="#FAF8F5"
            />
          )}
          {/* Soft warm pink lower tongue crescent */}
          <ellipse
            cx={mx}
            cy={my + openH * 0.68}
            rx={openW * 0.68}
            ry={openH * 0.46}
            fill="#D46476"
          />
        </g>

        {/* Crisp Anime Ink Mouth Outline */}
        <path
          d={mouthPath}
          fill="none"
          stroke={INK}
          strokeWidth={strokeW}
          strokeLinejoin="round"
        />

        {/* Subtle Anime Under-Lip Chin Shadow */}
        <path
          d={`M ${mx - openW * 0.36} ${my + openH * 1.18} Q ${mx} ${my + openH * 1.28} ${mx + openW * 0.36} ${my + openH * 1.18}`}
          fill="none"
          stroke={colors.mouthShadow}
          strokeWidth={strokeW * 0.75}
          strokeLinecap="round"
          opacity={0.78}
        />
      </g>
    );
  };

  return (
    <svg
      viewBox={`0 0 ${w} ${h}`}
      style={{
        position: 'absolute',
        inset: 0,
        width: '100%',
        height: '100%',
        pointerEvents: 'none',
      }}
    >
      {renderEyeBlink(leftEye, 'L')}
      {renderEyeBlink(rightEye, 'R')}
      {renderMouthViseme()}
    </svg>
  );
};

function renderAnchoredAnimeFx(
  fx: DramaAnimeFx,
  actFrame: number,
  eyeLineY: number,
  mouthLineY: number,
  shouldMirror: boolean,
  v7Rig: V7SpriteRigEntry | null
): React.ReactNode {
  if (fx === 'none') return null;

  // Map calibrated v7 sprite landmarks into the 440x680 FX coordinate space!
  const mapX = (normX: number) => (shouldMirror ? 1 - normX : normX) * 440;
  const eyeY = v7Rig
    ? Math.round(((v7Rig.leftEye.cy + v7Rig.rightEye.cy) * 0.5) * 680)
    : Math.round(eyeLineY * 680);
  const mouthY = v7Rig ? Math.round(v7Rig.mouth.cy * 680) : Math.round(mouthLineY * 680);
  const mouthX = v7Rig ? mapX(v7Rig.mouth.cx) : 242;

  if (fx === 'sweat_drop') {
    const dropY = (actFrame * 1.5) % 28;
    const dropX = v7Rig
      ? mapX(Math.min(0.84, Math.max(v7Rig.leftEye.cx, v7Rig.rightEye.cx) + 0.12))
      : shouldMirror
        ? 104
        : 334;
    return (
      <g transform={`translate(${dropX.toFixed(1)}, ${Math.max(36, eyeY - 46) + dropY})`}>
        <path
          d="M 0 0 C 14 20 18 36 0 44 C -18 36 -14 20 0 0 Z"
          fill="#38BDF8"
          stroke={INK}
          strokeWidth={3.2}
        />
        <ellipse cx={-4} cy={24} rx={3.5} ry={8} fill="#E0F2FE" opacity={0.94} />
      </g>
    );
  }

  if (fx === 'anger_vein') {
    const pulse = 1 + 0.16 * Math.sin(actFrame * 0.78);
    const vx = shouldMirror ? 140 : 300;
    return (
      <g transform={`translate(${vx}, ${eyeY - 40}) scale(${pulse.toFixed(3)})`}>
        <path d="M -16 -5 Q -5 -5 -5 -16" fill="none" stroke="#EF4444" strokeWidth={6} strokeLinecap="round" />
        <path d="M 16 -5 Q 5 -5 5 -16" fill="none" stroke="#EF4444" strokeWidth={6} strokeLinecap="round" />
        <path d="M -16 5 Q -5 5 -5 16" fill="none" stroke="#EF4444" strokeWidth={6} strokeLinecap="round" />
        <path d="M 16 5 Q 5 5 5 16" fill="none" stroke="#EF4444" strokeWidth={6} strokeLinecap="round" />
      </g>
    );
  }

  if (fx === 'gloom_lines') {
    const sway = Math.sin(actFrame * 0.24) * 3.5;
    return (
      <g opacity={0.86}>
        {[108, 130, 310, 332].map((x, idx) => (
          <line
            key={x}
            x1={x}
            y1={Math.max(16, eyeY - 90) + (idx % 2) * 18}
            x2={x + sway}
            y2={eyeY + 34 + (idx % 2) * 24}
            stroke="#312E81"
            strokeWidth={6}
            strokeLinecap="round"
          />
        ))}
      </g>
    );
  }

  if (fx === 'sparkle_smug') {
    const s1 = 0.72 + 0.36 * Math.abs(Math.sin(actFrame * 0.26));
    const s2 = 0.72 + 0.36 * Math.abs(Math.cos(actFrame * 0.26));
    return (
      <g>
        {[
          { x: 88, y: eyeY - 12, s: s1 },
          { x: 352, y: eyeY + 14, s: s2 },
          { x: 324, y: Math.max(24, eyeY - 78), s: s1 * 0.78 },
        ].map((sp, i) => (
          <g key={i} transform={`translate(${sp.x}, ${sp.y}) scale(${sp.s.toFixed(2)})`}>
            <path
              d="M 0 -26 L 6 -6 L 26 0 L 6 6 L 0 26 L -6 6 L -26 0 L -6 -6 Z"
              fill="#FDE047"
              stroke="#CA8A04"
              strokeWidth={2}
            />
          </g>
        ))}
      </g>
    );
  }

  if (fx === 'shock_bolts') {
    const jitter = (actFrame % 4) * 3.5 - 5;
    return (
      <g transform={`translate(0, ${jitter})`}>
        <polyline
          points={`100,${eyeY} 70,${eyeY - 28} 88,${eyeY - 38} 58,${eyeY - 68}`}
          fill="none"
          stroke="#FDE047"
          strokeWidth={6.5}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <polyline
          points={`340,${eyeY} 370,${eyeY - 28} 352,${eyeY - 38} 382,${eyeY - 68}`}
          fill="none"
          stroke="#FDE047"
          strokeWidth={6.5}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </g>
    );
  }

  if (fx === 'glasses_glint') {
    const pulse = 0.65 + 0.45 * Math.abs(Math.sin(actFrame * 0.32));
    const glintX = v7Rig ? mapX(v7Rig.rightEye.cx) : shouldMirror ? 255 : 185;
    const glintY = v7Rig ? Math.round(v7Rig.rightEye.cy * 680) : eyeY + 56;
    return (
      <g transform={`translate(${glintX.toFixed(1)}, ${glintY}) scale(${pulse.toFixed(2)})`}>
        <path
          d="M 0 -36 L 6 -6 L 36 0 L 6 6 L 0 36 L -6 6 L -36 0 L -6 -6 Z"
          fill="#FFFFFF"
          style={{ filter: 'drop-shadow(0 0 14px #FFFFFF)' }}
        />
      </g>
    );
  }

  if (fx === 'soul_leaving') {
    const floatY = -18 - ((actFrame * 2.8) % 108);
    const wobbleX = Math.sin(actFrame * 0.24) * 16;
    const op = interpolate((actFrame * 2.8) % 108, [0, 18, 78, 108], [0.22, 0.94, 0.84, 0.05]);
    return (
      <g transform={`translate(${(mouthX + 18 + wobbleX).toFixed(1)}, ${mouthY + floatY})`} opacity={op}>
        <path
          d="M 0 -38 C 28 -38 36 -14 25 16 C 16 38 -5 54 -16 64 C -11 42 -28 24 -30 0 C -32 -24 -20 -38 0 -38 Z"
          fill="#E0F2FE"
          stroke="#38BDF8"
          strokeWidth={3.2}
        />
        <circle cx={-8} cy={-14} r={4} fill="#0F172A" />
        <circle cx={8} cy={-14} r={4} fill="#0F172A" />
        <ellipse cx={0} cy={0} rx={4.5} ry={5.5} fill="#0F172A" />
      </g>
    );
  }

  return null;
}

/**
 * Engine v7 — Live2D-Style Articulated Painted Anime Rig + Anime Film Compositing
 * Upgrades v6 flat PNG cutouts into living 2D anime acting:
 * - Articulated multi-part layers (Independent Head/Neck pivot, Torso breathing, Secondary-Physics Ponytail, Gesture Arm)
 * - Real natural blinking eyelids (skin-matched, glasses-aware!) & 5-Viseme cel-shaded talking mouth synced 1:1 to voice!
 * - Sakuga 12-Principles motion curves (Anticipation -> Snap -> Overshoot -> Follow-Through)
 * - True CoMix Wave / Ufotable Alpha-Masked Environmental Lighting & soft directional halation rim bloom!
 */
export const PaintedAnimeActor: React.FC<PaintedAnimeActorProps> = ({
  actor,
  acting,
  angle,
  action,
  expression,
  animeFx,
  rimLightColor,
  rimLightIntensity,
  setting,
  actFrame,
  shotProgress,
  scale = 1,
  blurPx = 0,
  dimFactor = 1,
}) => {
  const rig = actor.spriteRig!;
  const isBackSilhouette = angle === 'back_silhouette';
  const wantsLeft = angle === 'three_quarter_left' || angle === 'side_left';
  const wantsRight = angle === 'three_quarter_right' || angle === 'side_right';

  const shouldMirror =
    (rig.naturalFacing === 'right' && wantsLeft) ||
    (rig.naturalFacing === 'left' && wantsRight);

  const spriteRel = resolveSpriteForExpression(actor, expression);
  const v7Rig = lookupV7Rig(spriteRel);
  const spriteUrl = staticFile(spriteRel.replace(/^\/+/, ''));
  const envLight = (setting && ENV_LIGHT_PROFILES[setting]) || DEFAULT_ENV_LIGHT;

  // ==================== 1. SAKUGA 12-PRINCIPLES BODY KINEMATICS (12FPS ON-TWOS) ====================
  const isWalking = action === 'walk_in' || action === 'walk_across';
  const breath = Math.sin(actFrame * 0.12);
  const prevBreath = Math.sin(Math.max(0, actFrame - 2) * 0.12);

  let bodyTx = 0;
  let bodyTy = breath * -2.2;
  let bodyRotDeg = breath * 0.42;
  let bodyScaleX = 1 - breath * 0.004;
  let bodyScaleY = 1 + breath * 0.011;

  // Speech-Onset Shoulder/Chest Accent (fires crisply on new words instead of constant mechanical bobbing!)
  if (acting.speechOnset > 0.15 && !isBackSilhouette) {
    bodyTy -= acting.speechOnset * 3.8;
    bodyScaleY += acting.speechOnset * 0.012;
    bodyScaleX -= acting.speechOnset * 0.006;
  }

  if (isWalking) {
    // Authentic anime walk stride: sharp foot-plant dip + floating apex (NOT symmetric sine!)
    const stride = (actFrame * 0.12) % 1;
    const bounce = Math.pow(Math.sin(stride * Math.PI), 0.72);
    bodyTy += -16 * bounce;
    bodyRotDeg += Math.sin(actFrame * 0.38) * 2.1 + 1.4;
  } else if (action === 'sit_typing') {
    bodyTy += 22 + Math.sin(actFrame * 0.85) * 1.8;
    bodyRotDeg += Math.sin(actFrame * 0.42) * 0.7;
  } else if (action === 'lean_in') {
    // Anticipation crouch (0..0.08) -> Elastic forward push (0.08..0.34) -> Overshoot settle!
    const ant = interpolate(shotProgress, [0, 0.07, 0.14], [0, 1, 0], {
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
    });
    const lean = interpolate(shotProgress, [0.06, 0.34], [0, 1], {
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
      easing: Easing.out(Easing.back(1.25)),
    });
    bodyTy += ant * 8 - lean * 4;
    bodyScaleX *= 1 + lean * 0.065;
    bodyScaleY *= 1 - ant * 0.02 + lean * 0.065;
    bodyRotDeg += lean * 2.6;
  } else if (action === 'sigh_slump') {
    const slump = interpolate(shotProgress, [0, 0.55], [0, 1], {
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
      easing: Easing.inOut(Easing.quad),
    });
    bodyTy += slump * 24;
    bodyScaleY *= 1 - slump * 0.032;
    bodyRotDeg -= slump * 2.0;
  } else if (
    action === 'step_back' ||
    action === 'turn_shock' ||
    expression === 'shock_wide' ||
    expression === 'sweat_panic'
  ) {
    // 2-frame anticipation squash -> explosive shock stretch -> damped harmonic panic tremor!
    const shockSnap = interpolate(actFrame, [0, 2, 5, 16], [0, -0.45, 1.12, 0.18], {
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
    });
    const tremorDecay = expression === 'shock_wide' || expression === 'sweat_panic' ? 1.0 : Math.max(0.2, 1 - actFrame / 28);
    bodyTx += (actFrame % 4 < 2 ? 1 : -1) * 3.2 * tremorDecay;
    bodyTy -= shockSnap * 11;
    bodyScaleY *= 1 + shockSnap * 0.042;
    bodyScaleX *= 1 - shockSnap * 0.024;
  } else if (action === 'slam_desk') {
    const slam = interpolate(actFrame, [0, 4, 8, 16], [0, -1.1, 1.15, 0.45], {
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
    });
    bodyTy += slam * 16;
    bodyRotDeg += slam * 4.2;
  }

  // ==================== 2. INDEPENDENT HEAD / HAIR / GESTURE-ARM LIVE2D KINEMATICS ====================
  const maxHeadRot = v7Rig ? v7Rig.maxHeadRotDeg : 5.0;
  // 2-frame delayed follow-through + speech-onset nod + conversational head tilt!
  const rawHeadRot =
    acting.headTiltDeg * 0.58 +
    acting.speechOnset * (acting.headTiltDeg >= 0 ? 3.2 : -2.8) +
    (prevBreath - breath) * 3.0;
  const headRotDeg = Math.max(-maxHeadRot, Math.min(maxHeadRot, rawHeadRot));
  const headNodY =
    acting.speechOnset * 3.6 +
    (acting.mouthShape === 'wide_ah' ? 2.2 : acting.mouthShape === 'medium_eh' ? 1.1 : 0);

  // Secondary hair follow-through (ponytail lags head rotation by ~2 frames + gentle cafe/breeze sway!)
  const ponytailRotDeg = -headRotDeg * 0.72 + Math.sin(actFrame * 0.17 - 0.6) * 2.4;

  // Expressive pointing arm emphasis (May's raised pointing finger bobs crisply on speech onset!)
  const gestureArmRotDeg = -acting.speechOnset * 6.8 + Math.sin(actFrame * 0.22) * 1.4;
  const gestureArmTy = -acting.speechOnset * 5.0;

  // ==================== 3. EXACT CONTAINED STAGE BOX GEOMETRY (0.1px LANDMARK LOCK!) ====================
  const boxW = Math.round(460 * scale);
  const boxH = Math.round(690 * scale);
  const spriteAspect = v7Rig ? v7Rig.aspect : boxW / boxH;
  const boxAspect = boxW / boxH;
  const imgW = spriteAspect > boxAspect ? boxW : boxH * spriteAspect;
  const imgH = spriteAspect > boxAspect ? boxW / spriteAspect : boxH;
  const imgLeft = (boxW - imgW) / 2;
  const imgTop = boxH - imgH; // bottom-anchored!

  // Soft Anamorphic Directional Halation Rim Bloom (NO harsh cartoon neon outline!)
  const rimPx = Math.max(1.5, Math.min(3.0, rimLightIntensity * 2.6));
  const rimSign = shouldMirror ? -envLight.rimDirX : envLight.rimDirX;
  const outerFilterChain = isBackSilhouette
    ? `brightness(0.14) contrast(1.25) blur(${Math.max(4, blurPx)}px) drop-shadow(${rimPx}px -1px 3px ${rimLightColor})`
    : [
        blurPx > 0 ? `blur(${blurPx.toFixed(1)}px)` : '',
        dimFactor !== 1 ? `brightness(${dimFactor.toFixed(2)})` : '',
        `contrast(1.03) saturate(1.03)`,
        `drop-shadow(${rimSign.toFixed(1)}px -1.5px 4px ${envLight.rimGlow})`,
        `drop-shadow(0px 16px 24px rgba(2, 6, 18, 0.48))`,
      ]
        .filter(Boolean)
        .join(' ');

  const uid = `${actor.id}-${v7Rig?.name || 'flat'}`.replace(/[^a-zA-Z0-9_-]/g, '');

  const bodyUrl = v7Rig ? staticFile(v7Rig.parts.body.replace(/^\/+/, '')) : spriteUrl;
  const headUrl = v7Rig?.parts.head ? staticFile(v7Rig.parts.head.replace(/^\/+/, '')) : null;
  const ponytailUrl = v7Rig?.parts.ponytail ? staticFile(v7Rig.parts.ponytail.replace(/^\/+/, '')) : null;
  const gestureArmUrl = v7Rig?.parts.gestureArm ? staticFile(v7Rig.parts.gestureArm.replace(/^\/+/, '')) : null;

  return (
    <div
      style={{
        width: boxW,
        height: boxH,
        position: 'relative',
        transformOrigin: '50% 94%',
        transform: `translate3d(${bodyTx.toFixed(1)}px, ${bodyTy.toFixed(1)}px, 0) scale(${(bodyScaleX * acting.recoilScale).toFixed(4)}, ${(bodyScaleY * acting.recoilScale).toFixed(4)}) rotate(${bodyRotDeg.toFixed(2)}deg)`,
      }}
    >
      {/* Calibrated 1:1 Sprite Coordinate Stage Box (mirrored atomically with all parts + facial animations!) */}
      <div
        style={{
          position: 'absolute',
          left: imgLeft,
          top: imgTop,
          width: imgW,
          height: imgH,
          transform: shouldMirror ? 'scaleX(-1)' : undefined,
          filter: outerFilterChain,
        }}
      >
        {/* LAYER 1 (BACK): Secondary-Physics Ponytail (when articulated) */}
        {ponytailUrl && v7Rig?.ponytailPivot && (
          <div
            style={{
              position: 'absolute',
              inset: 0,
              transformOrigin: `${(v7Rig.ponytailPivot.x * 100).toFixed(2)}% ${(v7Rig.ponytailPivot.y * 100).toFixed(2)}%`,
              transform: `rotate(${ponytailRotDeg.toFixed(2)}deg)`,
            }}
          >
            <LitSpriteLayer url={ponytailUrl} envLight={envLight} isBackSilhouette={isBackSilhouette} />
          </div>
        )}

        {/* LAYER 2 (TORSO): Articulated Body + Neck Stump */}
        <div style={{ position: 'absolute', inset: 0 }}>
          <LitSpriteLayer url={bodyUrl} envLight={envLight} isBackSilhouette={isBackSilhouette} />
          {/* If single-piece panic sprite (`boss_panic`), attach facial animation directly to body! */}
          {!headUrl && v7Rig && !isBackSilhouette && (
            <V7FacialAnimationSvg
              v7Rig={v7Rig}
              eyeOpenRatio={acting.eyeOpenRatio}
              mouthShape={acting.mouthShape}
              speechEnergy={acting.speechEnergy}
              expression={expression}
              actFrame={actFrame}
              uid={uid}
            />
          )}
        </div>

        {/* LAYER 3 (GESTURE ARM): Independent Pointing / Expressive Arm */}
        {gestureArmUrl && v7Rig?.gestureArmPivot && (
          <div
            style={{
              position: 'absolute',
              inset: 0,
              transformOrigin: `${(v7Rig.gestureArmPivot.x * 100).toFixed(2)}% ${(v7Rig.gestureArmPivot.y * 100).toFixed(2)}%`,
              transform: `translate3d(0, ${gestureArmTy.toFixed(1)}px, 0) rotate(${gestureArmRotDeg.toFixed(2)}deg)`,
            }}
          >
            <LitSpriteLayer url={gestureArmUrl} envLight={envLight} isBackSilhouette={isBackSilhouette} />
          </div>
        )}

        {/* LAYER 4 (INDEPENDENT HEAD + LIVE BLINKING EYES + 5-VISEME TALKING MOUTH!) */}
        {headUrl && v7Rig && (
          <div
            style={{
              position: 'absolute',
              inset: 0,
              transformOrigin: `${(v7Rig.neckPivot.x * 100).toFixed(2)}% ${(v7Rig.neckPivot.y * 100).toFixed(2)}%`,
              transform: `translate3d(0, ${headNodY.toFixed(1)}px, 0) rotate(${headRotDeg.toFixed(2)}deg)`,
            }}
          >
            <LitSpriteLayer url={headUrl} envLight={envLight} isBackSilhouette={isBackSilhouette} />
            {!isBackSilhouette && (
              <V7FacialAnimationSvg
                v7Rig={v7Rig}
                eyeOpenRatio={acting.eyeOpenRatio}
                mouthShape={acting.mouthShape}
                speechEnergy={acting.speechEnergy}
                expression={expression}
                actFrame={actFrame}
                uid={uid}
              />
            )}
          </div>
        )}
      </div>

      {/* Anchored 2D Anime Storytelling FX Overlay (Sweat Drop / Soul Leaving / Glasses Glint / Shock Bolts!) */}
      {!isBackSilhouette && animeFx !== 'none' && (
        <svg
          viewBox="0 0 440 680"
          style={{
            position: 'absolute',
            left: imgLeft,
            top: imgTop,
            width: imgW,
            height: imgH,
            overflow: 'visible',
            pointerEvents: 'none',
          }}
        >
          {renderAnchoredAnimeFx(
            animeFx,
            actFrame,
            rig.eyeLineY ?? 0.27,
            rig.mouthLineY ?? 0.36,
            shouldMirror,
            v7Rig
          )}
        </svg>
      )}
    </div>
  );
};
