import React from 'react';
import { RemotionRiveCanvas } from '@remotion/rive';
import { Easing, interpolate, staticFile } from 'remotion';
import type {
  CinemaActor,
  CinemaSetting,
  DramaActorAction,
  DramaActorAngle,
  DramaActorExpression,
  DramaAnimeFx,
  DramaHeldProp,
  ProsodyActingSpec,
  SceneLightSource,
  ShotProsodyTrack,
} from '../../shared/cinema-schema';
import type { MouthViseme, ProceduralActingState } from '../cinema/useProceduralActing';
import { PaintedAnimeActor } from './PaintedAnimeActor';

export interface DramaActor2DProps {
  actor: CinemaActor;
  acting: ProceduralActingState;
  angle: DramaActorAngle;
  action: DramaActorAction;
  expression: DramaActorExpression;
  heldProp: DramaHeldProp;
  animeFx: DramaAnimeFx;
  rimLightColor: string;
  rimLightIntensity: number;
  /** Ambient environment lighting color for seamless compositing into painted anime backgrounds */
  ambientTint?: string;
  /** Active scene setting for v7 Alpha-Masked Environmental Lighting integration */
  setting?: CinemaSetting;
  /** Quantized frame (12fps on-twos when animateOnTwos=true) for authentic anime cadence */
  actFrame: number;
  shotProgress: number;
  scale?: number;
  blurPx?: number;
  dimFactor?: number;
  /** v11.0 Render head-to-toe full-body painted sprite grounded on floor plane when available */
  preferFullBody?: boolean;
  /** v13.0 SakugaLight™ real-time normal-map anime cel relighting */
  sceneLights?: SceneLightSource[];
  sakugaLightEnabled?: boolean;
  celShadowTint?: string;
  actorStageX?: number;
  /** v14.0 SakugaMotion™ audio-driven procedural skeletal acting */
  isSpeaker?: boolean;
  prosodyTrack?: ShotProsodyTrack;
  voiceEnvelope?: number[];
  prosodyActing?: ProsodyActingSpec;
}

const INK = '#0B1020';

function renderAnimeHand(
  pose: 'relaxed' | 'grip_phone' | 'grip_cup' | 'grip_doc' | 'point',
  skinTone: string,
  shadowSkin: string
): React.ReactNode {
  if (pose === 'point') {
    return (
      <g>
        {/* Palm + extended pointing index finger + curled fingers */}
        <path
          d="M -11 -6 L 4 -10 L 28 -12 C 33 -12 33 -4 27 -4 L 8 -2 L 12 4 C 14 9 8 13 2 11 L -10 10 C -15 8 -16 -2 -11 -6 Z"
          fill={skinTone}
          stroke={INK}
          strokeWidth={2.6}
          strokeLinejoin="round"
        />
        <path d="M 4 2 L 10 2 M 3 7 L 9 7" stroke={INK} strokeWidth={1.8} strokeLinecap="round" opacity={0.65} />
      </g>
    );
  }

  if (pose === 'grip_phone' || pose === 'grip_cup' || pose === 'grip_doc') {
    return (
      <g>
        {/* Wrapped stylized fingers + thumb holding prop firmly */}
        <path
          d="M -12 -10 C -6 -16 8 -14 13 -6 C 16 2 14 14 4 16 C -6 17 -14 12 -15 2 C -16 -4 -14 -8 -12 -10 Z"
          fill={skinTone}
          stroke={INK}
          strokeWidth={2.5}
        />
        {/* Knuckle cel crease */}
        <path d="M -8 -1 Q 0 1 9 -1 M -8 5 Q 0 7 8 5" fill="none" stroke={shadowSkin} strokeWidth={2.2} strokeLinecap="round" />
        {/* Thumb wrapping on side */}
        <path
          d="M -14 -4 C -18 -12 -10 -18 -4 -12 C -2 -8 -4 -2 -10 0 Z"
          fill={skinTone}
          stroke={INK}
          strokeWidth={2.3}
        />
      </g>
    );
  }

  // Relaxed sculpted anime hand with subtle thumb + finger contour
  return (
    <g>
      <path
        d="M -10 -12 C -4 -15 8 -14 11 -8 L 13 6 C 13 13 7 18 1 18 C -5 18 -11 13 -12 5 L -14 -2 C -15 -7 -13 -10 -10 -12 Z"
        fill={skinTone}
        stroke={INK}
        strokeWidth={2.5}
        strokeLinejoin="round"
      />
      <path d="M -3 6 L -3 16 M 3 6 L 3 16" stroke={shadowSkin} strokeWidth={1.7} strokeLinecap="round" opacity={0.75} />
    </g>
  );
}

function renderHeldProp(prop: DramaHeldProp, actFrame: number, accent: string): React.ReactNode {
  if (prop === 'none') return null;

  if (prop === 'smartphone') {
    const glow = 0.8 + 0.2 * Math.sin(actFrame * 0.35);
    return (
      <g transform="translate(2, -20) rotate(-7)">
        {/* Subtle volumetric phone screen light cast */}
        <circle cx={0} cy={-4} r={52} fill="#38BDF8" opacity={0.18 * glow} />
        <rect x={-16} y={-30} width={32} height={56} rx={6} fill="#0F172A" stroke={INK} strokeWidth={2.8} />
        <rect x={-12} y={-24} width={24} height={44} rx={3} fill="#7DD3FC" opacity={glow} />
        <rect x={-8} y={-15} width={16} height={6} rx={2} fill="#FFFFFF" opacity={0.9} />
        <rect x={-8} y={-5} width={11} height={5} rx={2} fill="#E0F2FE" opacity={0.78} />
        <rect x={-2} y={6} width={10} height={6} rx={2} fill="#22C55E" opacity={0.85} />
      </g>
    );
  }

  if (prop === 'coffee_cup') {
    return (
      <g transform="translate(2, -18)">
        <path d="M -15 -18 L 15 -18 L 11 21 L -11 21 Z" fill="#F8FAFC" stroke={INK} strokeWidth={2.8} />
        <path d="M -15 -18 L -5 -18 L -7 21 L -11 21 Z" fill="#CBD5E1" opacity={0.55} />
        <rect x={-17} y={-24} width={34} height={7} rx={3} fill="#334155" stroke={INK} strokeWidth={2.4} />
        <rect x={-13} y={-4} width={26} height={14} rx={2} fill="#B45309" opacity={0.92} />
        <path
          d={`M -4 -30 Q ${-10 + Math.sin(actFrame * 0.2) * 5} -48 1 -64`}
          fill="none"
          stroke="#F8FAFC"
          strokeWidth={2.6}
          strokeLinecap="round"
          opacity={0.55}
        />
        <path
          d={`M 6 -28 Q ${12 + Math.cos(actFrame * 0.18) * 4} -44 4 -58`}
          fill="none"
          stroke="#F8FAFC"
          strokeWidth={2}
          strokeLinecap="round"
          opacity={0.42}
        />
      </g>
    );
  }

  if (prop === 'document') {
    return (
      <g transform="translate(-4, -8) rotate(-12)">
        <rect x={-24} y={-32} width={48} height={60} rx={3} fill="#F8FAFC" stroke={INK} strokeWidth={2.8} />
        <rect x={-24} y={-32} width={12} height={60} rx={2} fill="#E2E8F0" opacity={0.65} />
        <line x1={-14} y1={-18} x2={16} y2={-18} stroke="#64748B" strokeWidth={3} />
        <line x1={-14} y1={-7} x2={13} y2={-7} stroke="#94A3B8" strokeWidth={2.6} />
        <line x1={-14} y1={4} x2={11} y2={4} stroke="#EF4444" strokeWidth={3.2} />
      </g>
    );
  }

  if (prop === 'cash_envelope') {
    return (
      <g transform="translate(0, -6) rotate(-8)">
        <rect x={-26} y={-16} width={52} height={34} rx={4} fill="#FEF3C7" stroke={INK} strokeWidth={2.8} />
        <path d="M -26 -16 L 0 4 L 26 -16" fill="none" stroke="#B45309" strokeWidth={2.5} />
        <circle cx={0} cy={4} r={5} fill="#EF4444" />
      </g>
    );
  }

  if (prop === 'laptop') {
    return (
      <g transform="translate(0, -4)">
        <rect x={-34} y={-22} width={68} height={42} rx={4} fill="#334155" stroke={INK} strokeWidth={2.8} />
        <circle cx={0} cy={-1} r={5} fill={accent} opacity={0.9} />
      </g>
    );
  }

  if (prop === 'umbrella') {
    return (
      <g transform="translate(8, -20) rotate(10)">
        <line x1={0} y1={-144} x2={0} y2={48} stroke="#CBD5E1" strokeWidth={4.5} />
        <path d="M -112 -130 Q 0 -216 112 -130 Q 56 -148 0 -134 Q -56 -148 -112 -130 Z" fill="#1E293B" stroke={INK} strokeWidth={3.6} />
        <path d="M 0 48 Q 0 64 -14 64" fill="none" stroke="#94A3B8" strokeWidth={4.5} strokeLinecap="round" />
      </g>
    );
  }

  if (prop === 'car_keys') {
    return (
      <g transform="translate(0, 6)">
        <circle cx={0} cy={0} r={8} fill="none" stroke="#E2E8F0" strokeWidth={3} />
        <rect x={-7} y={8} width={14} height={24} rx={4} fill="#1E293B" stroke={INK} strokeWidth={2.5} />
      </g>
    );
  }

  return null;
}

