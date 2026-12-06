import { execFile } from 'node:child_process';
import fs from 'node:fs';
import { promisify } from 'node:util';
import ffmpegStatic from 'ffmpeg-static';
import type { ShotProsodyTrack } from '../shared/cinema-schema';

const execFileAsync = promisify(execFile);

function resolveFfmpeg(): string {
  if (ffmpegStatic && fs.existsSync(ffmpegStatic)) return ffmpegStatic;
  return 'ffmpeg';
}

/**
 * SakugaMotion™ v14.0 — Real Audio Prosody Extractor (Zero API Cost, Pure PCM DSP)
 * Decodes any TTS WAV/MP3 into 16kHz mono PCM via ffmpeg-static and computes frame-accurate
 * 24fps curves for:
 *  - `energy`: RMS loudness envelope [0..1]
 *  - `excitement`: high-band zero-crossing & spectral-flux proxy for pitch emphasis/emotion [0..1]
 *  - `onset`: sharp positive derivative capturing stressed Thai syllable attacks [0..1]
 *  - `emphasisPeakFrames`: exact frame indices of major vocal peaks (drives IK arm gestures & recoil!)
 */
export async function extractShotProsodyTrack(
  audioPath: string,
  fps = 24,
  voiceOffsetSec = 0,
  totalFrames?: number
): Promise<ShotProsodyTrack | null> {
  if (!audioPath || !fs.existsSync(audioPath)) return null;

  const sampleRate = 16000;
  try {
    const { stdout } = await execFileAsync(
      resolveFfmpeg(),
      [
        '-v',
        'error',
        '-i',
        audioPath,
        '-ac',
        '1',
        '-ar',
        String(sampleRate),
        '-f',
        's16le',
        'pipe:1',
      ],
      { encoding: 'buffer', maxBuffer: 25 * 1024 * 1024 }
    );

    const buf = stdout as unknown as Buffer;
    const sampleCount = Math.floor(buf.length / 2);
    if (sampleCount < 400) return null;

    const pcm = new Float32Array(sampleCount);
    for (let i = 0; i < sampleCount; i++) {
      pcm[i] = buf.readInt16LE(i * 2) / 32768.0;
    }

    const audioFrames = Math.max(12, Math.ceil((sampleCount / sampleRate) * fps));
    const offsetFrames = Math.round(voiceOffsetSec * fps);
    const outFrames = Math.max(totalFrames || 0, Math.max(12, audioFrames + Math.max(0, offsetFrames)));

    const energyRaw = new Float32Array(outFrames);
    const exciteRaw = new Float32Array(outFrames);
    const samplesPerFrame = sampleRate / fps;

    for (let f = 0; f < outFrames; f++) {
      const audioF = f - offsetFrames;
      if (audioF < 0) continue;
      const s0 = Math.floor(audioF * samplesPerFrame);
      const s1 = Math.min(sampleCount, Math.floor((audioF + 1) * samplesPerFrame));
      if (s1 <= s0) continue;

      let sumSq = 0;
      let zcr = 0;
      let flux = 0;
      let prev = pcm[s0];
      for (let i = s0; i < s1; i++) {
        const v = pcm[i];
        sumSq += v * v;
        if ((v >= 0 && prev < 0) || (v < 0 && prev >= 0)) zcr++;
        flux += Math.abs(v - prev);
        prev = v;
      }
      const n = s1 - s0;
      const rms = Math.sqrt(sumSq / n);
      const zcrRate = zcr / n;
      const hfFlux = flux / n;

      energyRaw[f] = rms;
      // Excitement blends vocal loudness with high-frequency spectral sharpness (tense/emphatic Thai tones!)
      exciteRaw[f] = rms * (0.55 + Math.min(1.5, zcrRate * 4.5 + hfFlux * 6.5));
    }

    // Robust percentile normalization [95th pct] so quiet speakers & loud speakers animate dynamically
    const nonZeroE = Array.from(energyRaw).filter((v) => v > 0.004).sort((a, b) => a - b);
    const nonZeroX = Array.from(exciteRaw).filter((v) => v > 0.004).sort((a, b) => a - b);
    const eRef = nonZeroE.length > 4 ? nonZeroE[Math.floor(nonZeroE.length * 0.94)] : 0.12;
    const xRef = nonZeroX.length > 4 ? nonZeroX[Math.floor(nonZeroX.length * 0.94)] : 0.15;

    const energy: number[] = [];
    const excitement: number[] = [];
    const onset: number[] = [];

    for (let f = 0; f < outFrames; f++) {
      const e = Math.min(1, Math.max(0, energyRaw[f] / Math.max(eRef, 0.015)));
      const x = Math.min(1, Math.max(0, exciteRaw[f] / Math.max(xRef, 0.02)));
      const prevE = f > 0 ? energy[f - 1] : 0;
      const on = Math.min(1, Math.max(0, (e - prevE) * 2.4));

      energy.push(Number(e.toFixed(3)));
      excitement.push(Number(x.toFixed(3)));
      onset.push(Number(on.toFixed(3)));
    }

    // Detect clean spaced Thai vocal emphasis peaks (min ~0.75s = 18 frames apart so gestures breathe naturally!)
    const minPeakGap = Math.max(14, Math.round(fps * 0.72));
    const emphasisPeakFrames: number[] = [];
    let lastPeak = -minPeakGap;

    for (let f = 2; f < outFrames - 2; f++) {
      const score = energy[f] * 0.55 + excitement[f] * 0.3 + onset[f] * 0.35;
      const prevScore = energy[f - 1] * 0.55 + excitement[f - 1] * 0.3 + onset[f - 1] * 0.35;
      const nextScore = energy[f + 1] * 0.55 + excitement[f + 1] * 0.3 + onset[f + 1] * 0.35;
      if (score >= 0.64 && score >= prevScore && score >= nextScore && f - lastPeak >= minPeakGap) {
        emphasisPeakFrames.push(f);
        lastPeak = f;
      }
    }

    return {
      fps,
      energy,
      excitement,
      onset,
      emphasisPeakFrames,
    };
  } catch {
    return null;
  }
}

