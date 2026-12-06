import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  continueRender,
  delayRender,
  staticFile,
  useCurrentFrame,
} from 'remotion';
import type { CinemaSetting, SceneLightSource } from '../../shared/cinema-schema';
import { evaluateSceneLights } from '../../shared/sakuga-light';

export interface SakugaLightOverlayProps {
  /** Base alpha-masked sprite URL (already resolved via staticFile) */
  spriteUrl: string;
  /** Relative path under public/ to tangent-space normal.png */
  normalMapRelPath: string;
  /** Optional relative path under public/ to ao_mask.png */
  aoMaskRelPath?: string;
  /** Scene setting for automatic theatrical lighting preset */
  setting: CinemaSetting;
  /** Optional shot-level custom lights overriding setting defaults */
  sceneLights?: SceneLightSource[];
  /** Optional cel shadow tint override */
  celShadowTint?: string;
  /** Master rim/key intensity [0..1] from shot.lighting.rimLightIntensity */
  rimLightIntensity?: number;
  /** Live audio speech energy [0..1] for audio_reactive hologram/neon pulsing */
  speechEnergy?: number;
  /** True when the actor container is horizontally mirrored (scaleX(-1)) so world lights stay true! */
  flipX?: boolean;
  /** Normalized actor stage X position [0..1] so directional vector aims accurately from world lights */
  actorStageX?: number;
  /** Width & height of sprite box in pixels */
  boxW: number;
  boxH: number;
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

// Dual-Pass Anime Cel Relighting Shader:
// uPassMode = 0 -> Multiply Pass (2-tone cool/warm anime shadow band + soft AO crevices)
// uPassMode = 1 -> Screen Pass (directional key tint lift + razor-sharp colored Fresnel Rim Bloom)
const FRAG_SRC = `#version 300 es
precision highp float;

in vec2 vUv;
out vec4 fragColor;

uniform sampler2D uSpriteTex;
uniform sampler2D uNormalTex;
uniform sampler2D uAoTex;
uniform float uHasAo;

uniform int uPassMode;
uniform int uLightCount;
uniform vec3 uLightPos[3];
uniform vec3 uLightColor[3];
uniform vec3 uLightParams[3]; // x = intensity, y = rimBoost, z = radius
uniform vec3 uShadowTint;
uniform float uShadowStrength;
uniform float uMasterRim;
uniform float uActorStageX;
uniform float uFlipX;

void main() {
  vec4 sp = texture(uSpriteTex, vUv);
  float alpha = sp.a;
  if (alpha < 0.02) {
    fragColor = uPassMode == 0 ? vec4(1.0, 1.0, 1.0, 0.0) : vec4(0.0, 0.0, 0.0, 0.0);
    return;
  }

  vec3 nEnc = texture(uNormalTex, vUv).rgb;
  vec3 N = normalize(nEnc * 2.0 - 1.0);
  float ao = uHasAo > 0.5 ? texture(uAoTex, vUv).r : 1.0;

  // Map sprite-local UV to approximate world stage coordinates (accounting for mirror flip!)
  float localX = uFlipX > 0.5 ? (1.0 - vUv.x) : vUv.x;
  vec2 worldPos = vec2(uActorStageX + (localX - 0.5) * 0.42, 0.14 + vUv.y * 0.78);

  float totalCelLit = 0.0;
  vec3 keyBounce = vec3(0.0);
  vec3 rimAccum = vec3(0.0);

  // Crisp anime Fresnel rim: tighter exponent (2.75) yields razor-sharp ufotable light ribbons, never milky wash!
  float fresnel = pow(clamp(1.0 - max(N.z, 0.0), 0.0, 1.0), 2.75);
  // Protect black anime ink outlines from washing out into milky grey!
  float baseLuma = dot(sp.rgb, vec3(0.299, 0.587, 0.114));
  float inkProtect = smoothstep(0.05, 0.22, baseLuma);

  for (int i = 0; i < 3; i++) {
    if (i >= uLightCount) break;
    vec3 lPos = uLightPos[i];
    vec3 lCol = uLightColor[i];
    float lInt = uLightParams[i].x;
    float lRim = uLightParams[i].y;
    float lRad = max(uLightParams[i].z, 0.2);

    vec3 deltaWorld = vec3(lPos.xy - worldPos, lPos.z);
    // Transform light direction into sprite-local normal space when flipped!
    if (uFlipX > 0.5) {
      deltaWorld.x = -deltaWorld.x;
    }

    float dist = length(deltaWorld.xy);
    float atten = clamp(1.0 - (dist / lRad) * 0.65, 0.25, 1.0);
    vec3 L = normalize(deltaWorld);

    // 1. Crisp 2-tone Japanese Anime Cel Lighting Band (not muddy 3D Lambert!)
    float ndl = dot(N, L);
    float celBand = smoothstep(-0.08, 0.22, ndl);
    totalCelLit = max(totalCelLit, celBand * clamp(lInt * atten, 0.0, 1.0));

    // 2. Ink-protected colored key bounce along lit cheeks, hair & jacket folds
    float keyBand = smoothstep(0.22, 0.72, ndl);
    keyBounce += lCol * (keyBand * lInt * atten * 0.15 * uMasterRim * inkProtect);

    // 3. Makoto Shinkai / ufotable Directional Fresnel Rim Glow (strictly on light-facing silhouette!)
    vec2 nxy = length(N.xy) > 0.001 ? normalize(N.xy) : vec2(0.0);
    vec2 lxy = length(L.xy) > 0.001 ? normalize(L.xy) : vec2(0.0);
    float dirAlign = smoothstep(0.02, 0.68, dot(nxy, lxy));
    rimAccum += lCol * (fresnel * dirAlign * lRim * atten * 0.72 * uMasterRim * mix(0.35, 1.0, inkProtect));
  }

  if (uPassMode == 0) {
    // MULTIPLY PASS: Deep rich anime shadow band on unlit side + subtle chin/collar AO crevices
    float shadowAmt = (1.0 - clamp(totalCelLit, 0.0, 1.0)) * uShadowStrength;
    float aoDark = (1.0 - ao) * 0.34;
    float combined = clamp(shadowAmt + aoDark, 0.0, 0.58);
    vec3 multColor = mix(vec3(1.0), mix(uShadowTint, vec3(0.45, 0.52, 0.68), 0.35), combined);
    fragColor = vec4(mix(vec3(1.0), multColor, alpha), alpha);
  } else {
    // SCREEN PASS: Hard alpha^2 gate suppresses feathered neck-cut seams completely!
    float cleanMask = alpha * alpha;
    vec3 screenCol = clamp((keyBounce + rimAccum) * cleanMask, 0.0, 0.85);
    fragColor = vec4(screenCol, cleanMask);
  }
}
`;

function compile(gl: WebGL2RenderingContext, type: number, src: string): WebGLShader {
  const sh = gl.createShader(type)!;
  gl.shaderSource(sh, src);
  gl.compileShader(sh);
  if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
    throw new Error(`SakugaLight GLSL compile: ${gl.getShaderInfoLog(sh)}`);
  }
  return sh;
}

