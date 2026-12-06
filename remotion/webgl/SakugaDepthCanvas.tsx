import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AbsoluteFill,
  Easing,
  Img,
  continueRender,
  delayRender,
  interpolate,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import type { CinemaSetting, DepthCameraSpec, SceneLightSource } from '../../shared/cinema-schema';
import { evaluateSceneLights } from '../../shared/sakuga-light';

export interface SakugaDepthCanvasProps {
  /** Base 2D RGB plate (used as fallback & single-layer source) */
  plateSrc: string;
  /** Relative path under public/ to depth pack dir (contains bg_inpainted.jpg, bg_depth.png, fg_layer.png, fg_depth.png, fg_normal.png, depth_full.png) */
  depthPackDir: string;
  /** Depth camera choreography spec */
  depthCamera: DepthCameraSpec;
  /** Normalized progress [0..1] inside the active visual beat */
  beatProgress: number;
  /** Local frame inside beat (for subtle organic handheld breathing) */
  localFrame: number;
  /** Target focal point [0..1, 0..1] */
  focalPoint?: [number, number];
  /** Protect head-to-shoes vertical framing when true */
  holdFullFrame?: boolean;
  /** Optional scene emotional tension [0..10] */
  emotionalTension?: number;
  /** v13.0 SakugaLight™ real-time normal-map cel relighting on foreground actors */
  setting?: CinemaSetting;
  sceneLights?: SceneLightSource[];
  sakugaLightEnabled?: boolean;
  celShadowTint?: string;
  rimLightIntensity?: number;
  speechEnergy?: number;
}

interface DepthPackMeta {
  hasDualLayer: boolean;
  focusFg: number;
  focusMid: number;
  focusBg: number;
  width: number;
  height: number;
  files?: {
    fgNormal?: string | null;
    fgAo?: string | null;
  };
}

const VERT_SRC = `#version 300 es
precision highp float;
const vec2 POS[4] = vec2[4](
  vec2(-1.0, -1.0),
  vec2( 1.0, -1.0),
  vec2(-1.0,  1.0),
  vec2( 1.0,  1.0)
);
out vec2 vUv;
void main() {
  vec2 p = POS[gl_VertexID];
  vUv = vec2(p.x * 0.5 + 0.5, 0.5 - p.y * 0.5);
  gl_Position = vec4(p, 0.0, 1.0);
}
`;

