import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  continueRender,
  delayRender,
  staticFile,
  useCurrentFrame,
} from 'remotion';
import type {
  CinemaSetting,
  DramaActorAction,
  DramaActorExpression,
  ProsodyActingSpec,
  SceneLightSource,
  ShotProsodyTrack,
} from '../../shared/cinema-schema';
import { evaluateSceneLights } from '../../shared/sakuga-light';
import { solveProsodySkeletonPose, type MeshBoneDef } from '../drama/useProsodyActing';

export interface SakugaMeshActorProps {
  /** Base transparent anime sprite URL (staticFile) */
  spriteUrl: string;
  /** Relative path under public/ to mesh_rig.json */
  meshRigRelPath: string;
  /** Optional SakugaLight normal map & AO mask relative paths under public/ */
  normalMapRelPath?: string;
  aoMaskRelPath?: string;
  setting?: CinemaSetting;
  sceneLights?: SceneLightSource[];
  sakugaLightEnabled?: boolean;
  celShadowTint?: string;
  rimLightIntensity?: number;
  /** Quantized 12fps On-Twos frame for authentic Japanese anime acting cadence */
  actFrame: number;
  isSpeaker: boolean;
  facing: 'left' | 'right';
  flipX: boolean;
  actorStageX: number;
  action: DramaActorAction;
  expression: DramaActorExpression;
  prosodyTrack?: ShotProsodyTrack;
  voiceEnvelope?: number[];
  speechEnergy: number;
  prosodyActing?: ProsodyActingSpec;
  boxW: number;
  boxH: number;
  /** Optional Live2D v7 facial animation overlay (blinks + 6-viseme mouth) locked 1:1 to head bone! */
  facialOverlay?: React.ReactNode;
}

interface MeshRigPayload {
  version: string;
  width: number;
  height: number;
  spriteCrop: string;
  bones: MeshBoneDef[];
  vertices: number[];
  indices: number[];
  boneIndices: number[];
  boneWeights: number[];
}

// WebGL2 Linear Blend Skinning (LBS) Vertex Shader in Isotropic Metric Space!
const VERT_SRC = `#version 300 es
precision highp float;

layout(location = 0) in vec2 aUv;
layout(location = 1) in vec4 aBoneIdx;
layout(location = 2) in vec4 aBoneW;

uniform mat3 uBones[8];
uniform float uAspect;
uniform float uPadScale;

out vec2 vUv;
out float vRotSin;
out float vRotCos;

void main() {
  vec3 restP = vec3(aUv.x * uAspect, aUv.y, 1.0);
  vec2 pos = vec2(0.0);
  vec2 dirX = vec2(0.0);

  int i0 = clamp(int(aBoneIdx.x + 0.5), 0, 7);
  int i1 = clamp(int(aBoneIdx.y + 0.5), 0, 7);
  int i2 = clamp(int(aBoneIdx.z + 0.5), 0, 7);
  int i3 = clamp(int(aBoneIdx.w + 0.5), 0, 7);

  pos += (uBones[i0] * restP).xy * aBoneW.x;
  pos += (uBones[i1] * restP).xy * aBoneW.y;
  pos += (uBones[i2] * restP).xy * aBoneW.z;
  pos += (uBones[i3] * restP).xy * aBoneW.w;

  // Blended local bone rotation rotates surface normals cleanly as limbs/head rotate!
  dirX += vec2(uBones[i0][0][0], uBones[i0][0][1]) * aBoneW.x;
  dirX += vec2(uBones[i1][0][0], uBones[i1][0][1]) * aBoneW.y;
  dirX += vec2(uBones[i2][0][0], uBones[i2][0][1]) * aBoneW.z;
  dirX += vec2(uBones[i3][0][0], uBones[i3][0][1]) * aBoneW.w;
  vec2 rotBasis = length(dirX) > 0.001 ? normalize(dirX) : vec2(1.0, 0.0);

  vec2 uvOut = vec2(pos.x / max(uAspect, 0.01), pos.y);
  vec2 clip = vec2((uvOut.x * 2.0 - 1.0) * uPadScale, (1.0 - uvOut.y * 2.0) * uPadScale);

  vUv = aUv;
  vRotCos = rotBasis.x;
  vRotSin = rotBasis.y;
  gl_Position = vec4(clip, 0.0, 1.0);
}
`;

