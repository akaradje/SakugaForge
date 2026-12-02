import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

export type GeminiImageModel =
  | 'gemini-nano-banana-2.1'
  | 'gemini-3-pro-image'
  | 'gemini-3.1-flash-lite-image'
  | (string & {});

export type CinemaAspectRatio = '16:9' | '9:16' | '1:1' | '21:9';
export type CinemaImageSize = '512' | '1K' | '2K' | '4K';

export interface GenerateCinemaPlateRequest {
  prompt: string;
  artDirection?: string;
  negativePrompt?: string;
  aspectRatio: CinemaAspectRatio;
  imageSize?: CinemaImageSize;
  model?: GeminiImageModel;
  /** Optional local reference image paths (character sheet / style anchor) for multi-image visual consistency */
  referenceImages?: string[];
  /** Target output file path (PNG or JPG) */
  outputPath: string;
  /** Force regeneration even if outputPath already exists */
  force?: boolean;
}

export interface GenerateCinemaPlateResult {
  outputPath: string;
  cached: boolean;
  generated: boolean;
  modelUsed?: string;
  skippedReason?: string;
}

interface InteractionsResponse {
  steps?: Array<{
    type?: string;
    content?: Array<{
      type?: string;
      data?: string;
      mime_type?: string;
      text?: string;
    }>;
  }>;
  output_image?: {
    data?: string;
    mime_type?: string;
  };
  error?: {
    message?: string;
    code?: string;
  };
}

function guessMimeType(filePath: string): string {
  const ext = path.extname(filePath).toLowerCase();
  if (ext === '.jpg' || ext === '.jpeg') return 'image/jpeg';
  if (ext === '.webp') return 'image/webp';
  return 'image/png';
}

function extractImageFromInteraction(
  json: InteractionsResponse
): { data: string; mimeType: string } | null {
  if (json.output_image?.data) {
    return {
      data: json.output_image.data,
      mimeType: json.output_image.mime_type || 'image/png',
    };
  }
  if (Array.isArray(json.steps)) {
    for (let i = json.steps.length - 1; i >= 0; i--) {
      const step = json.steps[i];
      if (!Array.isArray(step.content)) continue;
      for (let j = step.content.length - 1; j >= 0; j--) {
        const part = step.content[j];
        if (part.type === 'image' && part.data) {
          return {
            data: part.data,
            mimeType: part.mime_type || 'image/png',
          };
        }
      }
    }
  }
  return null;
}

function buildFullPrompt(req: GenerateCinemaPlateRequest): string {
  const parts: string[] = [];
  if (req.artDirection?.trim()) {
    parts.push(`Master Art Direction: ${req.artDirection.trim()}`);
  }
  parts.push(`Scene Frame (${req.aspectRatio} full-bleed single cinematic frame, no split panels, no borders): ${req.prompt.trim()}`);
  if (req.negativePrompt?.trim()) {
    parts.push(`Strict Avoid: ${req.negativePrompt.trim()}`);
  }
  return parts.join('\n\n');
}