// SakugaDepth v12.0 Dual-Layer 2.5D Parallax Raymarch + 16-Tap Golden-Angle Optical Bokeh Shader
const FRAG_SRC = `#version 300 es
precision highp float;

in vec2 vUv;
out vec4 fragColor;

uniform sampler2D uBgColor;
uniform sampler2D uBgDepth;
uniform sampler2D uFgColor;
uniform sampler2D uFgDepth;
uniform sampler2D uFgNormal;
uniform sampler2D uFgAo;
uniform float uHasDualLayer;
uniform float uHasFgNormal;

// v13.0 SakugaLight™ Multi-Light Relighting Uniforms
uniform int uLightCount;
uniform vec3 uLightPos[3];
uniform vec3 uLightColor[3];
uniform vec3 uLightParams[3];
uniform vec3 uShadowTint;
uniform float uShadowStrength;
uniform float uMasterRim;

uniform vec2 uTexSize;
uniform vec2 uViewportSize;
uniform vec2 uFocalPoint;
uniform float uContainMode;

// 3D Cinema Camera Uniforms
uniform vec2 uCamShift;        // Parallax truck X, Y
uniform float uCamZoom;        // Overall dolly scale
uniform float uVertigoSplit;   // Hitchcock Dolly-Zoom foreground vs background counter-scale
uniform float uFocusDepth;     // Active optical focus depth [0..1]
uniform float uAperturePx;     // Optical bokeh blur radius in pixels
uniform float uParallaxGain;   // Global depth parallax amplitude
// v14.0 SakugaMotion™ Floor-Locked Living Actor Breath & Prosody Impulse on fg_layer
uniform float uFgBreath;
uniform float uFgAccent;      // Organic lens micro-breathing

// Decode 16-bit RG-packed depth [0..1] (1.0 = nearest foreground, 0.0 = far horizon)
float decodeDepth(sampler2D depthTex, vec2 uv) {
  vec4 d = texture(depthTex, clamp(uv, 0.002, 0.998));
  return clamp((d.r * 255.0 + d.g) / 256.0, 0.0, 1.0);
}

// Compute cover/contain aspect-matched UV centered on uFocalPoint
vec2 mapAspectUv(vec2 screenUv) {
  float viewAspect = uViewportSize.x / max(uViewportSize.y, 1.0);
  float texAspect = uTexSize.x / max(uTexSize.y, 1.0);
  vec2 uv = screenUv;

  if (uContainMode > 0.5) {
    // Hold full frame cleanly without slicing shoes/heads
    if (texAspect > viewAspect) {
      float scale = viewAspect / texAspect;
      uv.y = (uv.y - 0.5) / scale + 0.5;
    } else {
      float scale = texAspect / viewAspect;
      uv.x = (uv.x - 0.5) / scale + 0.5;
    }
  } else {
    // Full-bleed cover centered on focal point
    if (texAspect > viewAspect) {
      float ratio = viewAspect / texAspect;
      uv.x = uFocalPoint.x + (uv.x - 0.5) * ratio;
    } else {
      float ratio = texAspect / viewAspect;
      uv.y = uFocalPoint.y + (uv.y - 0.5) * ratio;
    }
  }
  return uv;
}

// Monotone 2-step depth parallax UV solver (zero UV folding or double-vision ghosting!)
vec2 parallaxUv(sampler2D depthTex, vec2 baseUv, vec2 shift, float dollyScale, float refDepth) {
  vec2 centered = (baseUv - uFocalPoint) / max(dollyScale, 0.5) + uFocalPoint;
  float d0 = decodeDepth(depthTex, centered);
  float rel0 = clamp(d0 - refDepth, -0.65, 0.65);
  vec2 uv1 = centered - shift * (rel0 * uParallaxGain) - (centered - uFocalPoint) * (rel0 * uVertigoSplit);
  // Single damped refinement step locks edges sharply without overshooting across depth cliffs
  float d1 = mix(d0, decodeDepth(depthTex, uv1), 0.55);
  float rel1 = clamp(d1 - refDepth, -0.65, 0.65);
  return centered - shift * (rel1 * uParallaxGain) - (centered - uFocalPoint) * (rel1 * uVertigoSplit);
}

// 32-tap Creamy Gaussian Golden-Angle Optical Bokeh (zero dot-ring artifacts on anime lineart!)
vec4 sampleOpticalBokeh(
  sampler2D colorTex,
  sampler2D depthTex,
  vec2 uv,
  float centerDepth,
  float maxBlurPx,
  bool isAlphaLayer
) {
  vec4 centerCol = texture(colorTex, clamp(uv, 0.002, 0.998));
  if (maxBlurPx < 0.35) {
    return centerCol;
  }

  float coc = clamp(abs(centerDepth - uFocusDepth) * 2.25, 0.0, 1.0);
  // Wide crisp dead-zone around active focus plane keeps subjects razor-sharp
  coc = smoothstep(0.11, 1.0, coc);
  float radiusPx = coc * min(maxBlurPx, 8.0);
  if (radiusPx < 0.45) {
    return centerCol;
  }

  vec2 texel = 1.0 / max(uTexSize, vec2(1.0));
  vec4 acc = centerCol;
  float totalW = 1.0;

  const float GOLDEN_ANGLE = 2.39996323;
  for (int i = 1; i <= 32; i++) {
    float fi = float(i);
    float rNorm = sqrt(fi / 32.0);
    float r = rNorm * radiusPx;
    float ang = fi * GOLDEN_ANGLE;
    vec2 tapUv = clamp(uv + vec2(cos(ang), sin(ang)) * r * texel, 0.002, 0.998);
    vec4 tapCol = texture(colorTex, tapUv);
    float tapDepth = decodeDepth(depthTex, tapUv);

    // Gaussian radial envelope eliminates discrete ring dots completely!
    float radialW = exp(-rNorm * rNorm * 1.45);
    float depthDiff = tapDepth - centerDepth;
    float w = radialW * (isAlphaLayer
      ? (tapCol.a > 0.05 ? 1.0 : 0.08)
      : (depthDiff < 0.22 ? 1.0 : 0.3));

    float lum = dot(tapCol.rgb, vec3(0.299, 0.587, 0.114));
    float specBoost = 1.0 + smoothstep(0.76, 0.99, lum) * 0.32 * coc;

    acc += tapCol * (w * specBoost);
    totalW += w * specBoost;
  }
  return acc / max(totalW, 0.0001);
}

void main() {
  vec2 baseUv = mapAspectUv(vUv);

  // Subtle edge vignette letterbox fade when in contain mode outside [0..1]
  if (uContainMode > 0.5 && (baseUv.x < 0.0 || baseUv.x > 1.0 || baseUv.y < 0.0 || baseUv.y > 1.0)) {
    fragColor = vec4(0.012, 0.02, 0.035, 1.0);
    return;
  }

  // Unified depth projection ensures ZERO seam at continuous floor-to-ankle contacts
  // while depth cliffs (characters over far walls/sky) separate dramatically in true 3D!
  vec2 bgUv = parallaxUv(uBgDepth, baseUv, uCamShift, uCamZoom, uFocusDepth);
  float bgD = decodeDepth(uBgDepth, bgUv);
  vec4 bgCol = sampleOpticalBokeh(uBgColor, uBgDepth, bgUv, bgD, uAperturePx, false);

  if (uHasDualLayer < 0.5) {
    fragColor = vec4(bgCol.rgb, 1.0);
    return;
  }

  // Layer 2: Separated Foreground Characters gliding cleanly OVER inpainted background!
  vec2 fgUv = parallaxUv(uFgDepth, baseUv, uCamShift, uCamZoom, uFocusDepth);
  // v14.0 SakugaMotion™: Subtle living breath & vocal emphasis upper-body impulse,
  // strictly damped to 0.0 near ankles/floor (vUv.y > 0.72) so feet stay 100% locked!
  float upperMask = smoothstep(0.74, 0.28, fgUv.y);
  fgUv.y += (uFgBreath * 0.0022 + uFgAccent * 0.0042) * upperMask;
  fgUv.x -= (uFgAccent * 0.0028 * sign(fgUv.x - 0.5)) * upperMask;
  float fgD = decodeDepth(uFgDepth, fgUv);
  vec4 fgCol = sampleOpticalBokeh(uFgColor, uFgDepth, fgUv, fgD, uAperturePx * 0.85, true);

  // v13.0 SakugaLight™: Ink-Preserving Normal-Map Anime Cel Relighting + Audio-Reactive Fresnel Rim Bloom!
  vec3 litFgRgb = fgCol.rgb;
  if (uHasFgNormal > 0.5 && uLightCount > 0 && fgCol.a > 0.02) {
    vec3 N = normalize(texture(uFgNormal, clamp(fgUv, 0.002, 0.998)).rgb * 2.0 - 1.0);
    float ao = texture(uFgAo, clamp(fgUv, 0.002, 0.998)).r;
    float fresnel = pow(clamp(1.0 - max(N.z, 0.0), 0.0, 1.0), 2.75);
    // Ink-preserving gate keeps black anime outlines & dark shadows razor-deep!
    float baseLuma = dot(fgCol.rgb, vec3(0.299, 0.587, 0.114));
    float inkProtect = smoothstep(0.05, 0.24, baseLuma);

    float totalCelLit = 0.0;
    vec3 keyLift = vec3(0.0);
    vec3 rimGlow = vec3(0.0);

    for (int i = 0; i < 3; i++) {
      if (i >= uLightCount) break;
      vec3 lPos = uLightPos[i];
      vec3 lCol = uLightColor[i];
      float lInt = uLightParams[i].x;
      float lRim = uLightParams[i].y;
      float lRad = max(uLightParams[i].z, 0.25);

      vec3 delta = vec3(lPos.xy - vUv, lPos.z);
      float dist = length(delta.xy);
      float atten = clamp(1.0 - (dist / lRad) * 0.62, 0.25, 1.0);
      vec3 L = normalize(delta);

      float ndl = dot(N, L);
      float celBand = smoothstep(-0.10, 0.22, ndl);
      totalCelLit = max(totalCelLit, celBand * clamp(lInt * atten, 0.0, 1.0));

      float keyBand = smoothstep(0.20, 0.72, ndl);
      keyLift += lCol * (keyBand * lInt * atten * 0.14 * uMasterRim * inkProtect);

      vec2 nxy = length(N.xy) > 0.001 ? normalize(N.xy) : vec2(0.0);
      vec2 lxy = length(L.xy) > 0.001 ? normalize(L.xy) : vec2(0.0);
      float dirAlign = smoothstep(0.02, 0.68, dot(nxy, lxy));
      rimGlow += lCol * (fresnel * dirAlign * lRim * atten * 0.74 * uMasterRim * mix(0.32, 1.0, inkProtect));
    }

    // Apply rich 2-tone anime shadow multiply on unlit side + ink-protected luminous key/rim on lit side
    float shAmt = clamp((1.0 - totalCelLit) * uShadowStrength * 0.65 + (1.0 - ao) * 0.24, 0.0, 0.46);
    vec3 shMult = mix(vec3(1.0), mix(uShadowTint, vec3(0.45, 0.54, 0.70), 0.35), shAmt);
    litFgRgb = litFgRgb * shMult;
    vec3 addGlow = clamp(keyLift + rimGlow, 0.0, 0.78);
    litFgRgb = 1.0 - (1.0 - litFgRgb) * (1.0 - addGlow);
  }

  // Crisp premultiplied-safe alpha blend with subtle edge contrast preservation
  float alpha = clamp(fgCol.a, 0.0, 1.0);
  vec3 finalRgb = mix(bgCol.rgb, litFgRgb, alpha);

  // Subtle depth-cued atmospheric aerial perspective (adds subtle cinema room air between FG and far BG)
  float aerial = smoothstep(0.32, 0.04, bgD) * (1.0 - alpha) * 0.055;
  finalRgb = mix(finalRgb, finalRgb * vec3(0.92, 0.98, 1.08) + vec3(0.01, 0.025, 0.045), aerial);

  fragColor = vec4(finalRgb, 1.0);
}
`;