/**
 * Fallback deterministic prosody synthesizer when `shot.prosodyTrack` isn't pre-baked yet
 * (derives excitement, onsets & spaced emphasis peaks cleanly from `shot.voiceEnvelope`!).
 */
export function synthesizeProsodyFromEnvelope(
  voiceEnvelope: number[] | undefined,
  durationInFrames: number,
  fps = 24
): ShotProsodyTrack {
  const n = Math.max(12, durationInFrames);
  const env = voiceEnvelope && voiceEnvelope.length > 0 ? voiceEnvelope : [];
  const energy: number[] = [];
  const excitement: number[] = [];
  const onset: number[] = [];

  for (let f = 0; f < n; f++) {
    const raw =
      env.length > 0
        ? env[Math.min(env.length - 1, Math.round((f / Math.max(1, n - 1)) * (env.length - 1)))]
        : 0;
    const e = Math.max(0, Math.min(1, raw));
    const prev = f > 0 ? energy[f - 1] : 0;
    const on = Math.max(0, Math.min(1, (e - prev) * 2.6));
    const ex = Math.max(0, Math.min(1, e * 0.8 + on * 0.4));
    energy.push(Number(e.toFixed(3)));
    excitement.push(Number(ex.toFixed(3)));
    onset.push(Number(on.toFixed(3)));
  }

  const minGap = Math.max(14, Math.round(fps * 0.72));
  const emphasisPeakFrames: number[] = [];
  let last = -minGap;
  for (let f = 2; f < n - 2; f++) {
    const sc = energy[f] * 0.6 + onset[f] * 0.45;
    if (sc >= 0.58 && sc >= energy[f - 1] * 0.6 + onset[f - 1] * 0.45 && f - last >= minGap) {
      emphasisPeakFrames.push(f);
      last = f;
    }
  }

  return { fps, energy, excitement, onset, emphasisPeakFrames };
}