function renderAnimeFxOverlay(fx: DramaAnimeFx, actFrame: number): React.ReactNode {
  if (fx === 'none') return null;

  if (fx === 'sweat_drop') {
    const dropY = (actFrame * 1.4) % 24;
    return (
      <g transform={`translate(274, ${102 + dropY})`}>
        <path
          d="M 0 0 C 11 16 14 29 0 35 C -14 29 -11 16 0 0 Z"
          fill="#38BDF8"
          stroke={INK}
          strokeWidth={2.6}
        />
        <ellipse cx={-3} cy={19} rx={2.8} ry={6.5} fill="#E0F2FE" opacity={0.94} />
      </g>
    );
  }

  if (fx === 'anger_vein') {
    const pulse = 1 + 0.14 * Math.sin(actFrame * 0.75);
    return (
      <g transform={`translate(264, 98) scale(${pulse.toFixed(3)})`}>
        <path d="M -14 -4 Q -4 -4 -4 -14" fill="none" stroke="#EF4444" strokeWidth={5} strokeLinecap="round" />
        <path d="M 14 -4 Q 4 -4 4 -14" fill="none" stroke="#EF4444" strokeWidth={5} strokeLinecap="round" />
        <path d="M -14 4 Q -4 4 -4 14" fill="none" stroke="#EF4444" strokeWidth={5} strokeLinecap="round" />
        <path d="M 14 4 Q 4 4 4 14" fill="none" stroke="#EF4444" strokeWidth={5} strokeLinecap="round" />
      </g>
    );
  }

  if (fx === 'gloom_lines') {
    const sway = Math.sin(actFrame * 0.25) * 3;
    return (
      <g opacity={0.86}>
        {[124, 142, 278, 296].map((x, idx) => (
          <line
            key={x}
            x1={x}
            y1={46 + (idx % 2) * 18}
            x2={x + sway}
            y2={156 + (idx % 2) * 24}
            stroke="#312E81"
            strokeWidth={4.5}
            strokeLinecap="round"
          />
        ))}
      </g>
    );
  }

  if (fx === 'sparkle_smug') {
    const s1 = 0.72 + 0.34 * Math.abs(Math.sin(actFrame * 0.25));
    const s2 = 0.72 + 0.34 * Math.abs(Math.cos(actFrame * 0.25));
    return (
      <g>
        {[
          { x: 102, y: 104, s: s1 },
          { x: 318, y: 124, s: s2 },
          { x: 296, y: 58, s: s1 * 0.75 },
        ].map((sp, i) => (
          <g key={i} transform={`translate(${sp.x}, ${sp.y}) scale(${sp.s.toFixed(2)})`}>
            <path
              d="M 0 -22 L 5 -5 L 22 0 L 5 5 L 0 22 L -5 5 L -22 0 L -5 -5 Z"
              fill="#FDE047"
              stroke="#CA8A04"
              strokeWidth={1.6}
            />
          </g>
        ))}
      </g>
    );
  }

  if (fx === 'shock_bolts') {
    const jitter = (actFrame % 4) * 3 - 4;
    return (
      <g transform={`translate(0, ${jitter})`}>
        <polyline
          points="114,122 90,96 106,88 78,60"
          fill="none"
          stroke="#FDE047"
          strokeWidth={5.2}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <polyline
          points="306,122 330,96 314,88 342,60"
          fill="none"
          stroke="#FDE047"
          strokeWidth={5.2}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </g>
    );
  }

  if (fx === 'soul_leaving') {
    const floatY = -16 - ((actFrame * 2.5) % 94);
    const wobbleX = Math.sin(actFrame * 0.22) * 14;
    const op = interpolate((actFrame * 2.5) % 94, [0, 18, 72, 94], [0.22, 0.92, 0.82, 0.05]);
    return (
      <g transform={`translate(${224 + wobbleX}, ${202 + floatY})`} opacity={op}>
        <path
          d="M 0 -34 C 24 -34 32 -12 22 14 C 14 34 -4 48 -14 58 C -10 38 -24 22 -26 0 C -28 -22 -18 -34 0 -34 Z"
          fill="#E0F2FE"
          stroke="#38BDF8"
          strokeWidth={3}
        />
        <circle cx={-7} cy={-12} r={3.5} fill="#0F172A" />
        <circle cx={7} cy={-12} r={3.5} fill="#0F172A" />
        <ellipse cx={0} cy={0} rx={4} ry={5} fill="#0F172A" />
      </g>
    );
  }

  return null;
}