function compileShader(gl: WebGL2RenderingContext, type: number, src: string): WebGLShader {
  const sh = gl.createShader(type);
  if (!sh) throw new Error('WebGL2 createShader failed');
  gl.shaderSource(sh, src);
  gl.compileShader(sh);
  if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
    const log = gl.getShaderInfoLog(sh) || 'unknown shader error';
    gl.deleteShader(sh);
    throw new Error(`SakugaDepth GLSL compile error: ${log}`);
  }
  return sh;
}

function createProgram(gl: WebGL2RenderingContext): WebGLProgram {
  const vs = compileShader(gl, gl.VERTEX_SHADER, VERT_SRC);
  const fs = compileShader(gl, gl.FRAGMENT_SHADER, FRAG_SRC);
  const prog = gl.createProgram();
  if (!prog) throw new Error('WebGL2 createProgram failed');
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    const log = gl.getProgramInfoLog(prog) || 'unknown link error';
    gl.deleteProgram(prog);
    throw new Error(`SakugaDepth GLSL link error: ${log}`);
  }
  gl.deleteShader(vs);
  gl.deleteShader(fs);
  return prog;
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new window.Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = (err) => reject(err);
    img.src = src;
  });
}

function uploadTexture(
  gl: WebGL2RenderingContext,
  unit: number,
  img: HTMLImageElement | null
): WebGLTexture {
  const tex = gl.createTexture()!;
  gl.activeTexture(gl.TEXTURE0 + unit);
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  if (img) {
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
  } else {
    const blank = new Uint8Array([0, 0, 0, 0]);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, blank);
  }
  return tex;
}

