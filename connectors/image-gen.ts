import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

export type GeminiImageModel =
  | 'gemini-nano-banana-2.1'
  | 'gemini-3-pro-image'
  | 'gemini-3.1-flash-lite-image'
  | 'muse-image-1.0'
  | 'microsoft/mai-image-2.7-flash'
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

async function generateWithOpenRouter(
  apiKey: string,
  fullPrompt: string,
  aspectRatio: CinemaAspectRatio,
  model: string = 'microsoft/mai-image-2.7-flash',
  referenceImages?: string[]
): Promise<{ ok: true; buffer: Buffer; modelUsed: string } | { ok: false; error: string }> {
  const validRefs = (referenceImages || []).filter((p) => fs.existsSync(p)).slice(0, 3);
  const content:
    | string
    | Array<{ type: 'text'; text: string } | { type: 'image_url'; image_url: { url: string } }> =
    validRefs.length > 0
      ? [
          ...validRefs.map((refPath) => ({
            type: 'image_url' as const,
            image_url: {
              url: `data:${guessMimeType(refPath)};base64,${fs.readFileSync(refPath).toString('base64')}`,
            },
          })),
          { type: 'text' as const, text: fullPrompt },
        ]
      : fullPrompt;

  let lastErr = '';
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
          'HTTP-Referer': 'https://github.com/akaradje/SakugaForge',
          'X-Title': 'SakugaForge',
        },
        signal: AbortSignal.timeout(95000),
        body: JSON.stringify({
          model,
          messages: [{ role: 'user', content }],
          modalities: ['image'],
          image_config: { aspect_ratio: aspectRatio },
        }),
      });

      const json = (await res.json()) as {
        choices?: Array<{
          message?: {
            images?: Array<string | { url?: string; image_url?: { url?: string } }>;
            content?: string | Array<{ type?: string; image_url?: { url?: string } }>;
          };
        }>;
        error?: { message?: string; code?: number | string; metadata?: { raw?: string } };
      };

      if (!res.ok) {
        const rawMeta = json.error?.metadata?.raw ? ` (${json.error.metadata.raw.slice(0, 220)})` : '';
        lastErr = `${model}: ${json.error?.message || `HTTP ${res.status}`}${rawMeta}`;
        if ((res.status === 429 || res.status >= 500) && attempt < 2) {
          await new Promise((r) => setTimeout(r, 1200 * (attempt + 1)));
          continue;
        }
        return { ok: false, error: lastErr };
      }

      const msg = json.choices?.[0]?.message;
      let imgUrl: string | undefined;
      if (Array.isArray(msg?.images) && msg.images.length > 0) {
        const first = msg.images[0];
        imgUrl =
          typeof first === 'string'
            ? first
            : first.image_url?.url || first.url;
      }
      if (!imgUrl && Array.isArray(msg?.content)) {
        for (const part of msg.content) {
          if (part?.type === 'image_url' && part.image_url?.url) {
            imgUrl = part.image_url.url;
            break;
          }
        }
      }

      if (!imgUrl) {
        return { ok: false, error: `${model}: response contained no image payload` };
      }
      if (imgUrl.startsWith('data:')) {
        const b64 = imgUrl.split(',', 2)[1];
        return { ok: true, buffer: Buffer.from(b64, 'base64'), modelUsed: model };
      }
      const imgRes = await fetch(imgUrl, { signal: AbortSignal.timeout(60000) });
      if (!imgRes.ok) {
        return { ok: false, error: `${model}: image URL fetch HTTP ${imgRes.status}` };
      }
      return { ok: true, buffer: Buffer.from(await imgRes.arrayBuffer()), modelUsed: model };
    } catch (err) {
      lastErr = `${model}: ${err instanceof Error ? err.message : String(err)}`;
      if (attempt < 2) {
        await new Promise((r) => setTimeout(r, 1000 * (attempt + 1)));
      }
    }
  }
  return { ok: false, error: lastErr || `${model}: OpenRouter image generation failed` };
}

function resolveMetaMuseSize(aspectRatio: CinemaAspectRatio): string {
  if (aspectRatio === '9:16') return '1024x1792';
  if (aspectRatio === '16:9' || aspectRatio === '21:9') return '1792x1024';
  return '1024x1024';
}

async function generateWithMetaMuse(
  apiKey: string,
  fullPrompt: string,
  aspectRatio: CinemaAspectRatio,
  model: string = 'muse-image-1.0'
): Promise<{ ok: true; buffer: Buffer; modelUsed: string } | { ok: false; error: string }> {
  try {
    const res = await fetch('https://api.meta.ai/v1/images/generations', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      signal: AbortSignal.timeout(95000),
      body: JSON.stringify({
        model,
        prompt: fullPrompt,
        n: 1,
        size: resolveMetaMuseSize(aspectRatio),
        response_format: 'b64_json',
      }),
    });

    const json = (await res.json()) as {
      data?: Array<{ b64_json?: string; url?: string }>;
      error?: { message?: string; code?: string };
    };

    if (!res.ok) {
      const msg = json.error?.message || `HTTP ${res.status}`;
      return { ok: false, error: `${model}: ${msg}` };
    }

    const first = json.data?.[0];
    if (first?.b64_json) {
      return { ok: true, buffer: Buffer.from(first.b64_json, 'base64'), modelUsed: model };
    }
    if (first?.url) {
      const imgRes = await fetch(first.url, { signal: AbortSignal.timeout(60000) });
      if (!imgRes.ok) {
        return { ok: false, error: `${model}: image URL fetch HTTP ${imgRes.status}` };
      }
      return { ok: true, buffer: Buffer.from(await imgRes.arrayBuffer()), modelUsed: model };
    }
    return { ok: false, error: `${model}: response contained no image payload` };
  } catch (err) {
    return {
      ok: false,
      error: `${model}: ${err instanceof Error ? err.message : String(err)}`,
    };
  }
}