function computePlateCacheHash(req: GenerateCinemaPlateRequest, fullPrompt: string): string {
  const refHashes = (req.referenceImages || [])
    .filter((p) => fs.existsSync(p))
    .map((p) => crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex').slice(0, 12));

  return crypto
    .createHash('sha256')
    .update(
      JSON.stringify({
        v: 'cinema-plate-v3',
        model: req.model || 'gemini-nano-banana-2.1',
        aspectRatio: req.aspectRatio,
        imageSize: req.imageSize || '2K',
        fullPrompt,
        refHashes,
      })
    )
    .digest('hex')
    .slice(0, 16);
}

/**
 * Gemini Interactions API Image Generator (Nano Banana 2.1 / 3 Pro Image / 3.1 Flash Lite Image)
 * - Uses official `POST /v1beta/interactions` with `response_format: { type: "image", aspect_ratio, image_size }`
 * - Supports multi-image reference fusion for locked character & world continuity
 * - Automatically respects pre-existing local plates (zero wasted quota!) & hashes generated plates
 * - Gracefully reports Free-Tier 429 quota limits without crashing the offline/hybrid pipeline
 */
export async function generateCinemaPlate(
  req: GenerateCinemaPlateRequest
): Promise<GenerateCinemaPlateResult> {
  const outDir = path.dirname(req.outputPath);
  fs.mkdirSync(outDir, { recursive: true });

  const fullPrompt = buildFullPrompt(req);
  const hashSidecar = `${req.outputPath}.hash`;
  const promptHash = computePlateCacheHash(req, fullPrompt);

  // 1) Reuse existing plate (either matching generated hash OR manually/studio curated artwork!)
  if (!req.force && fs.existsSync(req.outputPath) && fs.statSync(req.outputPath).size > 4096) {
    if (!fs.existsSync(hashSidecar)) {
      return { outputPath: req.outputPath, cached: true, generated: false };
    }
    const existingHash = fs.readFileSync(hashSidecar, 'utf-8').trim();
    if (existingHash === promptHash) {
      return { outputPath: req.outputPath, cached: true, generated: false };
    }
  }

  const apiKey = process.env.GEMINI_API_KEY || process.env.LLM_API_KEY;
  if (!apiKey) {
    return {
      outputPath: req.outputPath,
      cached: false,
      generated: false,
      skippedReason: 'GEMINI_API_KEY not set — using existing asset or 2.5D fallback',
    };
  }

  const preferredModel =
    req.model || process.env.GEMINI_IMAGE_MODEL || 'gemini-nano-banana-2.1';
  const fallbackModels: string[] = Array.from(
    new Set([preferredModel, 'gemini-nano-banana-2.1', 'gemini-3.1-flash-lite-image'])
  );

  // Build multimodal input array when reference images are supplied
  const validRefs = (req.referenceImages || []).filter((p) => fs.existsSync(p)).slice(0, 6);
  const inputPayload:
    | string
    | Array<{ type: 'text'; text: string } | { type: 'image'; mime_type: string; data: string }> =
    validRefs.length > 0
      ? [
          { type: 'text', text: fullPrompt },
          ...validRefs.map((refPath) => ({
            type: 'image' as const,
            mime_type: guessMimeType(refPath),
            data: fs.readFileSync(refPath).toString('base64'),
          })),
        ]
      : fullPrompt;

  let lastError = '';

  for (const model of fallbackModels) {
    try {
      const res = await fetch('https://generativelanguage.googleapis.com/v1beta/interactions', {
        method: 'POST',
        headers: {
          'x-goog-api-key': apiKey,
          'Content-Type': 'application/json',
          'Api-Revision': '2026-05-20',
        },
        signal: AbortSignal.timeout(90000),
        body: JSON.stringify({
          model,
          input: inputPayload,
          response_format: {
            type: 'image',
            aspect_ratio: req.aspectRatio,
            image_size: req.imageSize || '2K',
          },
        }),
      });

      const json = (await res.json()) as InteractionsResponse;

      if (!res.ok) {
        const msg = json.error?.message || `HTTP ${res.status}`;
        lastError = `${model}: ${msg}`;
        // If Free Tier explicitly reports limit 0, no point hammering every fallback repeatedly unless different tier
        continue;
      }

      const img = extractImageFromInteraction(json);
      if (!img?.data) {
        lastError = `${model}: response contained no image payload`;
        continue;
      }

      const buf = Buffer.from(img.data, 'base64');
      fs.writeFileSync(req.outputPath, buf);
      fs.writeFileSync(hashSidecar, promptHash, 'utf-8');

      return {
        outputPath: req.outputPath,
        cached: false,
        generated: true,
        modelUsed: model,
      };
    } catch (err) {
      lastError = `${model}: ${err instanceof Error ? err.message : String(err)}`;
    }
  }

  return {
    outputPath: req.outputPath,
    cached: false,
    generated: false,
    skippedReason: lastError || 'Gemini ImageGen unavailable',
  };
}
