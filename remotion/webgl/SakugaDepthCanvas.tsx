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
import type {
  CinemaSetting,
  CinemaShot,
  CinemaVisualBeat,
  DepthCameraSpec,
  SceneLightSource,
} from '../../shared/cinema-schema';
import { evaluateSceneLights } from '../../shared/sakuga-light';
import {
  evaluateFaceActing,
  type AliveFaceRig,
  type AliveRigFile,
  type FaceActingFrame,
} from './sakugaAliveActing';

export interface SakugaDepthCanvasProps {
  /** Base 2D RGB plate (used as fallback & single-layer source) */
  plateSrc: string;
  /** Relative path under public/ to depth pack dir (contains bg_inpainted.jpg, bg_depth.png, fg_layer.png, fg_depth.png, fg_normal.png, depth_full.png, alive_rig.json) */
  depthPackDir: string;
  /** Depth camera choreography spec */
  depthCamera: DepthCameraSpec;
  /** Normalized progress [0..1] inside the active visual beat */
  beatProgress: number;
  /** Local frame inside beat */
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
  /** v17.0 SakugaAlive™ in-scene facial lip-sync, blinking, gaze darts, breathing & storm wind */
  shot?: CinemaShot;
  beat?: CinemaVisualBeat;
}

interface DepthPackMeta {
  hasDualLayer: boolean;
  focusFg: number;
  focusMid: number;
  focusBg: number;
  width: number;
  height: number;
  aliveFaceCount?: number;
  files?: {
    fgNormal?: string | null;
    fgAo?: string | null;
    aliveRig?: string | null;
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

// SakugaDepth v12 + SakugaLight v13 + SakugaAlive v17.0 Unified WebGL2 Cinema Shader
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
uniform float uFgBreath;
uniform float uFgAccent;

// v17.0 SakugaAlive™ In-Scene Facial & Living Body Acting Uniforms (up to 2 simultaneous actors)
uniform int uAliveFaceCount;
uniform float uAliveTime;
uniform vec4 uFaceHead[2];       // cx, cy, rx, ry
uniform vec4 uFaceHeadExtra[2];  // chinY, neckY, unused, unused
uniform vec4 uFaceLEye[2];       // cx, cy, rx, ry
uniform vec4 uFaceREye[2];       // cx, cy, rx, ry
uniform vec4 uFaceEyeTilt[2];    // leftTiltRad, rightTiltRad, leftIrisR, rightIrisR
uniform vec4 uFaceLidCol[2];     // upperLidR, upperLidG, upperLidB, unused
uniform vec4 uFaceLashCol[2];    // lashR, lashG, lashB, unused
uniform vec4 uFaceMouth[2];      // cx, cy, rx, ry
uniform vec4 uFaceMouthStyle[2]; // tiltRad, cavityR, cavityG, cavityB
uniform vec4 uFaceTeethCol[2];   // teethR, teethG, teethB, unused
uniform vec4 uFaceActA[2];       // mouthOpen, mouthWide, blink, browLift
uniform vec4 uFaceActB[2];       // gazeX, gazeY, headNodY, headTiltRad
uniform vec4 uFaceActC[2];       // breath, windAmp, unused, unused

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
    if (texAspect > viewAspect) {
      float scale = viewAspect / texAspect;
      uv.y = (uv.y - 0.5) / scale + 0.5;
    } else {
      float scale = texAspect / viewAspect;
      uv.x = (uv.x - 0.5) / scale + 0.5;
    }
  } else {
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

// Monotone 2-step depth parallax UV solver
vec2 parallaxUv(sampler2D depthTex, vec2 baseUv, vec2 shift, float dollyScale, float refDepth) {
  vec2 centered = (baseUv - uFocalPoint) / max(dollyScale, 0.5) + uFocalPoint;
  float d0 = decodeDepth(depthTex, centered);
  float rel0 = clamp(d0 - refDepth, -0.65, 0.65);
  vec2 uv1 = centered - shift * (rel0 * uParallaxGain) - (centered - uFocalPoint) * (rel0 * uVertigoSplit);
  float d1 = mix(d0, decodeDepth(depthTex, uv1), 0.55);
  float rel1 = clamp(d1 - refDepth, -0.65, 0.65);
  return centered - shift * (rel1 * uParallaxGain) - (centered - uFocalPoint) * (rel1 * uVertigoSplit);
}

// 32-tap Creamy Gaussian Golden-Angle Optical Bokeh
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

// Convert plate UV delta into pixel-isotropic ellipse-local coordinates (matches cv2.ellipse to 0.1px!)
vec2 toLocalEllipse(vec2 uv, vec4 geom, float tiltRad) {
  vec2 dPx = (uv - geom.xy) * uTexSize;
  float c = cos(tiltRad);
  float s = sin(tiltRad);
  vec2 rotPx = vec2(dPx.x * c + dPx.y * s, -dPx.x * s + dPx.y * c);
  vec2 radPx = max(geom.zw * uTexSize, vec2(1.8));
  return rotPx / radPx;
}

// Convert a local ellipse-axis pixel displacement back to normalized UV offset
vec2 localDeltaToUv(vec2 localDeltaPx, float tiltRad) {
  float c = cos(tiltRad);
  float s = sin(tiltRad);
  vec2 px = vec2(localDeltaPx.x * c - localDeltaPx.y * s, localDeltaPx.x * s + localDeltaPx.y * c);
  return px / max(uTexSize, vec2(1.0));
}

// Apply living head micro-nod, tilt, chest breathing & storm hair/coat flutter to layer UV
vec2 applyAliveBodyAndHeadUv(vec2 uv, bool isFgPass, sampler2D colorTex) {
  if (uAliveFaceCount <= 0) return uv;
  vec2 outUv = uv;

  for (int i = 0; i < 2; i++) {
    if (i >= uAliveFaceCount) break;
    vec4 hd = uFaceHead[i];
    // Route each face cleanly to whichever layer holds it (fg_layer OR bg_layer for secondary actors!)
    float fgPresence = uHasDualLayer > 0.5
      ? step(0.35, texture(uFgColor, clamp(hd.xy, 0.01, 0.99)).a)
      : 0.0;
    bool handleHere = isFgPass ? (fgPresence > 0.5) : (fgPresence < 0.5);
    if (!handleHere) continue;

    // On dual-layer FG pass, strictly gate body/head motion by foreground alpha so background NEVER warps
    float fgMask = isFgPass ? smoothstep(0.18, 0.72, texture(colorTex, clamp(outUv, 0.002, 0.998)).a) : 1.0;

    float neckY = uFaceHeadExtra[i].y;
    float headNodY = uFaceActB[i].z;
    float headTilt = uFaceActB[i].w;
    float breath = uFaceActC[i].x;
    float windAmp = uFaceActC[i].y;

    // 1. Subtle Head Micro-Nod & Expressive Tilt around neck pivot (keeps background rock-solid!)
    // On single-layer / bg-routed faces, taper amplitude slightly so adjacent wall edges never shear
    float bgSafety = isFgPass ? 1.0 : 0.48;
    vec2 hNorm = (outUv - vec2(hd.x, hd.y - hd.w * 0.08)) / max(vec2(hd.z * 1.48, hd.w * 1.42), vec2(0.02));
    float headW = (1.0 - smoothstep(0.68, 1.32, length(hNorm))) * fgMask * bgSafety;
    if (headW > 0.001) {
      vec2 pivot = vec2(hd.x, neckY);
      vec2 dPx = (outUv - pivot) * uTexSize;
      float ang = -headTilt * headW;
      float c = cos(ang);
      float s = sin(ang);
      vec2 rotPx = vec2(dPx.x * c - dPx.y * s, dPx.x * s + dPx.y * c);
      vec2 rotUv = pivot + rotPx / max(uTexSize, vec2(1.0));
      outUv = mix(outUv, rotUv, headW) - vec2(0.0, headNodY * headW);
    }

    // 2. Organic Chest & Shoulder Breathing (strictly below neck, tapering to 0 before hips -> zero foot slide!)
    if (abs(breath) > 0.001 && fgMask > 0.01) {
      float chestCenterY = neckY + hd.w * 1.15;
      float dxChest = abs(outUv.x - hd.x) / max(hd.z * 2.45, 0.05);
      float dyChest = (outUv.y - chestCenterY) / max(hd.w * 1.45, 0.05);
      float chestW = smoothstep(1.35, 0.25, dxChest) * smoothstep(1.25, 0.15, abs(dyChest)) * smoothstep(neckY - hd.w * 0.15, neckY + hd.w * 0.28, outUv.y);
      outUv.y += breath * min(0.0042, hd.w * 0.022) * chestW * fgMask * bgSafety;
    }

    // 3. Storm Hair & Coat Hem Micro-Flutter (gentle living breeze on fg_layer outer hair/coat silhouettes)
    if (windAmp > 0.05 && isFgPass && fgMask > 0.01) {
      float radialX = abs(outUv.x - hd.x) / max(hd.z, 0.02);
      float hairSide = smoothstep(0.72, 1.35, radialX) * smoothstep(2.4, 1.2, radialX)
        * smoothstep(hd.y - hd.w * 1.5, hd.y - hd.w * 0.2, outUv.y)
        * smoothstep(neckY + hd.w * 1.4, neckY + hd.w * 0.1, outUv.y);
      float coatEdge = smoothstep(1.05, 1.95, radialX) * smoothstep(3.4, 2.1, radialX)
        * smoothstep(neckY + hd.w * 0.5, neckY + hd.w * 1.5, outUv.y)
        * smoothstep(0.95, 0.72, outUv.y);
      float windW = clamp(hairSide * 0.85 + coatEdge * 0.95, 0.0, 1.0) * fgMask;
      if (windW > 0.005) {
        float wave = sin(uAliveTime * 4.6 + outUv.y * 16.0 + float(i) * 2.1) * 0.65
          + sin(uAliveTime * 7.8 + outUv.y * 27.0) * 0.35;
        outUv.x -= wave * 0.0022 * windAmp * windW;
      }
    }
  }
  return outUv;
}

// Compute single-eye UV warp (brow + iris gaze) & painterly eyelid blink composite
void evaluateSingleEye(
  sampler2D colorTex,
  vec2 baseUv,
  vec4 eyeGeo,
  float tiltRad,
  vec3 upperLidRgb,
  vec3 lashRgb,
  float blink,
  float browLift,
  vec2 gaze,
  inout vec2 sampleUv,
  inout vec3 overrideRgb,
  inout float overrideAlpha
) {
  vec2 n = toLocalEllipse(baseUv, eyeGeo, tiltRad);
  float dist = length(n);
  if (dist > 3.1) return;

  vec2 radPx = max(eyeGeo.zw * uTexSize, vec2(1.8));

  // 1. Emotional Eyebrow Acting directly above the eye socket
  if (abs(browLift) > 0.01 && n.y < -0.78 && n.y > -2.85 && abs(n.x) < 1.65) {
    float browW = smoothstep(-0.78, -1.25, n.y)
      * smoothstep(-2.85, -1.95, n.y)
      * smoothstep(1.65, 0.45, abs(n.x));
    float shiftPx = browLift * radPx.y * 0.58 * browW;
    sampleUv += localDeltaToUv(vec2(0.0, shiftPx), tiltRad);
  }

  // 2. Natural Iris Gaze Dart & Micro-Saccade strictly inside eye sclera
  if (dist < 1.05 && blink < 0.92 && (abs(gaze.x) > 0.005 || abs(gaze.y) > 0.005)) {
    float irisW = smoothstep(0.98, 0.25, dist) * (1.0 - blink * 0.85);
    vec2 gazeShiftPx = vec2(-gaze.x * radPx.x * 0.30, -gaze.y * radPx.y * 0.26) * irisW;
    sampleUv += localDeltaToUv(gazeShiftPx, tiltRad);
  }

  // 3. Organic Painted-Eyelid Blink (pulls the artist's ACTUAL painted upper lid skin downward!)
  if (blink > 0.015 && dist < 1.22) {
    float eyeMask = 1.0 - smoothstep(0.84, 1.12, dist);
    // Natural arched upper eyelid curve
    float arch = 0.22 * n.x * n.x;
    float lidY = mix(-1.14, 0.88, blink) - arch * (1.0 - blink * 0.62);

    // Region covered by the descending painted upper eyelid
    float lidMask = eyeMask * smoothstep(lidY + 0.14, lidY - 0.14, n.y);
    if (lidMask > 0.005) {
      // Sample luminous lower-cheek skin safely BELOW the eye (NEVER reaches upward into black eyebrows!)
      vec2 cheekSampleUv = clamp(baseUv + localDeltaToUv(vec2(0.0, radPx.y * 2.15), tiltRad), 0.002, 0.998);
      vec3 cheekSkin = texture(colorTex, cheekSampleUv).rgb;
      float lidRefLum = dot(upperLidRgb, vec3(0.299, 0.587, 0.114));
      float cheekLum = dot(cheekSkin, vec3(0.299, 0.587, 0.114));
      // Only blend cheek texture if it is genuinely lit skin (not dark hair/collar)
      float skinBlend = cheekLum > lidRefLum * 0.72 ? 0.24 : 0.0;
      vec3 baseLid = mix(upperLidRgb, cheekSkin * 0.92, skinBlend);

      // Authentic 3D painterly anime eyelid dome shading: gentle upper-lid highlight + recessed crease fold
      float domeX = 1.0 - 0.14 * n.x * n.x;
      float domeY = mix(0.86, 1.06, smoothstep(-0.95, 0.15, n.y)) * mix(1.0, 0.84, smoothstep(0.25, 0.85, n.y));
      float creaseFold = 1.0 - 0.20 * exp(-pow((n.y - (lidY - 0.52)) / 0.22, 2.0)) * smoothstep(0.35, 0.95, blink);
      vec3 lidColor = baseLid * (domeX * domeY * creaseFold);

      overrideRgb = mix(overrideRgb, lidColor, lidMask);
      overrideAlpha = max(overrideAlpha, lidMask);
    }

    // Crisp, graceful tapered anime eyelash rim riding the descending eyelid edge
    float lashDist = abs(n.y - lidY);
    float lashWidth = mix(0.14, 0.19, blink);
    float lashBand = eyeMask
      * exp(-pow(lashDist / lashWidth, 2.0))
      * smoothstep(1.04, 0.62, abs(n.x))
      * smoothstep(0.02, 0.22, blink);
    if (lashBand > 0.01) {
      vec3 lashCol = lashRgb;
      overrideRgb = mix(overrideRgb, lashCol, lashBand * 0.86);
      overrideAlpha = max(overrideAlpha, lashBand * 0.86);
    }
  }
}

// Evaluate Painterly Jaw Drop, Multi-Viseme Lip-Sync & Shaded Oral Cavity
void evaluateMouthAlive(
  vec2 baseUv,
  vec4 mouthGeo,
  vec4 mouthStyle,
  vec3 teethRgb,
  float mouthOpen,
  float mouthWide,
  inout vec2 sampleUv,
  inout vec3 cavityRgbOut,
  inout float cavityAlphaOut,
  inout float lipRimShadowOut
) {
  if (mouthOpen < 0.015) return;

  float tiltRad = mouthStyle.x;
  vec3 cavityBase = mouthStyle.yzw;
  vec2 n = toLocalEllipse(baseUv, mouthGeo, tiltRad);
  if (abs(n.x) > 2.3 || n.y < -1.9 || n.y > 5.0) return;

  vec2 radPx = max(mouthGeo.zw * uTexSize, vec2(2.0));
  // Refined cinema-subtle jaw travel (proportional across close-ups and background doorway actors!)
  float openPxY = max(radPx.y * 1.18, radPx.x * 0.24);

  // 1. Natural Jaw & Lower-Lip Drop Warp (pulls painted lower lip + chin downward cleanly!)
  if (n.y > -0.22) {
    float jawHoriz = smoothstep(2.10, 0.32, abs(n.x));
    float jawVert = smoothstep(-0.22, 0.26, n.y) * smoothstep(4.2, 0.55, n.y);
    float jawW = jawHoriz * jawVert;
    float dropPx = openPxY * mouthOpen * 0.78 * jawW;
    // Slight inward/outward corner articulation for vowel shape ("O/U" vs "E/A")
    float cornerW = smoothstep(0.25, 0.95, abs(n.x)) * smoothstep(1.90, 0.95, abs(n.x)) * smoothstep(1.55, 0.0, abs(n.y));
    float cornerPx = -sign(n.x) * mouthWide * radPx.x * 0.22 * cornerW;
    sampleUv += localDeltaToUv(vec2(cornerPx, -dropPx), tiltRad);
  } else {
    // Subtle organic upper-lip lift on strong vowels (never distorts nose!)
    float upW = smoothstep(-1.40, -0.35, n.y) * smoothstep(0.0, -0.22, n.y) * smoothstep(1.45, 0.25, abs(n.x));
    float liftPx = openPxY * mouthOpen * 0.14 * upW;
    sampleUv += localDeltaToUv(vec2(0.0, liftPx), tiltRad);
  }

  // 2. Smooth Almond Oral Cavity Aperture between lifted upper lip & dropped lower lip
  float widthScale = 0.84 + mouthWide * 0.24;
  float nxW = n.x / max(widthScale, 0.55);
  if (abs(nxW) < 1.02) {
    float arch = max(0.0, 1.0 - nxW * nxW);
    float openRatioY = openPxY / max(radPx.y, 1.5);
    float yTop = -0.08 - 0.12 * mouthOpen * arch;
    float yBot = 0.06 + mouthOpen * openRatioY * (0.68 + 0.10 * (1.0 - max(0.0, mouthWide))) * pow(arch, 0.84);

    float halfH = max(0.01, 0.5 * (yBot - yTop));
    float midY = 0.5 * (yTop + yBot);
    float relY = (n.y - midY) / halfH;
    float edgeFeather = 0.24 + 0.08 * (1.0 - arch);
    float cavMask = (1.0 - smoothstep(1.0 - edgeFeather, 1.06, abs(relY)))
      * smoothstep(0.96, 0.68, abs(nxW))
      * smoothstep(0.02, 0.14, mouthOpen)
      * 0.90;

    // Subtle soft painterly inner-lip rim shadow right outside the cavity
    float rimMask = (1.0 - smoothstep(0.88, 1.38, abs(relY)))
      * (1.0 - cavMask)
      * smoothstep(1.04, 0.75, abs(nxW))
      * smoothstep(0.04, 0.22, mouthOpen);
    lipRimShadowOut = max(lipRimShadowOut, rimMask * 0.28);

    if (cavMask > 0.005) {
      // 3D depth shading inside mouth: darker under upper lip, subtle warm tongue near bottom-center
      float vNorm = clamp((n.y - yTop) / max(yBot - yTop, 0.05), 0.0, 1.0);
      vec3 cavCol = cavityBase * mix(0.54, 1.08, smoothstep(0.0, 0.85, vNorm));

      // Subtle warm tongue hint on wide open vowels
      float tongueMask = smoothstep(0.55, 0.92, vNorm) * smoothstep(0.75, 0.15, abs(nxW)) * smoothstep(0.38, 0.85, mouthOpen);
      vec3 tongueTint = cavityBase * vec3(1.85, 1.12, 1.08) + vec3(0.06, 0.018, 0.018);
      cavCol = mix(cavCol, tongueTint, tongueMask * 0.42);

      // Softly shaded anime upper-teeth glint (natural low-contrast highlight, never harsh white!)
      float teethMask = smoothstep(0.04, 0.18, vNorm)
        * smoothstep(0.42, 0.22, vNorm)
        * smoothstep(0.74, 0.38, abs(nxW))
        * smoothstep(0.24, 0.65, mouthOpen);
      cavCol = mix(cavCol, teethRgb * 0.86, teethMask * 0.48);

      cavityRgbOut = cavCol;
      cavityAlphaOut = cavMask;
    }
  }
}

// Unified SakugaAlive™ v17.0 Layer Sampler (Body/Head + Eyes/Blinks/Gaze + Mouth/Lip-Sync + Bokeh!)
vec4 sampleAliveLayer(
  sampler2D colorTex,
  sampler2D depthTex,
  vec2 layerUv,
  float centerDepth,
  float maxBlurPx,
  bool isFgPass
) {
  if (uAliveFaceCount <= 0) {
    return sampleOpticalBokeh(colorTex, depthTex, layerUv, centerDepth, maxBlurPx, isFgPass);
  }

  // Step 1: Soft Head Pivot Micro-Nod, Tilt, Chest Breathing & Storm Hair/Coat Flutter
  vec2 headUv = applyAliveBodyAndHeadUv(layerUv, isFgPass, colorTex);

  // Step 2: Facial Feature UV Warps (Iris Gaze, Brow Acting, Jaw Drop) & Painterly Overlays
  vec2 finalUv = headUv;
  vec3 eyeOverRgb = vec3(0.0);
  float eyeOverA = 0.0;
  vec3 mouthCavRgb = vec3(0.0);
  float mouthCavA = 0.0;
  float lipRimShadow = 0.0;

  for (int i = 0; i < 2; i++) {
    if (i >= uAliveFaceCount) break;
    vec4 hd = uFaceHead[i];
    float fgPresence = uHasDualLayer > 0.5
      ? step(0.35, texture(uFgColor, clamp(hd.xy, 0.01, 0.99)).a)
      : 0.0;
    bool handleHere = isFgPass ? (fgPresence > 0.5) : (fgPresence < 0.5);
    if (!handleHere) continue;

    float mouthOpen = uFaceActA[i].x;
    float mouthWide = uFaceActA[i].y;
    float blink = uFaceActA[i].z;
    float browLift = uFaceActA[i].w;
    vec2 gaze = uFaceActB[i].xy;

    evaluateSingleEye(
      colorTex,
      headUv,
      uFaceLEye[i],
      uFaceEyeTilt[i].x,
      uFaceLidCol[i].rgb,
      uFaceLashCol[i].rgb,
      blink,
      browLift,
      gaze,
      finalUv,
      eyeOverRgb,
      eyeOverA
    );
    evaluateSingleEye(
      colorTex,
      headUv,
      uFaceREye[i],
      uFaceEyeTilt[i].y,
      uFaceLidCol[i].rgb,
      uFaceLashCol[i].rgb,
      blink,
      browLift,
      gaze,
      finalUv,
      eyeOverRgb,
      eyeOverA
    );
    evaluateMouthAlive(
      headUv,
      uFaceMouth[i],
      uFaceMouthStyle[i],
      uFaceTeethCol[i].rgb,
      mouthOpen,
      mouthWide,
      finalUv,
      mouthCavRgb,
      mouthCavA,
      lipRimShadow
    );
  }

  // Step 3: Sample optical bokeh at the animated facial UV
  vec4 col = sampleOpticalBokeh(colorTex, depthTex, finalUv, centerDepth, maxBlurPx, isFgPass);

  // Step 4: Composite painted eyelid & shaded oral cavity strictly respecting foreground alpha
  float alphaGate = isFgPass ? smoothstep(0.15, 0.65, col.a) : 1.0;
  if (lipRimShadow > 0.005) {
    col.rgb *= (1.0 - lipRimShadow * alphaGate);
  }
  if (mouthCavA > 0.005) {
    col.rgb = mix(col.rgb, mouthCavRgb, mouthCavA * alphaGate);
  }
  if (eyeOverA > 0.005) {
    col.rgb = mix(col.rgb, eyeOverRgb, eyeOverA * alphaGate);
  }

  return col;
}

void main() {
  vec2 baseUv = mapAspectUv(vUv);

  if (uContainMode > 0.5 && (baseUv.x < 0.0 || baseUv.x > 1.0 || baseUv.y < 0.0 || baseUv.y > 1.0)) {
    fragColor = vec4(0.012, 0.02, 0.035, 1.0);
    return;
  }

  // Layer 1: Background Plate (also animates any single-layer OR deep-background faces like Rin in b12!)
  vec2 bgUv = parallaxUv(uBgDepth, baseUv, uCamShift, uCamZoom, uFocusDepth);
  float bgD = decodeDepth(uBgDepth, bgUv);
  vec4 bgCol = sampleAliveLayer(uBgColor, uBgDepth, bgUv, bgD, uAperturePx, false);

  if (uHasDualLayer < 0.5) {
    fragColor = vec4(bgCol.rgb, 1.0);
    return;
  }

  // Layer 2: Separated Foreground Characters with SakugaAlive™ v17.0 Facial & Body Acting!
  vec2 fgUv = parallaxUv(uFgDepth, baseUv, uCamShift, uCamZoom, uFocusDepth);
  float fgD = decodeDepth(uFgDepth, fgUv);
  vec4 fgCol = sampleAliveLayer(uFgColor, uFgDepth, fgUv, fgD, uAperturePx * 0.65, true);

  // v13.0 SakugaLight™: Ink-Preserving Normal-Map Anime Cel Relighting + Audio-Reactive Fresnel Rim Bloom!
  vec3 litFgRgb = fgCol.rgb;
  if (uHasFgNormal > 0.5 && uLightCount > 0 && fgCol.a > 0.02) {
    vec3 N = normalize(texture(uFgNormal, clamp(fgUv, 0.002, 0.998)).rgb * 2.0 - 1.0);
    float ao = texture(uFgAo, clamp(fgUv, 0.002, 0.998)).r;
    float fresnel = pow(clamp(1.0 - max(N.z, 0.0), 0.0, 1.0), 2.75);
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

    float shAmt = clamp((1.0 - totalCelLit) * uShadowStrength * 0.65 + (1.0 - ao) * 0.24, 0.0, 0.46);
    vec3 shMult = mix(vec3(1.0), mix(uShadowTint, vec3(0.45, 0.54, 0.70), 0.35), shAmt);
    litFgRgb = litFgRgb * shMult;
    vec3 addGlow = clamp(keyLift + rimGlow, 0.0, 0.78);
    litFgRgb = 1.0 - (1.0 - litFgRgb) * (1.0 - addGlow);
  }

  float alpha = clamp(fgCol.a, 0.0, 1.0);
  vec3 finalRgb = mix(bgCol.rgb, litFgRgb, alpha);

  // Subtle depth-cued atmospheric aerial perspective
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
    throw new Error(`SakugaDepth/Alive GLSL compile error: ${log}`);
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
    throw new Error(`SakugaDepth/Alive GLSL link error: ${log}`);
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
  _localFrame: number,
  isVertical: boolean,
  _tension: number
) {
  const p = Math.max(0, Math.min(1, pRaw));
  const ease = Easing.inOut(Easing.cubic)(p);
  const strength = spec.parallaxStrength ?? 1.0;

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
      zoom = interpolate(ease, [0, 1], [1.055, 1.115]);
      vertigoSplit = interpolate(ease, [0, 1], [0.0, 0.088 * (spec.dollyZoomStrength ?? 1.0)]);
      shiftX = Math.sin(p * Math.PI) * 0.018;
      shiftY = interpolate(ease, [0, 1], [0.006, -0.01]);
      focusDepth = spec.focusDepthStart ?? defaultFg;
      aperture = Math.min(7.5, Math.max(aperture, 6.2));
      break;
    }
    case 'rack_focus_fg_to_bg': {
      zoom = interpolate(ease, [0, 1], [1.055, 1.105]);
      shiftX = interpolate(ease, [0, 1], [-0.022, 0.022]);
      shiftY = interpolate(ease, [0, 1], [0.008, -0.012]);
      focusDepth = interpolate(
        Easing.inOut(Easing.quad)(p),
        [0, 0.22, 0.78, 1],
        [
          spec.focusDepthStart ?? defaultFg,
          spec.focusDepthStart ?? defaultFg,
          spec.focusDepthEnd ?? defaultBg,
          spec.focusDepthEnd ?? defaultBg,
        ]
      );
      aperture = Math.min(7.5, Math.max(aperture, 6.8));
      break;
    }
    case 'rack_focus_bg_to_fg': {
      zoom = interpolate(ease, [0, 1], [1.1, 1.055]);
      shiftX = interpolate(ease, [0, 1], [0.024, -0.02]);
      shiftY = interpolate(ease, [0, 1], [-0.01, 0.008]);
      focusDepth = interpolate(
        Easing.inOut(Easing.quad)(p),
        [0, 0.22, 0.72, 1],
        [
          spec.focusDepthStart ?? defaultBg,
          spec.focusDepthStart ?? defaultBg,
          spec.focusDepthEnd ?? defaultFg,
          spec.focusDepthEnd ?? defaultFg,
        ]
      );
      aperture = Math.max(aperture, 9.5);
      break;
    }
    case 'dolly_push_3d':
    default: {
      zoom = interpolate(ease, [0, 1], [1.045, 1.125]);
      shiftX = interpolate(ease, [0, 1], [-0.018, 0.018]) * (isVertical ? 0.85 : 1.0);
      shiftY = interpolate(ease, [0, 1], [0.012, -0.014]);
      vertigoSplit = interpolate(ease, [0, 1], [0.0, 0.065]);
      break;
    }
  }