function renderDramaMouth(
  viseme: MouthViseme,
  expression: DramaActorExpression,
  mouthX: number,
  mouthY: number,
  isAi: boolean
): React.ReactNode {
  if (viseme === 'wide_ah') {
    return (
      <g transform={`translate(${mouthX}, ${mouthY})`}>
        <path d="M -14 -3 Q 0 -6 14 -3 Q 16 12 0 15 Q -16 12 -14 -3 Z" fill="#3B0D18" stroke={INK} strokeWidth={2.5} />
        <path d="M -11 -2.5 Q 0 -4 11 -2.5 L 9 2.5 Q 0 1 -9 2.5 Z" fill="#F8FAFC" />
        <path d="M -7 8 Q 0 4 7 8 Q 0 12 -7 8 Z" fill="#FB7185" />
      </g>
    );
  }
  if (viseme === 'medium_eh' || viseme === 'smile_ee') {
    return (
      <g transform={`translate(${mouthX}, ${mouthY})`}>
        <path d="M -13 -1 Q 0 -3.5 13 -1 Q 12 7 0 8 Q -12 7 -13 -1 Z" fill="#3B0D18" stroke={INK} strokeWidth={2.5} />
        <path d="M -9 -1 Q 0 -2 9 -1 L 8 2 Q 0 1 -8 2 Z" fill="#F8FAFC" />
      </g>
    );
  }
  if (viseme === 'slight_mm') {
    return (
      <g transform={`translate(${mouthX}, ${mouthY + 1})`}>
        <path d="M -9 0 Q 0 -1.5 9 0 Q 7 3.5 0 4 Q -7 3.5 -9 0 Z" fill="#3B0D18" stroke={INK} strokeWidth={2.2} />
      </g>
    );
  }
  if (viseme === 'narrow_oo') {
    return (
      <g transform={`translate(${mouthX}, ${mouthY + 1})`}>
        <ellipse cx={0} cy={2} rx={6.5} ry={5} fill="#3B0D18" stroke={INK} strokeWidth={2.5} />
      </g>
    );
  }

  switch (expression) {
    case 'forced_smile':
      return (
        <g transform={`translate(${mouthX}, ${mouthY})`}>
          <path d="M -14 -2 Q 0 9 14 -2 Q 12 8 0 8.5 Q -12 8 -14 -2 Z" fill="#FFFFFF" stroke={INK} strokeWidth={2.3} />
          <line x1={-10} y1={2.5} x2={10} y2={2.5} stroke={INK} strokeWidth={1.3} opacity={0.65} />
        </g>
      );
    case 'smug':
    case 'scheming_glasses':
      return (
        <g transform={`translate(${mouthX}, ${mouthY})`}>
          <path d="M -11 2 Q 4 4.5 15 -4.5" fill="none" stroke={INK} strokeWidth={2.8} strokeLinecap="round" />
        </g>
      );
    case 'deadpan':
    case 'exhausted':
      return (
        <g transform={`translate(${mouthX}, ${mouthY + 2})`}>
          <line x1={-10} y1={0} x2={10} y2={1} stroke={INK} strokeWidth={2.6} strokeLinecap="round" />
        </g>
      );
    case 'sweat_panic':
      return (
        <g transform={`translate(${mouthX}, ${mouthY + 1})`}>
          <path d="M -13 3 Q -6 -3.5 0 3 Q 6 -3.5 13 3" fill="none" stroke={INK} strokeWidth={2.7} strokeLinecap="round" />
        </g>
      );
    case 'shock_wide':
      return (
        <g transform={`translate(${mouthX}, ${mouthY + 3})`}>
          <ellipse cx={0} cy={2} rx={9} ry={11} fill="#3B0D18" stroke={INK} strokeWidth={2.8} />
          <ellipse cx={0} cy={7.5} rx={5} ry={3} fill="#FB7185" />
        </g>
      );
    case 'angry_vein':
      return (
        <g transform={`translate(${mouthX}, ${mouthY + 2})`}>
          <path d="M -13 4 Q 0 -5 13 4 L 11 9 Q 0 2.5 -11 9 Z" fill="#F8FAFC" stroke={INK} strokeWidth={2.5} />
        </g>
      );
    case 'heartbreak':
      return (
        <g transform={`translate(${mouthX}, ${mouthY + 3})`}>
          <path d="M -10 4 Q 0 -3 10 4" fill="none" stroke={INK} strokeWidth={2.6} strokeLinecap="round" />
        </g>
      );
    default:
      return (
        <g transform={`translate(${mouthX}, ${mouthY + 1})`}>
          <path
            d="M -10 1 Q 0 3.5 11 -1"
            fill="none"
            stroke={isAi ? '#38BDF8' : INK}
            strokeWidth={2.6}
            strokeLinecap="round"
          />
          {/* Subtle anime lower-lip cel shadow */}
          <path d="M -4 5.5 Q 0 7 4 5.5" fill="none" stroke="#9A5B47" strokeWidth={1.6} opacity={0.45} strokeLinecap="round" />
        </g>
      );
  }
}

/**
 * Engine v5 — Studio Anime / Korean Webtoon 2D Cel-Animated Actor Rig
 * Major v5 upgrades:
 * - Refined heroic webtoon proportions (sculpted V-jaw head, structured broad shoulders, tapered waist)
 * - Multi-layered anime eyes (winged lashes, eyelid crease, vertical-gradient glowing iris, dual catchlights, upper sclera shadow)
 * - Multi-layer anime hair (back volume + forehead cast shadow + sideburn framing locks + layered bangs + specular highlight ribbon)
 * - Real 2-segment sleeves with cuffs & sculpted anime hands with fingers (NO circular ball hands!)
 * - Automatic scene ambient tint integration for seamless compositing over Makoto Shinkai painted backgrounds!
 */