function computeDepthCameraPose(
  spec: DepthCameraSpec,
  meta: DepthPackMeta | null,
  pRaw: number,
  localFrame: number,
  isVertical: boolean,
  tension: number
) {
  const p = Math.max(0, Math.min(1, pRaw));
  const ease = Easing.inOut(Easing.cubic)(p);
  const strength = spec.parallaxStrength ?? 1.0;

  // Base safe margin zoom so edge clamping never shows during parallax truck
  let zoom = 1.055;
  let shiftX = 0;
  let shiftY = 0;
  let vertigoSplit = 0;

  const defaultFg = meta?.focusFg ?? 0.68;
  const defaultBg = meta?.focusBg ?? 0.22;
  let focusDepth = interpolate(
    ease,
    [0, 1],
    [spec.focusDepthStart ?? defaultFg, spec.focusDepthEnd ?? defaultFg]
  );
  let aperture = spec.apertureBlurPx ?? 5.5;

  const swayAmp = tension >= 8 ? 0.0045 : 0.0025;
  const swayX = Math.sin(localFrame * 0.085) * swayAmp;
  const swayY = Math.cos(localFrame * 0.07) * (swayAmp * 0.75);

  switch (spec.motionPreset) {
    case 'truck_left': {
      zoom = interpolate(ease, [0, 1], [1.06, 1.095]);
      shiftX = interpolate(ease, [0, 1], [0.036, -0.036]) * (isVertical ? 0.85 : 1.0);
      shiftY = interpolate(ease, [0, 1], [0.004, -0.006]);
      break;
    }
    case 'truck_right': {
      zoom = interpolate(ease, [0, 1], [1.06, 1.095]);
      shiftX = interpolate(ease, [0, 1], [-0.036, 0.036]) * (isVertical ? 0.85 : 1.0);
      shiftY = interpolate(ease, [0, 1], [-0.004, 0.006]);
      break;
    }
    case 'orbit_subtle': {
      const ang = interpolate(ease, [0, 1], [-0.55, 0.55]);
      zoom = interpolate(ease, [0, 1], [1.065, 1.11]);
      shiftX = Math.sin(ang) * 0.044 * (isVertical ? 0.82 : 1.0);
      shiftY = (1 - Math.cos(ang)) * 0.022 - 0.008;
      break;
    }
    case 'vertigo_dolly_zoom': {
      // Hitchcock Vertigo Effect: smooth perspective compression between actors and deep background!
      zoom = interpolate(ease, [0, 1], [1.055, 1.115]);
      vertigoSplit = interpolate(ease, [0, 1], [0.0, 0.088 * (spec.dollyZoomStrength ?? 1.0)]);
      shiftX = Math.sin(p * Math.PI) * 0.018;
      shiftY = interpolate(ease, [0, 1], [0.006, -0.01]);
      focusDepth = spec.focusDepthStart ?? defaultFg;
      aperture = Math.min(7.5, Math.max(aperture, 6.2));
      break;
    }
    case 'rack_focus_fg_to_bg': {
      // Smooth cinema lens pull from razor-sharp foreground actors to crisp glowing background!
      zoom = interpolate(ease, [0, 1], [1.055, 1.105]);
      shiftX = interpolate(ease, [0, 1], [-0.022, 0.022]);
      shiftY = interpolate(ease, [0, 1], [0.008, -0.012]);
      focusDepth = interpolate(
        Easing.inOut(Easing.quad)(p),
        [0, 0.22, 0.78, 1],
        [spec.focusDepthStart ?? defaultFg, spec.focusDepthStart ?? defaultFg, spec.focusDepthEnd ?? defaultBg, spec.focusDepthEnd ?? defaultBg]
      );
      aperture = Math.min(7.5, Math.max(aperture, 6.8));
      break;
    }
    case 'rack_focus_bg_to_fg': {
      // Opens dreamy on sharp background architecture, then snaps razor-sharp onto foreground characters!
      zoom = interpolate(ease, [0, 1], [1.10, 1.055]);
      shiftX = interpolate(ease, [0, 1], [0.024, -0.02]);
      shiftY = interpolate(ease, [0, 1], [-0.01, 0.008]);
      focusDepth = interpolate(
        Easing.inOut(Easing.quad)(p),
        [0, 0.22, 0.72, 1],
        [spec.focusDepthStart ?? defaultBg, spec.focusDepthStart ?? defaultBg, spec.focusDepthEnd ?? defaultFg, spec.focusDepthEnd ?? defaultFg]
      );
      aperture = Math.max(aperture, 9.5);
      break;
    }
    case 'dolly_push_3d':
    default: {
      // True 3D Dolly Push-In: subtle forward glide + gentle parallax separation
      zoom = interpolate(ease, [0, 1], [1.045, 1.125]);
      shiftX = interpolate(ease, [0, 1], [-0.018, 0.018]) * (isVertical ? 0.85 : 1.0);
      shiftY = interpolate(ease, [0, 1], [0.012, -0.014]);
      vertigoSplit = interpolate(ease, [0, 1], [0.0, 0.065]);
      break;
    }
  }

  return {
    zoom,
    shiftX: shiftX + swayX,
    shiftY: shiftY + swayY,
    vertigoSplit,
    focusDepth: Math.max(0.02, Math.min(0.98, focusDepth)),
    aperture,
    parallaxGain: strength,
  };
}