  return {
    zoom,
    shiftX,
    shiftY,
    vertigoSplit,
    focusDepth: Math.max(0.02, Math.min(0.98, focusDepth)),
    aperture,
    parallaxGain: strength,
  };
}

/**
 * SakugaDepth™ v12 + SakugaLight™ v13 + SakugaAlive™ v17.0
 * Pure WebGL2 2.5D Neural Depth-Parallax, Normal-Map Cel Relighting, AND In-Scene Natural
 * Lip-Sync, Painted-Eyelid Blinking, Iris Gaze Darts, Brow Acting, Breathing & Storm Wind!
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
  shot,
  beat,
}) => {
  const { width, height, fps } = useVideoConfig();
  const isVertical = height > width;
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [fallbackMode, setFallbackMode] = useState(false);

  const cleanDir = depthPackDir.replace(/^\/+/, '').replace(/\/+$/, '');
  const urls = useMemo(
    () => ({
      meta: staticFile(`${cleanDir}/meta.json`),
      aliveRig: staticFile(`${cleanDir}/alive_rig.json`),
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

  const glStateRef = useRef<{
    gl: WebGL2RenderingContext;
    program: WebGLProgram;
    meta: DepthPackMeta;
    aliveFaces: AliveFaceRig[];
    hasFgNormal: boolean;
    texSize: [number, number];
    uniforms: Record<string, WebGLUniformLocation | null>;
    textures: WebGLTexture[];
  } | null>(null);

  const [readyToken, setReadyToken] = useState(0);

  useEffect(() => {
    let cancelled = false;
    const handle = delayRender(`SakugaDepth+Alive load: ${cleanDir}`);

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

        // Gracefully fetch optional v17.0 SakugaAlive™ face rig JSON (no-op if absent or 0 faces)
        let aliveFaces: AliveFaceRig[] = [];
        if (meta.files?.aliveRig || (meta.aliveFaceCount ?? 0) > 0) {
          try {
            const rigRes = await fetch(urls.aliveRig);
            if (rigRes.ok) {
              const rigJson = (await rigRes.json()) as AliveRigFile;
              if (Array.isArray(rigJson.faces) && rigJson.faces.length > 0) {
                aliveFaces = rigJson.faces.slice(0, 2);
              }
            }
          } catch {
            // Optional rig missing -> silently proceed with pure 2.5D depth parallax
          }
        }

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
          // SakugaAlive v17.0 uniforms
          'uAliveFaceCount',
          'uAliveTime',
          'uFaceHead',
          'uFaceHeadExtra',
          'uFaceLEye',
          'uFaceREye',
          'uFaceEyeTilt',
          'uFaceLidCol',
          'uFaceLashCol',
          'uFaceMouth',
          'uFaceMouthStyle',
          'uFaceTeethCol',
          'uFaceActA',
          'uFaceActB',
          'uFaceActC',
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

        // Upload static face geometry uniforms once per beat load
        const faceCount = aliveFaces.length;
        gl.uniform1i(uniforms.uAliveFaceCount, faceCount);
        if (faceCount > 0) {
          const headArr = new Float32Array(8);
          const headExArr = new Float32Array(8);
          const lEyeArr = new Float32Array(8);
          const rEyeArr = new Float32Array(8);
          const eyeTiltArr = new Float32Array(8);
          const lidColArr = new Float32Array(8);
          const lashColArr = new Float32Array(8);
          const mouthArr = new Float32Array(8);
          const mouthStyleArr = new Float32Array(8);
          const teethColArr = new Float32Array(8);

          aliveFaces.forEach((f, idx) => {
            const o = idx * 4;
            headArr[o] = f.head.cx;
            headArr[o + 1] = f.head.cy;
            headArr[o + 2] = f.head.rx;
            headArr[o + 3] = f.head.ry;

            headExArr[o] = f.head.chinY;
            headExArr[o + 1] = f.head.neckY;

            lEyeArr[o] = f.leftEye.cx;
            lEyeArr[o + 1] = f.leftEye.cy;
            lEyeArr[o + 2] = f.leftEye.rx;
            lEyeArr[o + 3] = f.leftEye.ry;

            rEyeArr[o] = f.rightEye.cx;
            rEyeArr[o + 1] = f.rightEye.cy;
            rEyeArr[o + 2] = f.rightEye.rx;
            rEyeArr[o + 3] = f.rightEye.ry;

            eyeTiltArr[o] = f.leftEye.tiltRad;
            eyeTiltArr[o + 1] = f.rightEye.tiltRad;
            eyeTiltArr[o + 2] = f.leftEye.irisR;
            eyeTiltArr[o + 3] = f.rightEye.irisR;

            // Average left/right painted eyelid skin tones for seamless symmetry
            lidColArr[o] = 0.5 * (f.leftEye.upperLidRgb[0] + f.rightEye.upperLidRgb[0]);
            lidColArr[o + 1] = 0.5 * (f.leftEye.upperLidRgb[1] + f.rightEye.upperLidRgb[1]);
            lidColArr[o + 2] = 0.5 * (f.leftEye.upperLidRgb[2] + f.rightEye.upperLidRgb[2]);

            lashColArr[o] = 0.5 * (f.leftEye.lashRgb[0] + f.rightEye.lashRgb[0]);
            lashColArr[o + 1] = 0.5 * (f.leftEye.lashRgb[1] + f.rightEye.lashRgb[1]);
            lashColArr[o + 2] = 0.5 * (f.leftEye.lashRgb[2] + f.rightEye.lashRgb[2]);

            mouthArr[o] = f.mouth.cx;
            mouthArr[o + 1] = f.mouth.cy;
            mouthArr[o + 2] = f.mouth.rx;
            mouthArr[o + 3] = f.mouth.ry;

            mouthStyleArr[o] = f.mouth.tiltRad;
            mouthStyleArr[o + 1] = f.mouth.cavityRgb[0];
            mouthStyleArr[o + 2] = f.mouth.cavityRgb[1];
            mouthStyleArr[o + 3] = f.mouth.cavityRgb[2];

            teethColArr[o] = f.mouth.teethRgb[0];
            teethColArr[o + 1] = f.mouth.teethRgb[1];
            teethColArr[o + 2] = f.mouth.teethRgb[2];
          });

          gl.uniform4fv(uniforms.uFaceHead, headArr);
          gl.uniform4fv(uniforms.uFaceHeadExtra, headExArr);
          gl.uniform4fv(uniforms.uFaceLEye, lEyeArr);
          gl.uniform4fv(uniforms.uFaceREye, rEyeArr);
          gl.uniform4fv(uniforms.uFaceEyeTilt, eyeTiltArr);
          gl.uniform4fv(uniforms.uFaceLidCol, lidColArr);
          gl.uniform4fv(uniforms.uFaceLashCol, lashColArr);
          gl.uniform4fv(uniforms.uFaceMouth, mouthArr);
          gl.uniform4fv(uniforms.uFaceMouthStyle, mouthStyleArr);
          gl.uniform4fv(uniforms.uFaceTeethCol, teethColArr);
        }

        glStateRef.current = {
          gl,
          program,
          meta,
          aliveFaces,
          hasFgNormal: Boolean(fgNormalImg),
          texSize: [bgImg.naturalWidth || meta.width || 1080, bgImg.naturalHeight || meta.height || 1920],
          uniforms,
          textures,
        };
        setReadyToken((t) => t + 1);
        continueRender(handle);
      } catch (err) {
        console.warn('[SakugaDepth+Alive] Falling back to 2D plate:', err);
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
    const { gl, program, meta, aliveFaces, hasFgNormal, texSize, uniforms } = st;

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
    gl.uniform3f(
      uniforms.uShadowTint,
      lightEval.shadowTintRgb[0],
      lightEval.shadowTintRgb[1],
      lightEval.shadowTintRgb[2]
    );
    gl.uniform1f(uniforms.uShadowStrength, lightEval.shadowStrength);
    gl.uniform1f(uniforms.uMasterRim, Math.max(0.25, rimLightIntensity));
    gl.uniform2f(uniforms.uTexSize, texSize[0], texSize[1]);
    gl.uniform2f(uniforms.uViewportSize, width, height);
    gl.uniform2f(uniforms.uFocalPoint, focalPoint[0], focalPoint[1]);
    const aspectDiff = Math.abs(texSize[0] / texSize[1] - width / height);
    const useContain = holdFullFrame && aspectDiff > 0.28 ? 1.0 : 0.0;
    gl.uniform1f(uniforms.uContainMode, useContain);
    gl.uniform2f(uniforms.uCamShift, pose.shiftX, pose.shiftY);
    gl.uniform1f(uniforms.uCamZoom, pose.zoom);
    gl.uniform1f(uniforms.uVertigoSplit, pose.vertigoSplit);
    gl.uniform1f(uniforms.uFocusDepth, pose.focusDepth);
    gl.uniform1f(uniforms.uAperturePx, pose.aperture);
    gl.uniform1f(uniforms.uParallaxGain, pose.parallaxGain);
    const actF = Math.floor(frame / 2) * 2;
    gl.uniform1f(uniforms.uFgBreath, Math.sin(actF * 0.14));
    gl.uniform1f(uniforms.uFgAccent, Math.max(0, speechEnergy - 0.35) * 1.4);

    // v18.0: Facial & head acting is now performed by the Neural 3D LivePortrait Engine (`live_portrait_animator.py`),
    // eliminating synthetic 2D UV neck-stretch & oval-eyelid warping permanently!
    const activeAliveCount = 0;
    gl.uniform1i(uniforms.uAliveFaceCount, activeAliveCount);
    gl.uniform1f(uniforms.uAliveTime, frame / Math.max(12, fps));

    if (activeAliveCount > 0 && shot && beat) {
      const actA = new Float32Array(8);
      const actB = new Float32Array(8);
      const actC = new Float32Array(8);

      for (let idx = 0; idx < activeAliveCount; idx++) {
        const poseAct: FaceActingFrame = evaluateFaceActing({
          shot,
          beat,
          frame,
          localFrame,
          fps,
          faceIndex: idx as 0 | 1,
          faceCount: activeAliveCount,
        });
        const o = idx * 4;
        actA[o] = poseAct.mouthOpen;
        actA[o + 1] = poseAct.mouthWide;
        actA[o + 2] = poseAct.blink;
        actA[o + 3] = poseAct.browLift;

        actB[o] = poseAct.gazeX;
        actB[o + 1] = poseAct.gazeY;
        actB[o + 2] = poseAct.headNodY;
        actB[o + 3] = poseAct.headTiltRad;

        actC[o] = poseAct.breath;
        actC[o + 1] = poseAct.windAmp;
      }

      gl.uniform4fv(uniforms.uFaceActA, actA);
      gl.uniform4fv(uniforms.uFaceActB, actB);
      gl.uniform4fv(uniforms.uFaceActC, actC);
    }

    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }, [
    readyToken,
    fallbackMode,
    frame,
    fps,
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
    shot,
    beat,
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