// Multi-Pass Skeletal Mesh Fragment Shader:
// uPassMode = 0 -> Base UNLIT deformed sprite (renders BELOW facialOverlay so mouth_clean blends 100% invisibly!)
// uPassMode = 1 -> Multiply Pass (2-tone cel shadow + AO OVER both deformed mesh AND facialOverlay!)
// uPassMode = 2 -> Screen Pass (ink-preserving directional key tint + Fresnel rim OVER mesh AND facialOverlay!)
// uPassMode = 3 -> Single-pass combined (when no facialOverlay is mounted)
const FRAG_SRC = `#version 300 es
precision highp float;

in vec2 vUv;
in float vRotSin;
in float vRotCos;
out vec4 fragColor;

uniform sampler2D uSpriteTex;
uniform sampler2D uNormalTex;
uniform sampler2D uAoTex;
uniform float uHasNormal;
uniform float uHasAo;
uniform int uPassMode;

uniform int uLightCount;
uniform vec3 uLightPos[3];
uniform vec3 uLightColor[3];
uniform vec3 uLightParams[3];
uniform vec3 uShadowTint;
uniform float uShadowStrength;
uniform float uMasterRim;
uniform float uActorStageX;
uniform float uFlipX;

void main() {
  vec4 sp = texture(uSpriteTex, vUv);
  if (sp.a < 0.015) discard;

  if (uPassMode == 0 || uHasNormal < 0.5 || uLightCount <= 0) {
    if (uPassMode == 1) {
      fragColor = vec4(1.0, 1.0, 1.0, 0.0);
      return;
    }
    if (uPassMode == 2) {
      fragColor = vec4(0.0, 0.0, 0.0, 0.0);
      return;
    }
    fragColor = sp;
    return;
  }

  vec3 col = sp.rgb;
  vec3 nRaw = normalize(texture(uNormalTex, vUv).rgb * 2.0 - 1.0);
  // Rotate normal XY by the blended bone rotation so lighting responds physically to bent arms/head!
  vec2 nRotXY = vec2(
    vRotCos * nRaw.x - vRotSin * nRaw.y,
    vRotSin * nRaw.x + vRotCos * nRaw.y
  );
  vec3 N = normalize(vec3(nRotXY, nRaw.z));
  float ao = uHasAo > 0.5 ? texture(uAoTex, vUv).r : 1.0;

  float localX = uFlipX > 0.5 ? (1.0 - vUv.x) : vUv.x;
  vec2 worldPos = vec2(uActorStageX + (localX - 0.5) * 0.42, 0.14 + vUv.y * 0.78);

  float fresnel = pow(clamp(1.0 - max(N.z, 0.0), 0.0, 1.0), 2.75);
  float baseLuma = dot(col, vec3(0.299, 0.587, 0.114));
  float inkProtect = smoothstep(0.05, 0.22, baseLuma);

  float totalCelLit = 0.0;
  vec3 keyBounce = vec3(0.0);
  vec3 rimAccum = vec3(0.0);

  for (int i = 0; i < 3; i++) {
    if (i >= uLightCount) break;
    vec3 lPos = uLightPos[i];
    vec3 lCol = uLightColor[i];
    float lInt = uLightParams[i].x;
    float lRim = uLightParams[i].y;
    float lRad = max(uLightParams[i].z, 0.2);

    vec3 delta = vec3(lPos.xy - worldPos, lPos.z);
    if (uFlipX > 0.5) delta.x = -delta.x;

    float dist = length(delta.xy);
    float atten = clamp(1.0 - (dist / lRad) * 0.65, 0.25, 1.0);
    vec3 L = normalize(delta);

    float ndl = dot(N, L);
    float celBand = smoothstep(-0.08, 0.22, ndl);
    totalCelLit = max(totalCelLit, celBand * clamp(lInt * atten, 0.0, 1.0));

    float keyBand = smoothstep(0.22, 0.72, ndl);
    keyBounce += lCol * (keyBand * lInt * atten * 0.15 * uMasterRim * inkProtect);

    vec2 nxy = length(N.xy) > 0.001 ? normalize(N.xy) : vec2(0.0);
    vec2 lxy = length(L.xy) > 0.001 ? normalize(L.xy) : vec2(0.0);
    float dirAlign = smoothstep(0.02, 0.68, dot(nxy, lxy));
    rimAccum += lCol * (fresnel * dirAlign * lRim * atten * 0.72 * uMasterRim * mix(0.35, 1.0, inkProtect));
  }

  float shAmt = clamp((1.0 - totalCelLit) * uShadowStrength + (1.0 - ao) * 0.30, 0.0, 0.54);
  vec3 shMult = mix(vec3(1.0), mix(uShadowTint, vec3(0.45, 0.52, 0.68), 0.35), shAmt);
  vec3 addGlow = clamp(keyBounce + rimAccum, 0.0, 0.80);

  if (uPassMode == 1) {
    // MULTIPLY PASS over base mesh + facialOverlay
    fragColor = vec4(mix(vec3(1.0), shMult, sp.a), sp.a);
  } else if (uPassMode == 2) {
    // SCREEN PASS over base mesh + facialOverlay (alpha^2 prevents anti-aliased fringe haze)
    float cleanMask = sp.a * sp.a;
    fragColor = vec4(addGlow * cleanMask, cleanMask);
  } else {
    col = col * shMult;
    col = 1.0 - (1.0 - col) * (1.0 - addGlow);
    fragColor = vec4(col, sp.a);
  }
}
`;