/**
 * SakugaDepth™ v12.0 — Pure WebGL2 2.5D Neural Depth-Parallax & Optical Bokeh Renderer
 * Renders any painted 2D plate with true 3D foreground/background separation, Hitchcock Dolly-Zoom,
 * and f/1.4 Optical Bokeh Rack Focus deterministically synced to Remotion's useCurrentFrame().
 */
export const SakugaDepthCanvas: React.FC<SakugaDepthCanvasProps> = ({
  plateSrc,
  depthPackDir,
  depthCamera,
  beatProgress,
  localFrame,
  focalPoint = [0.5, 0.45],
  holdFullFrame = false,
  emotionalTension = 7,
  setting = 'cyber_alley',
  sceneLights,
  sakugaLightEnabled = true,
  celShadowTint,
  rimLightIntensity = 0.85,
  speechEnergy = 0,
}) => {
  const { width, height } = useVideoConfig();
  const isVertical = height > width;
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [fallbackMode, setFallbackMode] = useState(false);

  const cleanDir = depthPackDir.replace(/^\/+/, '').replace(/\/+$/, '');
  const urls = useMemo(
    () => ({
      meta: staticFile(`${cleanDir}/meta.json`),
      bgInpainted: staticFile(`${cleanDir}/bg_inpainted.jpg`),
      bgDepth: staticFile(`${cleanDir}/bg_depth.png`),
      depthFull: staticFile(`${cleanDir}/depth_full.png`),
      fgLayer: staticFile(`${cleanDir}/fg_layer.png`),
      fgDepth: staticFile(`${cleanDir}/fg_depth.png`),
      fgNormal: staticFile(`${cleanDir}/fg_normal.png`),
      fgAo: staticFile(`${cleanDir}/fg_ao.png`),
    }),
    [cleanDir]
  );

  // Store initialized WebGL2 resources across frames without re-uploading textures
  const glStateRef = useRef<{
    gl: WebGL2RenderingContext;
    program: WebGLProgram;
    meta: DepthPackMeta;
    hasFgNormal: boolean;
    texSize: [number, number];
    uniforms: Record<string, WebGLUniformLocation | null>;
    textures: WebGLTexture[];
  } | null>(null);

  const [readyToken, setReadyToken] = useState(0);

  useEffect(() => {
    let cancelled = false;
    const handle = delayRender(`SakugaDepth load: ${cleanDir}`);

    async function initWebGL() {
      try {
        const canvas = canvasRef.current;
        if (!canvas) throw new Error('Canvas ref missing');

        const gl = canvas.getContext('webgl2', {
          alpha: false,
          antialias: true,
          preserveDrawingBuffer: true,
          powerPreference: 'high-performance',
        });
        if (!gl) throw new Error('WebGL2 context unavailable');

        const metaRes = await fetch(urls.meta);
        if (!metaRes.ok) throw new Error(`Missing depth pack meta: ${urls.meta}`);
        const meta = (await metaRes.json()) as DepthPackMeta;

        const useDual = Boolean(meta.hasDualLayer);
        const wantFgNormal = useDual && Boolean(meta.files?.fgNormal);
        const [bgImg, bgDepthImg, fgImg, fgDepthImg, fgNormalImg, fgAoImg] = await Promise.all([
          loadImage(useDual ? urls.bgInpainted : plateSrc),
          loadImage(useDual ? urls.bgDepth : urls.depthFull),
          useDual ? loadImage(urls.fgLayer) : Promise.resolve(null),
          useDual ? loadImage(urls.fgDepth) : Promise.resolve(null),
          wantFgNormal ? loadImage(urls.fgNormal).catch(() => null) : Promise.resolve(null),
          wantFgNormal && meta.files?.fgAo ? loadImage(urls.fgAo).catch(() => null) : Promise.resolve(null),
        ]);

        if (cancelled) return;

        const program = createProgram(gl);
        gl.useProgram(program);

        const textures = [
          uploadTexture(gl, 0, bgImg),
          uploadTexture(gl, 1, bgDepthImg),
          uploadTexture(gl, 2, fgImg),
          uploadTexture(gl, 3, fgDepthImg),
          uploadTexture(gl, 4, fgNormalImg),
          uploadTexture(gl, 5, fgAoImg),
        ];

        const names = [
          'uBgColor',
          'uBgDepth',
          'uFgColor',
          'uFgDepth',
          'uFgNormal',
          'uFgAo',
          'uHasDualLayer',
          'uHasFgNormal',
          'uLightCount',
          'uLightPos',
          'uLightColor',
          'uLightParams',
          'uShadowTint',
          'uShadowStrength',
          'uMasterRim',
          'uTexSize',
          'uViewportSize',
          'uFocalPoint',
          'uContainMode',
          'uCamShift',
          'uCamZoom',
          'uVertigoSplit',
          'uFocusDepth',
          'uAperturePx',
          'uParallaxGain',
          'uFgBreath',
          'uFgAccent',
        ];
        const uniforms: Record<string, WebGLUniformLocation | null> = {};
        for (const n of names) {
          uniforms[n] = gl.getUniformLocation(program, n);
        }

        gl.uniform1i(uniforms.uBgColor, 0);
        gl.uniform1i(uniforms.uBgDepth, 1);
        gl.uniform1i(uniforms.uFgColor, 2);
        gl.uniform1i(uniforms.uFgDepth, 3);
        gl.uniform1i(uniforms.uFgNormal, 4);
        gl.uniform1i(uniforms.uFgAo, 5);

        glStateRef.current = {
          gl,
          program,
          meta,
          hasFgNormal: Boolean(fgNormalImg),
          texSize: [bgImg.naturalWidth || meta.width || 1080, bgImg.naturalHeight || meta.height || 1920],
          uniforms,
          textures,
        };
        setReadyToken((t) => t + 1);
        continueRender(handle);
      } catch (err) {
        console.warn('[SakugaDepth] Falling back to 2D plate:', err);
        if (!cancelled) setFallbackMode(true);
        continueRender(handle);
      }
    }

    initWebGL();

    return () => {
      cancelled = true;
      const st = glStateRef.current;
      if (st) {
        for (const t of st.textures) st.gl.deleteTexture(t);
        st.gl.deleteProgram(st.program);
        glStateRef.current = null;
      }
    };
  }, [cleanDir, plateSrc, urls]);

  // Synchronously draw deterministic frame on every Remotion tick!
  const frame = useCurrentFrame();
  useEffect(() => {
    const st = glStateRef.current;
    if (!st || fallbackMode) return;
    const { gl, program, meta, hasFgNormal, texSize, uniforms } = st;

    const pose = computeDepthCameraPose(
      depthCamera,
      meta,
      beatProgress,
      localFrame,
      isVertical,
      emotionalTension
    );

    const lightEval = evaluateSceneLights(setting, sceneLights, frame, speechEnergy, celShadowTint);
    const posArr = new Float32Array(9);
    const colArr = new Float32Array(9);
    const parArr = new Float32Array(9);
    lightEval.lights.forEach((l, i) => {
      posArr[i * 3] = l.pos[0];
      posArr[i * 3 + 1] = l.pos[1];
      posArr[i * 3 + 2] = l.pos[2];
      colArr[i * 3] = l.colorRgb[0];
      colArr[i * 3 + 1] = l.colorRgb[1];
      colArr[i * 3 + 2] = l.colorRgb[2];
      parArr[i * 3] = l.intensity;
      parArr[i * 3 + 1] = l.rimBoost;
      parArr[i * 3 + 2] = l.radius;
    });

    gl.viewport(0, 0, width, height);
    gl.useProgram(program);
    gl.uniform1f(uniforms.uHasDualLayer, meta.hasDualLayer ? 1.0 : 0.0);
    gl.uniform1f(uniforms.uHasFgNormal, hasFgNormal && sakugaLightEnabled ? 1.0 : 0.0);
    gl.uniform1i(uniforms.uLightCount, sakugaLightEnabled ? lightEval.lights.length : 0);
    gl.uniform3fv(uniforms.uLightPos, posArr);
    gl.uniform3fv(uniforms.uLightColor, colArr);
    gl.uniform3fv(uniforms.uLightParams, parArr);
    gl.uniform3f(uniforms.uShadowTint, lightEval.shadowTintRgb[0], lightEval.shadowTintRgb[1], lightEval.shadowTintRgb[2]);
    gl.uniform1f(uniforms.uShadowStrength, lightEval.shadowStrength);
    gl.uniform1f(uniforms.uMasterRim, Math.max(0.25, rimLightIntensity));
    gl.uniform2f(uniforms.uTexSize, texSize[0], texSize[1]);
    gl.uniform2f(uniforms.uViewportSize, width, height);
    gl.uniform2f(uniforms.uFocalPoint, focalPoint[0], focalPoint[1]);
    // Use cover mode on matching aspect ratio (e.g. 9:16 plate on 9:16 canvas) and contain only if aspect differs wildly
    const aspectDiff = Math.abs(texSize[0] / texSize[1] - width / height);
    const useContain = holdFullFrame && aspectDiff > 0.28 ? 1.0 : 0.0;
    gl.uniform1f(uniforms.uContainMode, useContain);
    gl.uniform2f(uniforms.uCamShift, pose.shiftX, pose.shiftY);
    gl.uniform1f(uniforms.uCamZoom, pose.zoom);
    gl.uniform1f(uniforms.uVertigoSplit, pose.vertigoSplit);
    gl.uniform1f(uniforms.uFocusDepth, pose.focusDepth);
    gl.uniform1f(uniforms.uAperturePx, pose.aperture);
    gl.uniform1f(uniforms.uParallaxGain, pose.parallaxGain);
    // 12fps On-Twos quantized breath & prosody accent for authentic anime acting cadence!
    const actF = Math.floor(frame / 2) * 2;
    gl.uniform1f(uniforms.uFgBreath, Math.sin(actF * 0.14));
    gl.uniform1f(uniforms.uFgAccent, Math.max(0, speechEnergy - 0.35) * 1.4);

    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }, [
    readyToken,
    fallbackMode,
    frame,
    beatProgress,
    localFrame,
    width,
    height,
    isVertical,
    depthCamera,
    focalPoint,
    holdFullFrame,
    emotionalTension,
    setting,
    sceneLights,
    sakugaLightEnabled,
    celShadowTint,
    rimLightIntensity,
    speechEnergy,
  ]);

  if (fallbackMode) {
    return (
      <AbsoluteFill style={{ overflow: 'hidden' }}>
        <Img
          src={plateSrc}
          style={{
            width: '100%',
            height: '100%',
            objectFit: holdFullFrame ? 'contain' : 'cover',
            objectPosition: `${(focalPoint[0] * 100).toFixed(1)}% ${(focalPoint[1] * 100).toFixed(1)}%`,
          }}
        />
      </AbsoluteFill>
    );
  }

  return (
    <AbsoluteFill style={{ backgroundColor: '#030509', overflow: 'hidden' }}>
      <canvas
        ref={canvasRef}
        width={width}
        height={height}
        style={{ width: '100%', height: '100%', display: 'block' }}
      />
    </AbsoluteFill>
  );
};
