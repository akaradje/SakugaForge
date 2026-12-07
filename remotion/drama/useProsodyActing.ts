import type {
  DramaActorAction,
  DramaActorExpression,
  ProsodyActingSpec,
  ShotProsodyTrack,
} from '../../shared/cinema-schema';

export interface MeshBoneDef {
  id: number;
  name: string;
  parent: number;
  x: number;
  y: number;
  tx: number;
  ty: number;
}

export interface LocalBoneDelta {
  /** Rotation delta in radians (counter-clockwise in screen space) */
  rotRad: number;
  /** Translation delta in isotropic height-normalized units */
  dx: number;
  dy: number;
}

/** 3x3 column-major affine transform (stored as 9 floats for direct WebGL2 mat3 upload!) */
export type Mat3ColMajor = [
  number, number, number,
  number, number, number,
  number, number, number,
];

export interface SolvedSkeletonPose {
  /** 8 world skinning mat3 matrices in column-major order (ready for gl.uniformMatrix3fv!) */
  boneMatrices: Float32Array;
  /** Exact 2D CSS matrix coefficients [a, c, b, d, tx, ty] for bone 3 (head) so facial overlays track 1:1! */
  headCssMatrix: [number, number, number, number, number, number];
  /** Current scalar emphasis impulse [0..1] useful for subtle camera/rim synergy */
  emphasisImpulse: number;
}

/**
 * 12-Principles Anime Impulse Kernel (Anticipation -> Sharp Attack -> Overshoot -> Damped Settle)
 * Evaluated deterministically at delta frames `dt = actFrame - peakFrame`!
 */
function animeEmphasisKernel(dt: number, damping: number): number {
  // 2-frame anticipation dip right before vocal emphasis peak!
  if (dt >= -4 && dt < 0) {
    const u = (dt + 4) / 4; // 0 -> 1
    return -0.24 * Math.sin(u * Math.PI);
  }
  if (dt < -4 || dt > 22) return 0;
  // Crisp spring overshoot peaking ~2.5 frames after onset, then damped settle
  const omega = 0.42;
  const decay = 0.14 + damping * 0.18;
  const rise = Math.min(1, dt / 2.2);
  return rise * Math.exp(-decay * dt) * (1.0 + 0.32 * Math.sin(omega * dt));
}

function sampleTrack(arr: number[] | undefined, frame: number): number {
  if (!arr || arr.length === 0) return 0;
  const idx = Math.max(0, Math.min(arr.length - 1, Math.round(frame)));
  return arr[idx] ?? 0;
}

/** Multiply two column-major 3x3 affine matrices: out = A * B */
function mulMat3(a: Mat3ColMajor, b: Mat3ColMajor): Mat3ColMajor {
  return [
    a[0] * b[0] + a[3] * b[1] + a[6] * b[2],
    a[1] * b[0] + a[4] * b[1] + a[7] * b[2],
    a[2] * b[0] + a[5] * b[1] + a[8] * b[2],

    a[0] * b[3] + a[3] * b[4] + a[6] * b[5],
    a[1] * b[3] + a[4] * b[4] + a[7] * b[5],
    a[2] * b[3] + a[5] * b[4] + a[8] * b[5],

    a[0] * b[6] + a[3] * b[7] + a[6] * b[8],
    a[1] * b[6] + a[4] * b[7] + a[7] * b[8],
    a[2] * b[6] + a[5] * b[7] + a[8] * b[8],
  ];
}

function makePivotDeltaMat3(
  ox: number,
  oy: number,
  rotRad: number,
  dx: number,
  dy: number
): Mat3ColMajor {
  const c = Math.cos(rotRad);
  const s = Math.sin(rotRad);
  // T(ox + dx, oy + dy) * R(rotRad) * T(-ox, -oy)
  const tx = ox + dx - (c * ox - s * oy);
  const ty = oy + dy - (s * ox + c * oy);
  return [
    c, s, 0,
    -s, c, 0,
    tx, ty, 1,
  ];
}

/**
 * SakugaMotion™ v14.0 — Prosody-to-Performance Forward Kinematics & Spring Physics Solver
 * Computes all 8 hierarchical bone skinning matrices in isotropic aspect-corrected space
 * purely deterministically from Remotion `actFrame` (12fps On-Twos) + real audio prosody!
 */