function compileShader(gl: WebGL2RenderingContext, type: number, src: string): WebGLShader {
  const sh = gl.createShader(type)!;
  gl.shaderSource(sh, src);
  gl.compileShader(sh);
  if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
    throw new Error(`SakugaMesh GLSL compile: ${gl.getShaderInfoLog(sh)}`);
  }
  return sh;
}

function makeProgram(gl: WebGL2RenderingContext): WebGLProgram {
  const vs = compileShader(gl, gl.VERTEX_SHADER, VERT_SRC);
  const fs = compileShader(gl, gl.FRAGMENT_SHADER, FRAG_SRC);
  const p = gl.createProgram()!;
  gl.attachShader(p, vs);
  gl.attachShader(p, fs);
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
    throw new Error(`SakugaMesh GLSL link: ${gl.getProgramInfoLog(p)}`);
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
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([128, 128, 255, 255]));
  }
  return tex;
}

interface MeshGlCtx {
  gl: WebGL2RenderingContext;
  prog: WebGLProgram;
  vao: WebGLVertexArrayObject;
  buffers: WebGLBuffer[];
  textures: WebGLTexture[];
  indexCount: number;
  hasNormal: boolean;
  hasAo: boolean;
  u: Record<string, WebGLUniformLocation | null>;
}

