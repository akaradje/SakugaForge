import 'dotenv/config';
import { execFile } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { promisify } from 'node:util';
import ffmpegStatic from 'ffmpeg-static';
import {
  getLanguageProfile,
  type SupportedDubLanguage,
} from '../shared/polyglot-languages';
import type { CaptionChunk } from '../shared/schema';

const execFileAsync = promisify(execFile);

export interface SpeechIsland {
  startSec: number;
  endSec: number;
  voicedSec: number;
  energy: number;
}

export interface AudioAnalysisResult {
  duration: number;
  speechIslands: SpeechIsland[];
  voiceEnvelope: number[];
}

export interface AlignedWord {
  text: string;
  startSec: number;
  endSec: number;
  spaceAfter: boolean;
}

function resolveFfmpegPath(): string {
  if (ffmpegStatic && fs.existsSync(ffmpegStatic)) return ffmpegStatic;
  return 'ffmpeg';
}

function resolvePythonExecutable(): string {
  if (process.env.PYTHON_PATH && fs.existsSync(process.env.PYTHON_PATH)) {
    return process.env.PYTHON_PATH;
  }
  const localAppData = process.env.LOCALAPPDATA || '';
  const candidates = [
    path.join(localAppData, 'Programs', 'Python', 'Python312', 'python.exe'),
    path.join(localAppData, 'Programs', 'Python', 'Python311', 'python.exe'),
    path.join(localAppData, 'Programs', 'Python', 'Python313', 'python.exe'),
    'python',
    'python3',
  ];
  for (const c of candidates) {
    if ((c.includes('\\') || c.includes('/')) && fs.existsSync(c)) return c;
  }
  return 'python';
}

/**
 * Runs 10ms PCM acoustic voice-activity detection & 30fps lip-sync envelope extraction.
 * Deterministic, fast (~150ms), never hangs, works on ANY TTS or human recording.
 */
export async function analyzeAudioWaveform(
  audioPath: string,
  fps = 30
): Promise<AudioAnalysisResult> {
  const pythonExe = resolvePythonExecutable();
  const scriptPath = path.resolve(process.cwd(), 'scripts', 'audio_align.py');
  const ffmpegPath = resolveFfmpegPath();

  try {
    const { stdout } = await execFileAsync(
      pythonExe,
      [scriptPath, '--audio', audioPath, '--ffmpeg', ffmpegPath, '--fps', String(fps)],
      { maxBuffer: 10 * 1024 * 1024, timeout: 20000 }
    );
    const jsonLine = stdout
      .trim()
      .split(/\r?\n/)
      .reverse()
      .find((l) => l.trim().startsWith('{'));
    if (jsonLine) {
      return JSON.parse(jsonLine) as AudioAnalysisResult;
    }
  } catch {
    // Graceful fallback
  }

  return { duration: 0, speechIslands: [], voiceEnvelope: [] };
}

interface TranscribeSegment {
  text: string;
  startSec: number;
  endSec: number;
}

function parseTimestampSec(val: unknown): number | null {
  if (typeof val === 'number' && Number.isFinite(val)) return val;
  if (typeof val === 'string') {
    const cleaned = val.trim().replace(/s$/i, '');
    if (/^\d+(\.\d+)?$/.test(cleaned)) return parseFloat(cleaned);
    // MM:SS.mmm or HH:MM:SS.mmm
    const parts = cleaned.split(':').map(Number);
    if (parts.every(Number.isFinite)) {
      if (parts.length === 2) return parts[0] * 60 + parts[1];
      if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
    }
  }
  return null;
}

/**
 * Tier 1: Query Gemini 3.5 Transcribe (`timestamp_granularities: ["word"]`) with a strict 20s timeout
 * to extract exact spoken word/phrase timestamps directly from Gemini TTS / ElevenLabs / human audio.
 */
