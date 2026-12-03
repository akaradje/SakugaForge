import React from 'react';
import type { CinemaActor as CinemaActorDef, RigState } from '../../shared/cinema-schema';
import type { MouthViseme, ProceduralActingState } from './useProceduralActing';

export interface CinemaActorProps {
  actor: CinemaActorDef;
  acting: ProceduralActingState;
  rigState: RigState;
  rimLightColor: string;
  rimLightIntensity: number;
  flip?: boolean;
  scale?: number;
  silhouetteOnly?: boolean;
}

const INK = '#070B14';

function renderVisemeMouth(
  viseme: MouthViseme,
  rigState: RigState,
  jawDropPx: number,
  isAi: boolean
): React.ReactNode {
  const mouthY = 201 + jawDropPx * 0.35;
  const lipStroke = isAi ? '#38BDF8' : '#7F1D1D';

  if (viseme === 'wide_ah') {
    return (
      <g transform={`translate(210, ${mouthY})`}>
        {/* Wide dramatic open mouth */}
        <path
          d="M -21 -4 Q 0 -9 21 -4 Q 23 14 0 18 Q -23 14 -21 -4 Z"
          fill="#2A0A14"
          stroke={INK}
          strokeWidth={3.2}
        />
        {/* Upper teeth row */}
        <path d="M -16 -3 Q 0 -5 16 -3 L 14 3 Q 0 1 -14 3 Z" fill="#F8FAFC" />
        {/* Tongue silhouette */}
        <path d="M -11 11 Q 0 5 11 11 Q 0 16 -11 11 Z" fill="#E11D48" opacity={0.85} />
        {/* Lower lip highlight */}
        <path d="M -11 21 Q 0 24 11 21" stroke={lipStroke} strokeWidth={2.2} strokeLinecap="round" fill="none" opacity={0.65} />
      </g>
    );
  }

  if (viseme === 'medium_eh' || viseme === 'smile_ee') {
    return (
      <g transform={`translate(210, ${mouthY})`}>
        {/* Articulate mid-open viseme */}
        <path
          d="M -20 -1 Q 0 -5 20 -1 Q 18 10 0 11 Q -18 10 -20 -1 Z"
          fill="#310D18"
          stroke={INK}
          strokeWidth={3.2}
        />
        <path d="M -15 -1 Q 0 -3 15 -1 L 13 3 Q 0 2 -13 3 Z" fill="#F8FAFC" />
        <path d="M -8 7 Q 0 4 8 7" fill="#FB7185" opacity={0.75} />
      </g>
    );
  }

  if (viseme === 'slight_mm') {
    return (
      <g transform={`translate(210, ${mouthY + 1})`}>
        <path
          d="M -13 0 Q 0 -2 13 0 Q 10 4 0 4.5 Q -10 4 -13 0 Z"
          fill="#310D18"
          stroke={INK}
          strokeWidth={2.6}
        />
      </g>
    );
  }

  if (viseme === 'narrow_oo') {
    return (
      <g transform={`translate(210, ${mouthY + 1})`}>
        {/* Rounded focused "oo" aperture */}
        <ellipse
          cx={0}
          cy={3}
          rx={9.5}
          ry={7.2}
          fill="#2A0A14"
          stroke={INK}
          strokeWidth={3.2}
        />
        <ellipse cx={0} cy={5.5} rx={4.5} ry={2.4} fill="#E11D48" opacity={0.72} />
        <path d="M -6 13 Q 0 15 6 13" stroke={lipStroke} strokeWidth={2} strokeLinecap="round" fill="none" opacity={0.5} />
      </g>
    );
  }

  // 'closed' — expressive resting / tense / shock mouth line
  if (rigState === 'shock_recoil') {
    return (
      <g transform={`translate(210, ${mouthY + 1})`}>
        <ellipse cx={0} cy={2} rx={8} ry={5.5} fill="#2A0A14" stroke={INK} strokeWidth={3} />
      </g>
    );
  }
  if (rigState === 'looking_down') {
    return (
      <g transform={`translate(210, ${mouthY + 2})`}>
        <path d="M -13 4 Q 0 0 13 4" stroke={INK} strokeWidth={3.2} strokeLinecap="round" fill="none" />
      </g>
    );
  }
  return (
    <g transform={`translate(210, ${mouthY + 1})`}>
      <path d="M -15 1 Q 0 3.5 16 -0.5" stroke={INK} strokeWidth={3.4} strokeLinecap="round" fill="none" />
      <path d="M -7 7 Q 0 9 7 7" stroke={lipStroke} strokeWidth={1.8} strokeLinecap="round" fill="none" opacity={0.45} />
    </g>
  );
}