function makeProg(gl: WebGL2RenderingContext): WebGLProgram {
  const vs = compile(gl, gl.VERTEX_SHADER, VERT_SRC);
  const fs = compile(gl, gl.FRAGMENT_SHADER, FRAG_SRC);
  const p = gl.createProgram()!;
  gl.attachShader(p, vs);
  gl.attachShader(p, fs);
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
    throw new Error(`SakugaLight GLSL link: ${gl.getProgramInfoLog(p)}`);
  }
  gl.deleteShader(vs);
  gl.deleteShader(fs);
  return p;
}

function loadImg(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const im = new window.Image();
    im.crossOrigin = 'anonymous';
    im.onload = () => resolve(im);
    im.onerror = reject;
    im.src = src;
  });
}

function uploadTex(gl: WebGL2RenderingContext, unit: number, img: HTMLImageElement | null): WebGLTexture {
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
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([255, 255, 255, 255]));
  }
  return tex;
}

interface PassCtx {
  gl: WebGL2RenderingContext;
  prog: WebGLProgram;
  textures: WebGLTexture[];
  hasAo: boolean;
  u: Record<string, WebGLUniformLocation | null>;
}

function initPass(
  canvas: HTMLCanvasElement,
  spImg: HTMLImageElement,
  normImg: HTMLImageElement,
  aoImg: HTMLImageElement | null
): PassCtx | null {
  const gl = canvas.getContext('webgl2', {
    alpha: true,
    premultipliedAlpha: false,
    antialias: true,
    preserveDrawingBuffer: true,
  });
  if (!gl) return null;
  const prog = makeProg(gl);
  gl.useProgram(prog);
  const textures = [
    uploadTex(gl, 0, spImg),
    uploadTex(gl, 1, normImg),
    uploadTex(gl, 2, aoImg),
  ];
  const names = [
    'uSpriteTex', 'uNormalTex', 'uAoTex', 'uHasAo', 'uPassMode',
    'uLightCount', 'uLightPos', 'uLightColor', 'uLightParams',
    'uShadowTint', 'uShadowStrength', 'uMasterRim', 'uActorStageX', 'uFlipX',
  ];
  const u: Record<string, WebGLUniformLocation | null> = {};
  for (const n of names) u[n] = gl.getUniformLocation(prog, n);
  gl.uniform1i(u.uSpriteTex, 0);
  gl.uniform1i(u.uNormalTex, 1);
  gl.uniform1i(u.uAoTex, 2);
  return { gl, prog, textures, hasAo: Boolean(aoImg), u };
}

/**
 * SakugaLight™ v13.0 — Real-Time 2D Normal-Map Anime Cel Relighting Overlay
 * Renders both 2-tone cel shadow/AO (multiply) and colored Fresnel rim light (screen)
 * straight over a Live2D v7 sprite + animated mouth/eyelids!
 */