export const DramaActor2D: React.FC<DramaActor2DProps> = ({
  actor,
  acting,
  angle,
  action,
  expression,
  heldProp,
  animeFx,
  rimLightColor,
  rimLightIntensity,
  ambientTint,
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
  const isLeftFacing = angle === 'three_quarter_left' || angle === 'side_left';
  const isThreeQuarter =
    angle === 'three_quarter_left' ||
    angle === 'three_quarter_right' ||
    angle === 'side_left' ||
    angle === 'side_right';
  const isBackSilhouette = angle === 'back_silhouette';

  // Engine v6: Seamless Live2D-Style Painted Anime Sprite Rig override when `actor.spriteRig` is configured!
  if (actor.spriteRig && actor.spriteRig.defaultSprite) {
    return (
      <PaintedAnimeActor
        actor={actor}
        acting={acting}
        angle={angle}
        action={action}
        expression={expression}
        animeFx={animeFx}
        rimLightColor={rimLightColor}
        rimLightIntensity={rimLightIntensity}
        setting={setting}
        actFrame={actFrame}
        shotProgress={shotProgress}
        scale={scale}
        blurPx={blurPx}
        dimFactor={dimFactor}
        preferFullBody={preferFullBody}
        sceneLights={sceneLights}
        sakugaLightEnabled={sakugaLightEnabled}
        celShadowTint={celShadowTint}
        actorStageX={actorStageX}
        isSpeaker={isSpeaker}
        prosodyTrack={prosodyTrack}
        voiceEnvelope={voiceEnvelope}
        prosodyActing={prosodyActing}
      />
    );
  }

  if (actor.riveSrc && actor.riveSrc.trim()) {
    const riveUrl = actor.riveSrc.startsWith('http')
      ? actor.riveSrc
      : staticFile(actor.riveSrc.replace(/^\/+/, ''));
    return (
      <div
        style={{
          width: Math.round(420 * scale),
          height: Math.round(700 * scale),
          transform: `${isLeftFacing ? 'scaleX(-1)' : ''}`,
          filter: `${blurPx > 0 ? `blur(${blurPx}px)` : ''} brightness(${dimFactor})`,
        }}
      >
        <RemotionRiveCanvas
          src={riveUrl}
          artboard={actor.riveArtboard}
          animation={
            actor.riveAnimationMap?.[acting.mouthShape] ||
            actor.riveAnimationMap?.[action] ||
            actor.riveAnimationMap?.default
          }
          fit="contain"
          alignment="center"
          style={{ width: '100%', height: '100%' }}
        />
      </div>
    );
  }

  const isAi = actor.archetype === 'rogue_ai' || actor.role === 'ai_entity';
  const isBoss = actor.archetype === 'boss_exec' || actor.archetype === 'tech_founder';
  const isOffice = actor.archetype === 'office_worker';
  const isCafeGirl = actor.archetype === 'cafe_girl';
  const isDetective = actor.archetype === 'detective';
  const isStreet = actor.archetype === 'street_youth';

  // ==================== KINEMATIC ACTION & 2-SEGMENT ARM CHOREOGRAPHY ====================
  const isWalking = action === 'walk_in' || action === 'walk_across';
  const walkPhase = actFrame * 0.42;
  const walkBob = isWalking ? Math.abs(Math.sin(walkPhase)) * -10 : 0;
  const leftLegRot = isWalking ? Math.sin(walkPhase) * 18 : 0;
  const rightLegRot = isWalking ? -Math.sin(walkPhase) * 18 : 0;

  let torsoTilt = 0;
  let torsoDrop = acting.bodyOffsetY + walkBob;
  let headExtraTilt = 0;

  const shoulderL = isCafeGirl ? { x: 138, y: 304 } : { x: 126, y: 302 };
  const shoulderR = isCafeGirl ? { x: 282, y: 304 } : { x: 294, y: 302 };

  let rElbow = { x: shoulderR.x + 18, y: 394 };
  let rHand = { x: shoulderR.x + 12, y: 472 };
  let lElbow = { x: shoulderL.x - 18, y: 394 };
  let lHand = { x: shoulderL.x - 12, y: 472 };
  let rHandPose: 'relaxed' | 'grip_phone' | 'grip_cup' | 'grip_doc' | 'point' = 'relaxed';

  if (heldProp === 'smartphone') rHandPose = 'grip_phone';
  else if (heldProp === 'coffee_cup') rHandPose = 'grip_cup';
  else if (heldProp === 'document') rHandPose = 'grip_doc';

  if (isWalking) {
    torsoTilt = 3.5;
    const sw = Math.sin(walkPhase) * 26;
    rElbow = { x: shoulderR.x + 14 + sw * 0.4, y: 394 };
    rHand = { x: shoulderR.x + 8 + sw, y: 466 - Math.abs(sw) * 0.25 };
    lElbow = { x: shoulderL.x - 14 - sw * 0.4, y: 394 };
    lHand = { x: shoulderL.x - 8 - sw, y: 466 - Math.abs(sw) * 0.25 };
    if (heldProp === 'coffee_cup' || heldProp === 'smartphone' || heldProp === 'document') {
      rElbow = { x: shoulderR.x + 18, y: 388 };
      rHand = { x: shoulderR.x - 16, y: 412 + Math.sin(walkPhase) * 5 };
    }
  } else if (action === 'sit_typing') {
    torsoTilt = 4.5;
    torsoDrop += 16;
    const tapL = Math.sin(actFrame * 1.1) * 7;
    const tapR = Math.cos(actFrame * 1.2) * 7;
    lElbow = { x: shoulderL.x - 20, y: 392 };
    lHand = { x: 164, y: 426 + tapL };
    rElbow = { x: shoulderR.x + 20, y: 392 };
    rHand = { x: 258, y: 426 + tapR };
  } else if (action === 'check_phone') {
    headExtraTilt = 7.5;
    rElbow = { x: shoulderR.x + 22, y: 396 };
    rHand = { x: 256, y: 354 + Math.sin(actFrame * 0.2) * 3 };
    lElbow = { x: shoulderL.x - 16, y: 396 };
    lHand = { x: shoulderL.x - 6, y: 468 };
  } else if (action === 'sip_coffee') {
    rElbow = { x: shoulderR.x + 22, y: 392 };
    rHand = { x: 254, y: 330 + Math.sin(actFrame * 0.14) * 5 };
  } else if (action === 'slam_desk') {
    const slam = interpolate(actFrame, [0, 5, 9, 16], [0, -1, 1, 0.7], {
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
      easing: Easing.out(Easing.cubic),
    });
    torsoTilt = slam * 12;
    torsoDrop += slam * 15;
    lElbow = { x: shoulderL.x - 24, y: 380 };
    lHand = { x: 152, y: 458 + slam * 18 };
    rElbow = { x: shoulderR.x + 24, y: 380 };
    rHand = { x: 268, y: 458 + slam * 18 };
  } else if (action === 'lean_in') {
    const lean = interpolate(shotProgress, [0, 0.35], [0, 1], {
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
      easing: Easing.out(Easing.cubic),
    });
    torsoTilt = lean * 8;
    headExtraTilt = -lean * 4;
    rElbow = { x: shoulderR.x + 18, y: 388 };
    rHand = { x: 268, y: 424 };
  } else if (action === 'step_back' || action === 'turn_shock') {
    const shock = interpolate(actFrame, [0, 4, 14], [0, 1, 0.4], {
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
    });
    torsoTilt = -shock * 10;
    torsoDrop -= shock * 10;
    lElbow = { x: shoulderL.x - 24, y: 368 };
    lHand = { x: 126, y: 326 };
    rElbow = { x: shoulderR.x + 24, y: 368 };
    rHand = { x: 294, y: 326 };
  } else if (action === 'sigh_slump') {
    const slump = interpolate(shotProgress, [0, 0.55], [0, 1], {
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
      easing: Easing.inOut(Easing.quad),
    });
    torsoDrop += slump * 20;
    headExtraTilt = slump * 9;
    lElbow = { x: shoulderL.x - 14, y: 402 };
    lHand = { x: shoulderL.x - 4, y: 480 };
    rElbow = { x: shoulderR.x + 14, y: 402 };
    rHand = { x: shoulderR.x + 4, y: 480 };
  } else if (action === 'point_accuse') {
    torsoTilt = 5;
    rElbow = { x: shoulderR.x + 22, y: 356 };
    rHand = { x: 358, y: 324 };
    rHandPose = 'point';
  } else if (action === 'clasp_hands') {
    lElbow = { x: shoulderL.x - 14, y: 392 };
    lHand = { x: 196, y: 426 };
    rElbow = { x: shoulderR.x + 14, y: 392 };
    rHand = { x: 224, y: 426 };
  } else if (heldProp !== 'none') {
    rElbow = { x: shoulderR.x + 18, y: 392 };
    rHand = { x: 266, y: 396 };
  }

  const hairSway = Math.sin(actFrame * 0.16) * (isWalking ? 4.8 : 1.6) - torsoTilt * 0.3;
  const featureShiftX = isThreeQuarter ? 12 : 0;
  const rimWidth = 2.4 + rimLightIntensity * 2.4;
  const rimOpacity = Math.max(0.18, Math.min(0.95, rimLightIntensity));
  const gradId = `v5actor-${actor.id.replace(/[^a-zA-Z0-9]/g, '')}-${angle}`;
  const sleeveFill = isOffice ? '#F1F5F9' : `url(#${gradId}-outfit)`;
  const skinShadow = '#B88160';
  const irisBase = isAi
    ? actor.accentColor
    : isCafeGirl
      ? '#7C3AED'
      : isBoss
        ? '#334155'
        : '#1E3A5F';
  const irisGlow = isAi ? '#7DD3FC' : isCafeGirl ? '#C4B5FD' : '#38BDF8';

  const eyeScaleY =
    expression === 'deadpan' || expression === 'smug' || expression === 'exhausted'
      ? Math.min(acting.eyeOpenRatio, 0.5)
      : expression === 'shock_wide'
        ? 1.16
        : Math.max(0.06, acting.eyeOpenRatio);

  const irisRx =
    expression === 'shock_wide' || expression === 'sweat_panic'
      ? 4.6
      : expression === 'deadpan'
        ? 5.0
        : isCafeGirl
          ? 8.8
          : 8.0;
  const irisRy =
    expression === 'shock_wide' || expression === 'sweat_panic'
      ? 4.8
      : isCafeGirl
        ? 9.8
        : 8.6;

  const showGlasses = isBoss || expression === 'scheming_glasses';
  const glassesOpaqueGlint =
    expression === 'scheming_glasses' || animeFx === 'glasses_glint';
  const glintSweepX = ((actFrame * 9) % 140) - 40;

  const filterStr = [
    blurPx > 0 ? `blur(${blurPx}px)` : '',
    dimFactor !== 1 ? `brightness(${dimFactor.toFixed(2)})` : '',
    'drop-shadow(0px 12px 18px rgba(2, 6, 18, 0.45))',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <svg
      viewBox="0 0 420 720"
      style={{
        width: 420 * scale,
        height: 720 * scale,
        overflow: 'visible',
        transform: `${isLeftFacing ? 'scaleX(-1)' : ''} scale(${acting.recoilScale.toFixed(4)})`,
        filter: filterStr,
      }}
    >
      <defs>
        <linearGradient id={`${gradId}-outfit`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor={actor.primaryColor} />
          <stop offset="100%" stopColor="#080D1A" />
        </linearGradient>
        <linearGradient id={`${gradId}-skin`} x1="0" y1="0" x2="1" y2="0.2">
          <stop offset="0%" stopColor="#CC9674" />
          <stop offset="38%" stopColor={actor.skinTone} />
          <stop offset="100%" stopColor={actor.skinTone} />
        </linearGradient>
        <linearGradient id={`${gradId}-iris`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#070B14" />
          <stop offset="48%" stopColor={irisBase} />
          <stop offset="100%" stopColor={irisGlow} />
        </linearGradient>
        <linearGradient id={`${gradId}-gloom`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#1E1B4B" stopOpacity={0.8} />
          <stop offset="55%" stopColor="#312E81" stopOpacity={0.28} />
          <stop offset="100%" stopColor="#312E81" stopOpacity={0} />
        </linearGradient>
      </defs>

      {/* Grounded contact floor shadow */}
      <ellipse cx={210} cy={694} rx={isWalking ? 82 : 68} ry={13} fill="#020617" opacity={0.48} />

      {/* ==================== BACK-OF-HEAD OTS SILHOUETTE ==================== */}
      {isBackSilhouette ? (
        <g transform={`translate(0, ${(torsoDrop + acting.chestOffsetY).toFixed(1)})`}>
          <path
            d="M 80 326 C 122 272 298 272 340 326 L 366 690 L 54 690 Z"
            fill="#090F1E"
            stroke={INK}
            strokeWidth={4.2}
          />
          <path d="M 162 280 Q 210 308 258 280 L 270 318 Q 210 342 150 318 Z" fill="#121B30" stroke={INK} strokeWidth={3.5} />
          <rect x={186} y={228} width={48} height={60} rx={10} fill="#1E293B" />
          <path
            d="M 138 156 C 136 82 284 82 282 156 C 282 212 256 244 210 248 C 164 244 138 212 138 156 Z"
            fill={actor.hairColor}
            stroke={INK}
            strokeWidth={4}
          />
          {/* Crisp directional rim light hugging back silhouette */}
          <path d="M 244 92 C 280 112 288 160 276 218" fill="none" stroke={rimLightColor} strokeWidth={rimWidth * 1.15} strokeLinecap="round" opacity={rimOpacity} />
          <path d="M 282 288 C 320 298 342 322 354 388" fill="none" stroke={rimLightColor} strokeWidth={rimWidth * 1.15} strokeLinecap="round" opacity={rimOpacity} />
        </g>
      ) : (
        <g transform={`translate(0, ${torsoDrop.toFixed(1)})`}>
          {/* GROUNDED LEGS (Tailored Anime Slacks with Crease Line) */}
          <g>
            <g transform={`rotate(${leftLegRot.toFixed(1)}, 178, 500)`}>
              <path d="M 148 492 L 204 492 L 192 678 L 154 678 Z" fill="#0F172A" stroke={INK} strokeWidth={3.4} />
              <line x1={174} y1={506} x2={170} y2={668} stroke="#1E293B" strokeWidth={2.5} opacity={0.65} />
              <ellipse cx={174} cy={682} rx={24} ry={10} fill="#020617" stroke={INK} strokeWidth={3} />
            </g>
            <g transform={`rotate(${rightLegRot.toFixed(1)}, 242, 500)`}>
              <path d="M 216 492 L 272 492 L 266 678 L 228 678 Z" fill="#1E293B" stroke={INK} strokeWidth={3.4} />
              <line x1={246} y1={506} x2={248} y2={668} stroke="#334155" strokeWidth={2.5} opacity={0.55} />
              <ellipse cx={248} cy={682} rx={25} ry={10} fill="#020617" stroke={INK} strokeWidth={3} />
            </g>
          </g>

          {/* UPPER BODY / STRUCTURED SHOULDERS PIVOT */}
          <g transform={`translate(0, ${acting.chestOffsetY.toFixed(1)}) rotate(${torsoTilt.toFixed(1)}, 210, 492)`}>
            {/* FAR / LEFT ARM (2-Segment Sleeve + Real Anime Hand) */}
            <g>
              <path
                d={`M ${shoulderL.x} ${shoulderL.y} Q ${lElbow.x} ${lElbow.y} ${lHand.x} ${lHand.y}`}
                fill="none"
                stroke={INK}
                strokeWidth={isCafeGirl ? 34 : 38}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d={`M ${shoulderL.x} ${shoulderL.y} Q ${lElbow.x} ${lElbow.y} ${lHand.x} ${lHand.y}`}
                fill="none"
                stroke={isOffice ? '#CBD5E1' : actor.primaryColor}
                strokeWidth={isCafeGirl ? 27 : 31}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <g transform={`translate(${lHand.x}, ${lHand.y})`}>
                {renderAnimeHand('relaxed', actor.skinTone, skinShadow)}
              </g>
            </g>

            {/* MAIN HEROIC ANIME/WEBTOON TORSO (Structured Broad Shoulders -> Tapered Waist!) */}
            <path
              d={
                isCafeGirl
                  ? 'M 134 300 C 158 278 262 278 286 300 L 270 498 L 150 498 Z'
                  : 'M 118 298 C 148 274 272 274 302 298 L 274 498 L 146 498 Z'
              }
              fill={`url(#${gradId}-outfit)`}
              stroke={INK}
              strokeWidth={3.6}
              strokeLinejoin="round"
            />

            {/* ARCHETYPE WARDROBE CRAFT WITH ANIME CEL FOLDS */}
            {isOffice && (
              <g>
                {/* Crisp white dress shirt with natural shoulder taper & cel crease shadows */}
                <path d="M 118 298 C 148 274 272 274 302 298 L 274 484 L 146 484 Z" fill="#F8FAFC" stroke={INK} strokeWidth={3.6} strokeLinejoin="round" />
                {/* Cel shadow on left chest + subtle fabric fold */}
                <path d="M 118 298 C 144 280 168 276 184 278 L 176 484 L 146 484 Z" fill="#CBD5E1" opacity={0.62} />
                <path d="M 182 364 Q 198 378 192 426 M 248 352 Q 238 380 242 428" fill="none" stroke="#94A3B8" strokeWidth={2} opacity={0.55} />
                {/* Sleek leather belt + metallic buckle */}
                <rect x={146} y={474} width={128} height={22} rx={3} fill="#0F172A" stroke={INK} strokeWidth={2.8} />
                <rect x={198} y={477} width={24} height={16} rx={3} fill="#CBD5E1" stroke={INK} strokeWidth={2} />
                {/* Structured Shirt Collar Flaps */}
                <path d="M 178 276 L 200 314 L 210 296 L 220 314 L 242 276" fill="#FFFFFF" stroke={INK} strokeWidth={2.8} strokeLinejoin="round" />
                {/* Loosened Overworked Tie with Knot & Shadow */}
                <polygon points="203,296 217,296 214,312 206,312" fill={actor.accentColor} stroke={INK} strokeWidth={2.4} />
                <path d="M 206 312 L 214 312 L 222 428 L 210 446 L 198 428 Z" fill={actor.accentColor} stroke={INK} strokeWidth={2.6} />
                <path d="M 206 312 L 210 312 L 208 442 L 198 428 Z" fill="#0F172A" opacity={0.22} />
                {/* Office ID Lanyard */}
                <path d="M 184 282 L 210 366 L 236 282" fill="none" stroke="#0F172A" strokeWidth={3.2} />
                <rect x={194} y={362} width={32} height={44} rx={5} fill="#FFFFFF" stroke={INK} strokeWidth={2.6} />
                <rect x={199} y={369} width={22} height={13} rx={2} fill={actor.accentColor} />
                <line x1={199} y1={390} x2={221} y2={390} stroke="#64748B" strokeWidth={2.6} />
              </g>
            )}

            {isBoss && (
              <g>
                {/* Tailored Navy Executive Blazer + Crisp Shirt + Silk Tie + Pocket Square */}
                <path d="M 178 276 L 212 396 L 246 276 Z" fill="#F8FAFC" stroke={INK} strokeWidth={2.6} />
                <path d="M 206 294 L 218 294 L 221 390 L 212 406 L 203 390 Z" fill={actor.accentColor} stroke={INK} strokeWidth={2.2} />
                {/* Structured Jacket Lapels */}
                <path d="M 156 278 L 200 392 L 166 356 L 150 364 Z" fill={actor.primaryColor} stroke={INK} strokeWidth={3} strokeLinejoin="round" />
                <path d="M 268 278 L 224 392 L 258 356 L 274 364 Z" fill={actor.primaryColor} stroke={INK} strokeWidth={3} strokeLinejoin="round" />
                {/* Gold lapel pin + crisp white pocket square */}
                <circle cx={250} cy={334} r={4.5} fill="#FACC15" stroke={INK} strokeWidth={1.6} />
                <polygon points="240,382 266,374 268,386 240,388" fill="#F8FAFC" stroke={INK} strokeWidth={1.8} />
                <circle cx={212} cy={432} r={4.5} fill="#0F172A" />
                <line x1={148} y1={484} x2={272} y2={484} stroke="#0F172A" strokeWidth={2.8} />
              </g>
            )}

            {isCafeGirl && (
              <g>
                {/* Warm knitted cardigan over cream pleated blouse + ribbon bow */}
                <path d="M 174 280 L 246 280 L 240 496 L 180 496 Z" fill="#FFF7ED" stroke={INK} strokeWidth={2.6} />
                <path d="M 192 296 L 210 308 L 228 296 L 210 318 Z" fill={actor.accentColor} stroke={INK} strokeWidth={2.2} />
                <path d="M 154 340 L 174 340 M 246 340 L 266 340" stroke={INK} strokeWidth={2} opacity={0.35} />
              </g>
            )}

            {isStreet && (
              <g>
                <path d="M 164 284 Q 210 322 256 284" fill="none" stroke={actor.accentColor} strokeWidth={5.2} strokeLinecap="round" />
                <line x1={194} y1={314} x2={190} y2={378} stroke="#F8FAFC" strokeWidth={3.6} strokeLinecap="round" />
                <line x1={226} y1={314} x2={230} y2={378} stroke="#F8FAFC" strokeWidth={3.6} strokeLinecap="round" />
                <ellipse cx={170} cy={292} rx={15} ry={11} fill="#1E293B" stroke={INK} strokeWidth={2.8} />
                <ellipse cx={250} cy={292} rx={15} ry={11} fill="#1E293B" stroke={INK} strokeWidth={2.8} />
              </g>
            )}

            {isDetective && (
              <g>
                <path d="M 166 282 L 210 384 L 254 282" fill="#E2E8F0" stroke={INK} strokeWidth={2.6} />
                <path d="M 204 296 L 216 296 L 220 382 L 210 398 L 200 382 Z" fill={actor.accentColor} stroke={INK} strokeWidth={2.4} />
              </g>
            )}

            {isAi && (
              <g>
                <polygon points="210,322 246,358 210,394 174,358" fill="#041524" stroke={actor.accentColor} strokeWidth={3} />
                <polygon points="210,336 234,358 210,380 186,358" fill={actor.accentColor} opacity={0.45 + acting.speechEnergy * 0.5} />
              </g>
            )}

            {/* Ambient scene lighting tint softly unifying torso with painted set */}
            {ambientTint && (
              <path
                d={
                  isCafeGirl
                    ? 'M 134 300 C 158 278 262 278 286 300 L 270 498 L 150 498 Z'
                    : 'M 118 298 C 148 274 272 274 302 298 L 274 498 L 146 498 Z'
                }
                fill={ambientTint}
                opacity={0.1}
                style={{ mixBlendMode: 'multiply' }}
              />
            )}

            {/* Right Torso Crisp Rim Highlight */}
            <path
              d="M 296 300 L 272 482"
              fill="none"
              stroke={rimLightColor}
              strokeWidth={rimWidth}
              strokeLinecap="round"
              opacity={rimOpacity * 0.85}
            />

            {/* NEAR / RIGHT ARM (2-Segment Sleeve + Rolled Cuff + Real Anime Hand + Held Prop!) */}
            <g>
              <path
                d={`M ${shoulderR.x} ${shoulderR.y} Q ${rElbow.x} ${rElbow.y} ${rHand.x} ${rHand.y}`}
                fill="none"
                stroke={INK}
                strokeWidth={isCafeGirl ? 34 : 38}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d={`M ${shoulderR.x} ${shoulderR.y} Q ${rElbow.x} ${rElbow.y} ${rHand.x} ${rHand.y}`}
                fill="none"
                stroke={sleeveFill}
                strokeWidth={isCafeGirl ? 27 : 31}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              {/* Seamless shoulder cap blend */}
              <circle cx={shoulderR.x - 4} cy={shoulderR.y + 2} r={15} fill={isOffice ? '#F8FAFC' : actor.primaryColor} />
              {/* Crisp rim highlight along sleeve */}
              <path
                d={`M ${shoulderR.x + 8} ${shoulderR.y} Q ${rElbow.x + 11} ${rElbow.y} ${rHand.x + 7} ${rHand.y - 6}`}
                fill="none"
                stroke={rimLightColor}
                strokeWidth={rimWidth * 0.82}
                strokeLinecap="round"
                opacity={rimOpacity * 0.82}
              />
              {/* Held Prop rendered smoothly inside hand grip */}
              <g transform={`translate(${rHand.x}, ${rHand.y})`}>
                {renderHeldProp(heldProp, actFrame, actor.accentColor)}
                {renderAnimeHand(rHandPose, actor.skinTone, skinShadow)}
              </g>
            </g>

            {/* ==================== NECK & SCULPTED STUDIO ANIME HEAD RIG ==================== */}
            <g
              transform={`translate(0, ${acting.headOffsetY.toFixed(1)}) rotate(${(acting.headTiltDeg + headExtraTilt).toFixed(1)}, 210, 270)`}
            >
              {/* Slender Anatomical Neck + Chin Shadow */}
              <path
                d="M 192 232 L 228 232 L 234 288 C 220 298 200 298 186 288 Z"
                fill={`url(#${gradId}-skin)`}
                stroke={INK}
                strokeWidth={3.2}
              />
              <path d="M 191 236 Q 210 258 229 236 L 230 254 Q 210 270 190 254 Z" fill="#090D16" opacity={0.32} />

              {/* LAYER 1: BACK HAIR VOLUME WITH DYNAMIC ANIME TUFT SILHOUETTE */}
              {!isAi && (
                <g transform={`rotate(${(hairSway * 0.5).toFixed(1)}, 210, 126)`}>
                  <path
                    d={
                      isCafeGirl
                        ? 'M 134 152 C 128 84 162 52 210 52 C 258 52 292 86 286 156 L 292 246 Q 210 264 128 246 Z'
                        : 'M 138 150 C 134 86 164 56 210 56 C 256 56 288 86 284 152 L 278 204 L 142 204 Z'
                    }
                    fill={actor.hairColor}
                    stroke={INK}
                    strokeWidth={3.5}
                  />
                  {isCafeGirl && (
                    <path
                      d="M 138 134 C 86 142 78 214 108 268 C 122 244 126 202 142 178 Z"
                      fill={actor.hairColor}
                      stroke={INK}
                      strokeWidth={3.3}
                    />
                  )}
                </g>
              )}

              {/* Ears with Inner Ear Contour */}
              <g>
                <ellipse cx={150} cy={174} rx={9.5} ry={17} fill={actor.skinTone} stroke={INK} strokeWidth={2.8} />
                <path d="M 148 168 Q 153 174 149 180" fill="none" stroke={skinShadow} strokeWidth={2} strokeLinecap="round" />
                {!isThreeQuarter && (
                  <>
                    <ellipse cx={270} cy={174} rx={9.5} ry={17} fill={actor.skinTone} stroke={INK} strokeWidth={2.8} />
                    <path d="M 272 168 Q 267 174 271 180" fill="none" stroke={skinShadow} strokeWidth={2} strokeLinecap="round" />
                  </>
                )}
              </g>

              {/* SCULPTED ANIME / WEBTOON V-JAW FACE CONTOUR (Heroic Proportions!) */}
              <path
                d={`M 152 138 C 152 86 268 86 268 138 L ${isThreeQuarter ? 270 : 265} 184 C ${isThreeQuarter ? 264 : 258} 214 238 ${238 + acting.jawDropPx * 0.5} ${210 + featureShiftX * 0.45} ${244 + acting.jawDropPx * 0.5} C 182 ${238 + acting.jawDropPx * 0.5} 158 214 154 184 Z`}
                fill={`url(#${gradId}-skin)`}
                stroke={INK}
                strokeWidth={3.4}
              />

              {/* Crisp Cheek Cel-Shadow Plane */}
              <path
                d="M 152 138 C 152 102 174 90 192 90 C 176 126 174 188 196 240 C 174 234 158 212 154 184 Z"
                fill="#0A0E1A"
                opacity={0.16}
              />

              {/* LAYER 2: FOREHEAD CAST SHADOW UNDER HAIR BANGS (Instant Anime Depth!) */}
              {!isAi && (
                <path
                  d="M 152 134 Q 178 152 204 138 Q 236 154 268 136 L 268 118 Q 210 108 152 118 Z"
                  fill="#0F172A"
                  opacity={0.18}
                />
              )}

              {/* Dramatic Forehead Gloom Wash */}
              {(expression === 'exhausted' ||
                expression === 'heartbreak' ||
                expression === 'shock_wide' ||
                animeFx === 'gloom_lines') && (
                <path
                  d="M 152 138 C 152 86 268 86 268 138 L 266 170 Q 210 158 154 170 Z"
                  fill={`url(#${gradId}-gloom)`}
                />
              )}

              {/* Face Internal Rim Light */}
              <path
                d="M 267 136 L 265 184 C 260 210 240 230 218 240"
                fill="none"
                stroke={rimLightColor}
                strokeWidth={rimWidth}
                strokeLinecap="round"
                opacity={rimOpacity * 0.92}
              />

              {/* Minimal Refined Anime Nose with Tiny Shadow */}
              <path
                d={`M ${210 + featureShiftX} 162 L ${213 + featureShiftX} 180 L ${207 + featureShiftX} 183`}
                fill="none"
                stroke={INK}
                strokeWidth={2.2}
                strokeLinecap="round"
                strokeLinejoin="round"
                opacity={0.72}
              />

              {/* Tired Under-Eye Bags */}
              {(expression === 'exhausted' || expression === 'sweat_panic') && (
                <g opacity={0.44}>
                  <path d={`M ${164 + featureShiftX * 0.7} 178 Q ${178 + featureShiftX * 0.7} 184 ${192 + featureShiftX * 0.7} 178`} fill="none" stroke="#475569" strokeWidth={2.2} />
                  <path d={`M ${228 + featureShiftX * 0.9} 178 Q ${240 + featureShiftX * 0.9} 184 ${252 + featureShiftX * 0.9} 178`} fill="none" stroke="#475569" strokeWidth={2.2} />
                </g>
              )}

              {/* ==================== STUDIO MULTI-LAYER ANIME EYES ==================== */}
              <g>
                {/* Left Eye */}
                <g transform={`translate(${178 + featureShiftX * 0.75}, 162)`}>
                  {/* Subtle eyelid fold crease */}
                  <path d="M -14 -12 Q 0 -17 14 -11" fill="none" stroke={skinShadow} strokeWidth={1.6} opacity={0.75} strokeLinecap="round" />
                  <g transform={`scale(1, ${eyeScaleY.toFixed(3)})`}>
                    <path d="M -18 0 Q 0 -13 18 0 Q 0 11 -18 0 Z" fill="#FFFFFF" stroke={INK} strokeWidth={2.3} />
                    {/* Upper sclera shadow under lashes */}
                    <path d="M -17 -1 Q 0 -12 17 -1 L 15 -4 Q 0 -8 -15 -4 Z" fill="#94A3B8" opacity={0.42} />
                    <g transform={`translate(${acting.eyeDartX.toFixed(1)}, ${acting.eyeDartY.toFixed(1)})`}>
                      <ellipse cx={0} cy={0} rx={irisRx} ry={irisRy} fill={`url(#${gradId}-iris)`} />
                      <circle cx={0} cy={0} r={irisRx * 0.45} fill="#020617" />
                      {expression !== 'deadpan' && (
                        <>
                          <circle cx={3} cy={-3.2} r={2.4} fill="#FFFFFF" />
                          <circle cx={-2.6} cy={2.6} r={1.2} fill="#FFFFFF" opacity={0.85} />
                        </>
                      )}
                    </g>
                  </g>
                  {/* Winged bold anime upper lash */}
                  <path d="M -21 -2 Q -2 -15 19 -1 L 21 -4 Q -2 -18 -20 -5 Z" fill={INK} />
                  {expression === 'heartbreak' && <circle cx={-9} cy={8} r={3.6} fill="#7DD3FC" opacity={0.92} />}
                </g>

                {/* Right Eye (perspectively tapered on 3/4 view) */}
                <g transform={`translate(${240 + featureShiftX * 0.95}, 162) scale(${isThreeQuarter ? 0.86 : 1}, 1)`}>
                  <path d="M -14 -11 Q 0 -17 14 -12" fill="none" stroke={skinShadow} strokeWidth={1.6} opacity={0.75} strokeLinecap="round" />
                  <g transform={`scale(1, ${eyeScaleY.toFixed(3)})`}>
                    <path d="M -18 0 Q 0 -13 18 0 Q 0 11 -18 0 Z" fill="#FFFFFF" stroke={INK} strokeWidth={2.3} />
                    <path d="M -17 -1 Q 0 -12 17 -1 L 15 -4 Q 0 -8 -15 -4 Z" fill="#94A3B8" opacity={0.42} />
                    <g transform={`translate(${acting.eyeDartX.toFixed(1)}, ${acting.eyeDartY.toFixed(1)})`}>
                      <ellipse cx={0} cy={0} rx={irisRx} ry={irisRy} fill={`url(#${gradId}-iris)`} />
                      <circle cx={0} cy={0} r={irisRx * 0.45} fill="#020617" />
                      {expression !== 'deadpan' && (
                        <>
                          <circle cx={3} cy={-3.2} r={2.4} fill="#FFFFFF" />
                          <circle cx={-2.6} cy={2.6} r={1.2} fill="#FFFFFF" opacity={0.85} />
                        </>
                      )}
                    </g>
                  </g>
                  <path d="M -19 -1 Q 2 -15 21 -2 L 20 -5 Q 2 -18 -21 -4 Z" fill={INK} />
                  {expression === 'heartbreak' && <circle cx={9} cy={8} r={3.6} fill="#7DD3FC" opacity={0.92} />}
                </g>

                {/* Sharp Tapered Anime Eyebrows */}
                {(() => {
                  const browAngle =
                    expression === 'angry_vein'
                      ? 14
                      : expression === 'smug' || expression === 'scheming_glasses'
                        ? 8
                        : expression === 'sweat_panic' || expression === 'heartbreak' || expression === 'exhausted'
                          ? -11
                          : expression === 'forced_smile'
                            ? -6
                            : 0;
                  const browY = expression === 'shock_wide' ? -7 : expression === 'angry_vein' ? 3 : 0;
                  return (
                    <>
                      <path
                        d={`M ${159 + featureShiftX * 0.75} 140 Q ${178 + featureShiftX * 0.75} 134 ${196 + featureShiftX * 0.75} 139`}
                        fill="none"
                        stroke={actor.hairColor}
                        strokeWidth={4}
                        strokeLinecap="round"
                        transform={`translate(0, ${browY}) rotate(${browAngle}, ${178 + featureShiftX * 0.75}, 139)`}
                      />
                      <path
                        d={`M ${222 + featureShiftX * 0.95} 139 Q ${240 + featureShiftX * 0.95} 134 ${259 + featureShiftX * 0.95} 140`}
                        fill="none"
                        stroke={actor.hairColor}
                        strokeWidth={4}
                        strokeLinecap="round"
                        transform={`translate(0, ${browY}) rotate(${-browAngle}, ${240 + featureShiftX * 0.95}, 139)`}
                      />
                    </>
                  );
                })()}

                {/* Executive Anime Glasses + Diagonal White Lens Glint */}
                {showGlasses && (
                  <g transform={`translate(${featureShiftX * 0.85}, 0)`}>
                    <rect
                      x={154}
                      y={148}
                      width={46}
                      height={26}
                      rx={5}
                      fill={glassesOpaqueGlint ? '#F8FAFC' : 'rgba(56,189,248,0.12)'}
                      fillOpacity={glassesOpaqueGlint ? 0.92 : 1}
                      stroke="#1E293B"
                      strokeWidth={2.8}
                    />
                    <rect
                      x={216}
                      y={148}
                      width={isThreeQuarter ? 42 : 46}
                      height={26}
                      rx={5}
                      fill={glassesOpaqueGlint ? '#F8FAFC' : 'rgba(56,189,248,0.12)'}
                      fillOpacity={glassesOpaqueGlint ? 0.92 : 1}
                      stroke="#1E293B"
                      strokeWidth={2.8}
                    />
                    <line x1={200} y1={159} x2={216} y2={159} stroke="#1E293B" strokeWidth={2.6} />
                    {glassesOpaqueGlint && (
                      <g opacity={0.96}>
                        <line
                          x1={160 + Math.max(0, Math.min(30, glintSweepX))}
                          y1={150}
                          x2={154 + Math.max(0, Math.min(30, glintSweepX))}
                          y2={172}
                          stroke="#FFFFFF"
                          strokeWidth={6}
                        />
                        <path
                          d="M 255 151 L 259 141 L 263 151 L 273 155 L 263 159 L 259 169 L 255 159 L 245 155 Z"
                          fill="#FFFFFF"
                        />
                      </g>
                    )}
                  </g>
                )}
              </g>

              {/* MOUTH */}
              {renderDramaMouth(acting.mouthShape, expression, 210 + featureShiftX * 0.6, 206, isAi)}

              {/* LAYER 3 & 4: MULTI-STRAND ANIME FRONT BANGS + SIDEBURN LOCKS + SPECULAR RIBBON */}
              {!isAi && (
                <g transform={`rotate(${(hairSway * 0.35).toFixed(1)}, 210, 102)`}>
                  {/* Cheekbone Sideburn Framing Strands */}
                  <path d="M 148 134 L 144 192 L 156 172 Z" fill={actor.hairColor} stroke={INK} strokeWidth={2.4} strokeLinejoin="round" />
                  <path d="M 272 134 L 276 190 L 264 170 Z" fill={actor.hairColor} stroke={INK} strokeWidth={2.4} strokeLinejoin="round" />

                  {/* Layered Asymmetric Anime Bangs */}
                  <path
                    d={
                      isBoss
                        ? 'M 144 136 C 142 82 174 54 216 54 C 258 54 282 82 276 138 C 262 110 238 98 206 108 L 194 126 L 188 106 C 168 104 156 114 144 136 Z'
                        : isCafeGirl
                          ? 'M 140 152 C 138 82 170 50 212 50 C 256 50 284 82 280 152 L 268 126 L 254 146 L 242 118 L 222 146 L 208 118 L 188 144 L 176 118 L 158 142 Z'
                          : 'M 142 146 C 138 84 168 50 214 50 C 258 50 286 84 278 148 L 266 122 L 252 142 L 238 112 L 218 144 L 206 114 L 186 142 L 172 116 L 156 138 Z'
                    }
                    fill={actor.hairColor}
                    stroke={INK}
                    strokeWidth={3.4}
                    strokeLinejoin="round"
                  />
                  {/* Hair Crown Rim Light */}
                  <path
                    d="M 224 56 C 258 62 280 88 276 132"
                    fill="none"
                    stroke={rimLightColor}
                    strokeWidth={rimWidth}
                    strokeLinecap="round"
                    opacity={rimOpacity * 0.92}
                  />
                  {/* Anime Segmented Hair Specular Highlight Ribbon */}
                  <path
                    d="M 170 92 Q 192 84 210 88 M 224 89 Q 242 87 254 96"
                    fill="none"
                    stroke="#FFFFFF"
                    strokeWidth={3.5}
                    strokeLinecap="round"
                    opacity={0.28}
                  />
                </g>
              )}

              {/* ANIME STORYTELLING FX OVERLAY */}
              {renderAnimeFxOverlay(animeFx, actFrame)}
            </g>
          </g>
        </g>
      )}
    </svg>
  );
};