function initMeshPass(
  canvas: HTMLCanvasElement,
  rig: MeshRigPayload,
  spImg: HTMLImageElement,
  normImg: HTMLImageElement | null,
  aoImg: HTMLImageElement | null
): MeshGlCtx | null {
  const gl = canvas.getContext('webgl2', {
    alpha: true,
    premultipliedAlpha: false,
    antialias: true,
    preserveDrawingBuffer: true,
  });
  if (!gl) return null;

  const prog = makeProgram(gl);
  gl.useProgram(prog);

  const vao = gl.createVertexArray()!;
  gl.bindVertexArray(vao);

  const vBuf = gl.createBuffer()!;
  gl.bindBuffer(gl.ARRAY_BUFFER, vBuf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(rig.vertices), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

  const biBuf = gl.createBuffer()!;
  gl.bindBuffer(gl.ARRAY_BUFFER, biBuf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(rig.boneIndices), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(1);
  gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 0, 0);

  const bwBuf = gl.createBuffer()!;
  gl.bindBuffer(gl.ARRAY_BUFFER, bwBuf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(rig.boneWeights), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(2);
  gl.vertexAttribPointer(2, 4, gl.FLOAT, false, 0, 0);

  const idxBuf = gl.createBuffer()!;
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, idxBuf);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(rig.indices), gl.STATIC_DRAW);

  const textures = [
    uploadTex(gl, 0, spImg),
    uploadTex(gl, 1, normImg),
    uploadTex(gl, 2, aoImg),
  ];

  const names = [
    'uSpriteTex', 'uNormalTex', 'uAoTex', 'uHasNormal', 'uHasAo', 'uPassMode',
    'uBones', 'uAspect', 'uPadScale',
    'uLightCount', 'uLightPos', 'uLightColor', 'uLightParams',
    'uShadowTint', 'uShadowStrength', 'uMasterRim', 'uActorStageX', 'uFlipX',
  ];
  const u: Record<string, WebGLUniformLocation | null> = {};
  for (const n of names) u[n] = gl.getUniformLocation(prog, n);
  gl.uniform1i(u.uSpriteTex, 0);
  gl.uniform1i(u.uNormalTex, 1);
  gl.uniform1i(u.uAoTex, 2);

  return {
    gl,
    prog,
    vao,
    buffers: [vBuf, biBuf, bwBuf, idxBuf],
    textures,
    indexCount: rig.indices.length,
    hasNormal: Boolean(normImg),
    hasAo: Boolean(aoImg),
    u,
  };
}

function disposeMeshPass(g: MeshGlCtx | null) {
  if (!g) return;
  for (const t of g.textures) g.gl.deleteTexture(t);
  for (const b of g.buffers) g.gl.deleteBuffer(b);
  g.gl.deleteVertexArray(g.vao);
  g.gl.deleteProgram(g.prog);
}

/**
 * SakugaMotion™ v14.0 — GPU 2D Skeletal Mesh + Unified Normal-Map Cel-Relit Anime Actor
 * Deforms a 600-triangle character mesh smoothly across 8 bones driven by real Thai speech prosody,
 * locks facial overlays (`V8FacialAnimationLayer`) 1:1 onto the deformed head bone, and applies
 * SakugaLight™ Multiply/Screen passes OVER BOTH mesh AND facial overlay so mouth/eyelids share 100% identical lighting!
 */