export const SakugaLightOverlay: React.FC<SakugaLightOverlayProps> = ({
  spriteUrl,
  normalMapRelPath,
  aoMaskRelPath,
  setting,
  sceneLights,
  celShadowTint,
  rimLightIntensity = 0.85,
  speechEnergy = 0,
  flipX = false,
  actorStageX = 0.5,
  boxW,
  boxH,
}) => {
  const frame = useCurrentFrame();
  const multRef = useRef<HTMLCanvasElement | null>(null);
  const screenRef = useRef<HTMLCanvasElement | null>(null);
  const ctxsRef = useRef<{ mult: PassCtx; screen: PassCtx } | null>(null);
  const [ready, setReady] = useState(0);
  const [disabled, setDisabled] = useState(false);

  // Render lighting canvas at crisp 512px-tall resolution (plenty sharp for smooth normals & ultra-fast!)
  const renderW = Math.max(128, Math.min(540, Math.round(boxW * 0.72)));
  const renderH = Math.max(128, Math.min(720, Math.round(boxH * 0.72)));

  const normUrl = useMemo(() => staticFile(normalMapRelPath.replace(/^\/+/, '')), [normalMapRelPath]);
  const aoUrl = useMemo(
    () => (aoMaskRelPath ? staticFile(aoMaskRelPath.replace(/^\/+/, '')) : null),
    [aoMaskRelPath]
  );

  useEffect(() => {
    let cancelled = false;
    const handle = delayRender(`SakugaLight load: ${normalMapRelPath}`);
    async function boot() {
      try {
        const [spImg, normImg, aoImg] = await Promise.all([
          loadImg(spriteUrl),
          loadImg(normUrl),
          aoUrl ? loadImg(aoUrl).catch(() => null) : Promise.resolve(null),
        ]);
        if (cancelled) return;
        if (!multRef.current || !screenRef.current) throw new Error('SakugaLight canvas missing');
        const mult = initPass(multRef.current, spImg, normImg, aoImg);
        const screen = initPass(screenRef.current, spImg, normImg, aoImg);
        if (!mult || !screen) throw new Error('WebGL2 unavailable');
        ctxsRef.current = { mult, screen };
        setReady((v) => v + 1);
        continueRender(handle);
      } catch {
        if (!cancelled) setDisabled(true);
        continueRender(handle);
      }
    }
    boot();
    return () => {
      cancelled = true;
      const c = ctxsRef.current;
      if (c) {
        for (const p of [c.mult, c.screen]) {
          for (const t of p.textures) p.gl.deleteTexture(t);
          p.gl.deleteProgram(p.prog);
        }
        ctxsRef.current = null;
      }
    };
  }, [spriteUrl, normUrl, aoUrl, normalMapRelPath]);

  useEffect(() => {
    const c = ctxsRef.current;
    if (!c || disabled) return;

    const evaluated = evaluateSceneLights(setting, sceneLights, frame, speechEnergy, celShadowTint);
    const posArr = new Float32Array(9);
    const colArr = new Float32Array(9);
    const parArr = new Float32Array(9);
    evaluated.lights.forEach((l, i) => {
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

    const drawPass = (pass: PassCtx, mode: 0 | 1) => {
      const { gl, prog, u, hasAo } = pass;
      gl.viewport(0, 0, renderW, renderH);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.useProgram(prog);
      gl.uniform1f(u.uHasAo, hasAo ? 1.0 : 0.0);
      gl.uniform1i(u.uPassMode, mode);
      gl.uniform1i(u.uLightCount, evaluated.lights.length);
      gl.uniform3fv(u.uLightPos, posArr);
      gl.uniform3fv(u.uLightColor, colArr);
      gl.uniform3fv(u.uLightParams, parArr);
      gl.uniform3f(u.uShadowTint, evaluated.shadowTintRgb[0], evaluated.shadowTintRgb[1], evaluated.shadowTintRgb[2]);
      gl.uniform1f(u.uShadowStrength, evaluated.shadowStrength);
      gl.uniform1f(u.uMasterRim, Math.max(0.25, rimLightIntensity));
      gl.uniform1f(u.uActorStageX, actorStageX);
      gl.uniform1f(u.uFlipX, flipX ? 1.0 : 0.0);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    };

    drawPass(c.mult, 0);
    drawPass(c.screen, 1);
  }, [
    ready,
    disabled,
    frame,
    setting,
    sceneLights,
    celShadowTint,
    rimLightIntensity,
    speechEnergy,
    flipX,
    actorStageX,
    renderW,
    renderH,
  ]);

  if (disabled) return null;

  return (
    <>
      <canvas
        ref={multRef}
        width={renderW}
        height={renderH}
        style={{
          position: 'absolute',
          inset: 0,
          width: '100%',
          height: '100%',
          mixBlendMode: 'multiply',
          pointerEvents: 'none',
        }}
      />
      <canvas
        ref={screenRef}
        width={renderW}
        height={renderH}
        style={{
          position: 'absolute',
          inset: 0,
          width: '100%',
          height: '100%',
          mixBlendMode: 'screen',
          pointerEvents: 'none',
        }}
      />
    </>
  );
};
