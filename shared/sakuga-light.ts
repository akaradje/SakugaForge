import type { CinemaSetting, SceneLightSource } from './cinema-schema';

export interface EvaluatedSceneLight {
  colorRgb: [number, number, number];
  pos: [number, number, number];
  intensity: number;
  rimBoost: number;
  radius: number;
}

export interface SettingLightRig {
  celShadowTint: string;
  shadowStrength: number;
  lights: SceneLightSource[];
}

/**
 * SakugaLight™ v13.0 — 18 Hand-Crafted Anime Film Lighting Presets
 * Inspired by Makoto Shinkai (CoMix Wave) & ufotable theatrical compositing:
 * every scene combines directional key color + complementary shadow tint + rim bounce.
 */
export const DEFAULT_SETTING_LIGHT_RIGS: Record<CinemaSetting, SettingLightRig> = {
  convenience_store: {
    celShadowTint: '#162844',
    shadowStrength: 0.34,
    lights: [
      {
        id: 'conv_neon_left',
        color: '#34D399',
        pos: [0.06, 0.34, 0.32],
        intensity: 1.05,
        rimBoost: 1.15,
        radius: 1.45,
        pulseMode: 'neon_flicker',
      },
      {
        id: 'conv_lamp_right',
        color: '#FBBF24',
        pos: [0.92, 0.24, 0.28],
        intensity: 0.82,
        rimBoost: 0.95,
        radius: 1.5,
        pulseMode: 'steady',
      },
    ],
  },
  high_tech_lab: {
    celShadowTint: '#1E3A5F',
    shadowStrength: 0.24,
    lights: [
      {
        id: 'lab_chandelier_cyan',
        color: '#38BDF8',
        pos: [0.5, 0.36, 0.26],
        intensity: 0.95,
        rimBoost: 1.1,
        radius: 1.4,
        pulseMode: 'hologram_sweep',
      },
      {
        id: 'lab_sun_right',
        color: '#FDE68A',
        pos: [0.96, 0.16, 0.35],
        intensity: 0.9,
        rimBoost: 1.05,
        radius: 2.2,
        pulseMode: 'steady',
      },
    ],
  },
  server_vault: {
    celShadowTint: '#0D1B35',
    shadowStrength: 0.44,
    lights: [
      {
        id: 'vault_holo_center',
        color: '#22D3EE',
        pos: [0.5, 0.44, 0.24],
        intensity: 1.35,
        rimBoost: 1.45,
        radius: 1.15,
        pulseMode: 'audio_reactive',
      },
      {
        id: 'vault_gold_core',
        color: '#F59E0B',
        pos: [0.5, 0.44, 0.34],
        intensity: 0.72,
        rimBoost: 0.85,
        radius: 1.0,
        pulseMode: 'hologram_sweep',
      },
    ],
  },
  skytrain_interior: {
    celShadowTint: '#2E2A4A',
    shadowStrength: 0.28,
    lights: [
      {
        id: 'sunset_sun_right',
        color: '#FDBA74',
        pos: [0.96, 0.24, 0.22],
        intensity: 1.2,
        rimBoost: 1.4,
        radius: 2.4,
        pulseMode: 'steady',
      },
      {
        id: 'sunset_sky_left',
        color: '#60A5FA',
        pos: [0.08, 0.15, 0.45],
        intensity: 0.55,
        rimBoost: 0.5,
        radius: 2.6,
        pulseMode: 'steady',
      },
    ],
  },
  cyber_alley: {
    celShadowTint: '#111834',
    shadowStrength: 0.42,
    lights: [
      { id: 'cyber_cyan', color: '#06B6D4', pos: [0.1, 0.3, 0.28], intensity: 1.15, rimBoost: 1.3, radius: 1.5, pulseMode: 'neon_flicker' },
      { id: 'cyber_magenta', color: '#F43F5E', pos: [0.92, 0.42, 0.25], intensity: 0.9, rimBoost: 1.1, radius: 1.4, pulseMode: 'steady' },
    ],
  },
  war_room: {
    celShadowTint: '#0F172A',
    shadowStrength: 0.36,
    lights: [
      { id: 'war_holo', color: '#38BDF8', pos: [0.5, 0.52, 0.28], intensity: 1.1, rimBoost: 1.15, radius: 1.4, pulseMode: 'audio_reactive' },
      { id: 'war_alert', color: '#F97316', pos: [0.15, 0.12, 0.3], intensity: 0.65, rimBoost: 0.8, radius: 1.8, pulseMode: 'steady' },
    ],
  },
  rooftop_rain: {
    celShadowTint: '#0F1E3A',
    shadowStrength: 0.4,
    lights: [
      { id: 'roof_moon', color: '#93C5FD', pos: [0.2, 0.12, 0.26], intensity: 1.0, rimBoost: 1.25, radius: 2.2, pulseMode: 'lightning' },
      { id: 'roof_city', color: '#FB923C', pos: [0.85, 0.78, 0.32], intensity: 0.65, rimBoost: 0.75, radius: 1.8, pulseMode: 'steady' },
    ],
  },
  sunset_bridge: {
    celShadowTint: '#312548',
    shadowStrength: 0.3,
    lights: [
      { id: 'bridge_sun', color: '#FB923C', pos: [0.92, 0.32, 0.22], intensity: 1.25, rimBoost: 1.45, radius: 2.5, pulseMode: 'steady' },
      { id: 'bridge_sky', color: '#93C5FD', pos: [0.1, 0.12, 0.45], intensity: 0.5, rimBoost: 0.45, radius: 2.5, pulseMode: 'steady' },
    ],
  },
  void_interrogation: {
    celShadowTint: '#090D16',
    shadowStrength: 0.48,
    lights: [
      { id: 'void_overhead', color: '#E2E8F0', pos: [0.5, 0.06, 0.28], intensity: 1.15, rimBoost: 1.2, radius: 1.4, pulseMode: 'steady' },
      { id: 'void_amber', color: '#F59E0B', pos: [0.12, 0.5, 0.24], intensity: 0.6, rimBoost: 0.9, radius: 1.3, pulseMode: 'audio_reactive' },
    ],
  },
  office_night: {
    celShadowTint: '#13223F',
    shadowStrength: 0.36,
    lights: [
      { id: 'office_monitor', color: '#60A5FA', pos: [0.22, 0.56, 0.34], intensity: 0.95, rimBoost: 1.0, radius: 1.35, pulseMode: 'steady' },
      { id: 'office_city', color: '#FBBF24', pos: [0.9, 0.28, 0.25], intensity: 0.72, rimBoost: 0.9, radius: 1.7, pulseMode: 'steady' },
    ],
  },
  cafe_rain: {
    celShadowTint: '#2E1E14',
    shadowStrength: 0.28,
    lights: [
      { id: 'cafe_edison', color: '#FCD34D', pos: [0.78, 0.18, 0.34], intensity: 0.95, rimBoost: 1.0, radius: 1.8, pulseMode: 'steady' },
      { id: 'cafe_window', color: '#7DD3FC', pos: [0.06, 0.35, 0.26], intensity: 0.8, rimBoost: 1.05, radius: 1.6, pulseMode: 'steady' },
    ],
  },
  condo_bedroom: {
    celShadowTint: '#161F3D',
    shadowStrength: 0.36,
    lights: [
      { id: 'condo_phone', color: '#93C5FD', pos: [0.42, 0.62, 0.34], intensity: 0.9, rimBoost: 0.85, radius: 1.2, pulseMode: 'audio_reactive' },
      { id: 'condo_lamp', color: '#FDBA74', pos: [0.88, 0.26, 0.28], intensity: 0.7, rimBoost: 0.85, radius: 1.6, pulseMode: 'steady' },
    ],
  },
  bangkok_street: {
    celShadowTint: '#2B1D3D',
    shadowStrength: 0.34,
    lights: [
      { id: 'bkk_neon', color: '#FB923C', pos: [0.88, 0.28, 0.26], intensity: 1.1, rimBoost: 1.25, radius: 1.7, pulseMode: 'neon_flicker' },
      { id: 'bkk_cyan', color: '#38BDF8', pos: [0.1, 0.38, 0.28], intensity: 0.85, rimBoost: 1.05, radius: 1.5, pulseMode: 'steady' },
    ],
  },
  meeting_room: {
    celShadowTint: '#172042',
    shadowStrength: 0.3,
    lights: [
      { id: 'meet_screen', color: '#60A5FA', pos: [0.85, 0.35, 0.32], intensity: 0.92, rimBoost: 1.0, radius: 1.6, pulseMode: 'steady' },
      { id: 'meet_overhead', color: '#E0F2FE', pos: [0.25, 0.1, 0.4], intensity: 0.68, rimBoost: 0.7, radius: 2.0, pulseMode: 'steady' },
    ],
  },
  corridor_door: {
    celShadowTint: '#17233B',
    shadowStrength: 0.36,
    lights: [
      { id: 'corr_door_glow', color: '#FDE68A', pos: [0.86, 0.42, 0.22], intensity: 1.05, rimBoost: 1.25, radius: 1.45, pulseMode: 'steady' },
      { id: 'corr_tube', color: '#BAE6FD', pos: [0.2, 0.12, 0.35], intensity: 0.65, rimBoost: 0.75, radius: 1.8, pulseMode: 'neon_flicker' },
    ],
  },
  thai_night_market: {
    celShadowTint: '#361A14',
    shadowStrength: 0.32,
    lights: [
      { id: 'mkt_lantern', color: '#FB923C', pos: [0.14, 0.22, 0.3], intensity: 1.15, rimBoost: 1.25, radius: 1.7, pulseMode: 'steady' },
      { id: 'mkt_sign', color: '#F472B6', pos: [0.9, 0.34, 0.26], intensity: 0.85, rimBoost: 1.05, radius: 1.5, pulseMode: 'neon_flicker' },
    ],
  },
  daylight_studio: {
    celShadowTint: '#334155',
    shadowStrength: 0.18,
    lights: [
      { id: 'studio_key', color: '#FFFBEB', pos: [0.18, 0.16, 0.42], intensity: 0.95, rimBoost: 0.9, radius: 2.4, pulseMode: 'steady' },
      { id: 'studio_rim', color: '#FDE047', pos: [0.92, 0.28, 0.25], intensity: 0.68, rimBoost: 0.95, radius: 2.0, pulseMode: 'steady' },
    ],
  },
  heritage_mansion: {
    celShadowTint: '#091526',
    shadowStrength: 0.46,
    lights: [
      { id: 'mansion_brass_lamp', color: '#F59E0B', pos: [0.84, 0.34, 0.26], intensity: 1.15, rimBoost: 1.32, radius: 1.55, pulseMode: 'steady' },
      { id: 'mansion_monsoon_lightning', color: '#7DD3FC', pos: [0.12, 0.18, 0.24], intensity: 1.12, rimBoost: 1.4, radius: 2.0, pulseMode: 'lightning' },
    ],
  },
  school_rooftop: {
    celShadowTint: '#1D3A6D',
    shadowStrength: 0.22,
    lights: [
      { id: 'school_sun', color: '#FEF3C7', pos: [0.15, 0.14, 0.3], intensity: 1.1, rimBoost: 1.25, radius: 2.6, pulseMode: 'steady' },
      { id: 'school_sky', color: '#7DD3FC', pos: [0.9, 0.2, 0.45], intensity: 0.62, rimBoost: 0.65, radius: 2.6, pulseMode: 'steady' },
    ],
  },
};