/**
 * Multi-Provider Cinema Plate Image Generator (Meta Muse Image 1.0 + Gemini Nano Banana 2.1)
 * - Supports Meta Model API (`POST https://api.meta.ai/v1/images/generations` via `META_API_KEY`, model `muse-image-1.0`)
 * - Supports Gemini Interactions API (`POST /v1beta/interactions` via `GEMINI_API_KEY`)
 * - Automatically respects pre-existing local plates (zero wasted quota!) & SHA-256 hashes generated plates
 * - Gracefully falls back between Meta Muse Image & Gemini without crashing the offline/hybrid pipeline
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

  const openRouterKey = process.env.OPENROUTER_API_KEY || '';
  const metaKey = process.env.META_API_KEY || '';
  const geminiKey = process.env.GEMINI_API_KEY || process.env.LLM_API_KEY || '';
  const isOpenRouterModel = Boolean(req.model && req.model.includes('/'));
  const preferOpenRouter =
    Boolean(openRouterKey) &&
    (isOpenRouterModel ||
      process.env.IMAGE_PROVIDER === 'openrouter' ||
      (!geminiKey && !metaKey));
  const preferMeta =
    !preferOpenRouter &&
    Boolean(metaKey) &&
    (req.model === 'muse-image-1.0' ||
      process.env.IMAGE_PROVIDER === 'meta' ||
      !geminiKey);

  let lastError = '';

  if (preferOpenRouter) {
    const orModel = isOpenRouterModel
      ? req.model!
      : process.env.OPENROUTER_IMAGE_MODEL || 'microsoft/mai-image-2.7-flash';
    const orRes = await generateWithOpenRouter(
      openRouterKey,
      fullPrompt,
      req.aspectRatio,
      orModel,
      req.referenceImages
    );
    if (orRes.ok) {
      fs.writeFileSync(req.outputPath, orRes.buffer);
      fs.writeFileSync(hashSidecar, promptHash, 'utf-8');
      return {
        outputPath: req.outputPath,
        cached: false,
        generated: true,
        modelUsed: orRes.modelUsed,
      };
    }
    lastError = orRes.error;
    if (isOpenRouterModel) {
      return {
        outputPath: req.outputPath,
        cached: false,
        generated: false,
        skippedReason: lastError,
      };
    }
  }

  if (preferMeta) {
    const muse = await generateWithMetaMuse(
      metaKey,
      fullPrompt,
      req.aspectRatio,
      req.model?.startsWith('muse-') ? req.model : 'muse-image-1.0'
    );
    if (muse.ok) {
      fs.writeFileSync(req.outputPath, muse.buffer);
      fs.writeFileSync(hashSidecar, promptHash, 'utf-8');
      return {
        outputPath: req.outputPath,
        cached: false,
        generated: true,
        modelUsed: muse.modelUsed,
      };
    }
    lastError = muse.error;
    // If caller explicitly requested a Meta Muse model, surface the exact Meta error directly!
    if (req.model?.startsWith('muse-')) {
      return {
        outputPath: req.outputPath,
        cached: false,
        generated: false,
        skippedReason: lastError,
      };
    }
  }

  if (!geminiKey) {
    return {
      outputPath: req.outputPath,
      cached: false,
      generated: false,
      skippedReason:
        lastError || 'Neither META_API_KEY nor GEMINI_API_KEY succeeded — using existing asset or 2.5D fallback',
    };
  }

  const apiKey = geminiKey;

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

  // Automatic fallback to OpenRouter microsoft/mai-image-2.7-flash when Gemini hits 429!
  if (!preferOpenRouter && openRouterKey) {
    const orFb = await generateWithOpenRouter(
      openRouterKey,
      fullPrompt,
      req.aspectRatio,
      process.env.OPENROUTER_IMAGE_MODEL || 'microsoft/mai-image-2.7-flash',
      req.referenceImages
    );
    if (orFb.ok) {
      fs.writeFileSync(req.outputPath, orFb.buffer);
      fs.writeFileSync(hashSidecar, promptHash, 'utf-8');
      return {
        outputPath: req.outputPath,
        cached: false,
        generated: true,
        modelUsed: orFb.modelUsed,
      };
    }
    lastError = `${lastError} | ${orFb.error}`;
  }

  // Automatic fallback to Meta Muse Image 1.0 when Gemini ImageGen hits 429/quota limits!
  if (!preferMeta && metaKey) {
    const museFb = await generateWithMetaMuse(metaKey, fullPrompt, req.aspectRatio, 'muse-image-1.0');
    if (museFb.ok) {
      fs.writeFileSync(req.outputPath, museFb.buffer);
      fs.writeFileSync(hashSidecar, promptHash, 'utf-8');
      return {
        outputPath: req.outputPath,
        cached: false,
        generated: true,
        modelUsed: museFb.modelUsed,
      };
    }
    lastError = `${lastError} | ${museFb.error}`;
  }

  return {
    outputPath: req.outputPath,
    cached: false,
    generated: false,
    skippedReason: lastError || 'ImageGen unavailable',
  };
}