/**
 * Engine 2 — Articulated 2D Vector Cinema Rig (Rive-Ready Interface)
 * Multi-bone SVG skeletal hierarchy driven 100% deterministically by `useProceduralActing`:
 * - Breathing torso & shoulder lift (`chestOffsetY`, `shoulderOffsetY`)
 * - Neck-pivoted head rotation & speech nod (`headTiltDeg`, `headOffsetY`)
 * - Animated eyelids (`eyeOpenRatio`) & darting irises (`eyeDartX`, `eyeDartY`)
 * - 4 spectral audio-driven Visemes (`closed`, `narrow_oo`, `medium_eh`, `wide_ah`)
 * - Cinema directional Rim Light (`rimLightColor`, `rimLightIntensity`)
 */
export const CinemaActor: React.FC<CinemaActorProps> = ({
  actor,
  acting,
  rigState,
  rimLightColor,
  rimLightIntensity,
  flip = false,
  scale = 1,
  silhouetteOnly = false,
}) => {
  const isAi = actor.archetype === 'rogue_ai' || actor.role === 'ai_entity';
  const isDetective = actor.archetype === 'detective';
  const isFounder = actor.archetype === 'tech_founder';

  const rimOpacity = Math.max(0.1, Math.min(1, rimLightIntensity));
  const rimWidth = 2.5 + rimLightIntensity * 4.5;

  // Arm rigging angles based on rigState
  const leftArmRot =
    rigState === 'shock_recoil'
      ? -28
      : rigState === 'speaking_urgent'
        ? -14 - acting.speechEnergy * 10
        : rigState === 'looking_down'
          ? 8
          : -4;
  const rightArmRot =
    rigState === 'shock_recoil'
      ? 26
      : rigState === 'speaking_urgent'
        ? 18 + acting.speechEnergy * 12
        : rigState === 'looking_down'
          ? -8
          : 5;

  const browLift = -acting.browIntensity * 5.5;
  const browTilt = acting.browIntensity * 8.5;
  const eyeScaleY = Math.max(0.05, Math.min(1.15, acting.eyeOpenRatio));
  const jawStretch = acting.jawDropPx * 0.7;

  const gradId = `cinema-actor-${actor.id.replace(/[^a-zA-Z0-9]/g, '')}`;

  return (
    <svg
      viewBox="0 0 420 560"
      style={{
        width: 420 * scale,
        height: 560 * scale,
        overflow: 'visible',
        transform: `${flip ? 'scaleX(-1)' : ''} scale(${acting.recoilScale})`,
        filter: silhouetteOnly
          ? 'brightness(0.14) blur(5px)'
          : `drop-shadow(${flip ? -10 : 10}px 0px ${Math.round(14 + rimLightIntensity * 16)}px ${rimLightColor})`,
      }}
    >
      <defs>
        <linearGradient id={`${gradId}-coat`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor={actor.primaryColor} />
          <stop offset="100%" stopColor="#050811" />
        </linearGradient>
        <linearGradient id={`${gradId}-skin`} x1="0" y1="0" x2="1" y2="0.25">
          <stop offset="0%" stopColor={isAi ? '#16283B' : '#C99572'} />
          <stop offset="48%" stopColor={isAi ? '#1E3A54' : actor.skinTone} />
          <stop offset="100%" stopColor={isAi ? '#38BDF8' : actor.skinTone} />
        </linearGradient>
        <linearGradient id={`${gradId}-rim`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor={rimLightColor} stopOpacity={0} />
          <stop offset="72%" stopColor={rimLightColor} stopOpacity={0.25 * rimOpacity} />
          <stop offset="100%" stopColor={rimLightColor} stopOpacity={0.95 * rimOpacity} />
        </linearGradient>
      </defs>

      {/* ROOT BODY BONE */}
      <g transform={`translate(0, ${acting.bodyOffsetY.toFixed(2)})`}>
        {/* TORSO & BREATHING RIB-CAGE BONE */}
        <g
          transform={`translate(0, ${acting.chestOffsetY.toFixed(2)})`}
        >
          {/* Left Arm Bone */}
          <g transform={`rotate(${leftArmRot.toFixed(2)}, 128, 305)`}>
            <path
              d="M 124 295 C 92 318 76 385 78 480 L 128 485 C 132 415 138 355 148 310 Z"
              fill={`url(#${gradId}-coat)`}
              stroke={INK}
              strokeWidth={4}
              strokeLinejoin="round"
            />
            <path
              d="M 92 412 L 126 416"
              stroke={actor.accentColor}
              strokeWidth={3.5}
              opacity={0.75}
            />
          </g>

          {/* Right Arm Bone (Rim-Lit Edge) */}
          <g transform={`rotate(${rightArmRot.toFixed(2)}, 292, 305)`}>
            <path
              d="M 296 295 C 328 318 344 385 342 480 L 292 485 C 288 415 282 355 272 310 Z"
              fill={`url(#${gradId}-coat)`}
              stroke={INK}
              strokeWidth={4}
              strokeLinejoin="round"
            />
            {/* Rim Light Stroke along right outer arm */}
            <path
              d="M 300 302 C 328 326 340 388 339 474"
              fill="none"
              stroke={rimLightColor}
              strokeWidth={rimWidth}
              strokeLinecap="round"
              opacity={rimOpacity * 0.9}
            />
          </g>

          {/* Main Jacket / Coat Torso */}
          <path
            d="M 118 296 C 148 272 272 272 302 296 L 320 538 L 100 538 Z"
            fill={`url(#${gradId}-coat)`}
            stroke={INK}
            strokeWidth={4.5}
            strokeLinejoin="round"
          />

          {/* Archetype Inner Styling */}
          {isAi ? (
            <>
              {/* Glowing Holographic Neural Core */}
              <polygon
                points="210,322 254,366 210,410 166,366"
                fill="#041524"
                stroke={actor.accentColor}
                strokeWidth={3.5}
              />
              <polygon
                points="210,338 238,366 210,394 182,366"
                fill={actor.accentColor}
                opacity={0.45 + acting.speechEnergy * 0.5}
              />
              <line x1="150" y1="296" x2="180" y2="352" stroke={actor.accentColor} strokeWidth={2.5} opacity={0.7} />
              <line x1="270" y1="296" x2="240" y2="352" stroke={actor.accentColor} strokeWidth={2.5} opacity={0.7} />
            </>
          ) : isDetective ? (
            <>
              {/* High Noir Trench Coat Lapels + Tie */}
              <path d="M 164 282 L 210 386 L 256 282" fill="#E2E8F0" stroke={INK} strokeWidth={3} />
              <path d="M 203 296 L 217 296 L 222 385 L 210 402 L 198 385 Z" fill={actor.accentColor} stroke={INK} strokeWidth={2.5} />
              <path d="M 152 278 L 192 382 L 146 355 Z" fill={actor.primaryColor} stroke={INK} strokeWidth={3.5} />
              <path d="M 268 278 L 228 382 L 274 355 Z" fill={actor.primaryColor} stroke={INK} strokeWidth={3.5} />
            </>
          ) : isFounder ? (
            <>
              {/* Sleek Tech Turtleneck + Minimalist Blazer */}
              <path d="M 176 280 L 244 280 L 236 420 L 184 420 Z" fill="#1E293B" stroke={INK} strokeWidth={3} />
              <path d="M 168 286 L 198 395" stroke={actor.accentColor} strokeWidth={3} opacity={0.85} />
              <path d="M 252 286 L 222 395" stroke={actor.accentColor} strokeWidth={3} opacity={0.85} />
            </>
          ) : (
            <>
              {/* Cyber Agent High-Collar Techwear Jacket */}
              <path
                d="M 154 270 L 266 270 L 254 316 L 210 338 L 166 316 Z"
                fill="#0B1324"
                stroke={INK}
                strokeWidth={3.5}
              />
              <path d="M 164 294 L 210 318 L 256 294" fill="none" stroke={actor.accentColor} strokeWidth={3.5} />
              <line x1="210" y1="338" x2="210" y2="532" stroke="#1E293B" strokeWidth={4} />
              {/* Chest tactical seam & LED bar */}
              <rect x="234" y="346" width="38" height="7" rx="3.5" fill={actor.accentColor} opacity={0.9} />
            </>
          )}

          {/* Directional Shoulder Rim Light Highlight */}
          <path
            d="M 252 278 C 282 282 298 292 308 320"
            fill="none"
            stroke={rimLightColor}
            strokeWidth={rimWidth}
            strokeLinecap="round"
            opacity={rimOpacity}
            transform={`translate(0, ${acting.shoulderOffsetY.toFixed(2)})`}
          />
        </g>

        {/* NECK & HEAD RIG BONE */}
        <g
          transform={`translate(0, ${acting.headOffsetY.toFixed(2)}) rotate(${acting.headTiltDeg.toFixed(2)}, 210, 268)`}
        >
          {/* Neck */}
          <path
            d="M 184 226 L 236 226 L 242 290 C 222 302 198 302 178 290 Z"
            fill={`url(#${gradId}-skin)`}
            stroke={INK}
            strokeWidth={3.8}
          />
          {/* Cast Chin Shadow on Neck */}
          <path d="M 184 234 Q 210 258 236 234 L 238 258 Q 210 274 182 258 Z" fill="#090D16" opacity={0.34} />

          {/* Back Hair Silhouette */}
          {!isAi && (
            <path
              d="M 122 142 C 116 86 156 48 210 48 C 266 48 306 88 298 148 L 290 218 L 130 218 Z"
              fill={actor.hairColor}
              stroke={INK}
              strokeWidth={4}
            />
          )}

          {/* Ears */}
          <ellipse cx={136} cy={166} rx={13} ry={22} fill={isAi ? '#16283B' : actor.skinTone} stroke={INK} strokeWidth={3.5} />
          <ellipse cx={284} cy={166} rx={13} ry={22} fill={isAi ? '#1E3A54' : actor.skinTone} stroke={INK} strokeWidth={3.5} />
          {/* Right Ear Rim Light */}
          <path d="M 290 148 C 298 158 298 174 289 184" fill="none" stroke={rimLightColor} strokeWidth={rimWidth * 0.75} opacity={rimOpacity} />

          {/* Head / Jaw Contour (subtle dynamic jaw drop on wide_ah) */}
          <path
            d={`M 138 134 C 138 78 282 78 282 134 L 278 184 C 275 212 246 ${236 + jawStretch} 210 ${240 + jawStretch} C 174 ${236 + jawStretch} 145 212 142 184 Z`}
            fill={`url(#${gradId}-skin)`}
            stroke={INK}
            strokeWidth={4.2}
          />

          {/* Dramatic Half-Face Shadow Side (A24 Chiaroscuro Key/Shadow Split) */}
          <path
            d={`M 138 134 C 138 96 172 82 204 82 C 182 118 176 184 205 ${239 + jawStretch} C 172 ${234 + jawStretch} 145 212 142 184 Z`}
            fill="#070B16"
            opacity={0.28}
          />

          {/* Right Cheekbone & Jaw Cinema Rim Light */}
          <path
            d={`M 278 130 L 275 182 C 272 208 248 ${228 + jawStretch} 218 ${236 + jawStretch}`}
            fill="none"
            stroke={rimLightColor}
            strokeWidth={rimWidth}
            strokeLinecap="round"
            opacity={rimOpacity * 0.95}
          />

          {/* Subtle Bridge of Nose & Cheek Highlights */}
          <path d="M 208 152 L 204 178 L 214 181" fill="none" stroke={INK} strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round" opacity={0.62} />

          {/* AI Facial Cyber Circuits */}
          {isAi && (
            <g opacity={0.8}>
              <path d="M 150 182 L 174 190 L 182 206" fill="none" stroke={actor.accentColor} strokeWidth={2.2} />
              <path d="M 270 182 L 246 190 L 238 206" fill="none" stroke={actor.accentColor} strokeWidth={2.2} />
              <circle cx={150} cy={182} r={3} fill={actor.accentColor} />
              <circle cx={270} cy={182} r={3} fill={actor.accentColor} />
            </g>
          )}

          {/* EYES RIG (Blinking + Eye-Dart Saccades) */}
          <g>
            {/* Left Eye */}
            <g transform="translate(174, 154)">
              <g transform={`scale(1, ${eyeScaleY.toFixed(3)})`}>
                <path
                  d="M -21 0 Q 0 -13 21 0 Q 0 11 -21 0 Z"
                  fill={isAi ? '#04121F' : '#F8FAFC'}
                  stroke={INK}
                  strokeWidth={3.2}
                />
                <g transform={`translate(${acting.eyeDartX.toFixed(2)}, ${acting.eyeDartY.toFixed(2)})`}>
                  <circle cx={0} cy={0} r={8.5} fill={isAi ? actor.accentColor : '#1E293B'} />
                  <circle cx={0} cy={0} r={4.2} fill={isAi ? '#E0F2FE' : '#020617'} />
                  <circle cx={3} cy={-3} r={2.4} fill="#FFFFFF" />
                </g>
              </g>
              {/* Crisp upper lash line */}
              <path d="M -22 -2 Q 0 -14 22 -1" fill="none" stroke={INK} strokeWidth={4.2} strokeLinecap="round" />
            </g>

            {/* Right Eye */}
            <g transform="translate(246, 154)">
              <g transform={`scale(1, ${eyeScaleY.toFixed(3)})`}>
                <path
                  d="M -21 0 Q 0 -13 21 0 Q 0 11 -21 0 Z"
                  fill={isAi ? '#04121F' : '#F8FAFC'}
                  stroke={INK}
                  strokeWidth={3.2}
                />
                <g transform={`translate(${acting.eyeDartX.toFixed(2)}, ${acting.eyeDartY.toFixed(2)})`}>
                  <circle cx={0} cy={0} r={8.5} fill={isAi ? actor.accentColor : '#1E293B'} />
                  <circle cx={0} cy={0} r={4.2} fill={isAi ? '#E0F2FE' : '#020617'} />
                  <circle cx={3} cy={-3} r={2.4} fill="#FFFFFF" />
                </g>
              </g>
              <path d="M -22 -1 Q 0 -14 22 -2" fill="none" stroke={INK} strokeWidth={4.2} strokeLinecap="round" />
            </g>

            {/* Expressive Eyebrows */}
            <path
              d="M 150 132 Q 174 125 196 132"
              fill="none"
              stroke={isAi ? actor.accentColor : actor.hairColor}
              strokeWidth={5.2}
              strokeLinecap="round"
              transform={`translate(0, ${browLift.toFixed(2)}) rotate(${browTilt.toFixed(2)}, 174, 132)`}
            />
            <path
              d="M 224 132 Q 246 125 270 132"
              fill="none"
              stroke={isAi ? actor.accentColor : actor.hairColor}
              strokeWidth={5.2}
              strokeLinecap="round"
              transform={`translate(0, ${browLift.toFixed(2)}) rotate(${(-browTilt).toFixed(2)}, 246, 132)`}
            />

            {/* Tech Founder Rimless Cinema Glasses */}
            {isFounder && (
              <g opacity={0.9}>
                <rect x={148} y={139} width={52} height={30} rx={7} fill="rgba(56,189,248,0.08)" stroke="#94A3B8" strokeWidth={2.8} />
                <rect x={220} y={139} width={52} height={30} rx={7} fill="rgba(56,189,248,0.08)" stroke="#94A3B8" strokeWidth={2.8} />
                <line x1={200} y1={152} x2={220} y2={152} stroke="#94A3B8" strokeWidth={2.8} />
              </g>
            )}
          </g>

          {/* SPECTRAL AUDIO-DRIVEN VISEME MOUTH */}
          {renderVisemeMouth(acting.mouthShape, rigState, acting.jawDropPx, isAi)}

          {/* FRONT HAIR / HELMET / NOIR HAT LAYER */}
          {isAi ? (
            <g>
              {/* Sleek Cyber AI Crown / Halo Visor Frame */}
              <path
                d="M 134 124 C 142 66 278 66 286 124 L 274 114 C 242 96 178 96 146 114 Z"
                fill="#0B192C"
                stroke={actor.accentColor}
                strokeWidth={3.5}
              />
              <path d="M 164 90 L 256 90" stroke={actor.accentColor} strokeWidth={4} strokeLinecap="round" />
            </g>
          ) : isDetective ? (
            <g>
              {/* Classic Cinema Noir Hair + Angled Fedora Silhouette */}
              <path
                d="M 134 128 C 142 96 184 96 214 110 C 244 96 278 102 286 128 C 282 88 250 76 210 76 C 168 76 138 92 134 128 Z"
                fill={actor.hairColor}
                stroke={INK}
                strokeWidth={3.5}
              />
              <path
                d="M 96 106 Q 210 82 324 106 Q 210 120 96 106 Z"
                fill="#111827"
                stroke={INK}
                strokeWidth={4}
              />
              <path
                d="M 142 98 L 158 46 Q 210 34 262 46 L 278 98 Z"
                fill="#1E293B"
                stroke={INK}
                strokeWidth={4}
              />
              <path d="M 148 86 Q 210 76 272 86" fill="none" stroke={actor.accentColor} strokeWidth={5} />
              <path d="M 262 48 L 278 96" fill="none" stroke={rimLightColor} strokeWidth={rimWidth * 0.8} opacity={rimOpacity} />
            </g>
          ) : (
            <g>
              {/* Dynamic Layered Cinema Hair + Spiky Fringe */}
              <path
                d="M 128 144 C 122 80 162 42 214 42 C 268 42 302 82 292 146 C 282 118 266 102 246 116 C 242 98 222 92 198 118 C 192 98 170 96 154 120 C 142 112 134 126 128 144 Z"
                fill={actor.hairColor}
                stroke={INK}
                strokeWidth={4}
                strokeLinejoin="round"
              />
              {/* Hair Cinema Rim Highlight */}
              <path
                d="M 226 48 C 268 54 294 84 290 132"
                fill="none"
                stroke={rimLightColor}
                strokeWidth={rimWidth}
                strokeLinecap="round"
                opacity={rimOpacity * 0.9}
              />
              <path
                d="M 170 72 Q 210 62 252 74"
                fill="none"
                stroke={actor.accentColor}
                strokeWidth={2.5}
                opacity={0.42}
                strokeLinecap="round"
              />
            </g>
          )}
        </g>
      </g>
    </svg>
  );
};