export function hexToRgbUnit(hex: string): [number, number, number] {
  const clean = hex.replace(/^#/, '').trim();
  if (clean.length === 3) {
    const r = parseInt(clean[0] + clean[0], 16) / 255;
    const g = parseInt(clean[1] + clean[1], 16) / 255;
    const b = parseInt(clean[2] + clean[2], 16) / 255;
    return [r, g, b];
  }
  if (clean.length === 6) {
    const r = parseInt(clean.slice(0, 2), 16) / 255;
    const g = parseInt(clean.slice(2, 4), 16) / 255;
    const b = parseInt(clean.slice(4, 6), 16) / 255;
    return [r, g, b];
  }
  return [0.22, 0.74, 0.97];
}

/**
 * Evaluates deterministic per-frame light energy & motion for up to 3 scene lights.
 * Driven strictly by Remotion `frame` + audio `speechEnergy` (0..1) so renders are 100% deterministic.
 */
export function evaluateSceneLights(
  setting: CinemaSetting,
  explicitLights: SceneLightSource[] | undefined,
  frame: number,
  speechEnergy: number,
  overrideShadowTint?: string
): {
  lights: EvaluatedSceneLight[];
  shadowTintRgb: [number, number, number];
  shadowStrength: number;
} {
  const rig = DEFAULT_SETTING_LIGHT_RIGS[setting] || DEFAULT_SETTING_LIGHT_RIGS.cyber_alley;
  const sourceLights = explicitLights && explicitLights.length > 0 ? explicitLights : rig.lights;
  const clampedEnergy = Math.max(0, Math.min(1, speechEnergy));

  const evaluated: EvaluatedSceneLight[] = sourceLights.slice(0, 3).map((l, idx) => {
    let mod = 1.0;
    let dx = 0;
    let dy = 0;

    switch (l.pulseMode) {
      case 'audio_reactive': {
        // Pulses physically with spoken cadence + subtle living carrier oscillation!
        mod = 0.72 + clampedEnergy * 0.68 + 0.08 * Math.sin(frame * 0.28 + idx * 1.9);
        break;
      }
      case 'neon_flicker': {
        // Subtle cinematic street neon hum with occasional micro-flicker dip
        const wave = Math.sin(frame * 0.43 + idx * 2.1) * Math.cos(frame * 1.17);
        const microDip = wave < -0.82 ? 0.74 : 1.0;
        mod = (0.94 + 0.08 * Math.sin(frame * 0.22 + idx)) * microDip;
        break;
      }
      case 'hologram_sweep': {
        // Slow volumetric scan sweep drifting slightly across the subject
        mod = 0.86 + 0.22 * (0.5 + 0.5 * Math.sin(frame * 0.14 + idx * 1.4));
        dx = Math.sin(frame * 0.09 + idx) * 0.06;
        dy = Math.cos(frame * 0.07 + idx) * 0.04;
        break;
      }
      case 'lightning': {
        // Occasional dramatic storm rim flash
        const cycle = (frame + idx * 37) % 140;
        const flash = cycle === 28 || cycle === 31 ? 1.85 : cycle === 29 ? 1.35 : 0.92;
        mod = flash;
        break;
      }
      case 'steady':
      default: {
        mod = 0.97 + 0.03 * Math.sin(frame * 0.08 + idx);
        break;
      }
    }

    return {
      colorRgb: hexToRgbUnit(l.color),
      pos: [l.pos[0] + dx, l.pos[1] + dy, l.pos[2]],
      intensity: l.intensity * mod,
      rimBoost: l.rimBoost * mod,
      radius: l.radius,
    };
  });

  return {
    lights: evaluated,
    shadowTintRgb: hexToRgbUnit(overrideShadowTint || rig.celShadowTint),
    shadowStrength: rig.shadowStrength,
  };
}
