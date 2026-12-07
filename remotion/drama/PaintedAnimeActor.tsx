import React from 'react';
import { Easing, Img, interpolate, staticFile } from 'remotion';
import type {
  CinemaActor,
  CinemaSetting,
  DramaActorAction,
  DramaActorAngle,
  DramaActorExpression,
  DramaAnimeFx,
  ProsodyActingSpec,
  SceneLightSource,
  ShotProsodyTrack,
} from '../../shared/cinema-schema';
import type { MouthViseme, ProceduralActingState } from '../cinema/useProceduralActing';
import { SakugaLightOverlay } from '../webgl/SakugaLightOverlay';
import { SakugaMeshActor } from '../webgl/SakugaMeshActor';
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
  /** v11.0 When true and fullBodySprite (or spriteCrop='full_body') is present, render head-to-toe with floor shadow */
  preferFullBody?: boolean;
  /** v13.0 SakugaLight™ real-time normal-map anime cel relighting */
  sceneLights?: SceneLightSource[];
  sakugaLightEnabled?: boolean;
  celShadowTint?: string;
  actorStageX?: number;
  /** v14.0 SakugaMotion™ audio-driven 2D skeletal mesh deformation */
  isSpeaker?: boolean;
  prosodyTrack?: ShotProsodyTrack;
  voiceEnvelope?: number[];
  prosodyActing?: ProsodyActingSpec;
}

const INK = '#161822';

interface EnvLightProfile {
  ambientMultiply: string;
  keyGradient: string;
  rimTint: string;
  rimDirX: number;
}

const ENV_LIGHT_PROFILES: Partial<Record<CinemaSetting, EnvLightProfile>> = {
  cafe_rain: {
    ambientMultiply: 'rgba(154, 102, 48, 0.14)',
    keyGradient:
      'linear-gradient(108deg, rgba(186, 230, 253, 0.22) 0%, rgba(254, 240, 138, 0.10) 48%, rgba(44, 22, 8, 0.30) 100%)',
    rimTint: 'rgba(254, 240, 138, 0.32)',
    rimDirX: -1,
  },
  office_night: {
    ambientMultiply: 'rgba(24, 56, 98, 0.22)',
    keyGradient:
      'linear-gradient(142deg, rgba(125, 211, 252, 0.26) 0%, rgba(15, 23, 42, 0.08) 54%, rgba(2, 6, 23, 0.36) 100%)',
    rimTint: 'rgba(125, 211, 252, 0.36)',
    rimDirX: -1,
  },
  meeting_room: {
    ambientMultiply: 'rgba(32, 34, 92, 0.24)',
    keyGradient:
      'linear-gradient(116deg, rgba(96, 165, 250, 0.24) 0%, rgba(244, 114, 182, 0.08) 52%, rgba(8, 12, 34, 0.38) 100%)',
    rimTint: 'rgba(147, 197, 253, 0.36)',
    rimDirX: 1,
  },
  bangkok_street: {
    ambientMultiply: 'rgba(154, 56, 22, 0.20)',
    keyGradient:
      'linear-gradient(244deg, rgba(253, 186, 116, 0.30) 0%, rgba(251, 146, 60, 0.10) 48%, rgba(30, 27, 75, 0.32) 100%)',
    rimTint: 'rgba(253, 186, 116, 0.38)',
    rimDirX: 1,
  },
  condo_bedroom: {
    ambientMultiply: 'rgba(30, 41, 82, 0.24)',
    keyGradient:
      'linear-gradient(125deg, rgba(147, 197, 253, 0.20) 0%, rgba(15, 23, 42, 0.10) 55%, rgba(2, 6, 23, 0.36) 100%)',
    rimTint: 'rgba(147, 197, 253, 0.32)',
    rimDirX: -1,
  },
  corridor_door: {
    ambientMultiply: 'rgba(30, 45, 76, 0.20)',
    keyGradient:
      'linear-gradient(135deg, rgba(226, 232, 240, 0.20) 0%, rgba(15, 23, 42, 0.08) 56%, rgba(2, 6, 23, 0.32) 100%)',
    rimTint: 'rgba(186, 230, 253, 0.32)',
    rimDirX: 1,
  },
  thai_night_market: {
    ambientMultiply: 'rgba(146, 64, 14, 0.18)',
    keyGradient:
      'linear-gradient(128deg, rgba(254, 215, 170, 0.28) 0%, rgba(251, 146, 60, 0.12) 48%, rgba(28, 16, 12, 0.34) 100%)',
    rimTint: 'rgba(253, 186, 116, 0.42)',
    rimDirX: -1,
  },
  daylight_studio: {
    ambientMultiply: 'rgba(120, 113, 108, 0.08)',
    keyGradient:
      'linear-gradient(112deg, rgba(255, 251, 235, 0.26) 0%, rgba(254, 243, 199, 0.08) 54%, rgba(30, 41, 59, 0.16) 100%)',
    rimTint: 'rgba(254, 240, 138, 0.36)',
    rimDirX: -1,
  },
  skytrain_interior: {
    ambientMultiply: 'rgba(51, 65, 85, 0.14)',
    keyGradient:
      'linear-gradient(100deg, rgba(253, 186, 116, 0.24) 0%, rgba(186, 230, 253, 0.12) 52%, rgba(15, 23, 42, 0.28) 100%)',
    rimTint: 'rgba(253, 224, 71, 0.34)',
    rimDirX: 1,
  },
  convenience_store: {
    ambientMultiply: 'rgba(30, 58, 138, 0.10)',
    keyGradient:
      'linear-gradient(180deg, rgba(240, 249, 255, 0.22) 0%, rgba(186, 230, 253, 0.08) 56%, rgba(15, 23, 42, 0.24) 100%)',
    rimTint: 'rgba(186, 230, 253, 0.36)',
    rimDirX: 1,
  },
  school_rooftop: {
    ambientMultiply: 'rgba(56, 189, 248, 0.08)',
    keyGradient:
      'linear-gradient(135deg, rgba(255, 255, 255, 0.28) 0%, rgba(186, 230, 253, 0.10) 50%, rgba(30, 58, 138, 0.22) 100%)',
    rimTint: 'rgba(254, 249, 195, 0.44)',
    rimDirX: -1,
  },
  high_tech_lab: {
    ambientMultiply: 'rgba(14, 116, 144, 0.14)',
    keyGradient:
      'linear-gradient(125deg, rgba(207, 250, 254, 0.24) 0%, rgba(56, 189, 248, 0.10) 52%, rgba(8, 47, 73, 0.28) 100%)',
    rimTint: 'rgba(103, 232, 249, 0.42)',
    rimDirX: 1,
  },
};

const DEFAULT_ENV_LIGHT: EnvLightProfile = {
  ambientMultiply: 'rgba(30, 41, 59, 0.14)',
  keyGradient:
    'linear-gradient(120deg, rgba(255, 255, 255, 0.14) 0%, rgba(15, 23, 42, 0.04) 55%, rgba(2, 6, 23, 0.24) 100%)',
  rimTint: 'rgba(186, 230, 253, 0.28)',
  rimDirX: 1,
};