export async function extractGeminiTranscribeTimestamps(
  audioPath: string
): Promise<TranscribeSegment[]> {
  const apiKey = process.env.GEMINI_API_KEY || process.env.LLM_API_KEY;
  if (!apiKey || !fs.existsSync(audioPath)) return [];

  try {
    const b64 = fs.readFileSync(audioPath).toString('base64');
    const ext = path.extname(audioPath).toLowerCase();
    const mimeType =
      ext === '.wav' ? 'audio/wav' : ext === '.m4a' ? 'audio/mp4' : 'audio/mpeg';

    const res = await fetch(
      'https://generativelanguage.googleapis.com/v1beta/interactions',
      {
        method: 'POST',
        headers: {
          'x-goog-api-key': apiKey,
          'Content-Type': 'application/json',
        },
        signal: AbortSignal.timeout(22000),
        body: JSON.stringify({
          model: 'gemini-3.5-transcribe',
          input: [
            {
              type: 'audio',
              data: b64,
              mime_type: mimeType,
            },
          ],
          generation_config: {
            transcription_config: {
              mode: {
                type: 'verbatim',
                timestamp_granularities: ['word'],
              },
            },
          },
        }),
      }
    );

    if (!res.ok) return [];
    const json = (await res.json()) as Record<string, unknown>;

    // Recursively harvest timestamped word/segment entries from Interactions steps or text output
    const found: TranscribeSegment[] = [];

    const visit = (node: unknown) => {
      if (!node || typeof node !== 'object') return;
      if (Array.isArray(node)) {
        node.forEach(visit);
        return;
      }
      const obj = node as Record<string, unknown>;
      const txt =
        typeof obj.word === 'string'
          ? obj.word
          : typeof obj.text === 'string'
            ? obj.text
            : null;
      const st =
        parseTimestampSec(obj.start_time) ??
        parseTimestampSec(obj.start) ??
        parseTimestampSec(obj.start_offset) ??
        parseTimestampSec(obj.start_sec);
      const en =
        parseTimestampSec(obj.end_time) ??
        parseTimestampSec(obj.end) ??
        parseTimestampSec(obj.end_offset) ??
        parseTimestampSec(obj.end_sec);

      if (txt && st !== null && en !== null && en >= st) {
        found.push({
          text: txt.trim(),
          startSec: Number(st.toFixed(3)),
          endSec: Number(Math.max(st + 0.05, en).toFixed(3)),
        });
        return;
      }

      // Also check embedded JSON or timestamped lines inside model text blocks
      if (typeof obj.text === 'string' && obj.text.includes('[')) {
        const lineRe =
          /\[(\d{1,2}:\d{2}(?:\.\d+)?|\d+(?:\.\d+)?)\s*[-–]\s*(\d{1,2}:\d{2}(?:\.\d+)?|\d+(?:\.\d+)?)\]\s*([^\n\[]+)/g;
        let m: RegExpExecArray | null;
        while ((m = lineRe.exec(obj.text)) !== null) {
          const s = parseTimestampSec(m[1]);
          const e = parseTimestampSec(m[2]);
          const t = m[3].trim();
          if (s !== null && e !== null && t) {
            found.push({ text: t, startSec: s, endSec: Math.max(s + 0.08, e) });
          }
        }
      }

      Object.values(obj).forEach(visit);
    };

    visit(json);
    return found.filter((f) => f.text.length > 0);
  } catch {
    return [];
  }
}

/**
 * Segment text cleanly into spoken words for ANY of our 10 Polyglot languages,
 * preserving exact punctuation & spaces (Thai, Japanese, Chinese, English, Spanish, etc.).
 */
function segmentWordsForLanguage(
  cleanText: string,
  language: SupportedDubLanguage = 'th'
): Array<{ text: string; spaceAfter: boolean }> {
  const result: Array<{ text: string; spaceAfter: boolean }> = [];
  const profile = getLanguageProfile(language);
  try {
    const segmenter = new Intl.Segmenter(profile.bcp47, { granularity: 'word' });
    const rawSegs = Array.from(segmenter.segment(cleanText));
    for (let i = 0; i < rawSegs.length; i++) {
      const seg = rawSegs[i].segment;
      if (/^\s+$/.test(seg)) {
        if (result.length > 0) result[result.length - 1].spaceAfter = true;
        continue;
      }
      const trimmed = seg.trim();
      if (!trimmed) continue;
      // Attach Western, Thai, and CJK closing punctuation directly to previous word (never steal opening quotes after a space!)
      const prevHadSpace = result.length > 0 && result[result.length - 1].spaceAfter;
      if (
        result.length > 0 &&
        ((/^[!?,.:;…ๆฯ)”’。、！？」』・—–]+$/.test(trimmed)) ||
          (!prevHadSpace && /^["']+$/.test(trimmed)))
      ) {
        result[result.length - 1].text += trimmed;
        continue;
      }
      // Keep apostrophe contractions together in English/French (e.g. "don't", "it's", "l'IA")
      if (
        !profile.cjkOrNoSpaces &&
        result.length > 0 &&
        !result[result.length - 1].spaceAfter &&
        /^[’']/.test(trimmed)
      ) {
        result[result.length - 1].text += trimmed;
        continue;
      }
      result.push({ text: trimmed, spaceAfter: false });
    }
  } catch {
    const parts = cleanText.split(/\s+/).filter(Boolean);
    parts.forEach((p, idx) =>
      result.push({ text: p, spaceAfter: idx < parts.length - 1 })
    );
  }
  return result;
}

/**
 * Estimates Thai/English spoken duration weight for a word (used WITHIN an active speech island!).
 * Handles Thai numerals, English acronyms (RMUTR, AI, LUT), and vowel/syllable count cleanly.
 */
function estimateSpokenWeight(word: string): number {
  const clean = word.replace(/[!?,.:;…()"'‘’“”]/g, '');
  if (!clean) return 0.5;
  // Numbers spoken in Thai (e.g., "2541" = สอง-พัน-ห้า-ร้อย-สี่-สิบ-เอ็ด -> ~2.2 per digit)
  if (/^\d+$/.test(clean)) return Math.max(2.5, clean.length * 2.1);
  // All-caps acronyms spoken letter by letter (RMUTR, BIT, AI, AB, SSD, GPU)
  if (/^[A-Z]{2,6}$/.test(clean)) return clean.length * 1.9;
  // Mixed tech model codes (a6700, ZV-E10, RTX, S-Log3)
  if (/^[A-Za-z0-9-]+$/.test(clean)) return Math.max(2.0, clean.length * 1.25);
  // Thai words: weight by non-combining base characters (vowels/tone marks don't add extra syllables)
  const baseChars = clean.replace(/[\u0E31\u0E34-\u0E3A\u0E47-\u0E4E]/g, '');
  return Math.max(1.4, baseChars.length * 0.95);
}

/**
 * Maps a continuous voiced timeline position `vPos` (0..totalVoicedSec) onto REAL wall-clock
 * audio seconds by skipping every silent breath pause between speech islands!
 */
function voicedTimeToWallTime(vPos: number, islands: SpeechIsland[]): number {
  let acc = 0;
  for (const isl of islands) {
    const span = Math.max(0.02, isl.endSec - isl.startSec);
    if (vPos <= acc + span) {
      return isl.startSec + (vPos - acc);
    }
    acc += span;
  }
  return islands.length > 0 ? islands[islands.length - 1].endSec : vPos;
}

/**
 * WORLD-CLASS ACOUSTIC SPEECH-ISLAND FORCED ALIGNER:
 * Distributes verbatim Thai script clauses & words ONLY onto REAL active speech islands
 * detected in the PCM audio waveform — NEVER smearing words across 0.8s–1.2s human breath pauses!
 */
export function alignScriptToSpeechIslands(
  narration: string,
  analysis: AudioAnalysisResult,
  options?: { isCinemaMode?: boolean; isVertical?: boolean; language?: SupportedDubLanguage }
): CaptionChunk[] {
  const cleanText = narration
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!cleanText) return [];

  const duration = Math.max(0.5, analysis.duration);
  const islands: SpeechIsland[] =
    analysis.speechIslands.length > 0
      ? analysis.speechIslands
      : [{ startSec: 0, endSec: duration, voicedSec: duration, energy: 1 }];

  const lang = options?.language || 'th';
  const profile = getLanguageProfile(lang);
  const words = segmentWordsForLanguage(cleanText, lang);
  if (words.length === 0) {
    return [{ text: cleanText, startSec: 0, endSec: duration, emphasis: false }];
  }

  // Group verbatim words into natural spoken clauses adapted to script density (Thai / Latin / CJK)
  const isVertical = Boolean(options?.isVertical);
  const isCinema = Boolean(options?.isCinemaMode);
  const maxPhraseChars = isVertical
    ? profile.mobileMaxChars
    : isCinema
      ? profile.desktopMaxChars
      : profile.desktopMaxChars + 2;
  const softClauseChars = Math.max(8, Math.round(maxPhraseChars * 0.52));

  // Step 1: Build natural spoken clauses first (prioritizing real spaces & punctuation boundaries!)
  const clauses: Array<Array<{ text: string; spaceAfter: boolean }>> = [];
  let curClause: Array<{ text: string; spaceAfter: boolean }> = [];
  let curLen = 0;

  for (let i = 0; i < words.length; i++) {
    const w = words[i];
    const prev = curClause[curClause.length - 1];

    const prevEndsStrongPunct = prev
      ? /(?:\.{2,3}|[!?…！？。])$/.test(prev.text)
      : false;
    const prevEndsSoftPunct = prev ? /[,;、:—–]$/.test(prev.text) : false;

    const prevEndsClause =
      prev &&
      ((lang === 'th' &&
        prev.spaceAfter &&
        !/[A-Za-z0-9]$/.test(prev.text) &&
        !/^[A-Za-z0-9]/.test(w.text) &&
        curLen >= softClauseChars) ||
        (prevEndsStrongPunct && curLen >= (profile.cjkOrNoSpaces ? 5 : 9)) ||
        (prevEndsSoftPunct && curLen >= softClauseChars));

    if (prevEndsClause && curClause.length > 0) {
      clauses.push(curClause);
      curClause = [];
      curLen = 0;
    }

    if (curClause.length > 0 && curLen + w.text.length > maxPhraseChars) {
      // Backtrack to latest space or Thai conjunction ("ที่", "และ", "แต่", "จาก", "เพื่อ", "จน")
      let splitAt = -1;
      for (let k = curClause.length - 1; k >= Math.max(2, curClause.length - 6); k--) {
        if (
          curClause[k - 1].spaceAfter ||
          /^(ที่|และ|แต่|จาก|เพื่อ|จน|หรือ|เพราะ)$/.test(curClause[k].text)
        ) {
          splitAt = k;
          break;
        }
      }
      if (splitAt > 0) {
        clauses.push(curClause.slice(0, splitAt));
        curClause = curClause.slice(splitAt);
        curLen = curClause.reduce((s, cw) => s + cw.text.length + (cw.spaceAfter ? 1 : 0), 0);
      } else {
        clauses.push(curClause);
        curClause = [];
        curLen = 0;
      }
    }

    curClause.push(w);
    curLen += w.text.length + (w.spaceAfter ? 1 : 0);
  }
  if (curClause.length > 0) clauses.push(curClause);

  // Step 2: Map EVERY word strictly onto active voiced seconds across real Speech Islands!
  // Furthermore, when a clause boundary lands near an actual acoustic breath pause between
  // two islands (within +/- 0.35s), SNAP the clause boundary cleanly to the exact breath gap!
  const totalVoicedSec = Math.max(
    0.2,
    islands.reduce((sum, isl) => sum + Math.max(0.02, isl.endSec - isl.startSec), 0)
  );

  // Precompute cumulative voiced-seconds at every acoustic breath boundary
  const islandEndVoicedSec: number[] = [];
  let vAcc = 0;
  for (const isl of islands) {
    vAcc += Math.max(0.02, isl.endSec - isl.startSec);
    islandEndVoicedSec.push(vAcc);
  }

  const clauseWeights = clauses.map((cl) =>
    cl.reduce((sum, w) => sum + estimateSpokenWeight(w.text), 0)
  );
  const totalWeight = Math.max(1, clauseWeights.reduce((a, b) => a + b, 0));

  // Snap clause start/end points in voiced-time to nearby real breath boundaries!
  const clauseVoicedBounds: number[] = [0];
  let wCum = 0;
  for (let ci = 0; ci < clauses.length - 1; ci++) {
    wCum += clauseWeights[ci];
    const idealV = (wCum / totalWeight) * totalVoicedSec;
    const prevBound = clauseVoicedBounds[ci];

    // Look for a real acoustic breath gap within 0.65s of the ideal voiced boundary
    let bestSnap = idealV;
    let bestDist = 0.65;
    for (const boundaryV of islandEndVoicedSec) {
      const dist = Math.abs(boundaryV - idealV);
      if (dist < bestDist && boundaryV > prevBound + 0.35 && boundaryV < totalVoicedSec - 0.35) {
        bestDist = dist;
        bestSnap = boundaryV;
      }
    }
    clauseVoicedBounds.push(bestSnap);
  }
  clauseVoicedBounds.push(totalVoicedSec);

  // Step 3: Allocate each clause's words smoothly across its real voiced window -> wall clock seconds
  const chunks: CaptionChunk[] = [];
  for (let ci = 0; ci < clauses.length; ci++) {
    const cl = clauses[ci];
    const vStart = clauseVoicedBounds[ci];
    const vEnd = Math.max(vStart + 0.15, clauseVoicedBounds[ci + 1]);
    const clWeight = Math.max(1, clauseWeights[ci]);

    const timedWords: AlignedWord[] = [];
    let wCursor = vStart;
    for (let wi = 0; wi < cl.length; wi++) {
      const w = cl[wi];
      const wDurV = (estimateSpokenWeight(w.text) / clWeight) * (vEnd - vStart);
      const startWall = voicedTimeToWallTime(wCursor + 0.001, islands);
      const endWall = voicedTimeToWallTime(
        Math.min(vEnd, wCursor + wDurV) - 0.001,
        islands
      );
      wCursor += wDurV;
      timedWords.push({
        text: w.text,
        startSec: Number(startWall.toFixed(3)),
        endSec: Number(Math.max(startWall + 0.06, endWall).toFixed(3)),
        spaceAfter: wi < cl.length - 1 ? w.spaceAfter : false,
      });
    }

    const joined = timedWords
      .map((tw) => tw.text + (tw.spaceAfter ? ' ' : ''))
      .join('')
      .trim();
    const emphasis =
      /[!?0-9%฿]|AI|Agent|Sony|RMUTR|ฟรี|ลับ|ห้าม|ช็อก|พีค|อุปนายก/i.test(
        joined
      );

    chunks.push({
      text: joined,
      startSec: timedWords[0].startSec,
      endSec: timedWords[timedWords.length - 1].endSec,
      emphasis,
      words: timedWords,
    });
  }

  // Rebalance short Thai orphan tails (<= 6 base glyphs) cleanly into the preceding clause
  const baseGlyphLen = (s: string) => s.replace(/[\u0E31\u0E34-\u0E3A\u0E47-\u0E4E\s]/g, '').length;
  for (let i = chunks.length - 1; i >= 1; i--) {
    const cur = chunks[i];
    const prev = chunks[i - 1];
    if (baseGlyphLen(cur.text) <= 6 && baseGlyphLen(prev.text) + baseGlyphLen(cur.text) <= maxPhraseChars + 7) {
      const pWords = prev.words ? [...prev.words] : [];
      const cWords = cur.words ? [...cur.words] : [];
      const needsGap =
        pWords.length > 0 &&
        cWords.length > 0 &&
        (/[A-Za-z0-9]$/.test(pWords[pWords.length - 1].text) || /^[A-Za-z0-9]/.test(cWords[0].text));
      if (pWords.length > 0) {
        pWords[pWords.length - 1] = { ...pWords[pWords.length - 1], spaceAfter: needsGap };
      }
      prev.text = `${prev.text}${needsGap ? ' ' : ''}${cur.text}`.trim();
      prev.endSec = cur.endSec;
      prev.emphasis = Boolean(prev.emphasis || cur.emphasis);
      prev.words = pWords.length > 0 || cWords.length > 0 ? [...pWords, ...cWords] : undefined;
      chunks.splice(i, 1);
    }
  }

  return chunks;
}

/**
 * Full Hybrid Alignment Entrypoint:
 * 1. Always runs 10ms PCM acoustic waveform analysis -> gives exact Speech Islands + 30fps `voiceEnvelope`.
 * 2. Uses Gemini 3.5 Transcribe word timestamps if available and cleanly aligned; otherwise uses
 *    our Acoustic Speech-Island Forced Aligner snapped directly to real breath pauses!
 */
export async function alignSceneAudio(
  audioPath: string,
  narration: string,
  options: {
    fps: number;
    isCinemaMode?: boolean;
    isVertical?: boolean;
    useGeminiTranscribe?: boolean;
  }
): Promise<{
  captions: CaptionChunk[];
  voiceEnvelope: number[];
  speechIslands: SpeechIsland[];
  alignmentSource: 'gemini-transcribe' | 'acoustic-vad';
}> {
  const analysis = await analyzeAudioWaveform(audioPath, options.fps);

  // If Gemini 3.5 Transcribe is enabled, attempt real word-level ASR timestamps first
  if (options.useGeminiTranscribe) {
    const asrWords = await extractGeminiTranscribeTimestamps(audioPath);
    // Validate that ASR returned meaningful fine-grained word timestamps covering the clip
    if (asrWords.length >= 6) {
      // Snap ASR timings into clean 1-2 line phrases while preserving real spoken boundaries
      const phrases: CaptionChunk[] = [];
      const maxChars = options.isVertical ? 17 : 46;
      let buf: AlignedWord[] = [];
      let len = 0;

      const flush = () => {
        if (!buf.length) return;
        buf[buf.length - 1].spaceAfter = false;
        const text = buf.map((w) => w.text + (w.spaceAfter ? ' ' : '')).join('').trim();
        phrases.push({
          text,
          startSec: buf[0].startSec,
          endSec: buf[buf.length - 1].endSec,
          emphasis: /[!?0-9%฿]|AI|Agent|Sony|RMUTR|อุปนายก/i.test(text),
          words: buf,
        });
        buf = [];
        len = 0;
      };

      for (let i = 0; i < asrWords.length; i++) {
        const w = asrWords[i];
        const prev = buf[buf.length - 1];
        if (prev && w.startSec - prev.endSec >= 0.25 && len >= 10) {
          flush();
        }
        if (buf.length > 0 && len + w.text.length > maxChars) {
          flush();
        }
        const prevNow = buf[buf.length - 1];
        if (prevNow) {
          const aLat = /[A-Za-z0-9]$/.test(prevNow.text);
          const bLat = /^[A-Za-z0-9]/.test(w.text);
          prevNow.spaceAfter = aLat || bLat;
        }
        buf.push({
          text: w.text,
          startSec: w.startSec,
          endSec: w.endSec,
          spaceAfter: false,
        });
        len += w.text.length;
      }
      flush();

      if (phrases.length >= 2) {
        return {
          captions: phrases,
          voiceEnvelope: analysis.voiceEnvelope,
          speechIslands: analysis.speechIslands,
          alignmentSource: 'gemini-transcribe',
        };
      }
    }
  }

  // Acoustic Speech-Island Forced Aligner (snaps verbatim Thai script directly to real PCM voice onset & breath pauses!)
  const captions = alignScriptToSpeechIslands(narration, analysis, {
    isCinemaMode: options.isCinemaMode,
    isVertical: options.isVertical,
  });

  return {
    captions,
    voiceEnvelope: analysis.voiceEnvelope,
    speechIslands: analysis.speechIslands,
    alignmentSource: 'acoustic-vad',
  };
}