export function solveProsodySkeletonPose(params: {
  bones: MeshBoneDef[];
  aspect: number;
  actFrame: number;
  isSpeaker: boolean;
  facing: 'left' | 'right';
  action: DramaActorAction;
  expression: DramaActorExpression;
  prosodyTrack?: ShotProsodyTrack;
  voiceEnvelope?: number[];
  speechEnergy: number;
  spec?: ProsodyActingSpec;
}): SolvedSkeletonPose {
  const {
    bones,
    aspect,
    actFrame,
    isSpeaker,
    facing,
    action,
    expression,
    prosodyTrack,
    voiceEnvelope,
    speechEnergy,
    spec,
  } = params;

  const style = spec?.gestureStyle ?? 'energetic_debate';
  const damping = spec?.secondaryPhysicsDamping ?? 0.45;
  const armGain = spec?.armGestureGain ?? 1.0;
  const leanGain = spec?.leanGain ?? 1.0;

  // Direction sign: +1 means leaning right (toward facing='right'), -1 means leaning left
  const dir = facing === 'right' ? 1 : -1;

  // Compute live prosody signals & 12-Principles peak impulse
  const energy = prosodyTrack ? sampleTrack(prosodyTrack.energy, actFrame) : speechEnergy;
  const excitement = prosodyTrack ? sampleTrack(prosodyTrack.excitement, actFrame) : speechEnergy * 0.9;
  const peaks = prosodyTrack?.emphasisPeakFrames ?? [];

  let peakImpulse = 0;
  let delayedFollowThrough = 0;
  let activePeakIdx = 0;

  if (peaks.length > 0) {
    for (let i = 0; i < peaks.length; i++) {
      const k = animeEmphasisKernel(actFrame - peaks[i], damping);
      if (Math.abs(k) > Math.abs(peakImpulse)) {
        peakImpulse = k;
        activePeakIdx = i;
      }
      // Secondary follow-through trails primary body impulse by 3 frames!
      delayedFollowThrough += animeEmphasisKernel(actFrame - peaks[i] - 3, damping * 0.85) * 0.85;
    }
  } else if (voiceEnvelope && voiceEnvelope.length > 0) {
    // Smooth fallback impulse from voiceEnvelope deltas
    const prevE = sampleTrack(voiceEnvelope, Math.max(0, actFrame - 3));
    peakImpulse = Math.max(-0.2, Math.min(1.0, (energy - prevE) * 2.2 + energy * 0.45));
    delayedFollowThrough = sampleTrack(voiceEnvelope, Math.max(0, actFrame - 4)) * 0.55;
  } else {
    // Pure alive breath + subtle conversational cadence
    peakImpulse = speechEnergy * 0.65;
    delayedFollowThrough = speechEnergy * 0.45;
  }

  peakImpulse = Math.max(-0.35, Math.min(1.25, peakImpulse));
  delayedFollowThrough = Math.max(-0.35, Math.min(1.25, delayedFollowThrough));

  // Smooth, cinematic studio-weighted amplitude multipliers (zero jittery cutout vibration!)
  const styleMult =
    style === 'dramatic_reveal'
      ? 0.92
      : style === 'energetic_debate'
        ? 0.78
        : style === 'calm_explainer'
          ? 0.55
          : 0.32; // deadpan

  // Slow organic human breathing (~3.6s cycle at 24fps) — calm & grounded, never rapid wobble!
  const breath = Math.sin(actFrame * 0.072);
  const microSway = Math.cos(actFrame * 0.048);

  const deltas: LocalBoneDelta[] = Array.from({ length: 8 }, () => ({ rotRad: 0, dx: 0, dy: 0 }));
  const DEG = Math.PI / 180;

  const isShock = expression === 'shock_wide' || expression === 'sweat_panic' || action === 'turn_shock';
  const isPoint = action === 'point_accuse' || action === 'lean_in';

  if (isSpeaker) {
    // --- SPEAKER: Calm grounded breathing + deliberate weighted emphasis lean & subtle head accent ---
    const smoothImpulse = Math.max(-0.2, Math.min(0.95, peakImpulse));
    const spineLeanDeg =
      (breath * 0.35 + (energy * 1.05 + smoothImpulse * 1.65) * styleMult * leanGain) * dir;
    const chestLeanDeg =
      (microSway * 0.28 + (excitement * 0.85 + smoothImpulse * 1.4) * styleMult * leanGain) * dir;
    const chestLiftY = -Math.abs(breath) * 0.0028 - Math.max(0, smoothImpulse) * 0.0042 * styleMult;

    // Deliberate, smooth anime head nod without high-frequency jitter!
    const headNodDeg =
      (delayedFollowThrough * 2.2 * styleMult + breath * 0.55) * dir +
      (isShock ? -1.4 * dir : 0);

    // Subtle shoulder/sleeve lift (never tearing sleeve edges on waist-up portraits!)
    const useRightArm = (activePeakIdx % 2 === 0 && facing === 'right') || isPoint;
    const primaryArmLiftDeg = (1.8 + Math.max(0, smoothImpulse) * 4.5 + energy * 1.6) * styleMult * armGain;
    const secondaryArmDeg = (0.9 + Math.max(0, delayedFollowThrough) * 2.2) * styleMult * armGain;

    deltas[0] = { rotRad: 0, dx: 0, dy: 0 }; // Root stays pinned firmly!
    deltas[1] = { rotRad: spineLeanDeg * DEG, dx: dir * Math.max(0, smoothImpulse) * 0.0028 * leanGain, dy: 0 };
    deltas[2] = { rotRad: chestLeanDeg * DEG, dx: 0, dy: chestLiftY };
    deltas[3] = {
      rotRad: headNodDeg * DEG,
      dx: dir * delayedFollowThrough * 0.0015,
      dy: Math.max(0, smoothImpulse) * 0.0022,
    };

    // Left arm (bone 4 + forearm 5)
    const lArmRot = useRightArm ? -secondaryArmDeg : -primaryArmLiftDeg;
    const lForearmRot = useRightArm ? -secondaryArmDeg * 0.45 : -primaryArmLiftDeg * 0.55;
    // Right arm (bone 6 + forearm 7)
    const rArmRot = useRightArm ? primaryArmLiftDeg : secondaryArmDeg;
    const rForearmRot = useRightArm ? primaryArmLiftDeg * 0.55 : secondaryArmDeg * 0.45;

    deltas[4] = { rotRad: lArmRot * DEG, dx: 0, dy: -Math.max(0, smoothImpulse) * 0.002 };
    deltas[5] = { rotRad: lForearmRot * DEG, dx: 0, dy: 0 };
    deltas[6] = { rotRad: rArmRot * DEG, dx: 0, dy: -Math.max(0, smoothImpulse) * 0.002 };
    deltas[7] = { rotRad: rForearmRot * DEG, dx: 0, dy: 0 };
  } else {
    // --- LISTENER: Calm breathing + subtle attentive nod/lean ---
    const recoil = Math.max(0, peakImpulse) * 0.35 * styleMult;
    const flinchDir = -dir;

    deltas[0] = { rotRad: 0, dx: 0, dy: 0 };
    deltas[1] = { rotRad: (breath * 0.32 + recoil * 1.1 * flinchDir) * DEG, dx: flinchDir * recoil * 0.002, dy: 0 };
    deltas[2] = { rotRad: (microSway * 0.25 + recoil * 0.85 * flinchDir) * DEG, dx: 0, dy: -breath * 0.002 };
    deltas[3] = {
      rotRad: (delayedFollowThrough * 1.3 * flinchDir + Math.sin(actFrame * 0.06) * 0.65) * DEG,
      dx: 0,
      dy: 0,
    };
    deltas[4] = { rotRad: (-0.8 - recoil * 1.4) * DEG, dx: 0, dy: 0 };
    deltas[5] = { rotRad: (-0.5 - recoil * 1.0) * DEG, dx: 0, dy: 0 };
    deltas[6] = { rotRad: (0.8 + recoil * 1.4) * DEG, dx: 0, dy: 0 };
    deltas[7] = { rotRad: (0.5 + recoil * 1.0) * DEG, dx: 0, dy: 0 };
  }

  // Compute Hierarchical Forward Kinematics in isotropic metric coordinates (x * aspect, y)
  const worldMats: Mat3ColMajor[] = [];
  const count = Math.min(8, bones.length);
  for (let i = 0; i < count; i++) {
    const b = bones[i];
    const d = deltas[i] || { rotRad: 0, dx: 0, dy: 0 };
    const localM = makePivotDeltaMat3(b.x * aspect, b.y, d.rotRad, d.dx, d.dy);
    if (b.parent >= 0 && b.parent < i) {
      worldMats.push(mulMat3(worldMats[b.parent], localM));
    } else {
      worldMats.push(localM);
    }
  }
  while (worldMats.length < 8) {
    worldMats.push([1, 0, 0, 0, 1, 0, 0, 0, 1]);
  }

  const boneMatrices = new Float32Array(8 * 9);
  for (let i = 0; i < 8; i++) {
    boneMatrices.set(worldMats[i], i * 9);
  }

  // Extract head bone (bone 3) CSS 2D matrix [a, c, b, d, tx, ty]
  const hm = worldMats[3];
  const headCssMatrix: [number, number, number, number, number, number] = [
    hm[0],
    hm[1],
    hm[3],
    hm[4],
    hm[6],
    hm[7],
  ];

  return {
    boneMatrices,
    headCssMatrix,
    emphasisImpulse: Math.max(0, peakImpulse),
  };
}