function resolveSpriteForExpression(
  actor: CinemaActor,
  expression: DramaActorExpression,
  preferFullBody = false
): string {
  const rig = actor.spriteRig!;
  const fbMap = rig.fullBodyExpressions || {};
  const map = rig.expressions || {};

  if (preferFullBody && (rig.fullBodySprite || Object.keys(fbMap).length > 0)) {
    if (fbMap[expression]) return fbMap[expression];
  } else if (map[expression]) {
    return map[expression];
  }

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

  const targetMap = preferFullBody && Object.keys(fbMap).length > 0 ? fbMap : map;
  for (const fb of fallbackGroups[expression] || []) {
    if (targetMap[fb]) return targetMap[fb];
  }
  if (preferFullBody && rig.fullBodySprite) return rig.fullBodySprite;
  return rig.defaultSprite;
}

/**
 * v8 Unified Alpha-Masked Anime Film Compositing Layer:
 * Composites base painted sprite + optional facial animation children (mouthClean patch,
 * blinking eyelids, 6-viseme anime mouth) TOGETHER BEFORE applying room ambient multiply
 * & directional key-light gradients — guaranteeing 100.0% color/lighting harmony in ANY scene!
 */
const LitSpriteLayer: React.FC<{
  url: string;
  envLight: EnvLightProfile;
  isBackSilhouette: boolean;
  sakugaLight?: {
    normalMapRelPath: string;
    aoMaskRelPath?: string;
    setting: CinemaSetting;
    sceneLights?: SceneLightSource[];
    celShadowTint?: string;
    rimLightIntensity: number;
    speechEnergy: number;
    flipX: boolean;
    actorStageX: number;
    boxW: number;
    boxH: number;
  };
  children?: React.ReactNode;
}> = ({ url, envLight, isBackSilhouette, sakugaLight, children }) => {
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
      {/* Facial overlays (seamless Laplace mouth patch + anime mouth + blinking eyelids) inherit exact room lighting! */}
      {children}
      {!isBackSilhouette && sakugaLight ? (
        <SakugaLightOverlay
          spriteUrl={url}
          normalMapRelPath={sakugaLight.normalMapRelPath}
          aoMaskRelPath={sakugaLight.aoMaskRelPath}
          setting={sakugaLight.setting}
          sceneLights={sakugaLight.sceneLights}
          celShadowTint={sakugaLight.celShadowTint}
          rimLightIntensity={sakugaLight.rimLightIntensity}
          speechEnergy={sakugaLight.speechEnergy}
          flipX={sakugaLight.flipX}
          actorStageX={sakugaLight.actorStageX}
          boxW={sakugaLight.boxW}
          boxH={sakugaLight.boxH}
        />
      ) : !isBackSilhouette ? (
        <>
          {/* 1. Ambient Room Atmosphere Integration (face, shirt & mouth patch absorb room color temperature identically!) */}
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
      ) : null}
    </div>
  );
};

/**
 * v8 Cinema Over-The-Shoulder (OTS) Foreground Silhouette:
 * Renders a sculpted anime back-of-head & tailored shoulder silhouette with soft cinema bokeh
 * and directional edge rim light (instead of turning a front-facing sprite pitch-black!).
 */
