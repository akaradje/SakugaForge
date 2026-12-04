import fs from 'node:fs';
import path from 'node:path';
import { z } from 'zod';
import type { LLMProviderName } from '../connectors/llm';
import { DirectorStyleIdSchema, type DirectorStyleId } from '../shared/writers-room-schema';

export const StudioSettingsSchema = z.object({
  defaultLlmProvider: z
    .enum(['gemini', 'deepseek', 'openai', 'ollama', 'custom'])
    .default('gemini'),
  defaultLlmModel: z.string().default(''),
  fallbackModelsCsv: z.string().default('gemini-3.8-flash,gemini-3.7-flash,gemini-3.5-flash-lite'),
  defaultVoice: z.string().default('th-TH-NiwatNeural'),
  defaultDirectorStyle: DirectorStyleIdSchema.default('hybrid_viral_auteur'),
  defaultSecondaryStyle: z.union([DirectorStyleIdSchema, z.literal('')]).default(''),
  defaultTargetSeconds: z.number().int().min(25).max(120).default(65),
  minGreenlightScore: z.number().int().min(60).max(95).default(85),
  autoRewritePass: z.boolean().default(true),
  defaultFormats: z.array(z.enum(['9:16', '16:9'])).min(1).default(['9:16', '16:9']),
  defaultFps: z.number().int().min(12).max(60).default(24),
  renderConcurrency: z.number().int().min(1).max(6).default(2),
  updatedAt: z.string().optional(),
});

export type StudioSettings = z.infer<typeof StudioSettingsSchema>;

const SETTINGS_FILE = path.resolve(process.cwd(), 'series', '_studio_settings.json');

export function loadStudioSettings(): StudioSettings {
  try {
    if (fs.existsSync(SETTINGS_FILE)) {
      const raw = JSON.parse(fs.readFileSync(SETTINGS_FILE, 'utf-8'));
      return StudioSettingsSchema.parse(raw);
    }
  } catch {
    // Fall back to clean defaults
  }
  return StudioSettingsSchema.parse({
    defaultLlmProvider: (process.env.LLM_PROVIDER as LLMProviderName) || 'gemini',
    defaultLlmModel: process.env.LLM_MODEL || '',
    fallbackModelsCsv:
      process.env.LLM_FALLBACK_MODELS || 'gemini-3.8-flash,gemini-3.7-flash,gemini-3.5-flash-lite',
    defaultVoice: process.env.TTS_VOICE || 'th-TH-NiwatNeural',
    defaultDirectorStyle: 'hybrid_viral_auteur' as DirectorStyleId,
  });
}

export function saveStudioSettings(patch: Partial<StudioSettings>): StudioSettings {
  const current = loadStudioSettings();
  const merged = StudioSettingsSchema.parse({
    ...current,
    ...patch,
    updatedAt: new Date().toISOString(),
  });
  fs.mkdirSync(path.dirname(SETTINGS_FILE), { recursive: true });
  fs.writeFileSync(SETTINGS_FILE, JSON.stringify(merged, null, 2), 'utf-8');

  // Apply fallback models override immediately in-process so LLMAdapter picks it up live!
  if (merged.fallbackModelsCsv.trim()) {
    process.env.LLM_FALLBACK_MODELS = merged.fallbackModelsCsv.trim();
  }
  return merged;
}