export const SakugaMeshActor: React.FC<SakugaMeshActorProps> = ({
  spriteUrl,
  meshRigRelPath,
  normalMapRelPath,
  aoMaskRelPath,
  setting = 'cyber_alley',
  sceneLights,
  sakugaLightEnabled = true,
  celShadowTint,
  rimLightIntensity = 0.85,
  actFrame,
  isSpeaker,
  facing,
  flipX,
  actorStageX,
  action,
  expression,
  prosodyTrack,
  voiceEnvelope,
  speechEnergy,
  prosodyActing,
  boxW,
  boxH,
  facialOverlay,
}) => {
  const frame = useCurrentFrame();
  const baseCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const multCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const screenCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const [rigData, setRigData] = useState<MeshRigPayload | null>(null);
  const [failed, setFailed] = useState(false);

  const glRef = useRef<{
    base: MeshGlCtx;
    mult: MeshGlCtx | null;
    screen: MeshGlCtx | null;
  } | null>(null);

  const meshUrl = useMemo(() => staticFile(meshRigRelPath.replace(/^\/+/, '')), [meshRigRelPath]);
  const normUrl = useMemo(
    () => (normalMapRelPath ? staticFile(normalMapRelPath.replace(/^\/+/, '')) : null),
    [normalMapRelPath]
  );
  const aoUrl = useMemo(
    () => (aoMaskRelPath ? staticFile(aoMaskRelPath.replace(/^\/+/, '')) : null),
    [aoMaskRelPath]
  );

  // Split lighting over facialOverlay whenever BOTH facialOverlay AND normal-map lighting are active!
  const splitLightOverFace = Boolean(facialOverlay && sakugaLightEnabled !== false && normUrl);

  // Oversize canvas slightly (+14% padding) so outstretched gesturing arms NEVER clip!
  const padRatio = 0.14;
  const padX = Math.round(boxW * padRatio);
  const padY = Math.round(boxH * padRatio);
  const fullW = boxW + padX * 2;
  const fullH = boxH + padY * 2;
  // Crisp WebGL backing resolution for base ink lines + lightweight 0.72x resolution for smooth lighting passes
  const cw = Math.max(256, Math.min(1152, Math.round(fullW * 1.15)));
  const ch = Math.max(256, Math.min(1440, Math.round(fullH * 1.15)));
  const lCw = Math.max(192, Math.min(640, Math.round(fullW * 0.72)));
  const lCh = Math.max(192, Math.min(820, Math.round(fullH * 0.72)));

  useEffect(() => {
    let cancelled = false;
    const handle = delayRender(`SakugaMesh load: ${meshRigRelPath}`);

    async function init() {
      try {
        const res = await fetch(meshUrl);
        if (!res.ok) throw new Error(`Mesh rig fetch failed: ${meshUrl}`);
        const rig = (await res.json()) as MeshRigPayload;

        const [spImg, normImg, aoImg] = await Promise.all([
          loadImg(spriteUrl),
          normUrl ? loadImg(normUrl).catch(() => null) : Promise.resolve(null),
          aoUrl ? loadImg(aoUrl).catch(() => null) : Promise.resolve(null),
        ]);

        if (cancelled) return;
        const baseCanvas = baseCanvasRef.current;
        if (!baseCanvas) throw new Error('Mesh base canvas missing');
        const base = initMeshPass(baseCanvas, rig, spImg, normImg, aoImg);
        if (!base) throw new Error('WebGL2 unavailable');

        let mult: MeshGlCtx | null = null;
        let screen: MeshGlCtx | null = null;
        if (splitLightOverFace && normImg && multCanvasRef.current && screenCanvasRef.current) {
          mult = initMeshPass(multCanvasRef.current, rig, spImg, normImg, aoImg);
          screen = initMeshPass(screenCanvasRef.current, rig, spImg, normImg, aoImg);
        }

        glRef.current = { base, mult, screen };
        setRigData(rig);
        continueRender(handle);
      } catch (err) {
        console.warn('[SakugaMeshActor] Falling back:', err);
        if (!cancelled) setFailed(true);
        continueRender(handle);
      }
    }

    init();
    return () => {
      cancelled = true;
      const g = glRef.current;
      if (g) {
        disposeMeshPass(g.base);
        disposeMeshPass(g.mult);
        disposeMeshPass(g.screen);
        glRef.current = null;
      }
    };
  }, [spriteUrl, meshUrl, normUrl, aoUrl, meshRigRelPath, splitLightOverFace]);

  const aspect = rigData ? rigData.width / Math.max(1, rigData.height) : boxW / Math.max(1, boxH);

  // Solve deterministic skeletal bone transforms for this quantized 12fps anime frame!
  const pose = useMemo(() => {
    if (!rigData) return null;
    return solveProsodySkeletonPose({
      bones: rigData.bones,
      aspect,
      actFrame,
      isSpeaker,
      facing,
      action,
      expression,
      prosodyTrack,
      voiceEnvelope,
      speechEnergy,
      spec: prosodyActing,
    });
  }, [
    rigData,
    aspect,
    actFrame,
    isSpeaker,
    facing,
    action,
    expression,
    prosodyTrack,
    voiceEnvelope,
    speechEnergy,
    prosodyActing,
  ]);

  useEffect(() => {
    const g = glRef.current;
    if (!g || !pose || failed) return;

    const lightOn = sakugaLightEnabled !== false && g.base.hasNormal;
    const evalLight = evaluateSceneLights(setting, sceneLights, frame, speechEnergy, celShadowTint);
    const posArr = new Float32Array(9);
    const colArr = new Float32Array(9);
    const parArr = new Float32Array(9);
    evalLight.lights.forEach((l, i) => {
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

    const padScale = boxW / Math.max(1, fullW);

    const drawMeshPass = (ctx: MeshGlCtx, vpW: number, vpH: number, passMode: 0 | 1 | 2 | 3) => {
      const { gl, prog, vao, indexCount, hasAo, u } = ctx;
      gl.viewport(0, 0, vpW, vpH);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);

      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);

      gl.useProgram(prog);
      gl.bindVertexArray(vao);
      gl.uniformMatrix3fv(u.uBones, false, pose.boneMatrices);
      gl.uniform1f(u.uAspect, aspect);
      gl.uniform1f(u.uPadScale, padScale);

      gl.uniform1i(u.uPassMode, passMode);
      gl.uniform1f(u.uHasNormal, lightOn ? 1.0 : 0.0);
      gl.uniform1f(u.uHasAo, hasAo ? 1.0 : 0.0);
      gl.uniform1i(u.uLightCount, lightOn ? evalLight.lights.length : 0);
      gl.uniform3fv(u.uLightPos, posArr);
      gl.uniform3fv(u.uLightColor, colArr);
      gl.uniform3fv(u.uLightParams, parArr);
      gl.uniform3f(u.uShadowTint, evalLight.shadowTintRgb[0], evalLight.shadowTintRgb[1], evalLight.shadowTintRgb[2]);
      gl.uniform1f(u.uShadowStrength, evalLight.shadowStrength);
      gl.uniform1f(u.uMasterRim, Math.max(0.25, rimLightIntensity));
      gl.uniform1f(u.uActorStageX, actorStageX);
      gl.uniform1f(u.uFlipX, flipX ? 1.0 : 0.0);

      gl.drawElements(gl.TRIANGLES, indexCount, gl.UNSIGNED_SHORT, 0);
    };

    if (splitLightOverFace && g.mult && g.screen && lightOn) {
      drawMeshPass(g.base, cw, ch, 0);
      drawMeshPass(g.mult, lCw, lCh, 1);
      drawMeshPass(g.screen, lCw, lCh, 2);
    } else {
      drawMeshPass(g.base, cw, ch, lightOn ? 3 : 0);
    }
  }, [
    pose,
    failed,
    frame,
    aspect,
    cw,
    ch,
    lCw,
    lCh,
    padX,
    padY,
    fullW,
    fullH,
    boxW,
    boxH,
    setting,
    sceneLights,
    sakugaLightEnabled,
    celShadowTint,
    rimLightIntensity,
    speechEnergy,
    actorStageX,
    flipX,
    splitLightOverFace,
  ]);

  if (failed) return null;

  // Exact pixel-locked 2D CSS matrix tracking head bone 3!
  const headTransformCss = pose
    ? `matrix(${pose.headCssMatrix[0].toFixed(5)}, ${pose.headCssMatrix[1].toFixed(5)}, ${pose.headCssMatrix[2].toFixed(5)}, ${pose.headCssMatrix[3].toFixed(5)}, ${(pose.headCssMatrix[4] * boxH).toFixed(2)}, ${(pose.headCssMatrix[5] * boxH).toFixed(2)})`
    : undefined;

  const canvasBoxStyle: React.CSSProperties = {
    position: 'absolute',
    left: -padX,
    top: -padY,
    width: fullW,
    height: fullH,
    display: 'block',
    pointerEvents: 'none',
  };

  return (
    <div style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}>
      {/* Pass 1: GPU bone-deformed UNLIT base anime sprite */}
      <canvas ref={baseCanvasRef} width={cw} height={ch} style={canvasBoxStyle} />

      {/* Pass 2: Facial overlay (mouth_clean + blinking eyes + 6-viseme anime mouth) locked 1:1 to head bone! */}
      {facialOverlay && (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            transformOrigin: '0 0',
            transform: headTransformCss,
          }}
        >
          {facialOverlay}
        </div>
      )}

      {/* Pass 3 & 4: Unified deformed normal-map Multiply Shadow + Screen Fresnel Rim OVER both mesh & mouth! */}
      {splitLightOverFace && (
        <>
          <canvas
            ref={multCanvasRef}
            width={lCw}
            height={lCh}
            style={{ ...canvasBoxStyle, mixBlendMode: 'multiply' }}
          />
          <canvas
            ref={screenCanvasRef}
            width={lCw}
            height={lCh}
            style={{ ...canvasBoxStyle, mixBlendMode: 'screen' }}
          />
        </>
      )}
    </div>
  );
};