const CinemaOtsBackSilhouette: React.FC<{
  actor: CinemaActor;
  rimLightColor: string;
  blurPx: number;
  actFrame: number;
  boxW: number;
  boxH: number;
  isRightSide: boolean;
}> = ({ actor, rimLightColor, blurPx, actFrame, boxW, boxH, isRightSide }) => {
  const isBoss = actor.archetype === 'boss_exec' || actor.archetype === 'tech_founder';
  const isCafeGirl = actor.archetype === 'cafe_girl';
  const breathY = Math.sin(actFrame * 0.1) * 2.5;
  const hairFill = isBoss ? '#141A29' : isCafeGirl ? '#1E1410' : '#0E1424';
  const suitFill = isBoss ? '#0A1020' : isCafeGirl ? '#22150A' : '#111827';
  const effBlur = Math.max(3.5, Math.min(6.5, blurPx));

  return (
    <div
      style={{
        width: boxW,
        height: boxH,
        position: 'relative',
        transform: `translate3d(0, ${breathY.toFixed(1)}px, 0) ${isRightSide ? 'scaleX(-1)' : ''}`,
        filter: `blur(${effBlur.toFixed(1)}px)`,
        pointerEvents: 'none',
      }}
    >
      <svg
        viewBox="0 0 420 680"
        style={{ width: '100%', height: '100%', overflow: 'visible' }}
      >
        <defs>
          <linearGradient id={`ots-body-${actor.id}`} x1="0" y1="0" x2="1" y2="0.4">
            <stop offset="0%" stopColor="#050812" />
            <stop offset="72%" stopColor={suitFill} />
            <stop offset="100%" stopColor="#1E293B" />
          </linearGradient>
          <linearGradient id={`ots-rim-${actor.id}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={rimLightColor} stopOpacity={0.78} />
            <stop offset="60%" stopColor={rimLightColor} stopOpacity={0.42} />
            <stop offset="100%" stopColor={rimLightColor} stopOpacity={0.05} />
          </linearGradient>
        </defs>

        {/* Tailored Foreground Shoulders & Jacket Back */}
        <path
          d="M 18 358 C 52 308 118 286 196 284 C 266 286 320 310 344 358 L 368 690 L -16 690 Z"
          fill={`url(#ots-body-${actor.id})`}
        />
        {/* Crisp Collar / Neck Base */}
        <path
          d="M 142 288 Q 196 318 250 288 L 260 326 Q 196 350 132 326 Z"
          fill="#10182C"
        />
        <rect x={164} y={244} width={64} height={58} rx={16} fill="#182032" />

        {/* Sculpted Anime Back-of-Head Silhouette */}
        {isCafeGirl ? (
          <>
            <path
              d="M 114 166 C 110 82 282 82 278 166 C 276 226 244 260 196 264 C 148 260 116 226 114 166 Z"
              fill={hairFill}
            />
            <path
              d="M 122 178 C 82 212 68 292 94 366 C 122 330 144 274 146 210 Z"
              fill={hairFill}
            />
          </>
        ) : (
          <>
            {/* Ear suggestion on near-profile edge */}
            <ellipse cx={274} cy={184} rx={14} ry={22} fill="#182032" />
            <path
              d={
                isBoss
                  ? 'M 116 154 C 118 76 276 74 278 156 C 280 214 248 254 198 260 C 148 254 114 212 116 154 Z'
                  : 'M 112 160 C 106 72 282 70 280 158 C 282 218 250 256 196 260 C 142 256 114 218 112 160 Z'
              }
              fill={hairFill}
            />
            {/* Sleek hair taper at nape */}
            <path d="M 148 242 L 244 242 L 232 274 L 160 274 Z" fill={hairFill} />
          </>
        )}

        {/* Directional Cinema Rim Highlight strictly along the light-facing inner edge */}
        <path
          d="M 232 88 C 274 110 286 164 272 228"
          fill="none"
          stroke={`url(#ots-rim-${actor.id})`}
          strokeWidth={5.5}
          strokeLinecap="round"
        />
        <path
          d="M 262 292 C 312 308 338 342 354 446"
          fill="none"
          stroke={`url(#ots-rim-${actor.id})`}
          strokeWidth={6}
          strokeLinecap="round"
        />
      </svg>
    </div>
  );
};

/**
 * v8 Studio-Grade Live2D Facial Animation Layer (Rendered INSIDE LitSpriteLayer!):
 * - Seamless Laplace-inpainted `mouth_clean.png` patch (zero color mismatch, zero leftover smirk!)
 * - 6-Viseme perspective-foreshortened hand-drawn anime mouth tailored to character & mood
 * - Glasses-aware, under-eye-bag-preserving downward anime blink
 */
const V8FacialAnimationLayer: React.FC<{
  v7Rig: V7SpriteRigEntry;
  eyeOpenRatio: number;
  mouthShape: MouthViseme;
  mouthOpenness: number;
  speechEnergy: number;
  expression: DramaActorExpression;
  actFrame: number;
  uid: string;
}> = ({ v7Rig, eyeOpenRatio, mouthShape, speechEnergy, expression, actFrame, uid }) => {
  const { width: w, height: h, leftEye, rightEye, mouth, hasGlasses, colors, facing, mouthStyle } = v7Rig;

  // Determine whether we should replace the original painted mouth with our animated viseme
  // - Closed-mouth sprites: animate whenever mouthShape !== 'closed'
  // - Already-open shock sprites: animate dynamically while actively speaking so lips move naturally!
  const shouldDrawMouth = mouth.baseOpen
    ? speechEnergy >= 0.08 && mouthShape !== 'closed'
    : mouthShape !== 'closed';

  const mouthCleanUrl = v7Rig.parts.mouthClean
    ? staticFile(v7Rig.parts.mouthClean.replace(/^\/+/, ''))
    : null;

  // Compute smooth blink closure (0 = fully open, 1 = fully closed)
  const isWideShock = expression === 'shock_wide' || expression === 'sweat_panic';
  const blinkAmt = isWideShock ? 0 : Math.max(0, Math.min(1, 1 - eyeOpenRatio));
  const lidRelax =
    !isWideShock && (expression === 'deadpan' || expression === 'exhausted')
      ? 0.06 + 0.03 * Math.sin(actFrame * 0.09)
      : 0;
  const effLid = Math.min(1, Math.max(blinkAmt, lidRelax));

  const renderEyeBlink = (eye: { cx: number; cy: number; w: number; h: number }, key: string) => {
    if (effLid <= 0.16) return null;
    const cx = eye.cx * w;
    const cy = eye.cy * h;
    const scaleIn = hasGlasses ? 0.88 : 1.0;
    const rx = eye.w * w * 0.52 * scaleIn;
    // Tight ry keeps Ton's iconic tired under-eye shadows untouched!
    const ry = eye.h * h * 0.54 * scaleIn;
    const lidBottomY = cy - ry + ry * 2.02 * effLid;
    const clipId = `eye-clip-${uid}-${key}`;
    const strokeW = Math.max(2.4, w * 0.0046);
    const curveDip = ry * 0.24 * effLid;

    return (
      <g key={key}>
        <defs>
          <clipPath id={clipId}>
            <ellipse cx={cx} cy={cy} rx={rx * 1.04} ry={ry * 1.04} />
          </clipPath>
        </defs>
        <g clipPath={`url(#${clipId})`}>
          <rect
            x={cx - rx * 1.15}
            y={cy - ry * 1.2}
            width={rx * 2.3}
            height={Math.max(0, lidBottomY - (cy - ry * 1.2))}
            fill={colors.eyeSkin}
          />
          {effLid > 0.52 && (
            <path
              d={`M ${cx - rx * 0.62} ${lidBottomY - ry * 0.42} Q ${cx} ${lidBottomY - ry * 0.60} ${cx + rx * 0.62} ${lidBottomY - ry * 0.42}`}
              fill="none"
              stroke={colors.eyeShadow}
              strokeWidth={strokeW * 0.52}
              strokeLinecap="round"
              opacity={0.72}
            />
          )}
          <path
            d={`M ${cx - rx * 0.94} ${lidBottomY - curveDip * 0.42} Q ${cx} ${lidBottomY + curveDip} ${cx + rx * 0.94} ${lidBottomY - curveDip * 0.42}`}
            fill="none"
            stroke={INK}
            strokeWidth={strokeW}
            strokeLinecap="round"
          />
          {hasGlasses && (
            <path
              d={`M ${cx - rx * 0.68} ${cy - ry * 0.9} L ${cx - rx * 0.16} ${cy - ry * 0.9} L ${cx - rx * 0.54} ${cy + ry * 0.9} L ${cx - rx * 0.92} ${cy + ry * 0.9} Z`}
              fill="#FFFFFF"
              opacity={0.18}
            />
          )}
        </g>
      </g>
    );
  };

  const renderMouthViseme = () => {
    if (!shouldDrawMouth) return null;

    const mx = mouth.cx * w;
    const my = mouth.cy * h;
    const mw = mouth.w * w;
    const mh = mouth.h * h;
    const tiltDeg = mouth.tiltDeg ?? 0;

    // Fine anime ink weights matching the painted character illustration!
    const upperStrokeW = Math.max(2.0, w * 0.0036);
    const lowerStrokeW = Math.max(1.5, w * 0.0025);

    // 3/4 Perspective foreshortening (near cheek side slightly wider than far cheek side!)
    const leftRatio = facing === 'right' ? 1.08 : 0.92;
    const rightRatio = facing === 'right' ? 0.92 : 1.08;

    const isDeadpan = mouthStyle === 'deadpan';
    const isShock = mouthStyle === 'shock';
    const isFemale = v7Rig.name.startsWith('may');
    const isBoss = v7Rig.name.startsWith('boss');

    // Natural character-tailored viseme dimensions (no giant cartoonish circles or toothy grins on deadpan faces!)
    let halfW: number;
    let openH: number;
    switch (mouthShape) {
      case 'slight_mm':
        halfW = mw * (isShock ? 0.36 : 0.40);
        openH = Math.max(h * 0.0055, mh * (isShock ? 0.22 : 0.30));
        break;
      case 'narrow_oo':
        halfW = mw * (isShock ? 0.28 : isDeadpan ? 0.25 : 0.26);
        openH = Math.max(h * 0.0098, mh * (isShock ? 0.40 : 0.56));
        break;
      case 'smile_ee':
        halfW = mw * (isBoss ? 0.48 : isFemale ? 0.46 : 0.44);
        openH = Math.max(h * 0.0095, mh * (isShock ? 0.38 : 0.54));
        break;
      case 'medium_eh':
        halfW = mw * (isBoss ? 0.44 : isDeadpan ? 0.38 : 0.42);
        openH = Math.max(h * 0.0115, mh * (isShock ? 0.48 : isDeadpan ? 0.62 : 0.66));
        break;
      case 'wide_ah':
      default:
        halfW = mw * (isShock ? 0.46 : isBoss ? 0.46 : isDeadpan ? 0.40 : 0.43);
        openH = Math.max(h * 0.0155, mh * (isShock ? 0.72 : isDeadpan ? 0.80 : 0.88));
        break;
    }

    const wL = halfW * leftRatio;
    const wR = halfW * rightRatio;
    const mouthClipId = `mouth-cav-${uid}`;

    // Subtle mood-specific upper-lip curvature:
    // - deadpan Ton: calm/flat brow-level lip (no cheerful U-smile!)
    // - smug May/Boss: confident slight upward corner sweep
    // - shock Ton/Boss: urgent downward-curved shout arch
    const upperArchY = isShock
      ? -openH * 0.72
      : isDeadpan
        ? -openH * 0.46
        : -openH * 0.36;
    const cornerY = isShock
      ? -openH * 0.14
      : isDeadpan
        ? -openH * 0.36
        : -openH * 0.48;
    const bottomY = openH * (isShock ? 0.82 : 0.78);

    // Organic perspective-aware anime mouth silhouette
    const isRoundO = mouthShape === 'narrow_oo';
    const upperLipPath = isRoundO
      ? `M ${-wL} ${-openH * 0.05} C ${-wL * 0.92} ${-openH * 0.86}, ${wR * 0.92} ${-openH * 0.86}, ${wR} ${-openH * 0.05}`
      : `M ${-wL} ${cornerY} Q ${(wR - wL) * 0.25} ${upperArchY} ${wR} ${cornerY}`;

    const lowerLipPath = isRoundO
      ? `M ${wR} ${-openH * 0.05} C ${wR * 0.88} ${openH * 0.82}, ${-wL * 0.88} ${openH * 0.82}, ${-wL} ${-openH * 0.05}`
      : `M ${wR} ${cornerY} C ${wR * 0.92} ${bottomY * 0.72}, ${wR * 0.48} ${bottomY}, ${(wR - wL) * 0.15} ${bottomY} C ${-wL * 0.48} ${bottomY}, ${-wL * 0.92} ${bottomY * 0.72}, ${-wL} ${cornerY}`;

    const closedMouthPath = `${upperLipPath} ${lowerLipPath.replace(/^M\s+[-\d.]+\s+[-\d.]+/, '')} Z`;

    // Show clean subtle anime upper teeth strip where appropriate (NO goofy giant tooth bar on narrow_oo or deadpan slight_mm!)
    const showUpperTeeth =
      mouthShape !== 'narrow_oo' &&
      mouthShape !== 'slight_mm' &&
      (!isDeadpan || mouthShape === 'wide_ah' || mouthShape === 'smile_ee');

    // Shouting sprites (`ton_shock` / `boss_panic`) match artist's signature lower teeth sliver on wide_ah
    const showLowerTeeth = isShock && mouthShape === 'wide_ah';

    // Refined natural anime oral palette (never harsh neon pink!)
    const cavityBase = isFemale ? '#702A36' : '#58202B';
    const cavityRoof = isFemale ? '#4D1924' : '#3C131C';
    const tongueFill = isFemale ? '#D67480' : '#BF626E';
    const teethFill = '#F6F3EE';

    return (
      <g transform={`translate(${mx.toFixed(1)}, ${my.toFixed(1)}) rotate(${tiltDeg})`}>
        <defs>
          <clipPath id={mouthClipId}>
            <path d={closedMouthPath} />
          </clipPath>
        </defs>

        {/* Subtle feminine painted lower lip cushion for May (matches her artist-painted peach-coral lower lip!) */}
        {isFemale && (
          <path
            d={`M ${-wL * 0.56} ${bottomY + openH * 0.08} Q ${(wR - wL) * 0.15} ${bottomY + openH * 0.42} ${wR * 0.56} ${bottomY + openH * 0.08} Q ${(wR - wL) * 0.15} ${bottomY + openH * 0.16} ${-wL * 0.56} ${bottomY + openH * 0.08} Z`}
            fill="#D88878"
            opacity={0.44}
          />
        )}

        {/* Cel-Shaded Oral Cavity + Teeth + Tongue */}
        <g clipPath={`url(#${mouthClipId})`}>
          <rect
            x={-wL * 1.3}
            y={-openH * 1.3}
            width={(wL + wR) * 1.3}
            height={openH * 2.6}
            fill={cavityBase}
          />
          {/* Upper oral roof shadow for 3D anime depth */}
          <ellipse
            cx={(wR - wL) * 0.12}
            cy={-openH * 0.48}
            rx={(wL + wR) * 0.54}
            ry={openH * 0.42}
            fill={cavityRoof}
          />

          {/* Subtle clean upper teeth sliver */}
          {showUpperTeeth && (
            <path
              d={`M ${-wL * 0.90} ${-openH * 0.72} L ${wR * 0.90} ${-openH * 0.72} L ${wR * 0.76} ${-openH * (isDeadpan ? 0.16 : 0.08)} Q ${(wR - wL) * 0.12} ${openH * (isDeadpan ? -0.06 : 0.02)} ${-wL * 0.76} ${-openH * (isDeadpan ? 0.16 : 0.08)} Z`}
              fill={teethFill}
            />
          )}

          {/* Warm muted tongue crescent (only visible when mouth opens past slight_mm) */}
          {mouthShape !== 'slight_mm' && (
            <ellipse
              cx={(wR - wL) * 0.12}
              cy={bottomY * 0.76}
              rx={(wL + wR) * 0.34}
              ry={openH * 0.44}
              fill={tongueFill}
            />
          )}

          {/* Lower teeth accent on dramatic shock wide_ah */}
          {showLowerTeeth && (
            <path
              d={`M ${-wL * 0.72} ${bottomY * 0.72} Q ${(wR - wL) * 0.12} ${bottomY * 0.62} ${wR * 0.72} ${bottomY * 0.72} L ${wR * 0.84} ${bottomY * 1.15} L ${-wL * 0.84} ${bottomY * 1.15} Z`}
              fill={teethFill}
            />
          )}
        </g>

        {/* Crisp Hand-Drawn Style Upper Lip Ink Line (slightly bolder, tapered ends) */}
        <path
          d={upperLipPath}
          fill="none"
          stroke={INK}
          strokeWidth={upperStrokeW}
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {/* Delicate Anime Lower Lip Outline (finer weight, matches studio cel linework!) */}
        <path
          d={lowerLipPath}
          fill="none"
          stroke={INK}
          strokeWidth={lowerStrokeW}
          strokeLinecap="round"
          strokeLinejoin="round"
          opacity={0.9}
        />

        {/* Subtle Anime Under-Lip Chin Shadow Dash */}
        <path
          d={`M ${-wL * 0.34} ${bottomY + Math.max(3.5, openH * 0.28)} Q ${(wR - wL) * 0.12} ${bottomY + Math.max(5.0, openH * 0.38)} ${wR * 0.34} ${bottomY + Math.max(3.5, openH * 0.28)}`}
          fill="none"
          stroke={colors.mouthShadow}
          strokeWidth={lowerStrokeW * 0.82}
          strokeLinecap="round"
          opacity={0.76}
        />
      </g>
    );
  };

  return (
    <>
      {/* Pre-baked Laplace-inpainted mouth-clean skin patch (kept always mounted -> 0ms opacity toggle, zero delayRender churn!) */}
      {mouthCleanUrl && (
        <Img
          src={mouthCleanUrl}
          style={{
            position: 'absolute',
            inset: 0,
            width: '100%',
            height: '100%',
            objectFit: 'fill',
            opacity: shouldDrawMouth ? 1 : 0,
            pointerEvents: 'none',
          }}
        />
      )}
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
    </>
  );
};

/**
 * v8 Studio-Grade Head-Anchored & Stage-Anchored Anime Storytelling FX:
 * Refined Kira-Kira sparkles, subtle animated glasses specular sweep, tapered lightning bolts,
 * and translucent rising spirit wisps (never tacky clipart covering faces/eyes!).
 */
function renderAnchoredAnimeFx(
  fx: DramaAnimeFx,
  actFrame: number,
  eyeLineY: number,
  mouthLineY: number,
  shouldMirror: boolean,
  v7Rig: V7SpriteRigEntry | null,
  uid: string
): React.ReactNode {
  if (fx === 'none') return null;

  const mapX = (normX: number) => (shouldMirror ? 1 - normX : normX) * 440;
  const eyeY = v7Rig
    ? Math.round(((v7Rig.leftEye.cy + v7Rig.rightEye.cy) * 0.5) * 680)
    : Math.round(eyeLineY * 680);
  const mouthY = v7Rig ? Math.round(v7Rig.mouth.cy * 680) : Math.round(mouthLineY * 680);
  const mouthX = v7Rig ? mapX(v7Rig.mouth.cx) : 242;

  if (fx === 'sweat_drop') {
    // Avoid double sweat drop if the painted anime sprite already has hand-painted sweat!
    if (v7Rig?.hasPaintedSweat) return null;
    const dropY = (actFrame * 1.1) % 20;
    const dropX = v7Rig
      ? mapX(Math.min(0.82, Math.max(v7Rig.leftEye.cx, v7Rig.rightEye.cx) + 0.095))
      : shouldMirror
        ? 112
        : 328;
    const op = interpolate(dropY, [0, 4, 15, 20], [0.25, 0.94, 0.9, 0.15]);
    return (
      <g transform={`translate(${dropX.toFixed(1)}, ${(Math.max(40, eyeY - 34) + dropY).toFixed(1)})`} opacity={op}>
        <path
          d="M 0 0 C 9 14 12 25 0 31 C -12 25 -9 14 0 0 Z"
          fill="#7DD3FC"
          stroke={INK}
          strokeWidth={2.4}
        />
        <ellipse cx={-2.8} cy={17} rx={2.2} ry={5.5} fill="#F0F9FF" opacity={0.95} />
      </g>
    );
  }

  if (fx === 'anger_vein') {
    const pulse = 0.94 + 0.14 * Math.sin(actFrame * 0.72);
    const vx = v7Rig
      ? mapX(v7Rig.facing === 'right' ? v7Rig.leftEye.cx - 0.09 : v7Rig.rightEye.cx + 0.09)
      : shouldMirror
        ? 148
        : 292;
    return (
      <g transform={`translate(${vx.toFixed(1)}, ${Math.max(36, eyeY - 38)}) scale(${pulse.toFixed(3)})`}>
        <path d="M -13 -4 Q -4 -4 -4 -13" fill="none" stroke="#991B1B" strokeWidth={7.5} strokeLinecap="round" />
        <path d="M 13 -4 Q 4 -4 4 -13" fill="none" stroke="#991B1B" strokeWidth={7.5} strokeLinecap="round" />
        <path d="M -13 4 Q -4 4 -4 13" fill="none" stroke="#991B1B" strokeWidth={7.5} strokeLinecap="round" />
        <path d="M 13 4 Q 4 4 4 13" fill="none" stroke="#991B1B" strokeWidth={7.5} strokeLinecap="round" />
        <path d="M -13 -4 Q -4 -4 -4 -13" fill="none" stroke="#EF4444" strokeWidth={4.2} strokeLinecap="round" />
        <path d="M 13 -4 Q 4 -4 4 -13" fill="none" stroke="#EF4444" strokeWidth={4.2} strokeLinecap="round" />
        <path d="M -13 4 Q -4 4 -4 13" fill="none" stroke="#EF4444" strokeWidth={4.2} strokeLinecap="round" />
        <path d="M 13 4 Q 4 4 4 13" fill="none" stroke="#EF4444" strokeWidth={4.2} strokeLinecap="round" />
      </g>
    );
  }

  if (fx === 'gloom_lines') {
    const sway = Math.sin(actFrame * 0.22) * 2.5;
    return (
      <g opacity={0.78}>
        {[114, 132, 308, 326].map((x, idx) => (
          <line
            key={x}
            x1={x}
            y1={Math.max(18, eyeY - 82) + (idx % 2) * 16}
            x2={x + sway}
            y2={eyeY + 26 + (idx % 2) * 20}
            stroke="#312E81"
            strokeWidth={4.5}
            strokeLinecap="round"
          />
        ))}
      </g>
    );
  }

  if (fx === 'sparkle_smug') {
    // Refined Kyoto Animation / Ufotable Kira-Kira needle glints (delicate, soft golden glow, outside face!)
    const drift = Math.sin(actFrame * 0.14) * 5;
    const glints = [
      { x: 64, y: Math.max(30, eyeY - 38) + drift, s: 0.62 + 0.38 * Math.pow(Math.abs(Math.sin(actFrame * 0.18)), 1.6), op: 0.85 },
      { x: 376, y: eyeY - 8 - drift * 0.7, s: 0.55 + 0.42 * Math.pow(Math.abs(Math.cos(actFrame * 0.18 + 0.6)), 1.6), op: 0.82 },
      { x: 344, y: Math.max(22, eyeY - 82) + drift * 0.5, s: 0.42 + 0.34 * Math.pow(Math.abs(Math.sin(actFrame * 0.22 + 1.2)), 1.6), op: 0.72 },
    ];
    return (
      <g>
        <defs>
          <radialGradient id={`kira-glow-${uid}`} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#FFFBEB" stopOpacity={0.95} />
            <stop offset="38%" stopColor="#FDE047" stopOpacity={0.48} />
            <stop offset="100%" stopColor="#F59E0B" stopOpacity={0} />
          </radialGradient>
        </defs>
        {glints.map((sp, i) => (
          <g key={i} transform={`translate(${sp.x.toFixed(1)}, ${sp.y.toFixed(1)}) scale(${sp.s.toFixed(2)})`} opacity={sp.op}>
            <circle cx={0} cy={0} r={18} fill={`url(#kira-glow-${uid})`} />
            {/* Ultra-slender tapered anime diamond flare */}
            <path
              d="M 0 -20 L 2.6 -2.6 L 20 0 L 2.6 2.6 L 0 20 L -2.6 2.6 L -20 0 L -2.6 -2.6 Z"
              fill="#FFFDF0"
              stroke="#FACC15"
              strokeWidth={0.9}
            />
          </g>
        ))}
        {/* Tiny delicate bokeh sparkle motes */}
        {[
          { x: 96, y: Math.max(24, eyeY - 76), r: 3.2 },
          { x: 368, y: eyeY + 34, r: 2.6 },
        ].map((dot, idx) => (
          <circle
            key={`mote-${idx}`}
            cx={dot.x}
            cy={dot.y - Math.sin(actFrame * 0.16 + idx * 2) * 4}
            r={dot.r}
            fill="#FEF9C3"
            opacity={0.35 + 0.45 * Math.abs(Math.sin(actFrame * 0.2 + idx * 1.4))}
          />
        ))}
      </g>
    );
  }

  if (fx === 'shock_bolts') {
    // Tapered filled anime shock lightning bolts with crisp ink outline & electric glow
    const jitterY = (actFrame % 4 < 2 ? -2.5 : 2.5);
    const leftX = v7Rig ? Math.max(38, mapX(Math.min(v7Rig.leftEye.cx, v7Rig.rightEye.cx)) - 86) : 76;
    const rightX = v7Rig ? Math.min(402, mapX(Math.max(v7Rig.leftEye.cx, v7Rig.rightEye.cx)) + 86) : 364;
    return (
      <g transform={`translate(0, ${jitterY})`}>
        <g transform={`translate(${leftX.toFixed(1)}, ${eyeY - 12})`}>
          <path
            d="M 16 14 L -12 -14 L 2 -20 L -24 -54 L -2 -28 L -14 -22 Z"
            fill="#FDE047"
            stroke={INK}
            strokeWidth={2.6}
            strokeLinejoin="round"
            style={{ filter: 'drop-shadow(0 0 6px rgba(250, 204, 21, 0.7))' }}
          />
        </g>
        <g transform={`translate(${rightX.toFixed(1)}, ${eyeY - 12}) scale(-1, 1)`}>
          <path
            d="M 16 14 L -12 -14 L 2 -20 L -24 -54 L -2 -28 L -14 -22 Z"
            fill="#FDE047"
            stroke={INK}
            strokeWidth={2.6}
            strokeLinejoin="round"
            style={{ filter: 'drop-shadow(0 0 6px rgba(250, 204, 21, 0.7))' }}
          />
        </g>
      </g>
    );
  }

  if (fx === 'glasses_glint') {
    // Sleek anime glasses rim glint: brief sharp pinpoint star strictly at the OUTER CORNER of the lens
    // (NEVER a blinding 72px star glued over the pupil!)
    const cycle = (actFrame % 44) / 44;
    const glintEnv = interpolate(cycle, [0, 0.14, 0.28, 0.48, 1], [0.18, 0.96, 0.82, 0.12, 0.18], {
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
    });
    const flareScale = 0.45 + glintEnv * 0.58;
    // Place neatly on outer upper corner of the glasses lens rim so his iris stays 100% readable!
    const glintX = v7Rig
      ? mapX(v7Rig.rightEye.cx + v7Rig.rightEye.w * 0.42)
      : shouldMirror
        ? 250
        : 190;
    const glintY = v7Rig
      ? Math.round((v7Rig.rightEye.cy - v7Rig.rightEye.h * 0.35) * 680)
      : eyeY - 6;

    return (
      <g transform={`translate(${glintX.toFixed(1)}, ${glintY}) scale(${flareScale.toFixed(2)})`} opacity={glintEnv}>
        <defs>
          <radialGradient id={`gg-bloom-${uid}`} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity={0.95} />
            <stop offset="45%" stopColor="#BAE6FD" stopOpacity={0.45} />
            <stop offset="100%" stopColor="#38BDF8" stopOpacity={0} />
          </radialGradient>
        </defs>
        <circle cx={0} cy={0} r={16} fill={`url(#gg-bloom-${uid})`} />
        <path
          d="M 0 -22 L 2.4 -2.4 L 22 0 L 2.4 2.4 L 0 22 L -2.4 2.4 L -22 0 L -2.4 -2.4 Z"
          fill="#FFFFFF"
        />
      </g>
    );
  }

  if (fx === 'soul_leaving') {
    // Ethereal translucent anime spirit wisp drifting UP & OUTWARD away from mouth (never blocking eyes!)
    const cycle = (actFrame * 2.4) % 126;
    const t = cycle / 126;
    const dirX = shouldMirror ? -1 : 1;
    const driftX = dirX * (28 + t * 76) + Math.sin(actFrame * 0.22) * 10;
    const driftY = -28 - t * 135;
    const op = interpolate(t, [0, 0.16, 0.72, 1], [0.0, 0.74, 0.62, 0.0]);
    const sc = interpolate(t, [0, 0.25, 1], [0.55, 0.92, 0.82]);

    return (
      <g
        transform={`translate(${(mouthX + driftX).toFixed(1)}, ${(mouthY + driftY).toFixed(1)}) scale(${sc.toFixed(2)})`}
        opacity={op}
      >
        <defs>
          <linearGradient id={`soul-grad-${uid}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#F0F9FF" stopOpacity={0.92} />
            <stop offset="65%" stopColor="#BAE6FD" stopOpacity={0.72} />
            <stop offset="100%" stopColor="#38BDF8" stopOpacity={0.08} />
          </linearGradient>
        </defs>
        <path
          d="M 0 -34 C 22 -34 28 -14 20 12 C 13 30 -3 44 -14 54 C -9 36 -22 20 -24 -2 C -26 -22 -16 -34 0 -34 Z"
          fill={`url(#soul-grad-${uid})`}
          stroke="#7DD3FC"
          strokeWidth={2.2}
          style={{ filter: 'drop-shadow(0 0 12px rgba(56, 189, 248, 0.65))' }}
        />
        <circle cx={-6.5} cy={-12} r={2.8} fill="#1E293B" opacity={0.78} />
        <circle cx={6.5} cy={-12} r={2.8} fill="#1E293B" opacity={0.78} />
        <ellipse cx={0} cy={-2} rx={3.4} ry={4.2} fill="#1E293B" opacity={0.72} />
      </g>
    );
  }

  return null;
}

/**
 * Engine v8 — Studio-Grade Articulated Live2D Painted Anime Rig + Unified Film Compositing
 * Key v8 breakthroughs:
 * - Unified Lighting Compositing: Laplace-inpainted mouthClean + 6-viseme mouth + blinking eyelids
 *   are composited INSIDE <LitSpriteLayer> BEFORE room ambient/key-light shading (ZERO glowing mouth!)
 * - Perspective-foreshortened, character/mood-aware 6-viseme anime mouth animation synced to Thai phonetics
 * - Sculpted Cinema OTS Back-Silhouette (replaces dark blurry front-facing sprite blob!)
 * - Crisp non-sticker optical compositing (eliminates fuzzy cartoon outer rim halo!)
 * - Refined head-tracked anime storytelling FX (Kira-Kira glints, corner glasses flare, translucent soul wisp)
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
  preferFullBody = false,
  sceneLights,
  sakugaLightEnabled = true,
  celShadowTint,
  actorStageX = 0.5,
  isSpeaker = true,
  prosodyTrack,
  voiceEnvelope,
  prosodyActing,
}) => {
  const rig = actor.spriteRig!;
  const isBackSilhouette = angle === 'back_silhouette';
  const wantsLeft = angle === 'three_quarter_left' || angle === 'side_left';
  const wantsRight = angle === 'three_quarter_right' || angle === 'side_right';

  const shouldMirror =
    (rig.naturalFacing === 'right' && wantsLeft) ||
    (rig.naturalFacing === 'left' && wantsRight);

  const spriteRel = resolveSpriteForExpression(actor, expression, preferFullBody);
  const isFullBodyRender =
    preferFullBody || rig.spriteCrop === 'full_body' || spriteRel === rig.fullBodySprite;
  const v7Rig = lookupV7Rig(spriteRel);
  const spriteUrl = staticFile(spriteRel.replace(/^\/+/, ''));
  const envLight = (setting && ENV_LIGHT_PROFILES[setting]) || DEFAULT_ENV_LIGHT;

  // Dedicated sculpted Cinema OTS Foreground Back-of-Head Silhouette (clean edge framing, zero blob!)
  if (isBackSilhouette) {
    const otsW = Math.round(380 * scale);
    const otsH = Math.round(620 * scale);
    return (
      <CinemaOtsBackSilhouette
        actor={actor}
        rimLightColor={rimLightColor}
        blurPx={blurPx}
        actFrame={actFrame}
        boxW={otsW}
        boxH={otsH}
        isRightSide={wantsLeft}
      />
    );
  }

  // ==================== 1. SAKUGA 12-PRINCIPLES BODY KINEMATICS (12FPS ON-TWOS) ====================
  const isWalking = action === 'walk_in' || action === 'walk_across';
  const breath = Math.sin(actFrame * 0.12);
  const prevBreath = Math.sin(Math.max(0, actFrame - 2) * 0.12);

  let bodyTx = 0;
  let bodyTy = breath * -2.0;
  let bodyRotDeg = breath * 0.38;
  let bodyScaleX = 1 - breath * 0.0035;
  let bodyScaleY = 1 + breath * 0.009;

  // Speech-Onset Shoulder/Chest Accent
  if (acting.speechOnset > 0.15) {
    bodyTy -= acting.speechOnset * 3.2;
    bodyScaleY += acting.speechOnset * 0.010;
    bodyScaleX -= acting.speechOnset * 0.005;
  }

  if (isWalking) {
    const stride = (actFrame * 0.12) % 1;
    const bounce = Math.pow(Math.sin(stride * Math.PI), 0.72);
    bodyTy += -14 * bounce;
    bodyRotDeg += Math.sin(actFrame * 0.38) * 1.9 + 1.2;
  } else if (action === 'sit_typing') {
    bodyTy += 22 + Math.sin(actFrame * 0.85) * 1.8;
    bodyRotDeg += Math.sin(actFrame * 0.42) * 0.7;
  } else if (action === 'lean_in') {
    const ant = interpolate(shotProgress, [0, 0.07, 0.14], [0, 1, 0], {
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
    });
    const lean = interpolate(shotProgress, [0.06, 0.34], [0, 1], {
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
      easing: Easing.out(Easing.back(1.25)),
    });
    bodyTy += ant * 7 - lean * 4;
    bodyScaleX *= 1 + lean * 0.055;
    bodyScaleY *= 1 - ant * 0.018 + lean * 0.055;
    bodyRotDeg += lean * 2.2;
  } else if (action === 'sigh_slump') {
    const slump = interpolate(shotProgress, [0, 0.55], [0, 1], {
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
      easing: Easing.inOut(Easing.quad),
    });
    bodyTy += slump * 22;
    bodyScaleY *= 1 - slump * 0.03;
    bodyRotDeg -= slump * 1.8;
  } else if (
    action === 'step_back' ||
    action === 'turn_shock' ||
    expression === 'shock_wide' ||
    expression === 'sweat_panic'
  ) {
    // Brief crisp 10-frame anime shock recoil ONLY at shot entry — NEVER endless jittering!
    const shockSnap = interpolate(actFrame, [0, 2, 5, 14], [0, -0.35, 0.85, 0.0], {
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
    });
    const tremorDecay = actFrame < 10 ? Math.max(0, 1 - actFrame / 10) : 0;
    bodyTx += (actFrame % 4 < 2 ? 1 : -1) * 1.8 * tremorDecay;
    bodyTy -= shockSnap * 8;
    bodyScaleY *= 1 + shockSnap * 0.026;
    bodyScaleX *= 1 - shockSnap * 0.015;
  } else if (action === 'slam_desk') {
    const slam = interpolate(actFrame, [0, 4, 8, 16], [0, -1.1, 1.15, 0.45], {
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
    });
    bodyTy += slam * 15;
    bodyRotDeg += slam * 4.0;
  }

  // ==================== 2. INDEPENDENT HEAD / HAIR / GESTURE-ARM LIVE2D KINEMATICS ====================
  const maxHeadRot = v7Rig ? v7Rig.maxHeadRotDeg : 5.0;
  const rawHeadRot =
    acting.headTiltDeg * 0.52 +
    acting.speechOnset * (acting.headTiltDeg >= 0 ? 2.8 : -2.4) +
    (prevBreath - breath) * 2.6;
  const headRotDeg = Math.max(-maxHeadRot, Math.min(maxHeadRot, rawHeadRot));
  const headNodY =
    acting.speechOnset * 3.0 +
    (acting.mouthShape === 'wide_ah'
      ? 1.8
      : acting.mouthShape === 'medium_eh' || acting.mouthShape === 'smile_ee'
        ? 0.9
        : 0);

  const ponytailRotDeg = -headRotDeg * 0.72 + Math.sin(actFrame * 0.17 - 0.6) * 2.2;
  const gestureArmRotDeg = -acting.speechOnset * 6.2 + Math.sin(actFrame * 0.22) * 1.3;
  const gestureArmTy = -acting.speechOnset * 4.5;

  // ==================== 3. EXACT CONTAINED STAGE BOX GEOMETRY (0.1px LANDMARK LOCK!) ====================
  const boxW = Math.round(460 * scale);
  const boxH = Math.round(690 * scale);
  const spriteAspect = v7Rig ? v7Rig.aspect : boxW / boxH;
  const boxAspect = boxW / boxH;
  const imgW = spriteAspect > boxAspect ? boxW : boxH * spriteAspect;
  const imgH = spriteAspect > boxAspect ? boxW / spriteAspect : boxH;
  const imgLeft = (boxW - imgW) / 2;
  const imgTop = boxH - imgH; // bottom-anchored!

  // Clean Optical Cinema Compositing (NO fuzzy sticker-cutout outer glow halo!)
  const rimShift = (shouldMirror ? -envLight.rimDirX : envLight.rimDirX) * Math.max(1.0, Math.min(1.8, rimLightIntensity * 1.6));
  const outerFilterChain = [
    blurPx > 0 ? `blur(${blurPx.toFixed(1)}px)` : '',
    dimFactor !== 1 ? `brightness(${dimFactor.toFixed(2)})` : '',
    'contrast(1.03) saturate(1.02)',
    // Subtle 1.5px razor directional edge catch + grounded soft depth shadow (zero bloated outer halo!)
    `drop-shadow(${rimShift.toFixed(1)}px -0.5px 1.2px ${envLight.rimTint})`,
    'drop-shadow(0px 14px 20px rgba(2, 6, 18, 0.42))',
  ]
    .filter(Boolean)
    .join(' ');

  const uid = `${actor.id}-${v7Rig?.name || 'flat'}`.replace(/[^a-zA-Z0-9_-]/g, '');

  const bodyUrl = v7Rig ? staticFile(v7Rig.parts.body.replace(/^\/+/, '')) : spriteUrl;
  const headUrl = v7Rig?.parts.head ? staticFile(v7Rig.parts.head.replace(/^\/+/, '')) : null;
  const ponytailUrl = v7Rig?.parts.ponytail ? staticFile(v7Rig.parts.ponytail.replace(/^\/+/, '')) : null;
  const gestureArmUrl = v7Rig?.parts.gestureArm ? staticFile(v7Rig.parts.gestureArm.replace(/^\/+/, '')) : null;

  const isHeadTrackedFx =
    animeFx === 'glasses_glint' || animeFx === 'sweat_drop' || animeFx === 'anger_vein';
  const fxPivotX = v7Rig ? ((shouldMirror ? 1 - v7Rig.neckPivot.x : v7Rig.neckPivot.x) * 100) : 50;
  const fxPivotY = v7Rig ? v7Rig.neckPivot.y * 100 : 38;
  const fxHeadRot = shouldMirror ? -headRotDeg : headRotDeg;

  const sakugaLightCfg =
    sakugaLightEnabled !== false && v7Rig?.parts.normalMap && setting
      ? {
          normalMapRelPath: v7Rig.parts.normalMap,
          aoMaskRelPath: v7Rig.parts.aoMask,
          setting,
          sceneLights,
          celShadowTint,
          rimLightIntensity,
          speechEnergy: acting.speechEnergy,
          flipX: shouldMirror,
          actorStageX,
          boxW: imgW,
          boxH: imgH,
        }
      : undefined;

  const useSkeletalMesh = Boolean(
    v7Rig?.parts.meshRig &&
      prosodyActing?.enabled !== false
  );

  const facialOverlay = v7Rig ? (
    <V8FacialAnimationLayer
      v7Rig={v7Rig}
      eyeOpenRatio={acting.eyeOpenRatio}
      mouthShape={acting.mouthShape}
      mouthOpenness={acting.mouthOpenness}
      speechEnergy={acting.speechEnergy}
      expression={expression}
      actFrame={actFrame}
      uid={uid}
    />
  ) : null;

  // When SakugaMeshActor drives smooth skeletal bone acting, NEVER double-stack outer CSS bounce/jitter!
  const outerTransform = useSkeletalMesh
    ? `translate3d(${(bodyTx * 0.35).toFixed(1)}px, 0px, 0) scale(${acting.recoilScale.toFixed(4)})`
    : `translate3d(${bodyTx.toFixed(1)}px, ${bodyTy.toFixed(1)}px, 0) scale(${(bodyScaleX * acting.recoilScale).toFixed(4)}, ${(bodyScaleY * acting.recoilScale).toFixed(4)}) rotate(${bodyRotDeg.toFixed(2)}deg)`;

  return (
    <div
      style={{
        width: boxW,
        height: boxH,
        position: 'relative',
        transformOrigin: '50% 94%',
        transform: outerTransform,
      }}
    >
      {/* v11.0 Grounded Contact Floor Shadow for Full-Body Painted Actors */}
      {isFullBodyRender && (
        <div
          style={{
            position: 'absolute',
            left: '50%',
            bottom: -6,
            width: Math.round(imgW * 0.64),
            height: Math.max(14, Math.round(24 * scale)),
            transform: 'translateX(-50%)',
            borderRadius: '50%',
            background: 'radial-gradient(ellipse at 50% 50%, rgba(2, 6, 18, 0.56) 0%, rgba(2, 6, 18, 0) 72%)',
            pointerEvents: 'none',
          }}
        />
      )}

      {/* Calibrated 1:1 Sprite Coordinate Stage Box */}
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
        {useSkeletalMesh && v7Rig?.parts.meshRig ? (
          <SakugaMeshActor
            spriteUrl={spriteUrl}
            meshRigRelPath={v7Rig.parts.meshRig}
            normalMapRelPath={v7Rig.parts.normalMap}
            aoMaskRelPath={v7Rig.parts.aoMask}
            setting={setting}
            sceneLights={sceneLights}
            sakugaLightEnabled={sakugaLightEnabled}
            celShadowTint={celShadowTint}
            rimLightIntensity={rimLightIntensity}
            actFrame={actFrame}
            isSpeaker={isSpeaker}
            facing={v7Rig.facing}
            flipX={shouldMirror}
            actorStageX={actorStageX}
            action={action}
            expression={expression}
            prosodyTrack={prosodyTrack}
            voiceEnvelope={voiceEnvelope}
            speechEnergy={acting.speechEnergy}
            prosodyActing={prosodyActing}
            boxW={imgW}
            boxH={imgH}
            facialOverlay={facialOverlay}
          />
        ) : (
          <>
            {/* LAYER 1 (BACK): Secondary-Physics Ponytail */}
            {ponytailUrl && v7Rig?.ponytailPivot && (
              <div
                style={{
                  position: 'absolute',
                  inset: 0,
                  transformOrigin: `${(v7Rig.ponytailPivot.x * 100).toFixed(2)}% ${(v7Rig.ponytailPivot.y * 100).toFixed(2)}%`,
                  transform: `rotate(${ponytailRotDeg.toFixed(2)}deg)`,
                }}
              >
                <LitSpriteLayer url={ponytailUrl} envLight={envLight} isBackSilhouette={false} sakugaLight={sakugaLightCfg} />
              </div>
            )}

            {/* LAYER 2 (TORSO): Articulated Body + Neck Stump (hosts facial layer INSIDE lighting for singlePiece sprites!) */}
            <div style={{ position: 'absolute', inset: 0 }}>
              <LitSpriteLayer url={bodyUrl} envLight={envLight} isBackSilhouette={false} sakugaLight={sakugaLightCfg}>
                {!headUrl && facialOverlay}
              </LitSpriteLayer>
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
                <LitSpriteLayer url={gestureArmUrl} envLight={envLight} isBackSilhouette={false} sakugaLight={sakugaLightCfg} />
              </div>
            )}

            {/* LAYER 4 (INDEPENDENT HEAD + UNIFIED-LIGHTING BLINKING EYES & 6-VISEME TALKING MOUTH!) */}
            {headUrl && v7Rig && (
              <div
                style={{
                  position: 'absolute',
                  inset: 0,
                  transformOrigin: `${(v7Rig.neckPivot.x * 100).toFixed(2)}% ${(v7Rig.neckPivot.y * 100).toFixed(2)}%`,
                  transform: `translate3d(0, ${headNodY.toFixed(1)}px, 0) rotate(${headRotDeg.toFixed(2)}deg)`,
                }}
              >
                <LitSpriteLayer url={headUrl} envLight={envLight} isBackSilhouette={false} sakugaLight={sakugaLightCfg}>
                  {facialOverlay}
                </LitSpriteLayer>
              </div>
            )}
          </>
        )}
      </div>

      {/* Anchored 2D Anime Storytelling FX Overlay (Head-tracked for face FX so it never drifts!) */}
      {animeFx !== 'none' && (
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
            transformOrigin: isHeadTrackedFx ? `${fxPivotX.toFixed(2)}% ${fxPivotY.toFixed(2)}%` : undefined,
            transform:
              isHeadTrackedFx && headUrl
                ? `translate3d(0, ${headNodY.toFixed(1)}px, 0) rotate(${fxHeadRot.toFixed(2)}deg)`
                : undefined,
          }}
        >
          {renderAnchoredAnimeFx(
            animeFx,
            actFrame,
            rig.eyeLineY ?? 0.27,
            rig.mouthLineY ?? 0.36,
            shouldMirror,
            v7Rig,
            uid
          )}
        </svg>
      )}
    </div>
  );
};
